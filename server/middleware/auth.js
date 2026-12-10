const { getAuth } = require("@clerk/express");

function extractUserId(req) {
  if (req.auth && typeof req.auth === "object" && "userId" in req.auth) {
    return req.auth.userId || null;
  }
  try {
    const auth = getAuth(req);
    return auth?.userId || null;
  } catch {
    if (typeof req.auth === "function") {
      return req.auth()?.userId || null;
    }
    return null;
  }
}

function requireApiAuth(req, res, next) {
  const userId = extractUserId(req);
  if (!userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  req.userId = userId;
  return next();
}

module.exports = { extractUserId, requireApiAuth };
