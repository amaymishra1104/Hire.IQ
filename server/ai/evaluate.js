const { llmClient, getLangInstruction } = require("./llm");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const VALID_DIFFICULTIES = ["Easy", "Medium", "Hard"];

function clampScore(score) {
  return Math.min(10, Math.max(0, score));
}

function normalizeDifficulty(value) {
  if (typeof value !== "string") return null;
  const match = VALID_DIFFICULTIES.find(
    (d) => d.toLowerCase() === value.trim().toLowerCase()
  );
  return match || null;
}

function buildUnavailableEvaluation(currentDifficulty = "Medium", isCodingRound = false) {
  return {
    unavailable: true,
    score: null,
    correctness: "Evaluation unavailable — the AI response could not be parsed.",
    clarity: "Evaluation unavailable.",
    confidence: "Evaluation unavailable.",
    suggestions: "Automatic scoring was unavailable for this answer.",
    ideal_answer: "",
    detected_strengths: [],
    detected_weaknesses: [],
    suggested_next_difficulty: normalizeDifficulty(currentDifficulty) || "Medium",
    ...(isCodingRound ? { time_complexity: "N/A", space_complexity: "N/A" } : {}),
  };
}

function parseAndValidateEvaluation(textData, currentDifficulty = "Medium", isCodingRound = false) {
  if (typeof textData !== "string") {
    throw new Error("AI response was not text.");
  }

  const firstBrace = textData.indexOf("{");
  const lastBrace = textData.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("AI did not return a valid JSON object.");
  }

  const parsed = JSON.parse(textData.substring(firstBrace, lastBrace + 1));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Evaluation payload must be a JSON object.");
  }

  if (typeof parsed.score !== "number" || !Number.isFinite(parsed.score)) {
    throw new Error("Evaluation score must be a finite number.");
  }

  const requiredStringFields = ["correctness", "clarity", "confidence", "suggestions", "ideal_answer"];
  for (const field of requiredStringFields) {
    if (typeof parsed[field] !== "string" || !parsed[field].trim()) {
      throw new Error(`Evaluation field '${field}' is required.`);
    }
  }

  if (!Array.isArray(parsed.detected_strengths) || !Array.isArray(parsed.detected_weaknesses)) {
    throw new Error("Evaluation strengths and weaknesses must be arrays.");
  }

  const suggestedDifficulty = normalizeDifficulty(parsed.suggested_next_difficulty);
  if (!suggestedDifficulty) {
    throw new Error("Evaluation 'suggested_next_difficulty' must be Easy, Medium, or Hard.");
  }

  const result = {
    unavailable: false,
    score: clampScore(parsed.score),
    correctness: parsed.correctness.trim(),
    clarity: parsed.clarity.trim(),
    confidence: parsed.confidence.trim(),
    suggestions: parsed.suggestions.trim(),
    ideal_answer: parsed.ideal_answer.trim(),
    detected_strengths: parsed.detected_strengths.filter((s) => typeof s === "string" && s.trim()).map((s) => s.trim()),
    detected_weaknesses: parsed.detected_weaknesses.filter((w) => typeof w === "string" && w.trim()).map((w) => w.trim()),
    suggested_next_difficulty: suggestedDifficulty,
  };

  if (isCodingRound) {
    result.time_complexity = typeof parsed.time_complexity === "string" && parsed.time_complexity.trim()
      ? parsed.time_complexity.trim()
      : "N/A";
    result.space_complexity = typeof parsed.space_complexity === "string" && parsed.space_complexity.trim()
      ? parsed.space_complexity.trim()
      : "N/A";
  }

  return result;
}

const RUBRIC_TEXT = `Scoring rubric (0-10):
- 0-2: Missing, off-topic, or fundamentally incorrect
- 3-4: Surface-level or fragmented; misses core concepts or has major bugs
- 5-6: Partially correct; covers basics but lacks depth, clarity, or edge cases
- 7-8: Genuinely good; accurate, well-structured, solid trade-off/complexity awareness (7 means genuinely good, not just adequate)
- 9-10: Exceptional; thorough, precise, insightful, handles edge cases cleanly`;

function buildEvaluationPrompt(question, answer, currentDifficulty = "Medium", isCodingRound = false, language = "English") {
  const langLine = getLangInstruction(language);

  if (isCodingRound) {
    return `
You are a senior engineer doing a code review on a candidate's solution.${langLine}

Problem: ${question}
Their code:
${answer}

${RUBRIC_TEXT}

Be direct and specific — like a colleague reviewing a PR, not a professor grading homework.

Return ONLY valid JSON. No markdown, no extra text.

{
  "score": <0-10 number>,
  "correctness": "<one sentence: does it work? any bugs or edge cases missed?>",
  "clarity": "<one sentence on readability — naming, structure, comments>",
  "confidence": "<one sentence inference from their approach and code style>",
  "suggestions": "<the single most useful thing they should fix or improve, phrased like a code review comment>",
  "ideal_answer": "<a clean, optimal solution with a one-line explanation of the key insight>",
  "detected_strengths": ["<specific thing they did well>"],
  "detected_weaknesses": ["<specific gap or mistake>"],
  "suggested_next_difficulty": "<'Easy' | 'Medium' | 'Hard'>",
  "time_complexity": "<Big-O of their solution>",
  "space_complexity": "<Big-O of their solution>"
}
`;
  }

  return `
You are evaluating a candidate's answer in a ${currentDifficulty}-level interview. Be honest and direct — like a senior engineer giving real feedback, not a teacher being nice.${langLine}

Question: ${question}
Their answer: ${answer}

${RUBRIC_TEXT}

Return ONLY valid JSON. No markdown, no extra text.

{
  "score": <0-10 number>,
  "correctness": "<one casual sentence on whether they got it right — talk like a colleague, not a textbook>",
  "clarity": "<one sentence on how clearly they explained it>",
  "confidence": "<one sentence reading their confidence from tone and structure>",
  "suggestions": "<the ONE thing that would most improve their answer — be specific, not generic>",
  "ideal_answer": "<a concise model answer that a strong candidate would give — conversational, not textbook>",
  "detected_strengths": ["<specific thing they did well>", "<another if applicable>"],
  "detected_weaknesses": ["<specific gap>", "<another if applicable>"],
  "suggested_next_difficulty": "<'Easy' | 'Medium' | 'Hard'>"
}
`;
}

async function evaluateAnswer(question, answer, currentDifficulty = "Medium", isCodingRound = false, language = "English", deps = {}) {
  const generate = deps.generate || ((p) => llmClient.generate(p));
  const wait = deps.sleep || sleep;
  const prompt = buildEvaluationPrompt(question, answer, currentDifficulty, isCodingRound, language);

  let rateLimitAttempts = 0;
  let parseFailures = 0;

  while (true) {
    try {
      const textData = await generate(prompt);
      try {
        return parseAndValidateEvaluation(textData, currentDifficulty, isCodingRound);
      } catch (parseErr) {
        parseFailures += 1;
        if (parseFailures < 2) {
          continue;
        }
        console.warn("Evaluation parse/validation failed after retry:", parseErr.message);
        return buildUnavailableEvaluation(currentDifficulty, isCodingRound);
      }
    } catch (error) {
      const isRateLimit =
        error?.status === 429 ||
        error?.message?.includes("429") ||
        error?.message?.includes("quota");

      if (isRateLimit && rateLimitAttempts < 2) {
        rateLimitAttempts += 1;
        const waitTime = rateLimitAttempts * 8000;
        console.warn(`⚠️  LLM rate limit hit. Retrying in ${waitTime / 1000}s... (attempt ${rateLimitAttempts}/3)`);
        await wait(waitTime);
        continue;
      }

      console.error("Evaluation Error:", error.message || error);
      throw new Error("Failed to evaluate answer");
    }
  }
}

module.exports = {
  evaluateAnswer,
  parseAndValidateEvaluation,
  buildUnavailableEvaluation,
  clampScore,
  RUBRIC_TEXT,
};
