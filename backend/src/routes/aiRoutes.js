const express = require("express");
const aiController = require("../controllers/aiController");
const { authenticate } = require("../middleware/authMiddleware");
const { aiRateLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();

router.use(authenticate);
router.post("/ask", aiRateLimiter({ windowSeconds: 60, maxRequests: 20 }), aiController.ask);
router.post("/generate-quiz", aiRateLimiter({ windowSeconds: 60, maxRequests: 10 }), aiController.generateQuiz);

module.exports = router;
