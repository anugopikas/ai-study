const request = require("supertest");
const { setupTestEnv, makeAuthHeader } = require("./testHelpers");

setupTestEnv();

jest.mock("../src/models/StudyMaterial");
jest.mock("../src/models/Quiz");
jest.mock("../src/models/ChatMessage");
jest.mock("../src/services/geminiService", () => {
  const actual = jest.requireActual("../src/services/geminiService");
  return {
    ...actual,
    generateEmbedding: jest.fn(),
    generateGroundedAnswer: jest.fn(),
    generateQuizQuestions: jest.fn(),
  };
});
jest.mock("../src/services/pineconeService", () => ({
  isPineconeConfigured: jest.fn(() => true),
  queryUserVectors: jest.fn(),
}));

const StudyMaterial = require("../src/models/StudyMaterial");
const ChatMessage = require("../src/models/ChatMessage");
const geminiService = require("../src/services/geminiService");
const pineconeService = require("../src/services/pineconeService");
const app = require("../src/app");

const USER = { id: "507f1f77bcf86cd799439011", email: "student@example.com", name: "Student" };
const OTHER_USER = { id: "507f1f77bcf86cd799439022", email: "other@example.com", name: "Other" };

describe("AI & RAG API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("returns grounded RAG answer with source references", async () => {
    geminiService.generateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    pineconeService.queryUserVectors.mockResolvedValue([
      {
        id: "mat1_chunk_0",
        score: 0.91,
        materialId: "507f1f77bcf86cd799439088",
        title: "DBMS Notes",
        pageNumber: 2,
        chunkIndex: 0,
        text: "Normalization reduces data redundancy and improves integrity.",
      },
    ]);
    geminiService.generateGroundedAnswer.mockResolvedValue(
      "Normalization is the process of organizing relational tables to reduce redundancy (DBMS Notes, Page 2)."
    );

    const res = await request(app)
      .post("/api/ai/ask")
      .set("Authorization", makeAuthHeader(USER))
      .send({ question: "What is normalization in DBMS?" });

    expect(res.status).toBe(200);
    expect(res.body.grounded).toBe(true);
    expect(res.body.answer).toMatch(/normalization/i);
    expect(res.body.sources).toHaveLength(1);
    expect(res.body.sources[0].title).toBe("DBMS Notes");
    expect(res.body.sources[0].pageNumber).toBe(2);
    expect(pineconeService.queryUserVectors).toHaveBeenCalledWith(
      expect.objectContaining({ userId: USER.id })
    );
  });

  test("handles empty retrieval results without inventing facts", async () => {
    geminiService.generateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    pineconeService.queryUserVectors.mockResolvedValue([]);

    const res = await request(app)
      .post("/api/ai/ask")
      .set("Authorization", makeAuthHeader(USER))
      .send({ question: "What is quantum teleportation?" });

    expect(res.status).toBe(200);
    expect(res.body.grounded).toBe(false);
    expect(res.body.sources).toEqual([]);
    expect(res.body.answer).toMatch(/could not find relevant information/i);
    expect(geminiService.generateGroundedAnswer).not.toHaveBeenCalled();
  });

  test("returns 503 when AI or Pinecone fails and 504 on timeout", async () => {
    geminiService.generateEmbedding.mockRejectedValue(new Error("AI service is not configured yet."));
    const aiDownRes = await request(app)
      .post("/api/ai/ask")
      .set("Authorization", makeAuthHeader(USER))
      .send({ question: "What is normalization in DBMS?" });
    expect(aiDownRes.status).toBe(503);

    geminiService.generateEmbedding.mockResolvedValue([0.1, 0.2, 0.3]);
    pineconeService.queryUserVectors.mockRejectedValue(new Error("Pinecone connection failed"));
    const pcDownRes = await request(app)
      .post("/api/ai/ask")
      .set("Authorization", makeAuthHeader(USER))
      .send({ question: "What is normalization in DBMS?" });
    expect(pcDownRes.status).toBe(503);

    const timeoutErr = new Error("Gemini embedding request timed out after 15000ms.");
    timeoutErr.statusCode = 504;
    geminiService.generateEmbedding.mockRejectedValue(timeoutErr);
    const timeoutRes = await request(app)
      .post("/api/ai/ask")
      .set("Authorization", makeAuthHeader(USER))
      .send({ question: "What is normalization in DBMS?" });
    expect(timeoutRes.status).toBe(504);
  });

  test("returns 502 when AI returns an invalid quiz response and 400 on empty material", async () => {
    const materialId = "507f1f77bcf86cd799439088";
    StudyMaterial.findById.mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        _id: materialId,
        userId: USER.id,
        title: "Empty Notes",
        content: "   ",
      }),
    });
    const emptyRes = await request(app)
      .post("/api/ai/generate-quiz")
      .set("Authorization", makeAuthHeader(USER))
      .send({ materialId, count: 3, difficulty: "easy" });
    expect(emptyRes.status).toBe(400);

    StudyMaterial.findById.mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        _id: materialId,
        userId: USER.id,
        title: "Java Notes",
        content: "Java classes and objects",
      }),
    });
    geminiService.generateQuizQuestions.mockImplementation(() => {
      throw new Error("Invalid AI response: malformed JSON quiz payload.");
    });

    const res = await request(app)
      .post("/api/ai/generate-quiz")
      .set("Authorization", makeAuthHeader(USER))
      .send({ materialId, count: 3, difficulty: "easy" });

    expect(res.status).toBe(502);
    expect(res.body.message).toMatch(/unexpected response/i);
  });

  test("isolates chat history by user and enforces material ownership", async () => {
    const materialId = "507f1f77bcf86cd799439088";
    StudyMaterial.findById.mockReturnValue({
      select: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({ _id: materialId, userId: USER.id }),
      }),
    });

    const forbiddenRes = await request(app)
      .get(`/api/ai/history?materialId=${materialId}`)
      .set("Authorization", makeAuthHeader(OTHER_USER));
    expect(forbiddenRes.status).toBe(403);

    ChatMessage.find.mockReturnValue({
      sort: jest.fn().mockReturnValue({
        limit: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([{ role: "user", text: "What is 3NF?" }]),
        }),
      }),
    });

    const okRes = await request(app)
      .get(`/api/ai/history?materialId=${materialId}`)
      .set("Authorization", makeAuthHeader(USER));
    expect(okRes.status).toBe(200);
    expect(okRes.body.messages).toHaveLength(1);
    expect(ChatMessage.find).toHaveBeenCalledWith({ userId: USER.id, materialId });

    ChatMessage.deleteMany.mockResolvedValue({ deletedCount: 1 });
    const delRes = await request(app)
      .delete("/api/ai/history")
      .set("Authorization", makeAuthHeader(USER));
    expect(delRes.status).toBe(200);
    expect(ChatMessage.deleteMany).toHaveBeenCalledWith({ userId: USER.id });
  });
});
