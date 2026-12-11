const multer = require("multer");
const path = require("path");

const ALLOWED_EXTENSIONS = new Set([".pdf", ".txt", ".md"]);
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/x-pdf",
  "text/plain",
  "text/markdown",
  "text/x-markdown",
  "application/octet-stream",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const mime = (file.mimetype || "").toLowerCase();
    const validMime = ALLOWED_MIME_TYPES.has(mime) || (ext === ".md" && mime === "");
    if (!ALLOWED_EXTENSIONS.has(ext) || !validMime) {
      const err = new Error("Unsupported file type. Only PDF, TXT, and MD files are allowed.");
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

module.exports = { upload };
