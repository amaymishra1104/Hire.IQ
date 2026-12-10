const { v4: uuidv4 } = require("uuid");
const SessionModel = require("../models/session.model");

const VALID_DIFFICULTIES = ["Easy", "Medium", "Hard"];

function resolveNextDifficulty(currentDifficulty = "Medium", evaluation = null) {
  const safeCurrent = VALID_DIFFICULTIES.find(
    (d) => d.toLowerCase() === String(currentDifficulty || "").trim().toLowerCase()
  ) || "Medium";

  if (!evaluation || evaluation.unavailable) {
    return safeCurrent;
  }

  const suggested = evaluation.suggested_next_difficulty;
  if (typeof suggested === "string") {
    const match = VALID_DIFFICULTIES.find(
      (d) => d.toLowerCase() === suggested.trim().toLowerCase()
    );
    if (match) return match;
  }

  return safeCurrent;
}

async function createSession(role, clerkId = null) {
  const sessionId = uuidv4();
  const session = new SessionModel({
    sessionId,
    clerkId,
    role,
    history: [],
    status: "active",
    currentDifficulty: "Medium",
    globalStrengths: [],
    globalWeaknesses: []
  });
  await session.save();
  return session;
}

async function getSession(sessionId) {
  return await SessionModel.findOne({ sessionId });
}

async function updateSessionData(sessionId, historyItem, evaluation) {
  const session = await SessionModel.findOne({ sessionId });
  if (!session) return null;

  const newStrengths = [...new Set([...session.globalStrengths, ...(evaluation.detected_strengths || [])])];
  const newWeaknesses = [...new Set([...session.globalWeaknesses, ...(evaluation.detected_weaknesses || [])])];
  const nextDifficulty = resolveNextDifficulty(session.currentDifficulty, evaluation);

  return await SessionModel.findOneAndUpdate(
    { sessionId },
    {
      $push: { history: historyItem },
      $set: {
        currentDifficulty: nextDifficulty,
        globalStrengths: newStrengths,
        globalWeaknesses: newWeaknesses
      }
    },
    { returnDocument: "after" }
  );
}

async function updateCurrentQuestion(sessionId, currentQuestion) {
  return await SessionModel.findOneAndUpdate(
    { sessionId },
    { currentQuestion: currentQuestion },
    { returnDocument: "after" }
  );
}

async function endSession(sessionId) {
  return await SessionModel.findOneAndUpdate(
    { sessionId },
    { status: "completed" },
    { returnDocument: "after" }
  );
}

async function getSessionsByUser(clerkId) {
  return await SessionModel.find({ clerkId }).sort({ createdAt: -1 });
}

async function deleteSession(sessionId) {
  return await SessionModel.findOneAndDelete({ sessionId });
}

module.exports = {
  resolveNextDifficulty,
  createSession,
  getSession,
  updateSessionData,
  updateCurrentQuestion,
  endSession,
  getSessionsByUser,
  deleteSession,
};
