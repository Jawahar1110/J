const rateLimit = require("express-rate-limit");

/**
 * General rate limiter for standard API routes
 * Allows up to 300 requests per 15 minutes per IP
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 429,
    message: "Too many requests from this IP, please try again in 15 minutes.",
  },
});

/**
 * Strict rate limiter for sensitive authentication endpoints (login, OTP, register)
 * Protects against brute-force attacks and OTP flooding
 * Allows up to 20 attempts per 15 minutes per IP
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 429,
    message: "Too many authentication attempts. Please try again after 15 minutes.",
  },
});

module.exports = { apiLimiter, authLimiter };
