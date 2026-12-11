const request = require("supertest");
const bcrypt = require("bcryptjs");
const { setupTestEnv, makeAuthHeader } = require("./testHelpers");

setupTestEnv();

jest.mock("../src/models/User");
const User = require("../src/models/User");
const app = require("../src/app");

describe("Authentication API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("registers a new student successfully", async () => {
    User.findOne.mockReturnValue({ lean: jest.fn().mockResolvedValue(null) });
    User.create.mockResolvedValue({
      _id: "507f1f77bcf86cd799439011",
      name: "Ananya",
      email: "ananya@example.com",
      createdAt: new Date("2026-01-01T00:00:00Z"),
    });

    const res = await request(app).post("/api/auth/register").send({
      name: "Ananya",
      email: "ananya@example.com",
      password: "password123",
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe("ananya@example.com");
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  test("rejects invalid registration input", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "A",
      email: "not-an-email",
      password: "123",
    });
    expect(res.status).toBe(400);
    expect(res.body.message).toBeTruthy();
  });

  test("rejects duplicate email registration", async () => {
    User.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue({ _id: "507f1f77bcf86cd799439011", email: "ananya@example.com" }),
    });

    const res = await request(app).post("/api/auth/register").send({
      name: "Ananya",
      email: "ananya@example.com",
      password: "password123",
    });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already exists/i);
  });

  test("logs in with valid credentials and rejects invalid credentials", async () => {
    const hash = await bcrypt.hash("correctpass", 10);
    User.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        _id: "507f1f77bcf86cd799439011",
        name: "Ananya",
        email: "ananya@example.com",
        passwordHash: hash,
      }),
    });

    const badRes = await request(app).post("/api/auth/login").send({
      email: "ananya@example.com",
      password: "wrongpassword",
    });
    expect(badRes.status).toBe(401);
    expect(badRes.body.message).toMatch(/invalid email or password/i);

    const okRes = await request(app).post("/api/auth/login").send({
      email: "ananya@example.com",
      password: "correctpass",
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.token).toBeTruthy();
    expect(okRes.body.user.email).toBe("ananya@example.com");
  });

  test("blocks unauthorized access to protected profile route and allows logout", async () => {
    const noTokenRes = await request(app).get("/api/auth/profile");
    expect(noTokenRes.status).toBe(401);

    const badTokenRes = await request(app)
      .get("/api/auth/profile")
      .set("Authorization", "Bearer invalid.jwt.token");
    expect(badTokenRes.status).toBe(401);

    User.findById.mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        _id: "507f1f77bcf86cd799439011",
        name: "Ananya",
        email: "ananya@example.com",
      }),
    });
    const okRes = await request(app)
      .get("/api/auth/profile")
      .set("Authorization", makeAuthHeader());
    expect(okRes.status).toBe(200);
    expect(okRes.body.user.email).toBe("ananya@example.com");

    const logoutRes = await request(app)
      .post("/api/auth/logout")
      .set("Authorization", makeAuthHeader());
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.message).toMatch(/logged out/i);
  });
});
