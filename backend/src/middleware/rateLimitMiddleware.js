const { incrementRateLimit } = require("../config/redis");

function aiRateLimiter({ windowSeconds = 60, maxRequests = 20, scope = "general" } = {}) {
  return async (req, res, next) => {
    try {
      const identifier = req.user?.id || req.ip || "anonymous";
      const key = `ratelimit:${scope}:${identifier}`;
      const currentCount = await incrementRateLimit(key, windowSeconds);

      if (currentCount !== null) {
        res.setHeader("X-RateLimit-Limit", String(maxRequests));
        res.setHeader("X-RateLimit-Remaining", String(Math.max(0, maxRequests - currentCount)));
        if (currentCount > maxRequests) {
          return res.status(429).json({
            message: "Rate limit reached. Please wait a minute before trying again.",
          });
        }
      }
      return next();
    } catch {
      return next();
    }
  };
}

module.exports = { aiRateLimiter };
