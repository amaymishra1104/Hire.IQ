const express = require("express");
const router = express.Router();
const multer = require("multer");
const pdfParse = require("pdf-parse");
const { extractResumeContext } = require("../ai/resumeParser");
const { createLlmRateLimiter } = require("../middleware/rateLimit");
const { LIMITS } = require("../middleware/validate");

const llmLimiter = createLlmRateLimiter();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") cb(null, true);
    else cb(new Error("Only PDF files are allowed"));
  },
});

router.post("/parse", llmLimiter, upload.single("resume"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    const data = await pdfParse(req.file.buffer);
    const resumeText = (data.text || "").trim();
    if (!resumeText) {
      return res.status(400).json({ error: "Could not extract text from PDF." });
    }
    const context = await extractResumeContext(resumeText.slice(0, LIMITS.RESUME_MAX));
    res.json({ context });
  } catch (err) {
    console.error("Resume route error:", err.message);
    res.status(500).json({ error: "Failed to parse resume" });
  }
});

module.exports = router;
