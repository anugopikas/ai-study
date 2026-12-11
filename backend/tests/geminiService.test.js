const mockGenerateContent = jest.fn();

jest.mock("@google/genai", () => ({
  GoogleGenAI: jest.fn(() => ({
    models: {
      generateContent: mockGenerateContent,
    },
  })),
}));

const geminiService = require("../src/services/geminiService");

describe("Gemini Service Model Selection, Retries & Error Mapping", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.NODE_ENV = "test";
    process.env.GEMINI_API_KEY = "test-gemini-key";
    delete process.env.GEMINI_MODEL;
    delete process.env.GEMINI_FALLBACK_MODEL;
  });

  afterAll(() => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODEL;
    delete process.env.GEMINI_FALLBACK_MODEL;
  });

  test("defaults to gemini-3.5-flash-lite", async () => {
    mockGenerateContent.mockResolvedValueOnce({ text: "Grounded answer." });

    const answer = await geminiService.generateGroundedAnswer({
      question: "What is 1NF?",
      contextChunks: [{ title: "DBMS", pageNumber: 1, chunkIndex: 0, text: "1NF requires atomic values." }],
    });

    expect(answer).toBe("Grounded answer.");
    expect(mockGenerateContent).toHaveBeenCalledWith(
      expect.objectContaining({ model: "gemini-3.5-flash-lite" })
    );
  });

  test("falls back to gemini-3.5-flash-lite if configured model returns 404 NOT_FOUND", async () => {
    process.env.GEMINI_MODEL = "gemini-2.5-flash";
    mockGenerateContent
      .mockRejectedValueOnce(
        Object.assign(new Error("This model models/gemini-2.5-flash is no longer available"), {
          status: 404,
        })
      )
      .mockResolvedValueOnce({ text: "Grounded answer from fallback." });

    const answer = await geminiService.generateGroundedAnswer({
      question: "What is 1NF?",
      contextChunks: [{ title: "DBMS", pageNumber: 1, chunkIndex: 0, text: "1NF requires atomic values." }],
    });

    expect(answer).toBe("Grounded answer from fallback.");
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
    expect(mockGenerateContent.mock.calls[0][0].model).toBe("gemini-2.5-flash");
    expect(mockGenerateContent.mock.calls[1][0].model).toBe("gemini-3.5-flash-lite");
  });

  test("retries transient 503 UNAVAILABLE responses and succeeds when demand clears", async () => {
    const busyErr = new Error(
      '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'
    );
    busyErr.status = 503;

    mockGenerateContent
      .mockRejectedValueOnce(busyErr)
      .mockResolvedValueOnce({ text: "Recovered answer after retry." });

    const answer = await geminiService.generateGroundedAnswer({
      question: "What is 2NF?",
      contextChunks: [{ title: "DBMS", pageNumber: 1, chunkIndex: 0, text: "2NF removes partial dependencies." }],
    });

    expect(answer).toBe("Recovered answer after retry.");
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
  });

  test("maps persistent 503 UNAVAILABLE JSON errors to a readable 503 message", async () => {
    const busyErr = new Error(
      '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'
    );
    busyErr.status = 503;

    mockGenerateContent.mockRejectedValue(busyErr);

    await expect(
      geminiService.generateGroundedAnswer({
        question: "What is 3NF?",
        contextChunks: [{ title: "DBMS", pageNumber: 1, chunkIndex: 0, text: "3NF removes transitive dependencies." }],
      })
    ).rejects.toMatchObject({
      statusCode: 503,
      message: "AI service is temporarily busy due to high demand. Please wait a few seconds and try again.",
    });
  });
});
