const jwt = require("jsonwebtoken");

function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  throw new Error("JWT_SECRET is not configured.");
}

function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Authentication required. Missing Bearer token." });
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ message: "Authentication required. Empty token." });
    }
    const decoded = jwt.verify(token, getJwtSecret());
    req.user = { id: decoded.sub, email: decoded.email, name: decoded.name };
    return next();
  } catch (error) {
    if (error.message === "JWT_SECRET is not configured.") {
      return next(error);
    }
    return res.status(401).json({ message: "Invalid or expired authentication token." });
  }
}

module.exports = { authenticate, getJwtSecret };
