const { Pinecone } = require("@pinecone-database/pinecone");

const PINECONE_TIMEOUT_MS = 10000;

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

function mapPineconeError(error) {
  if (error?.statusCode === 504) return error;
  const msg = String(error?.message || "");
  if (/dimension|does not match/i.test(msg)) {
    const err = new Error(
      "Vector index dimension mismatch. Ensure PINECONE_DIMENSION matches your Pinecone index."
    );
    err.statusCode = 503;
    return err;
  }
  if (/404|not found/i.test(msg)) {
    const err = new Error("Pinecone index was not found. Check PINECONE_INDEX configuration.");
    err.statusCode = 503;
    return err;
  }
  if (/401|403|API key|Unauthorized|Forbidden/i.test(msg)) {
    const err = new Error("Pinecone authentication failed. Check PINECONE_API_KEY configuration.");
    err.statusCode = 503;
    return err;
  }
  const err = new Error("Vector database is temporarily unavailable. Please try again.");
  err.statusCode = 503;
  return err;
}

function isPineconeConfigured() {
  return Boolean(process.env.PINECONE_API_KEY && process.env.PINECONE_INDEX);
}

function getIndex() {
  if (!isPineconeConfigured()) {
    throw new Error("Pinecone vector database is not configured or unavailable.");
  }
  const client = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
  return client.index(process.env.PINECONE_INDEX);
}

async function upsertMaterialVectors({ userId, materialId, title, chunks, embeddings }) {
  try {
    const index = getIndex().namespace(String(userId));
    const records = chunks.map((chunk, idx) => ({
      id: `${materialId}_chunk_${chunk.chunkIndex}`,
      values: embeddings[idx],
      metadata: {
        userId: String(userId),
        materialId: String(materialId),
        title: String(title),
        chunkIndex: chunk.chunkIndex,
        pageNumber: chunk.pageNumber || 1,
        text: chunk.text.slice(0, 1500),
      },
    }));

    const batchSize = 50;
    for (let i = 0; i < records.length; i += batchSize) {
      await withTimeout(index.upsert(records.slice(i, i + batchSize)), PINECONE_TIMEOUT_MS, "Pinecone upsert");
    }

    return records.map((rec) => rec.id);
  } catch (error) {
    throw mapPineconeError(error);
  }
}

async function queryUserVectors({ userId, queryVector, materialId, topK = 5 }) {
  try {
    const index = getIndex().namespace(String(userId));
    const queryParams = {
      vector: queryVector,
      topK,
      includeMetadata: true,
    };
    if (materialId) {
      queryParams.filter = { materialId: { $eq: String(materialId) } };
    }

    const result = await withTimeout(index.query(queryParams), PINECONE_TIMEOUT_MS, "Pinecone query");
    return (result.matches || []).map((match) => ({
      id: match.id,
      score: match.score ?? 0,
      materialId: match.metadata?.materialId || "",
      title: match.metadata?.title || "Study Material",
      chunkIndex: match.metadata?.chunkIndex ?? 0,
      pageNumber: match.metadata?.pageNumber ?? 1,
      text: match.metadata?.text || "",
    }));
  } catch (error) {
    throw mapPineconeError(error);
  }
}

async function deleteMaterialVectors({ userId, vectorIds }) {
  if (!Array.isArray(vectorIds) || vectorIds.length === 0) return;
  if (!isPineconeConfigured()) return;

  try {
    const index = getIndex().namespace(String(userId));
    await withTimeout(index.deleteMany(vectorIds), PINECONE_TIMEOUT_MS, "Pinecone delete");
  } catch (error) {
    throw mapPineconeError(error);
  }
}

module.exports = {
  isPineconeConfigured,
  upsertMaterialVectors,
  queryUserVectors,
  deleteMaterialVectors,
};
