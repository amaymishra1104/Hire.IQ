const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const {
  evaluateAnswer,
  parseAndValidateEvaluation,
  clampScore,
} = require("../ai/evaluate");
const { aggregateUserData } = require("../services/mentor");

const validPayload = {
  score: 8,
  correctness: "Accurate explanation of event loop phases.",
  clarity: "Well structured and concise.",
  confidence: "Confident delivery with concrete examples.",
  suggestions: "Mention microtask starvation risks.",
  ideal_answer: "Explain call stack, microtask queue, and macrotask phases.",
  detected_strengths: ["Event loop phases"],
  detected_weaknesses: ["Microtask edge cases"],
  suggested_next_difficulty: "Hard",
};

describe("evaluateAnswer & parseAndValidateEvaluation", () => {
  it("clamps scores above 10 down to 10 and below 0 up to 0", () => {
    assert.equal(clampScore(15), 10);
    assert.equal(clampScore(-4), 0);
    assert.equal(clampScore(7.5), 7.5);

    const high = parseAndValidateEvaluation(JSON.stringify({ ...validPayload, score: 19 }));
    assert.equal(high.score, 10);
    assert.equal(high.unavailable, false);

    const low = parseAndValidateEvaluation(JSON.stringify({ ...validPayload, score: -3 }));
    assert.equal(low.score, 0);
    assert.equal(low.unavailable, false);
  });

  it("extracts valid JSON wrapped in extra text and normalizes difficulty case", () => {
    const wrapped = `Here is the evaluation:\n${JSON.stringify({
      ...validPayload,
      suggested_next_difficulty: "hard",
    })}\nThanks!`;
    const parsed = parseAndValidateEvaluation(wrapped, "Medium", false);
    assert.equal(parsed.score, 8);
    assert.equal(parsed.suggested_next_difficulty, "Hard");
    assert.deepEqual(parsed.detected_strengths, ["Event loop phases"]);
  });

  it("rejects non-numeric scores or missing required fields", () => {
    assert.throws(
      () => parseAndValidateEvaluation(JSON.stringify({ ...validPayload, score: "eight" })),
      /finite number/
    );
    assert.throws(
      () => parseAndValidateEvaluation(JSON.stringify({ ...validPayload, ideal_answer: "   " })),
      /ideal_answer/
    );
    assert.throws(
      () => parseAndValidateEvaluation(JSON.stringify({ ...validPayload, suggested_next_difficulty: "Expert" })),
      /suggested_next_difficulty/
    );
  });

  it("retries once on JSON parse failure and returns validated score on second try", async () => {
    let attempts = 0;
    const result = await evaluateAnswer("Explain closures", "A closure captures scope.", "Medium", false, "English", {
      generate: async () => {
        attempts += 1;
        if (attempts === 1) return "not valid json";
        return JSON.stringify(validPayload);
      },
      sleep: async () => {},
    });

    assert.equal(attempts, 2);
    assert.equal(result.unavailable, false);
    assert.equal(result.score, 8);
  });

  it("returns evaluation unavailable after retry fails, even for short answers", async () => {
    let attempts = 0;
    const result = await evaluateAnswer("Explain closures", "idk", "Hard", true, "English", {
      generate: async () => {
        attempts += 1;
        return "{ malformed json";
      },
      sleep: async () => {},
    });

    assert.equal(attempts, 2);
    assert.equal(result.unavailable, true);
    assert.equal(result.score, null);
    assert.equal(result.suggested_next_difficulty, "Hard");
    assert.equal(result.time_complexity, "N/A");
    assert.equal(result.space_complexity, "N/A");
  });

  it("excludes unavailable evaluations from mentor score averages", () => {
    const sessions = [
      {
        role: "Backend Engineer",
        globalStrengths: ["SQL"],
        globalWeaknesses: ["Caching"],
        history: [
          {
            question: "Q1",
            difficulty: "Medium",
            evaluation: { unavailable: false, score: 8, suggestions: "Good" },
          },
          {
            question: "Q2",
            difficulty: "Medium",
            evaluation: { unavailable: true, score: null, suggestions: "Unavailable" },
          },
          {
            question: "Q3",
            difficulty: "Medium",
            evaluation: { unavailable: false, score: 6, suggestions: "Add metrics" },
          },
        ],
      },
    ];

    const stats = aggregateUserData(sessions);
    assert.equal(stats.avgScore, 7);
    assert.equal(stats.lowScoreMoments.length, 0);
  });
});
