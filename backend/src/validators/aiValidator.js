const mongoose = require("mongoose");

function validateAskPayload(body) {
  const { question, materialId } = body || {};
  if (typeof question !== "string" || !question.trim() || question.trim().length > 1000) {
    return "A question between 1 and 1000 characters is required.";
  }
  if (materialId !== undefined && materialId !== null && materialId !== "") {
    if (typeof materialId !== "string" || !mongoose.isValidObjectId(materialId)) {
      return "Invalid materialId.";
    }
  }
  return null;
}

function validateGenerateQuizPayload(body) {
  const { materialId, count, difficulty } = body || {};
  if (typeof materialId !== "string" || !mongoose.isValidObjectId(materialId)) {
    return "A valid materialId is required.";
  }
  if (count !== undefined) {
    const num = Number(count);
    if (!Number.isInteger(num) || num < 1 || num > 10) {
      return "Question count must be an integer between 1 and 10.";
    }
  }
  if (difficulty !== undefined && !["easy", "medium", "hard"].includes(difficulty)) {
    return "Difficulty must be easy, medium, or hard.";
  }
  return null;
}

module.exports = { validateAskPayload, validateGenerateQuizPayload };
