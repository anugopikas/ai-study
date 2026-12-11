const { Pinecone } = require("@pinecone-database/pinecone");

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
    await index.upsert(records.slice(i, i + batchSize));
  }

  return records.map((rec) => rec.id);
}

async function queryUserVectors({ userId, queryVector, materialId, topK = 5 }) {
  const index = getIndex().namespace(String(userId));
  const queryParams = {
    vector: queryVector,
    topK,
    includeMetadata: true,
  };
  if (materialId) {
    queryParams.filter = { materialId: { $eq: String(materialId) } };
  }

  const result = await index.query(queryParams);
  return (result.matches || []).map((match) => ({
    id: match.id,
    score: match.score ?? 0,
    materialId: match.metadata?.materialId || "",
    title: match.metadata?.title || "Study Material",
    chunkIndex: match.metadata?.chunkIndex ?? 0,
    pageNumber: match.metadata?.pageNumber ?? 1,
    text: match.metadata?.text || "",
  }));
}

async function deleteMaterialVectors({ userId, vectorIds }) {
  if (!Array.isArray(vectorIds) || vectorIds.length === 0) return;
  if (!isPineconeConfigured()) return;

  const index = getIndex().namespace(String(userId));
  await index.deleteMany(vectorIds);
}

module.exports = {
  isPineconeConfigured,
  upsertMaterialVectors,
  queryUserVectors,
  deleteMaterialVectors,
};
