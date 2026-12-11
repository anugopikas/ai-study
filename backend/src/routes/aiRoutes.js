const express = require("express");
const aiController = require("../controllers/aiController");
const { authenticate } = require("../middleware/authMiddleware");
const { aiRateLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();

router.use(authenticate);
router.get("/history", aiController.getHistory);
router.delete("/history", aiController.clearHistory);
router.post(
  "/ask",
  aiRateLimiter({ windowSeconds: 60, maxRequests: 20, scope: "ai-ask" }),
  aiController.ask
);
router.post(
  "/generate-quiz",
  aiRateLimiter({ windowSeconds: 60, maxRequests: 10, scope: "ai-quiz" }),
  aiController.generateQuiz
);

module.exports = router;
