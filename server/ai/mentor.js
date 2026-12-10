const { llmClient } = require("./llm");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const MAX_PARSE_RETRIES = 2; // 1 initial attempt + 2 retries = 3 total attempts
const MAX_RATE_LIMIT_WAIT_MS = 20000;
const MENTOR_MAX_TOKENS = 2500;

function stripCodeFences(text) {
  return String(text || "")
    .replace(/```(?:json)?\s*/gi, "")
    .replace(/```/g, "")
    .trim();
}

function parseAndValidateCareerPlan(rawText) {
  const cleaned = stripCodeFences(rawText);
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("AI did not return a valid JSON object.");
  }

  const parsed = JSON.parse(cleaned.substring(firstBrace, lastBrace + 1));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Career plan payload must be a JSON object.");
  }

  const wa = parsed.weakness_analysis;
  if (!wa || typeof wa !== "object" || Array.isArray(wa)) {
    throw new Error("Missing weakness_analysis object.");
  }
  if (typeof wa.summary !== "string") {
    throw new Error("weakness_analysis.summary must be a string.");
  }
  if (!Array.isArray(wa.patterns)) {
    throw new Error("weakness_analysis.patterns must be an array.");
  }
  if (!Array.isArray(parsed.learning_roadmap)) {
    throw new Error("learning_roadmap must be an array.");
  }
  if (!Array.isArray(parsed.recommended_projects)) {
    throw new Error("recommended_projects must be an array.");
  }

  return {
    weakness_analysis: {
      summary: wa.summary,
      patterns: wa.patterns,
      priority_areas: Array.isArray(wa.priority_areas) ? wa.priority_areas : [],
    },
    learning_roadmap: parsed.learning_roadmap.slice(0, 4),
    recommended_projects: parsed.recommended_projects.slice(0, 3),
  };
}

function buildMentorPrompt(stats, targetRole) {
  return `
You are an expert career coach and technical mentor.

Analyze this candidate's interview performance data and create a personalized career development plan.

Target role: ${targetRole}

Interview stats:
- Sessions completed: ${stats.sessionCount}
- Average score: ${stats.avgScore}/10
- Roles practiced: ${stats.roles.join(", ") || "General"}

Top weaknesses (with frequency):
${stats.topWeaknesses.map((w) => `- ${w.text} (${w.count}x)`).join("\n") || "- None recorded yet"}

Top strengths (with frequency):
${stats.topStrengths.map((s) => `- ${s.text} (${s.count}x)`).join("\n") || "- None recorded yet"}

Low-scoring moments:
${stats.lowScoreMoments.map((m) => `- [${m.score}/10] ${m.role}: ${m.question?.slice(0, 120)} — ${m.suggestions?.slice(0, 100)}`).join("\n") || "- None"}

Return ONLY valid JSON matching this schema exactly. No markdown, no extra text.

{
  "weakness_analysis": {
    "summary": "<2-3 sentence overview of patterns>",
    "patterns": [
      { "theme": "<string>", "frequency": "<high|medium|low>", "impact": "<string>", "root_cause": "<string>" }
    ],
    "priority_areas": ["<string>", "<string>", "<string>"]
  },
  "learning_roadmap": [
    {
      "week": 1,
      "focus": "<string>",
      "topics": ["<string>", "<string>"],
      "resources": ["<string — book, course, or doc name>"],
      "goals": ["<measurable goal>"]
    }
  ],
  "recommended_projects": [
    {
      "title": "<string>",
      "description": "<string>",
      "skills_addressed": ["<string>"],
      "difficulty": "<beginner|intermediate|advanced>",
      "estimated_weeks": 2
    }
  ]
}

Requirements:
- learning_roadmap must have 4 weeks
- recommended_projects must have 3 projects
- patterns must have 2-4 entries
- Be specific to the weaknesses shown, not generic advice
`;
}

async function generateCareerPlan(stats, targetRole, deps = {}) {
  const generate =
    deps.generate ||
    ((p, opts) => llmClient.generate(p, opts));
  const wait = deps.sleep || sleep;
  const prompt = buildMentorPrompt(stats, targetRole);

  let parseFailures = 0;
  let rateLimitAttempts = 0;
  let totalWaitMs = 0;

  while (true) {
    let rawOutput = "";
    try {
      rawOutput = await generate(prompt, {
        jsonMode: true,
        maxTokens: MENTOR_MAX_TOKENS,
      });

      return parseAndValidateCareerPlan(rawOutput);
    } catch (error) {
      const isRateLimit =
        error?.status === 429 || error?.message?.includes("429");

      if (isRateLimit) {
        console.error("Mentor AI Error:", {
          status: error?.status ?? 429,
          message: error?.message || "Rate limit exceeded",
          outputPreview: typeof rawOutput === "string" ? rawOutput.slice(0, 200) : "",
        });

        rateLimitAttempts += 1;
        const proposedWait = rateLimitAttempts * 6000;
        const remainingBudget = MAX_RATE_LIMIT_WAIT_MS - totalWaitMs;
        if (remainingBudget > 0 && rateLimitAttempts <= 3) {
          const waitTime = Math.min(proposedWait, remainingBudget);
          totalWaitMs += waitTime;
          await wait(waitTime);
          continue;
        }
        throw new Error("AI rate limit exceeded while generating career plan.");
      }

      const isParseOrValidation =
        error instanceof SyntaxError ||
        error?.message?.includes("valid JSON") ||
        error?.message?.includes("must be") ||
        error?.message?.includes("Missing");

      console.error("Mentor AI Error:", {
        status: error?.status ?? null,
        message: error?.message || String(error),
        outputPreview: typeof rawOutput === "string" ? rawOutput.slice(0, 200) : "",
      });

      if (isParseOrValidation && parseFailures < MAX_PARSE_RETRIES) {
        parseFailures += 1;
        continue;
      }

      throw new Error("Failed to generate career plan");
    }
  }
}

module.exports = {
  generateCareerPlan,
  parseAndValidateCareerPlan,
  stripCodeFences,
  MENTOR_MAX_TOKENS,
};
