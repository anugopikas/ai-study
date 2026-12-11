const mockQuery = jest.fn();

jest.mock("@pinecone-database/pinecone", () => ({
  Pinecone: jest.fn(() => ({
    index: jest.fn(() => ({
      namespace: jest.fn(() => ({
        query: mockQuery,
      })),
    })),
  })),
}));

const pineconeService = require("../src/services/pineconeService");

describe("Pinecone Service Error Mapping", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.PINECONE_API_KEY = "test-pinecone-key";
    process.env.PINECONE_INDEX = "test-index";
  });

  afterAll(() => {
    delete process.env.PINECONE_API_KEY;
    delete process.env.PINECONE_INDEX;
  });

  test("maps dimension mismatch errors to 503 instead of 500", async () => {
    mockQuery.mockRejectedValueOnce(new Error("Vector dimension 3072 does not match index dimension 768"));

    await expect(
      pineconeService.queryUserVectors({ userId: "u1", queryVector: [0.1, 0.2] })
    ).rejects.toMatchObject({
      statusCode: 503,
      message: expect.stringMatching(/dimension mismatch/i),
    });
  });

  test("maps missing Pinecone index errors to 503 instead of 500", async () => {
    mockQuery.mockRejectedValueOnce(new Error("404 Resource not found"));

    await expect(
      pineconeService.queryUserVectors({ userId: "u1", queryVector: [0.1, 0.2] })
    ).rejects.toMatchObject({
      statusCode: 503,
      message: expect.stringMatching(/index was not found/i),
    });
  });
});
