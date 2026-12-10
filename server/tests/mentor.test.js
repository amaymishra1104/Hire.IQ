const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");

process.env.NODE_ENV = "test";
process.env.CLERK_PUBLISHABLE_KEY = process.env.CLERK_PUBLISHABLE_KEY || "pk_test_Y2xlcmsuZXhhbXBsZS5jb20k";
process.env.CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY || "sk_test_dummy";

const { llmClient } = require("../ai/llm");
const {
  generateCareerPlan,
  parseAndValidateCareerPlan,
  MENTOR_MAX_TOKENS,
} = require("../ai/mentor");
const { createApp } = require("../app");
const mentorService = require("../services/mentor");

const sampleStats = {
  sessionCount: 2,
  avgScore: 6.5,
  roles: ["Backend Engineer"],
  topWeaknesses: [{ text: "Caching", count: 2 }],
  topStrengths: [{ text: "SQL", count: 2 }],
  lowScoreMoments: [],
};

const validPlan = {
  weakness_analysis: {
    summary: "Needs stronger distributed caching fundamentals.",
    patterns: [{ theme: "Caching", frequency: "high", impact: "Latency", root_cause: "No TTL strategy" }],
    priority_areas: ["Redis caching", "Cache invalidation"],
  },
  learning_roadmap: [
    { week: 1, focus: "Caching basics", topics: ["TTL"], resources: ["Redis docs"], goals: ["Build cache"] },
    { week: 2, focus: "Eviction", topics: ["LRU"], resources: ["DDIA"], goals: ["Benchmark"] },
    { week: 3, focus: "Consistency", topics: ["Write-through"], resources: ["Blog"], goals: ["Design doc"] },
    { week: 4, focus: "Mock rounds", topics: ["System design"], resources: ["Notes"], goals: ["2 mocks"] },
    { week: 5, focus: "Extra week", topics: ["Should be trimmed"], resources: [], goals: [] },
  ],
  recommended_projects: [
    { title: "P1", description: "D1", skills_addressed: ["Redis"], difficulty: "intermediate", estimated_weeks: 2 },
    { title: "P2", description: "D2", skills_addressed: ["SQL"], difficulty: "intermediate", estimated_weeks: 2 },
    { title: "P3", description: "D3", skills_addressed: ["API"], difficulty: "advanced", estimated_weeks: 3 },
    { title: "P4", description: "Extra project trimmed", skills_addressed: [], difficulty: "beginner", estimated_weeks: 1 },
  ],
};

describe("mentor career plan generation", () => {
  afterEach((t) => {
    t.mock.restoreAll();
  });

  it("parses fenced JSON and trims extra weeks/projects beyond 4 and 3", async (t) => {
    let capturedOpts;
    t.mock.method(llmClient, "generate", async (_prompt, opts) => {
      capturedOpts = opts;
      return "```json\n" + JSON.stringify(validPlan, null, 2) + "\n```";
    });

    const plan = await generateCareerPlan(sampleStats, "Backend Engineer");
    assert.equal(capturedOpts.jsonMode, true);
    assert.equal(capturedOpts.maxTokens, MENTOR_MAX_TOKENS);
    assert.equal(plan.weakness_analysis.summary, validPlan.weakness_analysis.summary);
    assert.equal(plan.learning_roadmap.length, 4);
    assert.equal(plan.recommended_projects.length, 3);
  });

  it("parses JSON surrounded by extra commentary text", async (t) => {
    const fewerItemsPlan = {
      ...validPlan,
      learning_roadmap: validPlan.learning_roadmap.slice(0, 2),
      recommended_projects: validPlan.recommended_projects.slice(0, 1),
    };

    t.mock.method(llmClient, "generate", async () => {
      return `Sure! Here is the career plan you requested:\n${JSON.stringify(fewerItemsPlan)}\nHope this helps!`;
    });

    const plan = await generateCareerPlan(sampleStats, "Backend Engineer");
    assert.equal(plan.learning_roadmap.length, 2);
    assert.equal(plan.recommended_projects.length, 1);
  });

  it("retries up to 2 more times on malformed JSON without sleeping and throws after exhaustion", async (t) => {
    let calls = 0;
    let sleepCalls = 0;

    t.mock.method(llmClient, "generate", async () => {
      calls += 1;
      return "{ not valid json at all";
    });
    t.mock.method(console, "error", () => {});

    await assert.rejects(
      () =>
        generateCareerPlan(sampleStats, "Backend Engineer", {
          sleep: async () => {
            sleepCalls += 1;
          },
        }),
      /Failed to generate career plan/
    );

    assert.equal(calls, 3);
    assert.equal(sleepCalls, 0);
  });

  it("succeeds after one retry when the first LLM response is malformed JSON", async (t) => {
    let calls = 0;
    t.mock.method(llmClient, "generate", async () => {
      calls += 1;
      if (calls === 1) return "broken output without closing brace {";
      return JSON.stringify(validPlan);
    });
    t.mock.method(console, "error", () => {});

    const plan = await generateCareerPlan(sampleStats, "Backend Engineer");
    assert.equal(calls, 2);
    assert.equal(plan.weakness_analysis.summary, validPlan.weakness_analysis.summary);
    assert.equal(plan.learning_roadmap.length, 4);
    assert.equal(plan.recommended_projects.length, 3);
  });

  it("validates required schema fields in parseAndValidateCareerPlan", () => {
    assert.throws(
      () =>
        parseAndValidateCareerPlan(
          JSON.stringify({
            weakness_analysis: { summary: 123, patterns: [] },
            learning_roadmap: [],
            recommended_projects: [],
          })
        ),
      /summary must be a string/
    );
    assert.throws(
      () =>
        parseAndValidateCareerPlan(
          JSON.stringify({
            weakness_analysis: { summary: "ok", patterns: "not-array" },
            learning_roadmap: [],
            recommended_projects: [],
          })
        ),
      /patterns must be an array/
    );
  });

  it("llmClient.generate passes response_format in jsonMode and retries once without it if rejected", async () => {
    const seenParams = [];
    const fakeGroq = {
      chat: {
        completions: {
          create: async (params) => {
            seenParams.push(params);
            if (params.response_format) {
              const err = new Error("response_format json_object is not supported");
              err.status = 400;
              throw err;
            }
            return { choices: [{ message: { content: "{\"ok\":true}" } }] };
          },
        },
      },
    };

    const out = await llmClient.generate("Return JSON", {
      client: fakeGroq,
      model: "openai/gpt-oss-20b",
      jsonMode: true,
      maxTokens: 2500,
    });

    assert.equal(out, "{\"ok\":true}");
    assert.equal(seenParams.length, 2);
    assert.deepEqual(seenParams[0].response_format, { type: "json_object" });
    assert.equal(seenParams[0].max_tokens, 2500);
    assert.equal("response_format" in seenParams[1], false);
  });

  it("POST /mentor/generate returns 502 with user-facing message on AI failure", async (t) => {
    const testAuthMiddleware = (req, _res, next) => {
      req.auth = { userId: "user_a" };
      next();
    };

    t.mock.method(mentorService, "getMentorProfile", async () => ({
      stats: sampleStats,
      latestRoadmap: null,
      sessions: [],
    }));
    t.mock.method(llmClient, "generate", async () => {
      const err = new Error("Upstream Groq internal stack trace secret");
      err.status = 500;
      throw err;
    });
    t.mock.method(console, "error", () => {});

    const { app } = createApp({ authMiddleware: testAuthMiddleware });
    const server = await new Promise((resolve) => {
      const s = app.listen(0, () => resolve(s));
    });

    try {
      const port = server.address().port;
      const res = await fetch(`http://127.0.0.1:${port}/mentor/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetRole: "Backend Engineer" }),
      });
      assert.equal(res.status, 502);
      const json = await res.json();
      assert.equal(json.error, "The AI could not generate a plan right now. Please try again.");
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
