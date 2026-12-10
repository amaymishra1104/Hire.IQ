"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Trash2,
} from "lucide-react";
import { apiDelete, apiGet } from "@/lib/api";
import { toast } from "@/lib/toast";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import TopNav from "@/components/TopNav";
import Footer from "@/components/Footer";

function ScoreChip({ score, unavailable }) {
  if (unavailable || typeof score !== "number") {
    return (
      <span className="font-code" style={{ fontWeight: 600, fontSize: 12, color: "var(--ink-soft)" }}>
        Could not be marked
      </span>
    );
  }
  const color = score >= 7 ? "var(--success-ink)" : score >= 5 ? "var(--warning)" : "var(--mark-red)";
  return (
    <span className="font-code" style={{ fontWeight: 700, fontSize: 14, color }}>
      {score}/10
    </span>
  );
}

function ChatTranscript({ session }) {
  return (
    <div style={{ padding: "16px 20px 20px", backgroundColor: "var(--paper)", borderTop: "1px solid var(--rule)" }}>
      <p className="font-ui" style={{ fontSize: 13, fontWeight: 600, color: "var(--ink-soft)", margin: "0 0 14px" }}>
        Session transcript
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {(session.history || []).map((entry, i) => (
          <div key={i} className="sheet-panel" style={{ padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 8, flexWrap: "wrap" }}>
              <span className="font-ui" style={{ fontSize: 13, fontWeight: 600, color: "var(--ink-soft)" }}>
                Question {i + 1}{entry.difficulty ? ` · ${entry.difficulty}` : ""}
              </span>
              {entry.evaluation && (
                <ScoreChip score={entry.evaluation.score} unavailable={entry.evaluation.unavailable} />
              )}
            </div>

            <p style={{ fontWeight: 600, fontSize: 15, color: "var(--ink)", margin: "0 0 10px", lineHeight: 1.55 }}>
              {entry.question}
            </p>

            <div style={{ backgroundColor: "var(--paper)", border: "1px solid var(--rule)", borderRadius: "var(--radius-sm)", padding: "10px 12px", fontSize: 14, color: "var(--ink)", marginBottom: entry.evaluation?.suggestions ? 10 : 0, whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
              {entry.answer}
            </div>

            {entry.evaluation?.suggestions && (
              <p className="margin-note" style={{ margin: 0, fontSize: 18 }}>
                {entry.evaluation.suggestions}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function SessionRow({ session, onDelete, getToken }) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const sessionScores = (session.history || [])
    .filter(h => h?.evaluation && !h.evaluation.unavailable && typeof h.evaluation.score === "number")
    .map(h => h.evaluation.score);
  const sessionAvg = sessionScores.length
    ? (sessionScores.reduce((a, b) => a + b, 0) / sessionScores.length).toFixed(1)
    : "—";

  const formattedDate = session.createdAt
    ? new Date(session.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "—";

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
    <div style={{ borderBottom: "1px solid var(--rule)", opacity: deleting ? 0.5 : 1 }}>
      <div className="profile-row-grid" style={{ padding: "14px 20px" }}>
        <span className="font-code" style={{ fontSize: 13, color: "var(--ink-soft)" }}>
          {formattedDate}
        </span>

        <div>
          <div className="font-heading" style={{ fontSize: 16, fontWeight: 600, color: "var(--ink)" }}>
            {session.role}
          </div>
          <div className="font-ui" style={{ fontSize: 13, color: "var(--ink-soft)" }}>
            {session.company || "General"} · {(session.history || []).length} questions
          </div>
        </div>

        <span className="font-code" style={{ fontSize: 13, color: "var(--ink-soft)" }}>
          {session.currentDifficulty || "Medium"}
        </span>

        <span
          className="font-code"
          style={{
            fontSize: 14,
            fontWeight: 700,
            color: sessionAvg === "—" ? "var(--ink-soft)" : "var(--mark-red)",
          }}
        >
          {sessionAvg === "—" ? "—" : `${sessionAvg}/10`}
        </span>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8 }}>
          <button
            type="button"
            onClick={() => setOpen(p => !p)}
            className="btn-secondary"
            style={{ minHeight: 44, padding: "6px 12px", fontSize: 13 }}
          >
            <span>{open ? "Hide" : "Transcript"}</span>
            {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            title="Delete session"
            aria-label={`Delete ${session.role} session`}
            className="btn-secondary"
            style={{ minWidth: 44, minHeight: 44, padding: 8, color: "var(--ink-soft)" }}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {open && <ChatTranscript session={session} />}
    </div>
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
      } catch {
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

      <main style={{ flex: 1, padding: "40px 20px", maxWidth: 1120, margin: "0 auto", width: "100%" }}>
        <div style={{ marginBottom: 32 }}>
          <h1 className="font-heading" style={{ fontSize: 34, margin: "0 0 8px", color: "var(--ink)" }}>
            Practice history &amp; progress
          </h1>
          <p style={{ fontSize: 16, color: "var(--ink-soft)", margin: 0 }}>
            Review past rounds, inspect marked transcripts, and track your average scores.
          </p>
        </div>

        {/* Analytics Chart */}
        {chartData.length > 0 && (
          <div className="sheet-panel" style={{ padding: 24, marginBottom: 28 }}>
            <h2 className="font-heading" style={{ fontSize: 19, fontWeight: 600, margin: "0 0 4px", color: "var(--ink)" }}>
              Interview score progression
            </h2>
            <p className="font-ui" style={{ fontSize: 13, color: "var(--ink-soft)", margin: "0 0 20px" }}>
              Average score per marked session (0–10)
            </p>
            <div style={{ width: "100%", height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid stroke="#D9DEE5" strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke="#4B5563" fontSize={12} />
                  <YAxis domain={[0, 10]} stroke="#4B5563" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#D9DEE5",
                      color: "#111827",
                      borderRadius: 4,
                    }}
                  />
                  <Line type="monotone" dataKey="score" stroke="#1F4FD8" strokeWidth={2.5} dot={{ r: 4, fill: "#1F4FD8" }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Session Table-Like List */}
        {!isLoaded ? (
          <div className="font-ui" style={{ textAlign: "center", padding: 48, color: "var(--ink-soft)" }}>
            Checking sign-in status...
          </div>
        ) : !userId ? (
          <div className="sheet-panel" style={{ padding: 40, textAlign: "center" }}>
            <h2 className="font-heading" style={{ fontSize: 20, margin: "0 0 8px" }}>Sign in to view your history</h2>
            <p style={{ fontSize: 15, color: "var(--ink-soft)", margin: 0 }}>
              Your interview sessions and marked transcripts are tied to your account.
            </p>
          </div>
        ) : loading ? (
          <div className="font-ui" style={{ textAlign: "center", padding: 48, color: "var(--ink-soft)" }}>
            Loading candidate records...
          </div>
        ) : sessions.length === 0 ? (
          <div className="sheet-panel" style={{ padding: 48, textAlign: "center" }}>
            <Activity size={32} color="var(--pen-blue)" style={{ margin: "0 auto 14px" }} />
            <h2 className="font-heading" style={{ fontSize: 20, margin: "0 0 8px" }}>No completed sessions yet</h2>
            <p style={{ fontSize: 15, color: "var(--ink-soft)", margin: 0 }}>
              Start your first practice session on the Practice tab to track your scores.
            </p>
          </div>
        ) : (
          <section className="sheet-panel" style={{ overflow: "hidden" }}>
            <div
              className="profile-row-grid profile-table-header font-ui"
              style={{
                padding: "12px 20px",
                backgroundColor: "var(--paper)",
                borderBottom: "1px solid var(--rule)",
                fontSize: 13,
                fontWeight: 600,
                color: "var(--ink-soft)",
              }}
            >
              <span>Date</span>
              <span>Role</span>
              <span>Difficulty</span>
              <span>Score</span>
              <span style={{ textAlign: "right" }}>Actions</span>
            </div>

            {sessions.map((session, index) => (
              <SessionRow
                key={session.sessionId || index}
                session={session}
                onDelete={handleDeleteSession}
                getToken={getToken}
              />
            ))}
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
