const express = require("express");
const router = express.Router();

const { streamQuestionChunks, mapLLMError } = require("../ai/llm");
const { evaluateAnswer } = require("../ai/evaluate");
const { generateFollowUp, streamFollowUpChunks } = require("../ai/followUp");
const sessionService = require("../services/session");
const { createLlmRateLimiter } = require("../middleware/rateLimit");
const {
  LIMITS,
  validateStringField,
  validateResumeContext,
  validateLanguage,
  firstValidationError,
} = require("../middleware/validate");

const MAX_QUESTIONS = 5;
const llmLimiter = createLlmRateLimiter();

function sseSetup(res) {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();
}

function sseWrite(res, data) {
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

// 1. START — streaming version (creates session + streams opening question)
router.post("/stream-start", llmLimiter, async (req, res) => {
  const { role, resumeContext, isCodingRound, candidateName, drillFocus, language } = req.body;
  const validationError = firstValidationError([
    validateStringField(role, "role", { required: true, max: LIMITS.ROLE_MAX }),
    validateStringField(candidateName, "candidateName", { max: LIMITS.NAME_MAX }),
    validateStringField(drillFocus, "drillFocus", { max: LIMITS.DRILL_FOCUS_MAX }),
    validateResumeContext(resumeContext),
    validateLanguage(language),
  ]);
  if (validationError) return res.status(400).json({ error: validationError });

  const userId = req.userId;
  sseSetup(res);

  try {
    const session = await sessionService.createSession(role.trim(), userId);
    sseWrite(res, { type: "session", sessionId: session.sessionId });

    let fullQuestion = "";
    const stream = streamQuestionChunks(
      role.trim(),
      resumeContext || null,
      !!isCodingRound,
      candidateName?.trim() || null,
      drillFocus?.trim() || null,
      language || "English"
    );
    for await (const chunk of stream) {
      fullQuestion += chunk;
      sseWrite(res, { type: "chunk", text: chunk });
    }

    await sessionService.updateCurrentQuestion(session.sessionId, fullQuestion);
    sseWrite(res, { type: "done", fullQuestion });
    res.end();
  } catch (error) {
    console.error("stream-start error:", error);
    const mapped = mapLLMError(error);
    sseWrite(res, { type: "error", error: mapped.error });
    res.end();
  }
});

// 2a. EVALUATE — scores the answer and saves to DB, returns evaluation + isComplete
router.post("/evaluate", llmLimiter, async (req, res) => {
  try {
    const { sessionId, answer, isCodingRound, language } = req.body;
    const validationError = firstValidationError([
      validateStringField(sessionId, "sessionId", { required: true, max: LIMITS.SESSION_ID_MAX }),
      validateStringField(answer, "answer", { required: true, max: LIMITS.ANSWER_MAX }),
      validateLanguage(language),
    ]);
    if (validationError) return res.status(400).json({ error: validationError });

    const session = await sessionService.getSession(sessionId);
    if (!session) return res.status(404).json({ error: "Session not found" });
    if (session.clerkId !== req.userId) return res.status(403).json({ error: "Forbidden" });
    if (session.status === "completed") return res.status(400).json({ error: "Session already completed." });

    const questionTheyAreAnswering = session.currentQuestion;
    const currentDifficulty = session.currentDifficulty || "Medium";

    const evaluation = await evaluateAnswer(
      questionTheyAreAnswering,
      answer,
      currentDifficulty,
      !!isCodingRound,
      language || "English"
    );

    await sessionService.updateSessionData(
      sessionId,
      { question: questionTheyAreAnswering, answer, difficulty: currentDifficulty, evaluation },
      evaluation
    );

    const updatedSession = await sessionService.getSession(sessionId);
    const isComplete = updatedSession.history.length >= MAX_QUESTIONS;

    if (isComplete) await sessionService.endSession(sessionId);

    res.json({
      evaluation,
      isComplete,
      sessionSummary: updatedSession,
      nextDifficulty: updatedSession.currentDifficulty,
    });
  } catch (error) {
    console.error("evaluate error:", error);
    const mapped = mapLLMError(error);
    res.status(mapped.status).json({ error: mapped.error });
  }
});

// 2b. STREAM-NEXT — streams the follow-up question after evaluate
router.post("/stream-next", llmLimiter, async (req, res) => {
  const { sessionId, answer, resumeContext, isCodingRound, candidateName, evaluationScore, nextDifficulty, language } = req.body;
  const validationError = firstValidationError([
    validateStringField(sessionId, "sessionId", { required: true, max: LIMITS.SESSION_ID_MAX }),
    validateStringField(answer, "answer", { max: LIMITS.ANSWER_MAX }),
    validateStringField(candidateName, "candidateName", { max: LIMITS.NAME_MAX }),
    validateResumeContext(resumeContext),
    validateLanguage(language),
  ]);
  if (validationError) return res.status(400).json({ error: validationError });

  try {
    const session = await sessionService.getSession(sessionId);
    if (!session) return res.status(404).json({ error: "Session not found" });
    if (session.clerkId !== req.userId) return res.status(403).json({ error: "Forbidden" });

    sseSetup(res);

    let fullQuestion = "";
    const stream = streamFollowUpChunks(
      session.role,
      session.currentQuestion,
      answer || "",
      evaluationScore === undefined ? 5 : evaluationScore,
      nextDifficulty || session.currentDifficulty || "Medium",
      !!isCodingRound,
      resumeContext || null,
      candidateName?.trim() || null,
      language || "English"
    );

    for await (const chunk of stream) {
      fullQuestion += chunk;
      sseWrite(res, { type: "chunk", text: chunk });
    }

    await sessionService.updateCurrentQuestion(sessionId, fullQuestion);
    sseWrite(res, { type: "done", fullQuestion });
    res.end();
  } catch (error) {
    console.error("stream-next error:", error);
    const mapped = mapLLMError(error);
    if (res.headersSent) {
      sseWrite(res, { type: "error", error: mapped.error });
      return res.end();
    }
    return res.status(mapped.status).json({ error: mapped.error });
  }
});

// 2. LEGACY — SUBMIT ANSWER, EVALUATE & NEXT (kept for backward compat)
router.post("/answer", llmLimiter, async (req, res) => {
  try {
    const { sessionId, answer, resumeContext, isCodingRound, candidateName } = req.body;
    const validationError = firstValidationError([
      validateStringField(sessionId, "sessionId", { required: true, max: LIMITS.SESSION_ID_MAX }),
      validateStringField(answer, "answer", { required: true, max: LIMITS.ANSWER_MAX }),
      validateStringField(candidateName, "candidateName", { max: LIMITS.NAME_MAX }),
      validateResumeContext(resumeContext),
    ]);
    if (validationError) return res.status(400).json({ error: validationError });

    const session = await sessionService.getSession(sessionId);
    if (!session) return res.status(404).json({ error: "Session not found in DB" });
    if (session.clerkId !== req.userId) return res.status(403).json({ error: "Forbidden" });
    if (session.status === "completed") return res.status(400).json({ error: "This interview session is already completed." });

    const questionTheyAreAnswering = session.currentQuestion;
    const currentDifficulty = session.currentDifficulty || "Medium";
    const evaluation = await evaluateAnswer(questionTheyAreAnswering, answer, currentDifficulty, !!isCodingRound);

    await sessionService.updateSessionData(
      sessionId,
      { question: questionTheyAreAnswering, answer, difficulty: currentDifficulty, evaluation },
      evaluation
    );

    const updatedSession = await sessionService.getSession(sessionId);
    if (updatedSession.history.length >= MAX_QUESTIONS) {
      await sessionService.endSession(sessionId);
      return res.json({ evaluation, isComplete: true, message: "Interview complete!", sessionSummary: updatedSession });
    }

    const nextQuestion = await generateFollowUp(
      updatedSession.role,
      questionTheyAreAnswering,
      answer,
      evaluation.unavailable ? null : evaluation.score,
      updatedSession.currentDifficulty,
      !!isCodingRound,
      resumeContext || null,
      candidateName?.trim() || null
    );
    await sessionService.updateCurrentQuestion(sessionId, nextQuestion);

    res.json({
      evaluation,
      isComplete: false,
      nextQuestion,
      currentQuestionNumber: updatedSession.history.length + 1,
      totalQuestions: MAX_QUESTIONS,
      sessionSummary: updatedSession,
    });
  } catch (error) {
    console.error("Error processing answer:", error);
    const mapped = mapLLMError(error);
    res.status(mapped.status).json({ error: mapped.error });
  }
});

// 3. GET SESSION
router.get("/session/:id", async (req, res) => {
  try {
    const session = await sessionService.getSession(req.params.id);
    if (!session) return res.status(404).json({ error: "Session not found" });
    if (session.clerkId !== req.userId) return res.status(403).json({ error: "Forbidden" });
    res.json(session);
  } catch (error) {
    res.status(500).json({ error: "Database fetch failed" });
  }
});

// 4. GET ALL SESSIONS BY USER
router.get("/user/:clerkId", async (req, res) => {
  try {
    if (req.params.clerkId && req.params.clerkId !== req.userId) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const sessions = await sessionService.getSessionsByUser(req.userId);
    res.json(sessions);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch user profiles" });
  }
});

// 5. DELETE SESSION
router.delete("/session/:id", async (req, res) => {
  try {
    const session = await sessionService.getSession(req.params.id);
    if (!session) return res.status(404).json({ error: "Session not found" });
    if (session.clerkId !== req.userId) return res.status(403).json({ error: "Forbidden" });

    await sessionService.deleteSession(req.params.id);
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to delete session" });
  }
});

module.exports = router;
