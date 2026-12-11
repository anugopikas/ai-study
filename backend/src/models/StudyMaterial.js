const mongoose = require("mongoose");

const studyMaterialSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    subject: { type: String, default: "General", trim: true, maxlength: 60 },
    fileName: { type: String, default: "" },
    fileType: { type: String, enum: ["pdf", "txt", "md", "note"], default: "note" },
    content: { type: String, required: true, trim: true, maxlength: 500000 },
    preview: { type: String, default: "", maxlength: 300 },
    pageCount: { type: Number, default: 1 },
    chunkCount: { type: Number, default: 1 },
    vectorIndexed: { type: Boolean, default: false },
    vectorIds: { type: [String], default: [] },
  },
  { timestamps: true }
);

studyMaterialSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("StudyMaterial", studyMaterialSchema);
