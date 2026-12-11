function notFoundHandler(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.path}` });
}

function errorHandler(error, _req, res, _next) {
  if (error.name === "MulterError") {
    const msg =
      error.code === "LIMIT_FILE_SIZE"
        ? "File is too large. Maximum allowed size is 5 MB."
        : error.message;
    return res.status(400).json({ message: msg });
  }

  if (error.type === "entity.parse.failed" || (error instanceof SyntaxError && error.status === 400)) {
    return res.status(400).json({ message: "Invalid JSON payload." });
  }

  if (error.type === "entity.too.large" || error.status === 413) {
    return res.status(413).json({ message: "Request payload is too large." });
  }

  if (error.code === 11000) {
    return res.status(409).json({ message: "A record with this value already exists." });
  }

  if (error.name === "ValidationError") {
    const firstMsg = Object.values(error.errors || {})[0]?.message || error.message;
    return res.status(400).json({ message: firstMsg || "Validation failed." });
  }

  if (error.name === "CastError") {
    return res.status(400).json({ message: "Invalid identifier format." });
  }

  const msg = error.message || "Unexpected server error.";

  if (/multipart|boundary/i.test(msg)) {
    return res.status(400).json({ message: "Invalid multipart form upload." });
  }

  if (
    error.name === "MongooseServerSelectionError" ||
    error.name === "MongoNetworkError" ||
    error.name === "MongoTimeoutError" ||
    /buffering timed out|topology is closed/i.test(msg)
  ) {
    return res.status(503).json({
      message: "Database is temporarily unavailable. Check MongoDB connection settings.",
    });
  }

  const explicitStatus = error.statusCode || error.status;
  if (explicitStatus && explicitStatus >= 400 && explicitStatus < 600) {
    return res.status(explicitStatus).json({ message: error.message });
  }

  if (/JWT_SECRET/i.test(msg)) {
    if (process.env.NODE_ENV !== "test") {
      console.error("Auth configuration error:", msg);
    }
    return res.status(500).json({ message: "Authentication service is misconfigured." });
  }

  if (/timed out|timeout|ETIMEDOUT|ESOCKETTIMEDOUT/i.test(msg)) {
    return res.status(504).json({
      message: "External AI or vector service timed out. Please try again.",
    });
  }

  if (/rate limit|quota|429|RESOURCE_EXHAUSTED/i.test(msg)) {
    return res.status(429).json({
      message: "AI service rate limit reached. Please try again shortly.",
    });
  }

  if (/invalid AI response|malformed/i.test(msg)) {
    return res.status(502).json({
      message: "AI returned an unexpected response. Please try again.",
    });
  }

  if (
    /not configured|API key|unavailable|Pinecone|Gemini|PERMISSION_DENIED|UNAUTHENTICATED|ECONNREFUSED|ENOTFOUND|fetch failed/i.test(
      msg
    )
  ) {
    return res.status(503).json({
      message: "AI or vector service is not configured or is temporarily unavailable.",
    });
  }

  if (process.env.NODE_ENV !== "test") {
    console.error("Unhandled server error:", error.name || "Error", msg);
  }
  return res.status(500).json({ message: "Unexpected server error." });
}

module.exports = { notFoundHandler, errorHandler };
