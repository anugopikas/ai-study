function validateMaterialUpload(req) {
  const { title, subject, content } = req.body || {};
  if (!req.file && (typeof content !== "string" || !content.trim())) {
    return "Upload a PDF/TXT/MD file or provide study note content.";
  }
  if (title !== undefined && (typeof title !== "string" || title.trim().length > 120)) {
    return "Title must be at most 120 characters.";
  }
  if (subject !== undefined && (typeof subject !== "string" || subject.trim().length > 60)) {
    return "Subject must be at most 60 characters.";
  }
  if (!req.file && typeof content === "string" && content.trim().length > 50000) {
    return "Note content must be at most 50,000 characters.";
  }
  return null;
}

function validateMaterialUpdate(body) {
  const { title, subject, content } = body || {};
  const hasAny = title !== undefined || subject !== undefined || content !== undefined;
  if (!hasAny) {
    return "Provide at least one field to update (title, subject, or content).";
  }
  if (title !== undefined) {
    if (typeof title !== "string" || !title.trim() || title.trim().length > 120) {
      return "Title must be between 1 and 120 characters.";
    }
  }
  if (subject !== undefined) {
    if (typeof subject !== "string" || subject.trim().length > 60) {
      return "Subject must be at most 60 characters.";
    }
  }
  if (content !== undefined) {
    if (typeof content !== "string" || !content.trim() || content.trim().length > 500000) {
      return "Content must be between 1 and 500,000 characters.";
    }
  }
  return null;
}

module.exports = { validateMaterialUpload, validateMaterialUpdate };
