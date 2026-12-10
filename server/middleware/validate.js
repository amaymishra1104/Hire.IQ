const LIMITS = {
  ROLE_MAX: 120,
  ANSWER_MAX: 15000,
  RESUME_MAX: 12000,
  NAME_MAX: 100,
  DRILL_FOCUS_MAX: 300,
  SESSION_ID_MAX: 100,
};

const ALLOWED_LANGUAGES = new Set(["English", "Hindi", "Hinglish"]);

function validateStringField(value, fieldName, { required = false, max = 500 } = {}) {
  if (value === undefined || value === null || value === "") {
    return required ? `${fieldName} is required.` : null;
  }
  if (typeof value !== "string") {
    return `${fieldName} must be a string.`;
  }
  const trimmed = value.trim();
  if (required && !trimmed) {
    return `${fieldName} is required.`;
  }
  if (trimmed.length > max) {
    return `${fieldName} must be at most ${max} characters.`;
  }
  return null;
}

function validateResumeContext(resumeContext) {
  if (resumeContext === undefined || resumeContext === null || resumeContext === "") {
    return null;
  }
  if (typeof resumeContext === "string") {
    if (resumeContext.length > LIMITS.RESUME_MAX) {
      return `resumeContext must be at most ${LIMITS.RESUME_MAX} characters.`;
    }
    return null;
  }
  if (typeof resumeContext === "object" && !Array.isArray(resumeContext)) {
    if (JSON.stringify(resumeContext).length > LIMITS.RESUME_MAX) {
      return `resumeContext must be at most ${LIMITS.RESUME_MAX} characters.`;
    }
    return null;
  }
  return "resumeContext must be a string or object.";
}

function validateLanguage(language) {
  if (language === undefined || language === null || language === "") return null;
  if (typeof language !== "string" || !ALLOWED_LANGUAGES.has(language)) {
    return "language must be English, Hindi, or Hinglish.";
  }
  return null;
}

function firstValidationError(checks) {
  for (const err of checks) {
    if (err) return err;
  }
  return null;
}

module.exports = {
  LIMITS,
  ALLOWED_LANGUAGES,
  validateStringField,
  validateResumeContext,
  validateLanguage,
  firstValidationError,
};
