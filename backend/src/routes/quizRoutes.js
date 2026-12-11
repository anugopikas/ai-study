const express = require("express");
const quizController = require("../controllers/quizController");
const { authenticate } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticate);
router.get("/history", quizController.history);
router.get("/attempts/:attemptId", quizController.getAttemptById);
router.post("/submit", quizController.submit);
router.get("/", quizController.list);
router.get("/:id", quizController.getById);

module.exports = router;
