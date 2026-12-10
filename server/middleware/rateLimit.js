const rateLimit = require("express-rate-limit");

// app.set("trust proxy", 1) is configured in app.js for Render's single reverse
// proxy so express-rate-limit safely reads client IPs from X-Forwarded-For.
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
