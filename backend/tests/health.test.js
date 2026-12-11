const request = require("supertest");
const app = require("../src/app");
const { errorHandler } = require("../src/middleware/errorMiddleware");

describe("API health and error handling", () => {
  test("reports the API is running", async () => {
    const response = await request(app).get("/health");
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
  });

  test("reports 503 readiness when database is disconnected", async () => {
    const response = await request(app).get("/health/ready");
    expect(response.status).toBe(503);
    expect(response.body.status).toBe("not_ready");
    expect(response.body.database).toBe("disconnected");
  });

  test("returns JSON 404 for unknown routes", async () => {
    const response = await request(app).get("/not-a-route");
    expect(response.status).toBe(404);
    expect(response.body.message).toMatch(/Route not found/);
  });

  test("returns 400 for malformed JSON payloads instead of 500", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email": "broken');
    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/invalid json/i);
  });

  test("maps MongoDB connectivity errors to 503", () => {
    const dbErr = new Error("Server selection timed out");
    dbErr.name = "MongooseServerSelectionError";
    const json = jest.fn();
    const status = jest.fn(() => ({ json }));

    errorHandler(dbErr, {}, { status }, jest.fn());
    expect(status).toHaveBeenCalledWith(503);
    expect(json).toHaveBeenCalledWith({
      message: expect.stringMatching(/Database is temporarily unavailable/i),
    });
  });
});
