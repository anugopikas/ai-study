const request = require("supertest");
const app = require("../src/app");

describe("API health", () => {
  test("reports the API is running", async () => {
    const response = await request(app).get("/health");
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
  });

  test("returns JSON 404 for unknown routes", async () => {
    const response = await request(app).get("/not-a-route");
    expect(response.status).toBe(404);
    expect(response.body.message).toMatch(/Route not found/);
  });
});
