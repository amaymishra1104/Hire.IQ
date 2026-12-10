const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { resolveNextDifficulty } = require("../services/session");
const { getFollowUpGuidance, buildFollowUpPrompt } = require("../ai/followUp");

describe("follow-up difficulty and guidance logic", () => {
  it("uses valid suggested_next_difficulty when evaluation is available", () => {
    assert.equal(
      resolveNextDifficulty("Medium", { unavailable: false, suggested_next_difficulty: "Hard" }),
      "Hard"
    );
    assert.equal(
      resolveNextDifficulty("Medium", { unavailable: false, suggested_next_difficulty: "easy" }),
      "Easy"
    );
  });

  it("preserves current difficulty when evaluation is unavailable or invalid", () => {
    assert.equal(
      resolveNextDifficulty("Hard", { unavailable: true, suggested_next_difficulty: "Easy" }),
      "Hard"
    );
    assert.equal(
      resolveNextDifficulty("Easy", { unavailable: false, suggested_next_difficulty: "Impossible" }),
      "Easy"
    );
    assert.equal(resolveNextDifficulty("Unknown", null), "Medium");
  });

  it("maps evaluation scores to follow-up guidance bands", () => {
    assert.equal(getFollowUpGuidance(9), "deepen");
    assert.equal(getFollowUpGuidance(7), "deepen");
    assert.equal(getFollowUpGuidance(5), "transition");
    assert.equal(getFollowUpGuidance(4), "transition");
    assert.equal(getFollowUpGuidance(3), "simplify");
    assert.equal(getFollowUpGuidance(0), "simplify");
    assert.equal(getFollowUpGuidance(null), "neutral");
    assert.equal(getFollowUpGuidance(undefined), "neutral");
  });

  it("builds follow-up prompts safely when score is unavailable", () => {
    const prompt = buildFollowUpPrompt(
      "Backend Engineer",
      "What is indexing?",
      "An index speeds up lookups.",
      null,
      "Medium",
      false,
      "Amay"
    );
    assert.match(prompt, /unavailable \(use neutral tone\)/);
    assert.match(prompt, /Next difficulty: Medium/);
    assert.match(prompt, /Amay/);
  });
});
