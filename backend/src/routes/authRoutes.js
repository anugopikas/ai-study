const express = require("express");
const authController = require("../controllers/authController");
const { authenticate } = require("../middleware/authMiddleware");
const { aiRateLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();

const authLimiter = aiRateLimiter({ windowSeconds: 60, maxRequests: 30, scope: "auth" });

router.post("/register", authLimiter, authController.register);
router.post("/login", authLimiter, authController.login);
router.post("/logout", authenticate, authController.logout);
router.get("/profile", authenticate, authController.profile);

module.exports = router;
