const { GoogleGenAI } = require("@google/genai");

function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

function getClient() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("AI service is not configured yet.");
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

async function generateEmbeddings(texts) {
  if (!Array.isArray(texts) || texts.length === 0) return [];
  const ai = getClient();
  const model = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
  const outputDimensionality = Number(process.env.PINECONE_DIMENSION) || 768;
  const response = await ai.models.embedContent({
    model,
    contents: texts,
    config: { outputDimensionality },
  });

  const embeddings = (response.embeddings || []).map((item) => item.values);
  if (embeddings.length !== texts.length || embeddings.some((vec) => !Array.isArray(vec) || !vec.length)) {
    throw new Error("Invalid AI response: failed to generate embeddings.");
  }
  return embeddings;
}

async function generateEmbedding(text) {
  const vectors = await generateEmbeddings([text]);
  return vectors[0];
}

async function generateGroundedAnswer({ question, contextChunks }) {
  const ai = getClient();
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  const contextBlock = contextChunks
    .map(
      (chunk, idx) =>
        `[Source ${idx + 1}: ${chunk.title} | Page ${chunk.pageNumber || 1} | Chunk ${(chunk.chunkIndex ?? 0) + 1}]\n${chunk.text}`
    )
    .join("\n\n");

  const response = await ai.models.generateContent({
    model,
    contents: `Study Material Context:\n${contextBlock}\n\nStudent Question: ${question}`,
    config: {
      systemInstruction:
        "You are an educational study assistant. Answer ONLY using the provided Study Material Context. Do not invent facts outside the context. If the context does not contain enough information to answer, clearly say so. Reference the relevant source title or page when helpful.",
    },
  });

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
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const excerpt = (content || "").slice(0, 15000);

  const response = await ai.models.generateContent({
    model,
    contents: `Create exactly ${count} ${difficulty}-difficulty multiple-choice questions strictly from the study material below ("${title}").\n\n${excerpt}`,
    config: {
      systemInstruction:
        'Generate source-grounded multiple-choice questions. Each question must have exactly 4 options and a clear explanation. Return valid JSON matching: {"questions":[{"question":"...","options":["A","B","C","D"],"answerIndex":0,"explanation":"..."}]}.',
      responseMimeType: "application/json",
    },
  });

  if (!response.text) {
    throw new Error("Invalid AI response: empty quiz payload.");
  }

  return parseAndValidateQuizQuestions(response.text);
}

module.exports = {
  isGeminiConfigured,
  generateEmbedding,
  generateEmbeddings,
  generateGroundedAnswer,
  generateQuizQuestions,
  parseAndValidateQuizQuestions,
};
