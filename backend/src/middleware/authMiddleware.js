const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { cacheGet } = require("../config/redis");

function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  throw new Error("JWT_SECRET is not configured.");
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

async function authenticate(req, res, next) {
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
    if (!decoded?.sub || !mongoose.isValidObjectId(decoded.sub)) {
      return res.status(401).json({ message: "Invalid or expired authentication token." });
    }

    const revoked = await cacheGet(`blacklist:token:${hashToken(token)}`);
    if (revoked) {
      return res.status(401).json({ message: "Session has been logged out. Please sign in again." });
    }

    req.user = { id: String(decoded.sub), email: decoded.email, name: decoded.name };
    req.authToken = token;
    req.authExp = decoded.exp;
    return next();
  } catch (error) {
    if (error.message === "JWT_SECRET is not configured.") {
      return next(error);
    }
    return res.status(401).json({ message: "Invalid or expired authentication token." });
  }
}

module.exports = { authenticate, getJwtSecret, hashToken };
