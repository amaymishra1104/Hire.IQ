"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import {
  Rocket, Target, ArrowLeft, BarChart3, BrainCircuit, Activity,
  ChevronDown, ChevronUp, MessageSquare, TrendingUp, Trash2, CheckCircle, AlertCircle
} from "lucide-react";
import { apiDelete, apiGet } from "@/lib/api";
import { toast } from "@/lib/toast";
import { motion, AnimatePresence } from "framer-motion";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import TopNav from "@/components/TopNav";
import Footer from "@/components/Footer";

function ScoreChip({ score, unavailable }) {
  if (unavailable || typeof score !== "number") {
    return (
      <span className="font-code" style={{ fontWeight: 600, fontSize: 12, color: "var(--ink-soft)" }}>
        Evaluation unavailable
      </span>
    );
  }
  const color = score >= 7 ? "var(--success-ink)" : score >= 5 ? "var(--warning)" : "var(--mark-red)";
  return (
    <span className="font-code" style={{ fontWeight: 700, fontSize: 13, color, minWidth: 36, display: "inline-block" }}>
      {score}/10
    </span>
  );
}

function ChatTranscript({ session }) {
  return (
    <div style={{ marginTop: 20, borderTop: "1px solid var(--rule)", paddingTop: 20 }}>
      <p className="font-ui" style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-soft)", marginBottom: 14 }}>
        Full practice session transcript
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {(session.history || []).map((entry, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <p className="font-ui" style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-soft)", margin: 0 }}>
              Question {i + 1} · {entry.difficulty || "Medium"}
            </p>

            {/* AI Question */}
            <div style={{ backgroundColor: "var(--sheet)", color: "var(--ink)", border: "1px solid var(--rule)", borderRadius: "var(--radius-sm)", padding: "12px 16px", fontSize: 14, lineHeight: 1.6 }}>
              {entry.question}
            </div>

            {/* User Answer */}
            <div style={{ backgroundColor: "var(--paper)", color: "var(--ink)", border: "1px solid var(--rule)", borderRadius: "var(--radius-sm)", padding: "12px 16px", fontSize: 14, lineHeight: 1.6 }}>
              {entry.answer}
            </div>

            {/* Evaluation */}
            {entry.evaluation && (
              <div style={{ backgroundColor: "var(--sheet)", border: "1px solid var(--rule)", borderRadius: "var(--radius-sm)", padding: "12px 14px", fontSize: 13 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                  <span className="font-ui" style={{ fontSize: 12, color: "var(--ink-soft)", fontWeight: 600 }}>Evaluation</span>
                  <ScoreChip score={entry.evaluation.score} unavailable={entry.evaluation.unavailable} />
                </div>
                {entry.evaluation.suggestions && (
                  <p style={{ margin: 0, color: "var(--ink-soft)", lineHeight: 1.5 }}>
                    {entry.evaluation.suggestions}
                  </p>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function SessionCard({ session, index, onDelete, getToken }) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const sessionScores = (session.history || [])
    .filter(h => h?.evaluation && !h.evaluation.unavailable && typeof h.evaluation.score === "number")
    .map(h => h.evaluation.score);
  const sessionAvg = sessionScores.length ? (sessionScores.reduce((a, b) => a + b, 0) / sessionScores.length).toFixed(1) : "—";

  const handleDelete = async (e) => {
    e.stopPropagation();
    if (!confirm("Delete this session record?")) return;
    setDeleting(true);
    try {
      await apiDelete(`/interview/session/${session.sessionId}`, getToken);
      onDelete(session.sessionId);
      toast.success("Session deleted.");
    } catch {
      toast.error("Failed to delete session.");
      setDeleting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ delay: index * 0.05 }}
      className="sheet-panel"
      style={{ padding: 24, position: "relative", opacity: deleting ? 0.5 : 1 }}
    >
      <div style={{ position: "absolute", top: 18, right: 18, display: "flex", alignItems: "center", gap: 10 }}>
        <span className="font-code" style={{ fontSize: 12, padding: "4px 10px", border: "1px solid var(--rule)", borderRadius: "var(--radius-sm)", backgroundColor: "var(--paper)" }}>
          {session.currentDifficulty || "Medium"}
        </span>
        <button
          onClick={handleDelete}
          disabled={deleting}
          title="Delete session"
          aria-label="Delete session"
          style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ink-soft)", padding: 6 }}
        >
          <Trash2 size={15} />
        </button>
      </div>

      <h3 className="font-heading" style={{ fontSize: 20, margin: "0 0 4px", color: "var(--ink)" }}>
        {session.role}
      </h3>
      <p className="font-code" style={{ fontSize: 12, color: "var(--ink-soft)", margin: "0 0 16px" }}>
        {session.company} · {session.createdAt ? new Date(session.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—"} · {(session.history || []).length} Qs
      </p>

      {/* Strengths & Weaknesses */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
        <div>
          <p className="font-ui" style={{ fontSize: 12, fontWeight: 600, color: "var(--success-ink)", marginBottom: 6 }}>Strengths</p>
          {(session.globalStrengths || []).length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--ink-soft)", margin: 0 }}>None logged</p>
          ) : (
            (session.globalStrengths || []).slice(0, 2).map((s, idx) => (
              <p key={idx} style={{ fontSize: 13, color: "var(--ink)", margin: "0 0 3px" }}>+ {s}</p>
            ))
          )}
        </div>

        <div>
          <p className="font-ui" style={{ fontSize: 12, fontWeight: 600, color: "var(--mark-red)", marginBottom: 6 }}>Improvements</p>
          {(session.globalWeaknesses || []).length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--ink-soft)", margin: 0 }}>None logged</p>
          ) : (
            (session.globalWeaknesses || []).slice(0, 2).map((w, idx) => (
              <p key={idx} style={{ fontSize: 13, color: "var(--ink)", margin: "0 0 3px" }}>— {w}</p>
            ))
          )}
        </div>
      </div>

      {/* Score bar & expand toggle */}
      <div style={{ borderTop: "1px solid var(--rule)", paddingTop: 14, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span className="font-code" style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)" }}>
          Average score: <strong style={{ color: "var(--mark-red)" }}>{sessionAvg}/10</strong>
        </span>
        <button
          onClick={() => setOpen(p => !p)}
          className="font-ui"
          style={{ background: "none", border: "none", cursor: "pointer", color: "var(--pen-blue)", fontWeight: 600, fontSize: 13, display: "flex", alignItems: "center", gap: 4, minHeight: 36 }}
        >
          <span>{open ? "Hide transcript" : "View full transcript"}</span>
          {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
      </div>

      {open && <ChatTranscript session={session} />}
    </motion.div>
  );
}

export default function ProfilePage() {
  const { userId, isLoaded, getToken } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoaded || !userId) return;
    const loadSessions = async () => {
      setLoading(true);
      try {
        const res = await apiGet(`/interview/user/${userId}`, getToken);
        setSessions(Array.isArray(res.data) ? res.data : (res.data.sessions || []));
      } catch (e) {
        toast.error("Could not load practice history.");
      } finally {
        setLoading(false);
      }
    };
    loadSessions();
  }, [userId, isLoaded, getToken]);

  const handleDeleteSession = (sId) => {
    setSessions(prev => prev.filter(s => s.sessionId !== sId));
  };

  const chartData = sessions
    .map((s, idx) => {
      const scores = (s.history || [])
        .filter(h => h?.evaluation && !h.evaluation.unavailable && typeof h.evaluation.score === "number")
        .map(h => h.evaluation.score);
      if (!scores.length) return null;
      const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
      return { name: `S${idx + 1}`, score: parseFloat(avg), role: s.role };
    })
    .filter(Boolean);

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", backgroundColor: "var(--paper)", color: "var(--ink)" }}>
      <TopNav />

      <main style={{ flex: 1, position: "relative", zIndex: 10, padding: "40px 24px", maxWidth: 1100, margin: "0 auto", width: "100%" }}>
        {/* Header */}
        <div style={{ marginBottom: 32 }}>
          <p className="font-ui" style={{ fontSize: 13, fontWeight: 600, color: "var(--pen-blue)", marginBottom: 8 }}>
            Candidate profile
          </p>
          <h1 className="font-heading" style={{ fontSize: 36, margin: "0 0 10px", color: "var(--ink)" }}>
            Performance history &amp; progress
          </h1>
          <p style={{ fontSize: 16, color: "var(--ink-soft)" }}>
            Track scores across past mock rounds, review ideal answers, and monitor progression over time.
          </p>
        </div>

        {/* Analytics Chart Box */}
        {chartData.length > 0 && (
          <div className="sheet-panel" style={{ padding: 28, marginBottom: 32 }}>
            <h3 className="font-heading" style={{ fontSize: 20, margin: "0 0 6px", color: "var(--ink)" }}>
              Interview score progression
            </h3>
            <p className="font-ui" style={{ fontSize: 13, color: "var(--ink-soft)", marginBottom: 20 }}>Average evaluation score per session (out of 10)</p>
            <div style={{ width: "100%", height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <XAxis dataKey="name" stroke="#4B5563" fontSize={12} />
                  <YAxis domain={[0, 10]} stroke="#4B5563" fontSize={12} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#FFFFFF", borderColor: "#D9DEE5", color: "#111827", borderRadius: 4 }}
                  />
                  <Line type="monotone" dataKey="score" stroke="#1F4FD8" strokeWidth={2.5} dot={{ r: 4, fill: "#1F4FD8" }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Session List */}
        {loading ? (
          <div className="font-ui" style={{ textAlign: "center", padding: 60, color: "var(--ink-soft)" }}>
            Loading candidate records...
          </div>
        ) : sessions.length === 0 ? (
          <div className="sheet-panel" style={{ padding: 48, textAlign: "center" }}>
            <Activity size={36} color="var(--pen-blue)" style={{ margin: "0 auto 16px" }} />
            <h3 className="font-heading" style={{ fontSize: 22, margin: "0 0 8px" }}>No completed sessions yet</h3>
            <p style={{ fontSize: 15, color: "var(--ink-soft)" }}>
              Start your first practice session on the Practice tab to track your progress.
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <h2 className="font-heading" style={{ fontSize: 24, margin: 0 }}>Completed interview rounds ({sessions.length})</h2>
            {sessions.map((session, index) => (
              <SessionCard
                key={session.sessionId || index}
                session={session}
                index={index}
                onDelete={handleDeleteSession}
                getToken={getToken}
              />
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
