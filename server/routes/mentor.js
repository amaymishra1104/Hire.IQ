const express = require("express");
const router = express.Router();

const mentorService = require("../services/mentor");
const { generateCareerPlan } = require("../ai/mentor");
const { createLlmRateLimiter } = require("../middleware/rateLimit");
const { LIMITS, validateStringField } = require("../middleware/validate");

const llmLimiter = createLlmRateLimiter();

// GET profile: aggregated stats + latest cached roadmap
router.get("/:clerkId", async (req, res) => {
  try {
    if (req.params.clerkId && req.params.clerkId !== req.userId) {
      return res.status(403).json({ error: "Forbidden" });
    }
    const { stats, latestRoadmap } = await mentorService.getMentorProfile(req.userId);
    res.json({
      stats,
      roadmap: latestRoadmap,
      hasData: stats.sessionCount > 0,
    });
  } catch (error) {
    console.error("Mentor fetch error:", error);
    res.status(500).json({ error: "Failed to fetch mentor profile" });
  }
});

// POST generate: AI weakness analysis + roadmap + projects
router.post("/generate", llmLimiter, async (req, res) => {
  try {
    const { targetRole } = req.body;
    const roleErr = validateStringField(targetRole, "targetRole", { max: LIMITS.ROLE_MAX });
    if (roleErr) return res.status(400).json({ error: roleErr });

    const userId = req.userId;
    const { stats } = await mentorService.getMentorProfile(userId);
    if (stats.sessionCount === 0) {
      return res.status(400).json({
        error: "Complete at least one interview simulation before generating a career plan.",
      });
    }

    const role = targetRole?.trim() || stats.roles[0] || "Software Engineer";
    let analysis;
    try {
      analysis = await generateCareerPlan(stats, role);
    } catch (aiError) {
      console.error("Mentor generate AI failure:", aiError?.message || aiError);
      return res.status(502).json({
        error: "The AI could not generate a plan right now. Please try again.",
      });
    }

    const roadmap = await mentorService.saveRoadmap(userId, role, stats, analysis);

    res.json({ stats, roadmap, analysis });
  } catch (error) {
    console.error("Mentor generate error:", error);
    res.status(500).json({ error: "Failed to generate career plan." });
  }
});

module.exports = router;
