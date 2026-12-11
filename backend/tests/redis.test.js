const request = require("supertest");
const { setupTestEnv, makeAuthHeader } = require("./testHelpers");

setupTestEnv();

const mockRedisStore = new Map();
const mockRedisInstance = {
  status: "ready",
  connect: jest.fn().mockResolvedValue(undefined),
  on: jest.fn(),
  get: jest.fn(async (key) => (mockRedisStore.has(key) ? mockRedisStore.get(key) : null)),
  set: jest.fn(async (key, val) => {
    mockRedisStore.set(key, val);
    return "OK";
  }),
  del: jest.fn(async (...keys) => {
    keys.forEach((k) => mockRedisStore.delete(k));
    return keys.length;
  }),
  incr: jest.fn(async () => 1),
  expire: jest.fn(async () => 1),
};

jest.mock("ioredis", () => jest.fn(() => mockRedisInstance));
jest.mock("../src/models/StudyMaterial");
jest.mock("../src/models/Quiz");
jest.mock("../src/models/QuizAttempt");
jest.mock("../src/services/ragService", () => ({
  indexMaterialChunks: jest.fn().mockResolvedValue({ vectorIndexed: false, vectorIds: [] }),
  askWithRag: jest.fn(),
}));

const StudyMaterial = require("../src/models/StudyMaterial");
const Quiz = require("../src/models/Quiz");
const QuizAttempt = require("../src/models/QuizAttempt");
const { resetRedisClientForTests } = require("../src/config/redis");
const app = require("../src/app");

const USER = { id: "507f1f77bcf86cd799439011", email: "student@example.com", name: "Student" };

describe("Redis Caching Behavior", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRedisStore.clear();
    resetRedisClientForTests();
    process.env.REDIS_URL = "redis://localhost:6379";
  });

  afterAll(() => {
    delete process.env.REDIS_URL;
  });

  test("handles cache miss, cache hit, and cache invalidation on write", async () => {
    StudyMaterial.countDocuments.mockResolvedValue(2);
    Quiz.countDocuments.mockResolvedValue(1);
    StudyMaterial.find.mockReturnValue({
      select: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([
              { _id: "m1", title: "DBMS", subject: "CS", createdAt: new Date() },
            ]),
          }),
        }),
      }),
    });
    QuizAttempt.find.mockReturnValue({
      populate: jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([
            { _id: "a1", score: 4, total: 5, percentage: 80, quizId: { title: "DBMS Quiz" }, createdAt: new Date() },
          ]),
        }),
      }),
    });

    // 1. Cache Miss -> queries MongoDB and stores in Redis
    const missRes = await request(app)
      .get("/api/dashboard/stats")
      .set("Authorization", makeAuthHeader(USER));

    expect(missRes.status).toBe(200);
    expect(missRes.body.cached).toBe(false);
    expect(missRes.body.totalMaterials).toBe(2);
    expect(mockRedisInstance.set).toHaveBeenCalledTimes(1);

    // 2. Cache Hit -> serves from Redis without querying MongoDB again
    const hitRes = await request(app)
      .get("/api/dashboard/stats")
      .set("Authorization", makeAuthHeader(USER));

    expect(hitRes.status).toBe(200);
    expect(hitRes.body.cached).toBe(true);
    expect(StudyMaterial.countDocuments).toHaveBeenCalledTimes(1);

    // 3. Cache Invalidation -> uploading a note clears user caches
    StudyMaterial.create.mockResolvedValue({
      _id: "507f1f77bcf86cd799439099",
      title: "Networks",
      subject: "CS",
      fileName: "",
      fileType: "note",
      preview: "TCP/IP model",
      pageCount: 1,
      chunkCount: 1,
      vectorIndexed: false,
      createdAt: new Date(),
    });

    const uploadRes = await request(app)
      .post("/api/materials/upload")
      .set("Authorization", makeAuthHeader(USER))
      .send({ title: "Networks", subject: "CS", content: "TCP/IP model layers and protocols." });

    expect(uploadRes.status).toBe(201);
    expect(mockRedisInstance.del).toHaveBeenCalledWith(
      `user:${USER.id}:materials`,
      `user:${USER.id}:dashboard`
    );
    expect(mockRedisStore.has(`user:${USER.id}:dashboard`)).toBe(false);
  });
});
