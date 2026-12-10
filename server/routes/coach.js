const express = require("express");
const router = express.Router();
const sessionService = require("../services/session");
const { runCoachAgent } = require("../ai/coach");
const { mapLLMError } = require("../ai/llm");
const { createLlmRateLimiter } = require("../middleware/rateLimit");
const { LIMITS, validateStringField } = require("../middleware/validate");

const llmLimiter = createLlmRateLimiter();

// POST /coach/analyze/:clerkId
// Body: { targetRole? }
// Returns: { stats, coaching }
router.post("/analyze/:clerkId", llmLimiter, async (req, res) => {
  if (req.params.clerkId && req.params.clerkId !== req.userId) {
    return res.status(403).json({ error: "Forbidden" });
  }

  const { targetRole } = req.body;
  const roleErr = validateStringField(targetRole, "targetRole", { max: LIMITS.ROLE_MAX });
  if (roleErr) return res.status(400).json({ error: roleErr });

  try {
    const sessions = await sessionService.getSessionsByUser(req.userId);
    if (!sessions.length) {
      return res.status(404).json({ error: "No sessions found. Complete at least one interview first." });
    }

    const result = await runCoachAgent(sessions, targetRole?.trim() || null);
    res.json(result);
  } catch (error) {
    console.error("Coach agent error:", error);
    if (error instanceof SyntaxError) {
      return res.status(500).json({ error: "AI returned malformed data. Try again." });
    }
    const mapped = mapLLMError(error);
    res.status(mapped.status).json({ error: mapped.error });
  }
});

module.exports = router;
