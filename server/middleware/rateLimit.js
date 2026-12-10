const rateLimit = require("express-rate-limit");

function createLlmRateLimiter(options = {}) {
  return rateLimit({
    windowMs: options.windowMs || 15 * 60 * 1000,
    max: options.max || 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many AI requests. Please wait a moment and try again." },
    skip: () => process.env.NODE_ENV === "test" && !options.enforceInTest,
  });
}

module.exports = { createLlmRateLimiter };
