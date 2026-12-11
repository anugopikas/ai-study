const mongoose = require("mongoose");

function validateQuizSubmit(body, expectedLength) {
  const { quizId, answers } = body || {};
  if (!mongoose.isValidObjectId(quizId)) {
    return "A valid quizId is required.";
  }
  if (!Array.isArray(answers) || answers.length !== expectedLength) {
    return `Provide exactly ${expectedLength} answers.`;
  }
  if (answers.some((ans) => !Number.isInteger(ans) || ans < 0 || ans > 3)) {
    return "Each answer must be an option index between 0 and 3.";
  }
  return null;
}

module.exports = { validateQuizSubmit };
