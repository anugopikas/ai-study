const geminiService = require("./geminiService");
const pineconeService = require("./pineconeService");

async function indexMaterialChunks({ userId, materialId, title, chunks }) {
  if (!chunks.length) {
    return { vectorIndexed: false, vectorIds: [] };
  }

  if (!geminiService.isGeminiConfigured() || !pineconeService.isPineconeConfigured()) {
    return { vectorIndexed: false, vectorIds: [] };
  }

  try {
    const texts = chunks.map((c) => c.text);
    const embeddings = await geminiService.generateEmbeddings(texts);
    const vectorIds = await pineconeService.upsertMaterialVectors({
      userId,
      materialId,
      title,
      chunks,
      embeddings,
    });
    return { vectorIndexed: true, vectorIds };
  } catch (error) {
    if (process.env.NODE_ENV !== "test") {
      console.warn("Vector indexing skipped:", error.message);
    }
    return { vectorIndexed: false, vectorIds: [] };
  }
}

async function askWithRag({ userId, materialId, question }) {
  const queryVector = await geminiService.generateEmbedding(question);
  const matches = await pineconeService.queryUserVectors({
    userId,
    queryVector,
    materialId,
    topK: 5,
  });

  const relevant = matches.filter((m) => m.text && (typeof m.score !== "number" || m.score >= 0.2));
  if (!relevant.length) {
    return {
      answer:
        "I could not find relevant information in your uploaded study materials to answer that question.",
      sources: [],
      grounded: false,
    };
  }

  const answer = await geminiService.generateGroundedAnswer({
    question,
    contextChunks: relevant,
  });

  const sources = relevant.map((chunk) => ({
    materialId: chunk.materialId,
    title: chunk.title,
    pageNumber: chunk.pageNumber,
    chunkIndex: chunk.chunkIndex,
    score: Number((chunk.score || 0).toFixed(3)),
    excerpt: chunk.text.slice(0, 180) + (chunk.text.length > 180 ? "..." : ""),
  }));

  return {
    answer,
    sources,
    grounded: true,
  };
}

module.exports = { indexMaterialChunks, askWithRag };
