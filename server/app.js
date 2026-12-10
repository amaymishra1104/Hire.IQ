const express = require("express");
const cors = require("cors");
const { clerkMiddleware } = require("@clerk/express");
const { requireApiAuth } = require("./middleware/auth");

const interviewRoutes = require("./routes/interview");
const mentorRoutes = require("./routes/mentor");
const resumeRoutes = require("./routes/resume");
const coachRoutes = require("./routes/coach");

function getAllowedOrigins() {
  const raw = process.env.CLIENT_ORIGIN || "";
  const configured = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (configured.length > 0) return configured;
  if (process.env.NODE_ENV !== "production") return ["http://localhost:3000"];
  return [];
}

function createApp(options = {}) {
  const app = express();
  app.set("trust proxy", 1);
  const allowedOrigins = getAllowedOrigins();

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow non-browser requests (health checks, server-to-server, curl)
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ extended: true, limit: "100kb" }));

  // Open health endpoints
  app.get("/health", (req, res) => {
    res.status(200).json({
      ok: true,
      status: "ok",
      environment: process.env.NODE_ENV || "development",
    });
  });

  app.get("/", (req, res) => {
    res.status(200).json({
      success: true,
      message: "Hire.IQ API is running",
      environment: process.env.NODE_ENV || "development",
    });
  });

  // Protect all non-health API routes with Clerk auth
  app.use(options.authMiddleware || clerkMiddleware());
  app.use(requireApiAuth);

  // API routes
  app.use("/interview", interviewRoutes);
  app.use("/mentor", mentorRoutes);
  app.use("/resume", resumeRoutes);
  app.use("/coach", coachRoutes);

  // Error handler for payload size / malformed JSON / upload errors
  app.use((err, req, res, next) => {
    if (err?.type === "entity.too.large") {
      return res.status(413).json({ error: "Request body too large." });
    }
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
      return res.status(400).json({ error: "Invalid JSON payload." });
    }
    if (err) {
      return res.status(err.status || 400).json({ error: err.message || "Bad request" });
    }
    return next();
  });

  return { app, allowedOrigins };
}

module.exports = { createApp, getAllowedOrigins };
