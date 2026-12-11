const jwt = require("jsonwebtoken");

const TEST_JWT_SECRET = "test-only-jwt-secret-key-do-not-use-in-prod";

function setupTestEnv() {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = TEST_JWT_SECRET;
  delete process.env.REDIS_URL;
  delete process.env.GEMINI_API_KEY;
  delete process.env.PINECONE_API_KEY;
}

function makeAuthHeader(user = { id: "507f1f77bcf86cd799439011", email: "student@example.com", name: "Test Student" }) {
  const token = jwt.sign(
    { sub: user.id, email: user.email, name: user.name },
    TEST_JWT_SECRET,
    { expiresIn: "1h" }
  );
  return `Bearer ${token}`;
}

module.exports = { setupTestEnv, makeAuthHeader };
