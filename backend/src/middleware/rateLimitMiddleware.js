const { incrementRateLimit } = require("../config/redis");

function aiRateLimiter({ windowSeconds = 60, maxRequests = 20 } = {}) {
  return async (req, res, next) => {
    try {
      const identifier = req.user?.id || req.ip || "anonymous";
      const key = `ratelimit:ai:${identifier}`;
      const currentCount = await incrementRateLimit(key, windowSeconds);

      if (currentCount !== null && currentCount > maxRequests) {
        return res.status(429).json({
          message: "AI request limit reached. Please wait a minute before trying again.",
        });
      }
      return next();
    } catch {
      return next();
    }
  };
}

module.exports = { aiRateLimiter };
