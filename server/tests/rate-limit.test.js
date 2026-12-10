const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");

process.env.NODE_ENV = "test";
process.env.CLERK_PUBLISHABLE_KEY = process.env.CLERK_PUBLISHABLE_KEY || "pk_test_Y2xlcmsuZXhhbXBsZS5jb20k";
process.env.CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY || "sk_test_dummy";

const express = require("express");
const { createApp } = require("../app");
const { createLlmRateLimiter } = require("../middleware/rateLimit");
const mentorService = require("../services/mentor");

describe("trust proxy and rate limiter X-Forwarded-For handling", () => {
  afterEach((t) => {
    t.mock.restoreAll();
    process.env.NODE_ENV = "test";
  });

  it("sets trust proxy to 1 in createApp and handles X-Forwarded-For without ERR_ERL_UNEXPECTED_X_FORWARDED_FOR", async (t) => {
    const errors = [];
    t.mock.method(console, "error", (...args) => errors.push(args.map(String).join(" ")));
    t.mock.method(mentorService, "getMentorProfile", async () => ({
      stats: { sessionCount: 0, avgScore: 0, topWeaknesses: [], topStrengths: [], lowScoreMoments: [], roles: [] },
      latestRoadmap: null,
      sessions: [],
    }));

    // Enable the route limiter in createApp by temporarily running outside test skip mode
    process.env.NODE_ENV = "development";
    const { app } = createApp({
      authMiddleware: (req, _res, next) => {
        req.auth = { userId: "user_proxy_test" };
        next();
      },
    });
    assert.equal(app.get("trust proxy"), 1);

    const server = await new Promise((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });

    try {
      const port = server.address().port;
      const res = await fetch(`http://127.0.0.1:${port}/mentor/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Forwarded-For": "203.0.113.10",
        },
        body: JSON.stringify({ targetRole: "Backend Engineer" }),
      });

      assert.equal(res.status, 400);
      assert.ok(res.headers.get("ratelimit-limit"));
      const hasErlError = errors.some((line) => line.includes("ERR_ERL_UNEXPECTED_X_FORWARDED_FOR"));
      assert.equal(hasErlError, false);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("createLlmRateLimiter with enforceInTest accepts X-Forwarded-For when trust proxy is 1", async (t) => {
    const errors = [];
    t.mock.method(console, "error", (...args) => errors.push(args.map(String).join(" ")));

    const app = express();
    app.set("trust proxy", 1);
    app.post("/limited", createLlmRateLimiter({ enforceInTest: true }), (_req, res) => {
      res.status(200).json({ ok: true });
    });

    const server = await new Promise((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });

    try {
      const port = server.address().port;
      const res = await fetch(`http://127.0.0.1:${port}/limited`, {
        method: "POST",
        headers: { "X-Forwarded-For": "198.51.100.42" },
      });

      assert.equal(res.status, 200);
      assert.ok(res.headers.get("ratelimit-limit"));
      const hasErlError = errors.some((line) => line.includes("ERR_ERL_UNEXPECTED_X_FORWARDED_FOR"));
      assert.equal(hasErlError, false);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
