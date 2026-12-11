const request = require("supertest");
const { setupTestEnv, makeAuthHeader } = require("./testHelpers");

setupTestEnv();

jest.mock("../src/models/StudyMaterial");
jest.mock("../src/models/Quiz");
jest.mock("../src/models/QuizAttempt");
jest.mock("../src/services/geminiService", () => ({
  generateQuizQuestions: jest.fn(),
  generateEmbedding: jest.fn(),
  generateEmbeddings: jest.fn(),
  generateGroundedAnswer: jest.fn(),
  isGeminiConfigured: jest.fn(() => true),
}));
jest.mock("../src/services/cacheService", () => ({
  getUserMaterialsCache: jest.fn().mockResolvedValue(null),
  setUserMaterialsCache: jest.fn().mockResolvedValue(true),
  getUserDashboardCache: jest.fn().mockResolvedValue(null),
  setUserDashboardCache: jest.fn().mockResolvedValue(true),
  invalidateUserCaches: jest.fn().mockResolvedValue(true),
}));

const StudyMaterial = require("../src/models/StudyMaterial");
const Quiz = require("../src/models/Quiz");
const QuizAttempt = require("../src/models/QuizAttempt");
const geminiService = require("../src/services/geminiService");
const app = require("../src/app");

const USER = { id: "507f1f77bcf86cd799439011", email: "student@example.com", name: "Student" };

describe("Quiz API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("generates a quiz without exposing answerIndex or explanation", async () => {
    const materialId = "507f1f77bcf86cd799439088";
    StudyMaterial.findById.mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        _id: materialId,
        userId: USER.id,
        title: "Java OOP",
        content: "Encapsulation bundles data and methods inside a class.",
      }),
    });

    const generated = [
      {
        question: "What does encapsulation bundle?",
        options: ["Data and methods", "Only loops", "SQL tables", "CSS rules"],
        answerIndex: 0,
        explanation: "Encapsulation groups fields and methods within a class.",
      },
      {
        question: "Which keyword supports inheritance in Java?",
        options: ["implements", "extends", "import", "package"],
        answerIndex: 1,
        explanation: "A subclass uses extends to inherit from a superclass.",
      },
    ];
    geminiService.generateQuizQuestions.mockResolvedValue(generated);

    Quiz.create.mockResolvedValue({
      _id: "507f1f77bcf86cd799439077",
      userId: USER.id,
      materialId,
      title: "Java OOP (medium) Quiz",
      difficulty: "medium",
      questions: generated,
      createdAt: new Date(),
    });

    const res = await request(app)
      .post("/api/ai/generate-quiz")
      .set("Authorization", makeAuthHeader(USER))
      .send({ materialId, count: 2, difficulty: "medium" });

    expect(res.status).toBe(201);
    expect(res.body.quiz.questions).toHaveLength(2);
    expect(res.body.quiz.questions[0].answerIndex).toBeUndefined();
    expect(res.body.quiz.questions[0].explanation).toBeUndefined();
  });

  test("rejects invalid quiz generation parameters", async () => {
    const res = await request(app)
      .post("/api/ai/generate-quiz")
      .set("Authorization", makeAuthHeader(USER))
      .send({ materialId: "507f1f77bcf86cd799439088", count: 99, difficulty: "extreme" });

    expect(res.status).toBe(400);
  });

  test("submits quiz answers, rejects malformed submissions, and calculates score on the backend", async () => {
    const quizId = "507f1f77bcf86cd799439077";
    Quiz.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        _id: quizId,
        userId: USER.id,
        title: "Java OOP (medium) Quiz",
        difficulty: "medium",
        questions: [
          {
            question: "Q1",
            options: ["A", "B", "C", "D"],
            answerIndex: 0,
            explanation: "Because A is right.",
          },
          {
            question: "Q2",
            options: ["A", "B", "C", "D"],
            answerIndex: 2,
            explanation: "Because C is right.",
          },
        ],
      }),
    });

    const invalidRes = await request(app)
      .post("/api/quizzes/submit")
      .set("Authorization", makeAuthHeader(USER))
      .send({ quizId, answers: [0] });
    expect(invalidRes.status).toBe(400);

    QuizAttempt.create.mockResolvedValue({
      _id: "507f1f77bcf86cd799439066",
      quizId,
      answers: [0, 1],
      score: 1,
      total: 2,
      percentage: 50,
    });

    const res = await request(app)
      .post("/api/quizzes/submit")
      .set("Authorization", makeAuthHeader(USER))
      .send({ quizId, answers: [0, 1] });

    expect(res.status).toBe(201);
    expect(res.body.score).toBe(1);
    expect(res.body.total).toBe(2);
    expect(res.body.percentage).toBe(50);
    expect(res.body.results[0].isCorrect).toBe(true);
    expect(res.body.results[1].isCorrect).toBe(false);
    expect(res.body.results[1].correctIndex).toBe(2);
    expect(res.body.results[1].explanation).toBe("Because C is right.");
  });
});
