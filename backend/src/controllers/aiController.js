const mongoose = require("mongoose");
const StudyMaterial = require("../models/StudyMaterial");
const Quiz = require("../models/Quiz");
const ChatMessage = require("../models/ChatMessage");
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

    if (mongoose.connection.readyState === 1) {
      await ChatMessage.insertMany([
        {
          userId: req.user.id,
          materialId: materialId || null,
          role: "user",
          text: question,
        },
        {
          userId: req.user.id,
          materialId: materialId || null,
          role: "assistant",
          text: result.answer,
          sources: result.sources || [],
          grounded: result.grounded !== false,
        },
      ]).catch(() => {});
    }

    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

async function getHistory(req, res, next) {
  try {
    const { materialId } = req.query;
    const filter = { userId: req.user.id };

    if (materialId) {
      if (!mongoose.isValidObjectId(materialId)) {
        return res.status(400).json({ message: "Invalid materialId." });
      }
      const material = await StudyMaterial.findById(materialId).select("userId").lean();
      if (!material) {
        return res.status(404).json({ message: "Study material not found." });
      }
      if (String(material.userId) !== String(req.user.id)) {
        return res.status(403).json({ message: "You do not have permission to view chat history for this material." });
      }
      filter.materialId = materialId;
    }

    const messages = await ChatMessage.find(filter)
      .sort({ createdAt: 1 })
      .limit(100)
      .lean();

    return res.json({ messages });
  } catch (error) {
    return next(error);
  }
}

async function clearHistory(req, res, next) {
  try {
    const { materialId } = req.query;
    const filter = { userId: req.user.id };

    if (materialId) {
      if (!mongoose.isValidObjectId(materialId)) {
        return res.status(400).json({ message: "Invalid materialId." });
      }
      filter.materialId = materialId;
    }

    await ChatMessage.deleteMany(filter);
    return res.json({ message: "Chat history cleared." });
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
    if (!material.content || !material.content.trim()) {
      return res.status(400).json({
        message: "Selected study material has no text content to generate a quiz from.",
      });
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

module.exports = { ask, getHistory, clearHistory, generateQuiz };
