const mongoose = require("mongoose");
const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");
const { validateQuizSubmit } = require("../validators/quizValidator");
const { invalidateUserCaches } = require("../services/cacheService");

function sanitizeQuizForStudent(quiz) {
  return {
    _id: quiz._id,
    title: quiz.title,
    materialId: quiz.materialId,
    difficulty: quiz.difficulty,
    createdAt: quiz.createdAt,
    questions: (quiz.questions || []).map(({ question, options }) => ({
      question,
      options,
    })),
  };
}

function buildDetailedResults(quiz, answers) {
  return quiz.questions.map((item, idx) => {
    const selectedIndex = answers[idx];
    const isCorrect = selectedIndex === item.answerIndex;
    return {
      question: item.question,
      options: item.options,
      selectedIndex,
      correctIndex: item.answerIndex,
      isCorrect,
      explanation: item.explanation || "",
    };
  });
}

async function list(req, res, next) {
  try {
    const quizzes = await Quiz.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean();
    return res.json({ quizzes: quizzes.map(sanitizeQuizForStudent) });
  } catch (error) {
    return next(error);
  }
}

async function getById(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid quiz ID." });
    }
    const quiz = await Quiz.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!quiz) {
      return res.status(404).json({ message: "Quiz not found." });
    }
    return res.json({ quiz: sanitizeQuizForStudent(quiz) });
  } catch (error) {
    return next(error);
  }
}

async function submit(req, res, next) {
  try {
    const { quizId, answers } = req.body || {};
    if (!mongoose.isValidObjectId(quizId)) {
      return res.status(400).json({ message: "A valid quizId is required." });
    }

    const quiz = await Quiz.findOne({ _id: quizId, userId: req.user.id }).lean();
    if (!quiz) {
      return res.status(404).json({ message: "Quiz not found." });
    }
    if (!Array.isArray(quiz.questions) || quiz.questions.length === 0) {
      return res.status(400).json({ message: "This quiz has no questions to grade." });
    }

    const validationError = validateQuizSubmit(req.body, quiz.questions.length);
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const results = buildDetailedResults(quiz, answers);
    const score = results.filter((r) => r.isCorrect).length;
    const total = quiz.questions.length;
    const percentage = Math.round((score / total) * 100);

    const attempt = await QuizAttempt.create({
      userId: req.user.id,
      quizId: quiz._id,
      answers,
      score,
      total,
      percentage,
    });

    await invalidateUserCaches(req.user.id);

    return res.status(201).json({
      attemptId: attempt._id,
      quizId: quiz._id,
      quizTitle: quiz.title,
      difficulty: quiz.difficulty,
      score,
      total,
      percentage,
      results,
    });
  } catch (error) {
    return next(error);
  }
}

async function history(req, res, next) {
  try {
    const attempts = await QuizAttempt.find({ userId: req.user.id })
      .populate("quizId", "title difficulty materialId")
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ attempts });
  } catch (error) {
    return next(error);
  }
}

async function getAttemptById(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.attemptId)) {
      return res.status(400).json({ message: "Invalid attempt ID." });
    }
    const attempt = await QuizAttempt.findOne({
      _id: req.params.attemptId,
      userId: req.user.id,
    }).lean();
    if (!attempt) {
      return res.status(404).json({ message: "Quiz attempt not found." });
    }

    const quiz = await Quiz.findOne({ _id: attempt.quizId, userId: req.user.id }).lean();
    if (!quiz) {
      return res.status(404).json({ message: "Associated quiz not found." });
    }

    return res.json({
      attemptId: attempt._id,
      quizId: quiz._id,
      quizTitle: quiz.title,
      difficulty: quiz.difficulty,
      score: attempt.score,
      total: attempt.total,
      percentage: attempt.percentage,
      results: buildDetailedResults(quiz, attempt.answers),
      createdAt: attempt.createdAt,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  sanitizeQuizForStudent,
  list,
  getById,
  submit,
  history,
  getAttemptById,
};
