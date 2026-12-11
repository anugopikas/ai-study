require("dotenv").config({ quiet: true });
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const mongoose = require("mongoose");
const { pingRedis } = require("./config/redis");
const authRoutes = require("./routes/authRoutes");
const materialRoutes = require("./routes/materialRoutes");
const aiRoutes = require("./routes/aiRoutes");
const quizRoutes = require("./routes/quizRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const { notFoundHandler, errorHandler } = require("./middleware/errorMiddleware");

const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");

const allowedOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(",")
      .map((s) => s.trim().replace(/\/+$/, ""))
      .filter(Boolean)
  : ["http://localhost:3000", "http://127.0.0.1:3000"];

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, "");
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

app.get("/", (_req, res) => {
  res.json({ name: "AI Study Assistant API", status: "ok" });
});

app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    redisConfigured: Boolean(process.env.REDIS_URL),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    pineconeConfigured: Boolean(process.env.PINECONE_API_KEY && process.env.PINECONE_INDEX),
  });
});

app.get("/health/ready", async (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  const redisConfigured = Boolean(process.env.REDIS_URL);
  const redisReady = redisConfigured ? await pingRedis() : null;

  if (!dbReady) {
    return res.status(503).json({
      status: "not_ready",
      database: "disconnected",
      redis: redisConfigured ? (redisReady ? "connected" : "unavailable") : "not_configured",
    });
  }

  return res.json({
    status: "ready",
    database: "connected",
    redis: redisConfigured ? (redisReady ? "connected" : "unavailable") : "not_configured",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/materials", materialRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/quizzes", quizRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
