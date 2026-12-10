const express = require("express");
const router = express.Router();
const sessionService = require("../services/session");
const { runCoachAgent } = require("../ai/coach");
const { mapLLMError } = require("../ai/llm");

// POST /coach/analyze/:clerkId
// Body: { targetRole? }
// Returns: { stats, coaching }
router.post("/analyze/:clerkId", async (req, res) => {
  const { clerkId } = req.params;
  const { targetRole } = req.body;

  try {
    const sessions = await sessionService.getSessionsByUser(clerkId);
    if (!sessions.length) {
      return res.status(404).json({ error: "No sessions found. Complete at least one interview first." });
    }

    const result = await runCoachAgent(sessions, targetRole || null);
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
