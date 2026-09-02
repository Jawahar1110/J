const jwt = require("jsonwebtoken");
const User = require("../models/User");

const JWT_SECRET = process.env.JWT_SECRET || "smart_solar_default_jwt_secret_2026_super_secure";

function auth(required = true) {
  return async function authMiddleware(req, res, next) {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) {
      if (!required) {
        req.user = null;
        return next();
      }
      return res.status(401).json({ message: "Authentication required." });
    }
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      const user = await User.findById(payload.sub).select("-passwordHash");
      if (!user) return res.status(401).json({ message: "Invalid user." });
      req.user = user;
      return next();
    } catch {
      return res.status(401).json({ message: "Invalid or expired token." });
    }
  };
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: "Authentication required." });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Insufficient permissions." });
    }
    return next();
  };
}

module.exports = { auth, requireRole };
