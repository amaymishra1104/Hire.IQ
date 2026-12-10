const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");

process.env.NODE_ENV = "test";
process.env.CLERK_PUBLISHABLE_KEY = process.env.CLERK_PUBLISHABLE_KEY || "pk_test_Y2xlcmsuZXhhbXBsZS5jb20k";
process.env.CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY || "sk_test_dummy";

const { createApp } = require("../app");
const sessionService = require("../services/session");
const mentorService = require("../services/mentor");

async function startTestServer(options = {}) {
  const { app } = createApp(options);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = server.address().port;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

describe("API authentication and ownership authorization", () => {
  const cleanups = [];

  afterEach(async (t) => {
    t.mock.restoreAll();
    while (cleanups.length) {
      const fn = cleanups.pop();
      await fn();
    }
  });

  it("allows GET /health without authentication and returns 401 on protected routes without a token", async () => {
    const srv = await startTestServer();
    cleanups.push(srv.close);

    const healthRes = await fetch(`${srv.baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = await healthRes.json();
    assert.equal(healthJson.ok, true);

    const protectedRequests = [
      ["GET", "/interview/session/sess-1"],
      ["DELETE", "/interview/session/sess-1"],
      ["GET", "/interview/user/user_a"],
      ["POST", "/interview/stream-start", { role: "Backend Engineer" }],
      ["POST", "/interview/evaluate", { sessionId: "sess-1", answer: "test" }],
      ["POST", "/interview/stream-next", { sessionId: "sess-1" }],
      ["POST", "/interview/answer", { sessionId: "sess-1", answer: "test" }],
      ["GET", "/mentor/user_a"],
      ["POST", "/mentor/generate", { targetRole: "Backend Engineer" }],
      ["POST", "/coach/analyze/user_a", {}],
      ["POST", "/resume/parse", {}],
    ];

    for (const [method, path, body] of protectedRequests) {
      const res = await fetch(`${srv.baseUrl}${path}`, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      assert.equal(res.status, 401, `Expected 401 for ${method} ${path}, got ${res.status}`);
    }
  });

  it("returns 403 when accessing or modifying another user's session, history, or mentor profile", async (t) => {
    const testAuthMiddleware = (req, res, next) => {
      const uid = req.headers["x-test-user-id"];
      req.auth = { userId: uid || null };
      next();
    };

    const sessionsById = {
      "sess-a": { sessionId: "sess-a", clerkId: "user_a", role: "Frontend", currentQuestion: "Q1", currentDifficulty: "Medium", history: [], status: "active" },
      "sess-b": { sessionId: "sess-b", clerkId: "user_b", role: "Backend", currentQuestion: "Q2", currentDifficulty: "Medium", history: [], status: "active" },
    };

    t.mock.method(sessionService, "getSession", async (id) => sessionsById[id] || null);
    t.mock.method(sessionService, "deleteSession", async (id) => sessionsById[id] || null);
    t.mock.method(sessionService, "getSessionsByUser", async (uid) =>
      Object.values(sessionsById).filter((s) => s.clerkId === uid)
    );
    t.mock.method(mentorService, "getMentorProfile", async (uid) => ({
      stats: { sessionCount: 1, avgScore: 8, topWeaknesses: [], topStrengths: [], lowScoreMoments: [], roles: ["Frontend"] },
      latestRoadmap: null,
      sessions: Object.values(sessionsById).filter((s) => s.clerkId === uid),
    }));

    const srv = await startTestServer({ authMiddleware: testAuthMiddleware });
    cleanups.push(srv.close);

    const headersA = { "x-test-user-id": "user_a", "Content-Type": "application/json" };

    // Cross-user session access -> 403
    const getOther = await fetch(`${srv.baseUrl}/interview/session/sess-b`, { headers: headersA });
    assert.equal(getOther.status, 403);

    const delOther = await fetch(`${srv.baseUrl}/interview/session/sess-b`, { method: "DELETE", headers: headersA });
    assert.equal(delOther.status, 403);

    const answerOther = await fetch(`${srv.baseUrl}/interview/answer`, {
      method: "POST",
      headers: headersA,
      body: JSON.stringify({ sessionId: "sess-b", answer: "My answer" }),
    });
    assert.equal(answerOther.status, 403);

    const evalOther = await fetch(`${srv.baseUrl}/interview/evaluate`, {
      method: "POST",
      headers: headersA,
      body: JSON.stringify({ sessionId: "sess-b", answer: "My answer" }),
    });
    assert.equal(evalOther.status, 403);

    const nextOther = await fetch(`${srv.baseUrl}/interview/stream-next`, {
      method: "POST",
      headers: headersA,
      body: JSON.stringify({ sessionId: "sess-b", answer: "My answer" }),
    });
    assert.equal(nextOther.status, 403);

    // Cross-user history & mentor & coach -> 403
    const historyOther = await fetch(`${srv.baseUrl}/interview/user/user_b`, { headers: headersA });
    assert.equal(historyOther.status, 403);

    const mentorOther = await fetch(`${srv.baseUrl}/mentor/user_b`, { headers: headersA });
    assert.equal(mentorOther.status, 403);

    const coachOther = await fetch(`${srv.baseUrl}/coach/analyze/user_b`, {
      method: "POST",
      headers: headersA,
      body: JSON.stringify({}),
    });
    assert.equal(coachOther.status, 403);

    // Own session & history & mentor -> 200
    const getOwn = await fetch(`${srv.baseUrl}/interview/session/sess-a`, { headers: headersA });
    assert.equal(getOwn.status, 200);
    const ownSession = await getOwn.json();
    assert.equal(ownSession.sessionId, "sess-a");

    const historyOwn = await fetch(`${srv.baseUrl}/interview/user/user_a`, { headers: headersA });
    assert.equal(historyOwn.status, 200);
    const ownHistory = await historyOwn.json();
    assert.equal(ownHistory.length, 1);
    assert.equal(ownHistory[0].clerkId, "user_a");

    const mentorOwn = await fetch(`${srv.baseUrl}/mentor/user_a`, { headers: headersA });
    assert.equal(mentorOwn.status, 200);
  });

  it("ignores spoofed clerkId in request body and validates input lengths", async (t) => {
    const testAuthMiddleware = (req, res, next) => {
      req.auth = { userId: "user_verified" };
      next();
    };

    const createCalls = [];
    t.mock.method(sessionService, "createSession", async (role, clerkId) => {
      createCalls.push({ role, clerkId });
      return { sessionId: "sess-new", clerkId, role };
    });

    const srv = await startTestServer({ authMiddleware: testAuthMiddleware });
    cleanups.push(srv.close);

    // Oversized answer rejected with 400
    const tooLong = await fetch(`${srv.baseUrl}/interview/evaluate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: "sess-1", answer: "a".repeat(16000) }),
    });
    assert.equal(tooLong.status, 400);

    // Missing role rejected with 400
    const missingRole = await fetch(`${srv.baseUrl}/interview/stream-start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clerkId: "user_spoofed" }),
    });
    assert.equal(missingRole.status, 400);
    assert.equal(createCalls.length, 0);
  });
});
