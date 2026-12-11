const mongoose = require("mongoose");

const sourceSchema = new mongoose.Schema(
  {
    materialId: { type: String, default: "" },
    title: { type: String, default: "Study Material" },
    pageNumber: { type: Number, default: 1 },
    chunkIndex: { type: Number, default: 0 },
    score: { type: Number, default: 0 },
    excerpt: { type: String, default: "" },
  },
  { _id: false }
);

const chatMessageSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    materialId: { type: mongoose.Schema.Types.ObjectId, ref: "StudyMaterial", default: null },
    role: { type: String, enum: ["user", "assistant"], required: true },
    text: { type: String, required: true, trim: true, maxlength: 20000 },
    sources: { type: [sourceSchema], default: [] },
    grounded: { type: Boolean, default: true },
  },
  { timestamps: true }
);

chatMessageSchema.index({ userId: 1, createdAt: 1 });
chatMessageSchema.index({ userId: 1, materialId: 1, createdAt: 1 });

module.exports = mongoose.model("ChatMessage", chatMessageSchema);
