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

  if (error.statusCode) {
    return res.status(error.statusCode).json({ message: error.message });
  }

  const msg = error.message || "Unexpected server error.";

  if (/not configured|API key|unavailable/i.test(msg)) {
    return res.status(503).json({
      message: "AI or vector service is not configured or is temporarily unavailable.",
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

  if (process.env.NODE_ENV !== "test") {
    console.error(msg);
  }
  return res.status(500).json({ message: "Unexpected server error." });
}

module.exports = { notFoundHandler, errorHandler };
