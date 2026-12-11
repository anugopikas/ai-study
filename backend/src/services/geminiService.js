const { GoogleGenAI } = require("@google/genai");

const DEFAULT_GENERATION_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_TIMEOUT_MS = 15000;
const GENERATION_TIMEOUT_MS = 25000;
const EMBEDDING_BATCH_SIZE = 50;
const MAX_TRANSIENT_RETRIES = 2;

function sleep(ms) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    if (typeof timer.unref === "function") timer.unref();
  });
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${ms}ms.`);
      err.statusCode = 504;
      reject(err);
    }, ms);
    if (typeof timer.unref === "function") timer.unref();
  });

  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

function extractRawErrorMessage(error) {
  const raw = String(error?.message || "");
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) {
      return {
        message: String(parsed.error.message),
        code: parsed.error.code || error?.status || error?.statusCode,
        status: parsed.error.status || "",
      };
    }
  } catch {
    // Not a JSON error payload
  }
  return {
    message: raw,
    code: error?.status || error?.statusCode,
    status: error?.statusText || "",
  };
}

function isModelNotFoundError(error) {
  const { message, code, status } = extractRawErrorMessage(error);
  return (
    code === 404 ||
    status === "NOT_FOUND" ||
    /NOT_FOUND|no longer available|is not found for API version/i.test(message)
  );
}

function isTransientUnavailableError(error) {
  const { message, code, status } = extractRawErrorMessage(error);
  return (
    code === 503 ||
    status === "UNAVAILABLE" ||
    /UNAVAILABLE|high demand|overloaded|temporarily unavailable|try again later/i.test(message)
  );
}

function mapGeminiError(error) {
  if (error?.statusCode === 504) return error;
  const { message, code, status } = extractRawErrorMessage(error);

  if (code === 429 || status === "RESOURCE_EXHAUSTED" || /rate limit|quota|429|RESOURCE_EXHAUSTED/i.test(message)) {
    const err = new Error("AI service rate limit reached. Please try again shortly.");
    err.statusCode = 429;
    return err;
  }
  if (/invalid AI response/i.test(message)) {
    return error;
  }
  if (isModelNotFoundError(error)) {
    const err = new Error(
      "Configured Gemini AI model is unavailable. Update GEMINI_MODEL to gemini-3.5-flash-lite."
    );
    err.statusCode = 503;
    return err;
  }
  if (isTransientUnavailableError(error)) {
    const err = new Error(
      "AI service is temporarily busy due to high demand. Please wait a few seconds and try again."
    );
    err.statusCode = 503;
    return err;
  }
  if (
    code === 401 ||
    code === 403 ||
    status === "UNAUTHENTICATED" ||
    status === "PERMISSION_DENIED" ||
    /API key|UNAUTHENTICATED|PERMISSION_DENIED/i.test(message)
  ) {
    const err = new Error("AI service authentication failed. Please check the server Gemini API key.");
    err.statusCode = 503;
    return err;
  }

  const err = new Error("AI service is temporarily unavailable. Please try again shortly.");
  err.statusCode = 503;
  return err;
}

async function runWithTransientRetry(operation) {
  const baseDelayMs = process.env.NODE_ENV === "test" ? 10 : 1200;
  let lastError;
  for (let attempt = 0; attempt <= MAX_TRANSIENT_RETRIES; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientUnavailableError(error) || attempt === MAX_TRANSIENT_RETRIES) {
        throw error;
      }
      const jitter = process.env.NODE_ENV === "test" ? 0 : Math.floor(Math.random() * 300);
      await sleep(baseDelayMs * (attempt + 1) + jitter);
    }
  }
  throw lastError;
}

function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

function getClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("AI service is not configured yet.");
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

async function generateContentWithFallback(ai, params, label) {
  const configuredModel = (process.env.GEMINI_MODEL || "").trim() || DEFAULT_GENERATION_MODEL;
  const fallbackModel = (process.env.GEMINI_FALLBACK_MODEL || "").trim();
  const candidates = [configuredModel];
  if (configuredModel !== DEFAULT_GENERATION_MODEL) {
    candidates.push(DEFAULT_GENERATION_MODEL);
  }
  if (fallbackModel && !candidates.includes(fallbackModel)) {
    candidates.push(fallbackModel);
  }

  let lastError;
  for (let i = 0; i < candidates.length; i += 1) {
    const model = candidates[i];
    try {
      return await runWithTransientRetry(() =>
        withTimeout(
          ai.models.generateContent({ ...params, model }),
          GENERATION_TIMEOUT_MS,
          label
        )
      );
    } catch (error) {
      lastError = error;
      const canTryNext = i < candidates.length - 1 && (isModelNotFoundError(error) || isTransientUnavailableError(error));
      if (!canTryNext) {
        throw mapGeminiError(error);
      }
    }
  }
  throw mapGeminiError(lastError);
}

async function generateEmbeddings(texts) {
  if (!Array.isArray(texts) || texts.length === 0) return [];
  const ai = getClient();
  const model = (process.env.GEMINI_EMBEDDING_MODEL || "").trim() || DEFAULT_EMBEDDING_MODEL;
  const outputDimensionality = Number(process.env.PINECONE_DIMENSION) || 768;

  const allEmbeddings = [];
  for (let i = 0; i < texts.length; i += EMBEDDING_BATCH_SIZE) {
    const batch = texts.slice(i, i + EMBEDDING_BATCH_SIZE);
    let response;
    try {
      response = await runWithTransientRetry(() =>
        withTimeout(
          ai.models.embedContent({
            model,
            contents: batch,
            config: { outputDimensionality },
          }),
          EMBEDDING_TIMEOUT_MS,
          "Gemini embedding request"
        )
      );
    } catch (error) {
      throw mapGeminiError(error);
    }

    const embeddings = (response.embeddings || []).map((item) => item.values);
    if (embeddings.length !== batch.length || embeddings.some((vec) => !Array.isArray(vec) || !vec.length)) {
      throw new Error("Invalid AI response: failed to generate embeddings.");
    }
    allEmbeddings.push(...embeddings);
  }
  return allEmbeddings;
}

async function generateEmbedding(text) {
  const vectors = await generateEmbeddings([text]);
  return vectors[0];
}

async function generateGroundedAnswer({ question, contextChunks }) {
  const ai = getClient();

  const contextBlock = contextChunks
    .map(
      (chunk, idx) =>
        `[Source ${idx + 1}: ${chunk.title} | Page ${chunk.pageNumber || 1} | Chunk ${(chunk.chunkIndex ?? 0) + 1}]\n${chunk.text}`
    )
    .join("\n\n");

  const response = await generateContentWithFallback(
    ai,
    {
      contents: `Study Material Context:\n${contextBlock}\n\nStudent Question: ${question}`,
      config: {
        systemInstruction:
          "You are an educational study assistant. Answer ONLY using the provided Study Material Context. Do not invent facts outside the context. If the context does not contain enough information to answer, clearly say so. Reference the relevant source title or page when helpful.",
      },
    },
    "Gemini answer generation"
  );

  const answer = (response.text || "").trim();
  if (!answer) {
    throw new Error("Invalid AI response: empty answer returned.");
  }
  return answer;
}

function parseAndValidateQuizQuestions(rawText) {
  let parsed;
  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("Invalid AI response: malformed JSON quiz payload.");
  }

  const questions = Array.isArray(parsed) ? parsed : parsed?.questions;
  if (!Array.isArray(questions) || questions.length === 0) {
    throw new Error("Invalid AI response: no quiz questions returned.");
  }

  for (const item of questions) {
    if (
      !item ||
      typeof item.question !== "string" ||
      !item.question.trim() ||
      !Array.isArray(item.options) ||
      item.options.length !== 4 ||
      item.options.some((opt) => typeof opt !== "string" || !opt.trim()) ||
      !Number.isInteger(item.answerIndex) ||
      item.answerIndex < 0 ||
      item.answerIndex > 3
    ) {
      throw new Error("Invalid AI response: malformed question format.");
    }
  }

  return questions.map((item) => ({
    question: item.question.trim(),
    options: item.options.map((opt) => opt.trim()),
    answerIndex: item.answerIndex,
    explanation: typeof item.explanation === "string" ? item.explanation.trim() : "",
  }));
}

async function generateQuizQuestions({ title, content, count = 5, difficulty = "medium" }) {
  const ai = getClient();
  const excerpt = (content || "").slice(0, 15000);

  const response = await generateContentWithFallback(
    ai,
    {
      contents: `Create exactly ${count} ${difficulty}-difficulty multiple-choice questions strictly from the study material below ("${title}").\n\n${excerpt}`,
      config: {
        systemInstruction:
          'Generate source-grounded multiple-choice questions. Each question must have exactly 4 options and a clear explanation. Return valid JSON matching: {"questions":[{"question":"...","options":["A","B","C","D"],"answerIndex":0,"explanation":"..."}]}.',
        responseMimeType: "application/json",
      },
    },
    "Gemini quiz generation"
  );

  if (!response.text) {
    throw new Error("Invalid AI response: empty quiz payload.");
  }

  const validated = parseAndValidateQuizQuestions(response.text);
  return validated.slice(0, count);
}

module.exports = {
  DEFAULT_GENERATION_MODEL,
  DEFAULT_EMBEDDING_MODEL,
  isGeminiConfigured,
  generateEmbedding,
  generateEmbeddings,
  generateGroundedAnswer,
  generateQuizQuestions,
  parseAndValidateQuizQuestions,
};
