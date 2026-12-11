const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 4,
        message: "Each question must have exactly 4 options.",
      },
    },
    answerIndex: { type: Number, required: true, min: 0, max: 3 },
    explanation: { type: String, default: "" },
  },
  { _id: false }
);

const quizSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    materialId: { type: mongoose.Schema.Types.ObjectId, ref: "StudyMaterial", required: true },
    title: { type: String, required: true, trim: true },
    difficulty: { type: String, enum: ["easy", "medium", "hard"], default: "medium" },
    questions: { type: [questionSchema], required: true },
  },
  { timestamps: true }
);

quizSchema.index({ userId: 1, createdAt: -1 });
quizSchema.index({ userId: 1, materialId: 1 });

module.exports = mongoose.model("Quiz", quizSchema);
