const StudyMaterial = require("../models/StudyMaterial");
const Quiz = require("../models/Quiz");
const { validateAskPayload, validateGenerateQuizPayload } = require("../validators/aiValidator");
const { askWithRag } = require("../services/ragService");
const { generateQuizQuestions } = require("../services/geminiService");
const { sanitizeQuizForStudent } = require("./quizController");
const { invalidateUserCaches } = require("../services/cacheService");

async function ask(req, res, next) {
  try {
    const validationError = validateAskPayload(req.body);
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const question = req.body.question.trim();
    const materialId = req.body.materialId || undefined;

    if (materialId) {
      const material = await StudyMaterial.findById(materialId).select("userId").lean();
      if (!material) {
        return res.status(404).json({ message: "Study material not found." });
      }
      if (String(material.userId) !== String(req.user.id)) {
        return res.status(403).json({ message: "You do not have permission to query this study material." });
      }
    }

    const result = await askWithRag({
      userId: req.user.id,
      materialId,
      question,
    });

    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

async function generateQuiz(req, res, next) {
  try {
    const validationError = validateGenerateQuizPayload(req.body);
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const { materialId } = req.body;
    const count = Math.min(Math.max(Number(req.body.count) || 5, 1), 10);
    const difficulty = req.body.difficulty || "medium";

    const material = await StudyMaterial.findById(materialId).lean();
    if (!material) {
      return res.status(404).json({ message: "Study material not found." });
    }
    if (String(material.userId) !== String(req.user.id)) {
      return res.status(403).json({ message: "You do not have permission to generate a quiz from this material." });
    }

    const questions = await generateQuizQuestions({
      title: material.title,
      content: material.content,
      count,
      difficulty,
    });

    const quiz = await Quiz.create({
      userId: req.user.id,
      materialId: material._id,
      title: `${material.title} (${difficulty}) Quiz`,
      difficulty,
      questions,
    });

    await invalidateUserCaches(req.user.id);

    return res.status(201).json({
      quiz: sanitizeQuizForStudent(quiz),
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { ask, generateQuiz };
