"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import {
  Loader2,
  Mic, MicOff, Rocket,
  Volume2, VolumeX, Code2, CheckCircle
} from "lucide-react";
import { apiFetchSSE, apiGet, apiPost } from "@/lib/api";
import { toast } from "@/lib/toast";
import { speak as ttsSpeak, cancelSpeech, loadElevenLabsKey, saveElevenLabsKey } from "@/lib/tts";
import { DeepgramSTT, loadDeepgramKey, saveDeepgramKey } from "@/lib/deepgramSTT";
import CompanyPicker from "@/components/CompanyPicker";
import InterviewerAvatar from "@/components/InterviewerAvatar";
import ResumeUpload from "@/components/ResumeUpload";
import TopNav from "@/components/TopNav";
import Footer from "@/components/Footer";
import { useAuth, useUser } from "@clerk/nextjs";
import dynamic from "next/dynamic";

const CodeEditor = dynamic(() => import("@/components/CodeEditor"), { ssr: false });

// ─── Typewriter ───────────────────────────────────────────────────────────────
function TypewriterText({ text, delay = 14 }) {
  const [state, setState] = useState({ text, count: 0 });
  const count = state.text === text ? state.count : 0;
  useEffect(() => {
    let i = 0;
    const id = setInterval(() => {
      i++;
      setState({ text, count: i });
      if (i >= text.length) clearInterval(id);
    }, delay);
    return () => clearInterval(id);
  }, [text, delay]);
  return <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.65, color: "var(--ink)", margin: 0 }}>{text.slice(0, count)}</p>;
}

// ─── Chat Message ─────────────────────────────────────────────────────────────
function ChatMessage({ msg, isLast, streaming }) {
  const [showIdeal, setShowIdeal] = useState(false);
  const ev = msg.evaluation;
  const isAi = msg.role === "ai";

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      style={{
        display: "flex",
        justifyContent: isAi ? "flex-start" : "flex-end",
        paddingLeft: msg.isFollowUp ? 24 : 0,
        marginBottom: 16,
      }}
    >
      <div className="sheet-panel" style={{
        maxWidth: "88%",
        padding: "14px 18px",
        backgroundColor: isAi ? "var(--sheet)" : "var(--paper)",
        color: "var(--ink)",
        fontSize: 15,
        lineHeight: 1.6,
      }}>
        {/* Streaming typewriter only on the very last AI message while streaming */}
        {isAi && isLast && streaming
          ? <TypewriterText text={msg.text} />
          : <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{msg.text}</p>
        }

        {/* Evaluation box */}
        {ev && (() => {
          const isUnavailable = ev.unavailable || typeof ev.score !== "number";
          const scoreColor = ev.score >= 7 ? "var(--success-ink)" : ev.score >= 5 ? "var(--warning)" : "var(--mark-red)";
          const barColor = ev.score >= 7 ? "var(--success)" : ev.score >= 5 ? "var(--warning)" : "var(--mark-red)";
          return (
            <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--rule)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span className="font-ui" style={{ fontSize: 12, color: "var(--ink-soft)", fontWeight: 600 }}>
                  Evaluation score
                </span>
                {isUnavailable ? (
                  <span className="font-code" style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-soft)" }}>
                    Evaluation unavailable
                  </span>
                ) : (
                  <span className="font-code" style={{ fontSize: 16, fontWeight: 700, color: scoreColor }}>
                    {ev.score}<span style={{ fontSize: 12, opacity: 0.65 }}>/10</span>
                  </span>
                )}
              </div>
              {!isUnavailable && (
                <div style={{ width: "100%", height: 4, backgroundColor: "var(--rule)", borderRadius: 2, marginBottom: 10 }}>
                  <div style={{ width: `${ev.score * 10}%`, height: "100%", backgroundColor: barColor, borderRadius: 2 }} />
                </div>
              )}
              {ev.time_complexity && (
                <div className="font-code" style={{ display: "flex", gap: 12, marginBottom: 8, fontSize: 12, color: "var(--ink-soft)" }}>
                  <span>Time: {ev.time_complexity}</span>
                  <span>Space: {ev.space_complexity}</span>
                </div>
              )}
              {ev.suggestions && (
                <p style={{ margin: "0 0 10px", fontSize: 14, color: "var(--ink-soft)" }}>
                  {ev.suggestions}
                </p>
              )}
              {ev.ideal_answer && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowIdeal(p => !p)}
                    className="btn-secondary"
                    style={{ minHeight: 34, fontSize: 12, padding: "4px 10px" }}
                  >
                    {showIdeal ? "Hide ideal answer" : "Show ideal answer"}
                  </button>
                  {showIdeal && (
                    <div style={{ marginTop: 10, padding: "12px 14px", backgroundColor: "var(--paper)", border: "1px solid var(--rule)", borderRadius: "var(--radius-sm)", fontSize: 14, color: "var(--ink)", lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
                      {ev.ideal_answer}
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })()}
      </div>
    </motion.div>
  );
}

// ─── Landing Hero ─────────────────────────────────────────────────────────────
const SESSION_STEPS = [
  {
    num: "1",
    title: "Pick a role and company style",
    desc: "Choose your target role, company focus, interviewer style, and round type, and optionally paste or upload resume context.",
  },
  {
    num: "2",
    title: "Answer by voice or text",
    desc: "Questions stream in real time. Reply by typing, using Deepgram voice input, or writing and running code in the Monaco workspace.",
  },
  {
    num: "3",
    title: "Get marked with a score and suggestions",
    desc: "Each answer is scored from 0 to 10 with strengths, gaps, one concrete suggestion, and a stronger answer to compare.",
  },
  {
    num: "4",
    title: "Review your weak spots in Mentor",
    desc: "Completed sessions stay in Profile. Use Mentor to turn recurring weaknesses into a 4-week practice plan.",
  },
];

const RUBRIC_BANDS = [
  { range: "0–2", label: "Missing, off-topic, or fundamentally incorrect" },
  { range: "3–4", label: "Surface-level or fragmented; misses core concepts or has major bugs" },
  { range: "5–6", label: "Partially correct; covers basics but lacks depth, clarity, or edge cases" },
  { range: "7–8", label: "Genuinely good; accurate, well-structured, solid trade-off and complexity awareness" },
  { range: "9–10", label: "Exceptional; thorough, precise, insightful, handles edge cases cleanly" },
];

const SAMPLE_RUBRIC_ROWS = [
  { label: "Problem solving", score: 6 },
  { label: "Communication", score: 7 },
  { label: "Technical depth", score: 5 },
];

function LandingHero({ onStart }) {
  return (
    <div style={{ width: "100%", maxWidth: 1120, margin: "0 auto", paddingTop: 24, paddingBottom: 48 }}>
      {/* Two-column hero */}
      <section className="hero-grid" style={{ marginBottom: 72 }}>
        {/* Left column */}
        <div>
          <h1
            className="font-heading"
            style={{
              fontSize: "clamp(32px, 4.4vw, 48px)",
              lineHeight: 1.1,
              margin: "0 0 20px",
              color: "var(--ink)",
            }}
          >
            Get your answers marked before the real interview.
          </h1>
          <p style={{ fontSize: 17, color: "var(--ink-soft)", lineHeight: 1.65, maxWidth: 520, margin: "0 0 28px" }}>
            Practice with an AI interviewer for your target role and company. Every answer comes back with a score out of 10, what you got right, what to fix, and a stronger answer to compare.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 18 }}>
            <button type="button" onClick={onStart} className="btn-primary">
              Start a practice interview
            </button>
            <a
              href="#how-scoring-works"
              className="font-ui"
              style={{
                color: "var(--pen-blue)",
                fontSize: 15,
                fontWeight: 600,
                textDecoration: "underline",
                textUnderlineOffset: 4,
                minHeight: 44,
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              How scoring works
            </a>
          </div>
        </div>

        {/* Right column — Sample marked answer sheet */}
        <div
          className="sheet-panel sample-sheet"
          aria-label="Sample marked answer debrief"
          style={{ padding: "22px 24px", position: "relative" }}
        >
          {/* Sheet header with circled 6/10 */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              paddingBottom: 14,
              marginBottom: 16,
              borderBottom: "1px solid var(--rule)",
            }}
          >
            <span className="font-ui" style={{ fontSize: 13, fontWeight: 600, color: "var(--ink-soft)" }}>
              Sample debrief
            </span>

            <div style={{ position: "relative", width: 76, height: 42, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span className="font-code" style={{ fontSize: 18, fontWeight: 700, color: "var(--mark-red)" }}>
                6/10
              </span>
              <svg
                viewBox="0 0 80 44"
                aria-hidden="true"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", pointerEvents: "none" }}
              >
                <path
                  d="M 42 4 C 66 3, 77 14, 74 24 C 71 36, 48 41, 24 39 C 7 37, 3 24, 9 14 C 15 5, 34 3, 50 6"
                  fill="none"
                  stroke="var(--mark-red)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  className="mark-circle-draw"
                  style={{ "--stroke-len": 230 }}
                />
              </svg>
            </div>
          </div>

          {/* Question */}
          <p className="font-ui" style={{ fontSize: 14, fontWeight: 600, color: "var(--ink)", margin: "0 0 12px" }}>
            How would you design a rate limiter for a public API?
          </p>

          {/* Candidate answer with yellow highlights, SVG red underlines, and Caveat margin notes */}
          <div style={{ position: "relative", paddingLeft: 12, borderLeft: "2px solid var(--rule)", marginBottom: 18 }}>
            <p style={{ fontSize: 15, lineHeight: 1.75, color: "var(--ink)", margin: "0 0 6px" }}>
              I&apos;d track requests per API key in Redis using{" "}
              <span style={{ position: "relative", display: "inline-block" }}>
                <span className="highlight-mark">a sliding counter</span>
                <svg
                  viewBox="0 0 140 8"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  style={{ position: "absolute", left: 0, bottom: -3, width: "100%", height: 6, pointerEvents: "none" }}
                >
                  <path
                    d="M 2 5 Q 70 1, 138 5"
                    fill="none"
                    stroke="var(--mark-red)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className="mark-draw-1"
                    style={{ "--stroke-len": 150 }}
                  />
                </svg>
              </span>{" "}
              <span className="margin-note mark-note-1" style={{ fontSize: 18, marginLeft: 6, display: "inline-block" }}>
                ← name the algorithm
              </span>
              {" "}and enforce{" "}
              <span style={{ position: "relative", display: "inline-block" }}>
                <span className="highlight-mark">a fixed limit per minute</span>
                <svg
                  viewBox="0 0 180 8"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  style={{ position: "absolute", left: 0, bottom: -3, width: "100%", height: 6, pointerEvents: "none" }}
                >
                  <path
                    d="M 2 4 Q 90 7, 178 4"
                    fill="none"
                    stroke="var(--mark-red)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className="mark-draw-2"
                    style={{ "--stroke-len": 190 }}
                  />
                </svg>
              </span>
              . When traffic goes over the cap, the gateway returns HTTP 429.
            </p>
            <p className="margin-note mark-note-2" style={{ fontSize: 18, margin: "4px 0 0" }}>
              ↑ what happens at the window edge?
            </p>
          </div>

          {/* Three small rubric rows */}
          <div style={{ borderTop: "1px solid var(--rule)", paddingTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            {SAMPLE_RUBRIC_ROWS.map((row) => (
              <div key={row.label} style={{ display: "grid", gridTemplateColumns: "130px 1fr 38px", alignItems: "center", gap: 10 }}>
                <span className="font-ui" style={{ fontSize: 13, color: "var(--ink-soft)", fontWeight: 500 }}>
                  {row.label}
                </span>
                <div style={{ height: 6, backgroundColor: "var(--paper)", borderRadius: 2, overflow: "hidden", border: "1px solid var(--rule)" }}>
                  <div
                    style={{
                      width: `${row.score * 10}%`,
                      height: "100%",
                      backgroundColor: row.score >= 7 ? "var(--success)" : "var(--warning)",
                    }}
                  />
                </div>
                <span className="font-code" style={{ fontSize: 12, color: "var(--ink)", textAlign: "right", fontWeight: 600 }}>
                  {row.score}/10
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 1: What happens in a session */}
      <section style={{ borderTop: "1px solid var(--rule)", paddingTop: 48, marginBottom: 56 }}>
        <h2 className="font-heading" style={{ fontSize: 26, margin: "0 0 24px", color: "var(--ink)" }}>
          What happens in a session
        </h2>
        <div className="steps-grid">
          {SESSION_STEPS.map((step) => (
            <div key={step.num} className="sheet-panel" style={{ padding: 20 }}>
              <div className="font-code" style={{ fontSize: 13, fontWeight: 600, color: "var(--pen-blue)", marginBottom: 8 }}>
                {step.num}.
              </div>
              <h3 className="font-heading" style={{ fontSize: 17, fontWeight: 600, margin: "0 0 8px", color: "var(--ink)" }}>
                {step.title}
              </h3>
              <p style={{ fontSize: 15, color: "var(--ink-soft)", lineHeight: 1.6, margin: 0 }}>
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: How an answer is scored */}
      <section id="how-scoring-works" style={{ borderTop: "1px solid var(--rule)", paddingTop: 48, marginBottom: 56 }}>
        <h2 className="font-heading" style={{ fontSize: 26, margin: "0 0 12px", color: "var(--ink)" }}>
          How an answer is scored
        </h2>
        <p style={{ fontSize: 16, color: "var(--ink-soft)", maxWidth: 720, margin: "0 0 24px" }}>
          Each session runs up to 5 questions. After each answer, the evaluator grades your response on a 0–10 rubric (scores are clamped to 0–10) and adapts the next question&apos;s difficulty between Easy, Medium, and Hard.
        </p>

        <div className="two-col-grid">
          <div className="sheet-panel" style={{ padding: 24 }}>
            <h3 className="font-heading" style={{ fontSize: 17, fontWeight: 600, margin: "0 0 14px" }}>
              0–10 scoring rubric
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {RUBRIC_BANDS.map((band) => (
                <div key={band.range} style={{ display: "grid", gridTemplateColumns: "54px 1fr", gap: 12, alignItems: "baseline" }}>
                  <span className="font-code" style={{ fontSize: 13, fontWeight: 600, color: "var(--mark-red)" }}>
                    {band.range}
                  </span>
                  <span style={{ fontSize: 15, color: "var(--ink)", lineHeight: 1.55 }}>
                    {band.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="sheet-panel" style={{ padding: 24 }}>
            <h3 className="font-heading" style={{ fontSize: 17, fontWeight: 600, margin: "0 0 14px" }}>
              What every marked answer includes
            </h3>
            <ul style={{ paddingLeft: 20, margin: "0 0 14px", fontSize: 15, color: "var(--ink)", lineHeight: 1.65 }}>
              <li>One-sentence notes on correctness, clarity, and inferred confidence.</li>
              <li>Detected strengths, detected weaknesses, and one specific suggestion to fix.</li>
              <li>A concise ideal answer to compare against your response.</li>
              <li>Time and space complexity estimates during Coding Rounds.</li>
            </ul>
            <p className="font-ui" style={{ fontSize: 13, color: "var(--ink-soft)", margin: 0, lineHeight: 1.55 }}>
              If the model returns malformed output, the server retries once. If parsing still fails, the turn is marked unavailable instead of storing a guess and is excluded from averages.
            </p>
          </div>
        </div>
      </section>

      {/* Closing line */}
      <section style={{ borderTop: "1px solid var(--rule)", paddingTop: 36, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
        <p style={{ fontSize: 17, color: "var(--ink)", margin: 0 }}>
          Ready for a 5-question round with marked feedback?
        </p>
        <button type="button" onClick={onStart} className="btn-primary">
          Start a practice interview
        </button>
      </section>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function Page() {
  const { user } = useUser();
  const { isSignedIn, getToken } = useAuth();

  const [view, setView] = useState("hero");

  // Setup
  const [role, setRole] = useState("Senior Frontend Engineer");
  const [company, setCompany] = useState("Agnostic");
  const [persona, setPersona] = useState("Harsh Tech Lead");
  const [interviewType, setInterviewType] = useState("Technical");
  const [candidateNameInput, setCandidateNameInput] = useState(null);
  const candidateName = candidateNameInput ?? user?.fullName ?? "";
  const [candidateResume, setCandidateResume] = useState("");

  // Interview state
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [userAnswer, setUserAnswer] = useState("");
  const [codeAnswer, setCodeAnswer] = useState("// Write your solution here...\nfunction solution() {\n\n}");
  const [codeLanguage, setCodeLanguage] = useState("javascript");
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [sttInstance, setSttInstance] = useState(null);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [showCodeWorkspace, setShowCodeWorkspace] = useState(false);
  const [difficulty, setDifficulty] = useState("Medium");
  const [scorecardData, setScorecardData] = useState(null);
  const [isComplete, setIsComplete] = useState(false);

  // ── CRITICAL: scroll the CHAT CONTAINER, not the page ───────────────────
  const chatContainerRef = useRef(null);
  const scrollToBottom = () => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  };

  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, [view]);
  useEffect(() => { scrollToBottom(); }, [messages, loading]);

  // ── Speak helper using correct tts.js signature ───────────────────────────
  const speakText = (text) => {
    if (!ttsEnabled || !text) return;
    ttsSpeak(text, persona, loadElevenLabsKey() || "", {
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  // ── START SESSION via /interview/stream-start ─────────────────────────────
  const handleStartSession = async () => {
    if (!isSignedIn) {
      toast.error("Please sign in first to start an interview.");
      return;
    }

    setView("interview");
    window.scrollTo({ top: 0, behavior: "instant" });
    setLoading(true);
    setStreaming(true);
    setMessages([]);
    setIsComplete(false);

    const isCodingRound = interviewType === "Coding Round";
    let accum = "";

    await apiFetchSSE(
      "/interview/stream-start",
      {
        role,
        candidateName: candidateName || "Candidate",
        resumeContext: candidateResume || undefined,
        isCodingRound,
      },
      getToken,
      {
        onChunk: (chunk) => {
          accum += chunk;
          setMessages([{ role: "ai", text: accum }]);
        },
        onSession: (sId) => setSessionId(sId),
        onDone: () => {
          setLoading(false);
          setStreaming(false);
          speakText(accum);
        },
        onError: (err) => {
          setLoading(false);
          setStreaming(false);
          toast.error(err);
        },
      }
    );
  };

  // ── SUBMIT ANSWER via /interview/answer (reliable single-call endpoint) ───
  const handleSubmitAnswer = async () => {
    const combinedAnswer = showCodeWorkspace
      ? `${userAnswer}\n\n[Code Submission]:\n${codeAnswer}`
      : userAnswer;
    if (!combinedAnswer.trim() || loading || !sessionId) return;

    const isCodingRound = interviewType === "Coding Round";

    // 1. Immediately show user's message
    setMessages(prev => [...prev, { role: "user", text: combinedAnswer }]);
    setUserAnswer("");
    setLoading(true);

    try {
      // 2. Call /interview/answer — evaluates + generates next Q in one shot
      const res = await apiPost(
        "/interview/answer",
        {
          sessionId,
          answer: combinedAnswer,
          resumeContext: candidateResume || undefined,
          isCodingRound,
          candidateName: candidateName || "Candidate",
        },
        getToken
      );

      const { evaluation, isComplete: done, sessionSummary } = res.data;

      // 3. Update difficulty badge
      if (sessionSummary?.currentDifficulty) setDifficulty(sessionSummary.currentDifficulty);

      if (done) {
        setIsComplete(true);
        setMessages(prev => [...prev, {
          role: "ai",
          text: "🎉 Excellent work! You've completed all interview questions. Click 'Finish & Get Scorecard' for your full performance debrief.",
          evaluation,
        }]);
      } else {
        // 4. Stream next question using /interview/stream-next for visual effect
        let nextAccum = "";
        setStreaming(true);

        await apiFetchSSE(
          "/interview/stream-next",
          {
            sessionId,
            answer: combinedAnswer,
            isCodingRound,
            candidateName: candidateName || "Candidate",
            resumeContext: candidateResume || undefined,
            evaluationScore: evaluation?.unavailable ? null : evaluation?.score ?? 5,
            nextDifficulty: sessionSummary?.currentDifficulty || difficulty,
          },
          getToken,
          {
            onChunk: (chunk) => {
              nextAccum += chunk;
              // Add or replace the pending AI message (with evaluation attached)
              setMessages(prev => {
                const last = prev[prev.length - 1];
                // If we already have a pending AI message from this round, update it
                if (last?.role === "ai" && last._isStreaming) {
                  return [...prev.slice(0, -1), { role: "ai", text: nextAccum, evaluation, _isStreaming: true }];
                }
                return [...prev, { role: "ai", text: nextAccum, evaluation, _isStreaming: true }];
              });
            },
            onDone: () => {
              // Finalize message — remove _isStreaming flag
              setMessages(prev => {
                const last = prev[prev.length - 1];
                if (last?.role === "ai" && last._isStreaming) {
                  const { _isStreaming, ...clean } = last;
                  return [...prev.slice(0, -1), clean];
                }
                return prev;
              });
              setStreaming(false);
              setLoading(false);
              speakText(nextAccum);
            },
            onError: (err) => {
              setStreaming(false);
              setLoading(false);
              toast.error(err);
            },
          }
        );
        return; // loading is set to false inside the SSE callback above
      }
    } catch (err) {
      toast.error(err?.response?.data?.error || "Failed to process answer. Check backend is running.");
    } finally {
      // Only set loading false here if not streaming (streaming sets its own)
      if (!streaming) setLoading(false);
    }
  };

  // ── STT Toggle ────────────────────────────────────────────────────────────
  const toggleSTT = () => {
    const dgKey = loadDeepgramKey();
    if (!dgKey) {
      const inputKey = prompt("Enter your Deepgram API Key for live voice STT:");
      if (inputKey) saveDeepgramKey(inputKey);
      else return;
    }
    if (isListening) {
      sttInstance?.stop();
      setIsListening(false);
    } else {
      const stt = new DeepgramSTT(
        (text) => setUserAnswer(p => (p ? p + " " + text : text)),
        (err) => toast.error(`STT error: ${err}`),
        () => setIsListening(true),
        () => setIsListening(false)
      );
      stt.start();
      setSttInstance(stt);
    }
  };

  // ── Finish & Scorecard ────────────────────────────────────────────────────
  const handleFinishSession = async () => {
    if (!sessionId) { setView("hero"); return; }
    setLoading(true);
    try {
      const res = await apiGet(`/interview/session/${sessionId}`, getToken);
      setScorecardData(res.data);
      setView("scorecard");
    } catch {
      toast.error("Could not fetch scorecard.");
      setView("hero");
    } finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", backgroundColor: "var(--paper)", color: "var(--ink)" }}>
      <TopNav />

      {/* ── Main Content ───────────────────────────────────────────────────── */}
      <main style={{ flex: 1, position: "relative", zIndex: 10, padding: "32px 24px" }}>

        {/* HERO */}
        {view === "hero" && <LandingHero onStart={() => setView("setup")} />}

        {/* SETUP */}
        {view === "setup" && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} style={{ maxWidth: 880, margin: "0 auto" }}>
            <button className="btn-secondary" onClick={() => setView("hero")} style={{ marginBottom: 16 }}>← Back</button>
            <h1 className="font-heading" style={{ fontSize: 32, margin: "0 0 8px" }}>Configure your practice round</h1>
            <p style={{ fontSize: 16, color: "var(--ink-soft)", marginBottom: 28 }}>Select your target role, company, interviewer persona, and round type.</p>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, marginBottom: 24 }}>
              <div className="sheet-panel" style={{ padding: 24 }}>
                <label className="field-label">Target role</label>
                <input className="input-field" value={role} onChange={e => setRole(e.target.value)} placeholder="e.g. Senior Fullstack Engineer" style={{ marginBottom: 12 }} />
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 20 }}>
                  {["Senior Frontend", "Backend Architect", "AI Specialist", "Engineering Lead"].map(r => (
                    <button key={r} type="button" onClick={() => setRole(r)} className="font-ui" style={{ fontSize: 12, padding: "6px 10px", borderRadius: "var(--radius-sm)", border: role === r ? "1px solid var(--pen-blue)" : "1px solid var(--rule)", background: role === r ? "var(--paper)" : "var(--sheet)", color: "var(--ink)", cursor: "pointer" }}>{r}</button>
                  ))}
                </div>
                <label className="field-label">Your name</label>
                <input className="input-field" value={candidateName} onChange={e => setCandidateNameInput(e.target.value)} placeholder="Your Name" />
              </div>
              <div className="sheet-panel" style={{ padding: 24 }}>
                <CompanyPicker value={company} onChange={setCompany} />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, marginBottom: 24 }}>
              <div className="sheet-panel" style={{ padding: 24 }}>
                <label className="field-label" style={{ marginBottom: 12 }}>Round type</label>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  {["Technical", "HR & Culture", "System Design", "Coding Round"].map(t => (
                    <button key={t} type="button" onClick={() => { setInterviewType(t); if (t === "Coding Round") setShowCodeWorkspace(true); }} className="font-ui" style={{ padding: "10px 12px", minHeight: 44, borderRadius: "var(--radius-sm)", fontSize: 13, fontWeight: 500, cursor: "pointer", backgroundColor: interviewType === t ? "var(--paper)" : "var(--sheet)", border: interviewType === t ? "1.5px solid var(--pen-blue)" : "1px solid var(--rule)", color: interviewType === t ? "var(--ink)" : "var(--ink-soft)", textAlign: "center" }}>{t}</button>
                  ))}
                </div>
              </div>
              <div className="sheet-panel" style={{ padding: 24 }}>
                <label className="field-label" style={{ marginBottom: 12 }}>Interviewer style</label>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {[
                    { name: "Harsh Tech Lead", desc: "Direct, deep probing, zero tolerance for fluff" },
                    { name: "Friendly Microsoft HR", desc: "Warm, behavioral STAR methodology" },
                    { name: "Chaotic Startup Founder", desc: "Fast-paced, practical product trade-offs" },
                  ].map(p => (
                    <button key={p.name} type="button" onClick={() => setPersona(p.name)} className="font-ui" style={{ padding: "10px 14px", borderRadius: "var(--radius-sm)", fontSize: 13, cursor: "pointer", textAlign: "left", backgroundColor: persona === p.name ? "var(--paper)" : "var(--sheet)", border: persona === p.name ? "1.5px solid var(--pen-blue)" : "1px solid var(--rule)" }}>
                      <div style={{ fontWeight: 600, color: "var(--ink)" }}>{p.name}</div>
                      <div style={{ fontSize: 12, color: "var(--ink-soft)" }}>{p.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="sheet-panel" style={{ padding: 24, marginBottom: 32 }}>
              <ResumeUpload value={candidateResume} onChange={setCandidateResume} />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 14 }}>
              <button className="btn-secondary" onClick={() => setView("hero")}>Cancel</button>
              <button className="btn-primary" onClick={handleStartSession} style={{ padding: "12px 28px", fontSize: 15 }}>
                <Rocket size={16} /> Begin Interview Session
              </button>
            </div>
          </motion.div>
        )}

        {/* INTERVIEW ROOM */}
        {view === "interview" && (
          <div style={{ maxWidth: 1280, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>
            {/* Status bar */}
            <div className="sheet-panel" style={{ padding: "14px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <InterviewerAvatar persona={persona} isSpeaking={isSpeaking} isListening={isListening} size={42} />
                <div>
                  <h3 className="font-heading" style={{ fontSize: 18, margin: 0, color: "var(--ink)" }}>{role} · {company}</h3>
                  <span className="font-ui" style={{ fontSize: 13, color: "var(--ink-soft)" }}>{persona} ({interviewType})</span>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <button type="button" onClick={() => { if (ttsEnabled) cancelSpeech(); setTtsEnabled(p => !p); }} className="btn-secondary" style={{ fontSize: 13 }}>
                  {ttsEnabled ? <Volume2 size={14} color="var(--success)" /> : <VolumeX size={14} color="var(--ink-soft)" />}
                  <span>{ttsEnabled ? "Voice On" : "Muted"}</span>
                </button>
                <button type="button" onClick={() => setShowCodeWorkspace(p => !p)} className="btn-secondary" style={{ fontSize: 13, background: showCodeWorkspace ? "var(--paper)" : "var(--sheet)" }}>
                  <Code2 size={14} color="var(--pen-blue)" />
                  <span>{showCodeWorkspace ? "Hide Editor" : "Open Code Editor"}</span>
                </button>
                <span className="font-code" style={{ padding: "8px 12px", border: "1px solid var(--rule)", borderRadius: "var(--radius-sm)", backgroundColor: "var(--paper)", fontSize: 13 }}>
                  Difficulty: <strong style={{ color: "var(--pen-blue)", marginLeft: 4 }}>{difficulty}</strong>
                </span>
                <button className="btn-secondary" onClick={handleFinishSession} disabled={loading} style={{ fontSize: 13 }}>
                  {loading && !streaming ? <Loader2 size={14} className="animate-spin" /> : "Finish & Scorecard"}
                </button>
              </div>
            </div>

            {/* Workspace */}
            <div style={{ display: "grid", gridTemplateColumns: showCodeWorkspace ? "1fr 1fr" : "1fr", gap: 20 }}>
              {/* Chat panel — FIXED SCROLL: uses ref on container, not scrollIntoView */}
              <div className="sheet-panel" style={{ display: "flex", flexDirection: "column", height: 620 }}>
                {/* Scrollable message area */}
                <div
                  ref={chatContainerRef}
                  style={{ flex: 1, overflowY: "auto", padding: "20px 20px 0 20px" }}
                >
                  {messages.map((m, idx) => (
                    <ChatMessage
                      key={idx}
                      msg={m}
                      isLast={idx === messages.length - 1}
                      streaming={streaming && idx === messages.length - 1 && m.role === "ai"}
                    />
                  ))}
                  {loading && messages.length === 0 && (
                    <div className="font-ui" style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--ink-soft)", padding: 12 }}>
                      <Loader2 size={18} color="var(--pen-blue)" className="animate-spin" />
                      <span>Starting your interview session...</span>
                    </div>
                  )}
                  {loading && !streaming && messages.length > 0 && (
                    <div className="font-ui" style={{ display: "flex", alignItems: "center", gap: 8, paddingLeft: 8, marginBottom: 16, fontSize: 13, color: "var(--ink-soft)" }}>
                      <Loader2 size={14} color="var(--pen-blue)" className="animate-spin" />
                      <span>Marking your answer...</span>
                    </div>
                  )}
                </div>

                {/* Answer input */}
                <div style={{ padding: "12px 20px 20px", borderTop: "1px solid var(--rule)" }}>
                  {isComplete ? (
                    <div style={{ textAlign: "center", padding: "12px 0" }}>
                      <CheckCircle size={24} color="var(--success)" style={{ margin: "0 auto 8px" }} />
                      <p className="font-ui" style={{ fontSize: 14, color: "var(--ink-soft)", margin: 0 }}>Interview complete — review your results above.</p>
                    </div>
                  ) : (
                    <>
                      <textarea
                        className="input-field"
                        rows={3}
                        placeholder={isListening ? "Listening to your voice..." : "Type your answer (Enter to submit, Shift+Enter for newline)..."}
                        value={userAnswer}
                        onChange={e => setUserAnswer(e.target.value)}
                        onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSubmitAnswer(); } }}
                        disabled={loading}
                        style={{ marginBottom: 10, resize: "none" }}
                      />
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <button type="button" onClick={toggleSTT} className="btn-secondary" style={{ backgroundColor: isListening ? "var(--mark-red)" : "var(--sheet)", color: isListening ? "#FFFFFF" : "var(--ink)" }}>
                          {isListening ? <MicOff size={15} /> : <Mic size={15} color="var(--pen-blue)" />}
                          <span>{isListening ? "Stop Voice" : "Live STT"}</span>
                        </button>
                        <button className="btn-primary" onClick={handleSubmitAnswer} disabled={loading || !userAnswer.trim()}>
                          {loading ? <Loader2 size={15} className="animate-spin" /> : "Submit Answer"}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Code Editor */}
              {showCodeWorkspace && (
                <div style={{ height: 620 }}>
                  <CodeEditor
                    value={codeAnswer}
                    onChange={setCodeAnswer}
                    language={codeLanguage}
                    onLanguageChange={setCodeLanguage}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* SCORECARD */}
        {view === "scorecard" && scorecardData && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} style={{ maxWidth: 860, margin: "0 auto" }}>
            <div className="sheet-panel" style={{ padding: 36, marginBottom: 32 }}>
              <p className="font-ui" style={{ fontSize: 13, fontWeight: 600, color: "var(--pen-blue)", margin: "0 0 8px" }}>Session debrief</p>
              <h1 className="font-heading" style={{ fontSize: 32, margin: "0 0 8px" }}>{scorecardData.role} interview debrief</h1>
              <p className="font-ui" style={{ fontSize: 14, color: "var(--ink-soft)", margin: "0 0 28px" }}>Company: {scorecardData.company} · Persona: {scorecardData.persona}</p>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 32 }}>
                <div style={{ backgroundColor: "var(--paper)", border: "1px solid var(--rule)", padding: 20, borderRadius: "var(--radius-sm)" }}>
                  <h4 className="font-ui" style={{ fontSize: 13, fontWeight: 600, color: "var(--success-ink)", marginBottom: 10 }}>Strengths</h4>
                  {(scorecardData.globalStrengths || []).map((s, i) => <div key={i} style={{ fontSize: 14, color: "var(--ink)", marginBottom: 4 }}>+ {s}</div>)}
                </div>
                <div style={{ backgroundColor: "var(--paper)", border: "1px solid var(--rule)", padding: 20, borderRadius: "var(--radius-sm)" }}>
                  <h4 className="font-ui" style={{ fontSize: 13, fontWeight: 600, color: "var(--mark-red)", marginBottom: 10 }}>Improvements</h4>
                  {(scorecardData.globalWeaknesses || []).map((w, i) => <div key={i} style={{ fontSize: 14, color: "var(--ink)", marginBottom: 4 }}>— {w}</div>)}
                </div>
              </div>

              <h3 className="font-heading" style={{ fontSize: 20, marginBottom: 16 }}>Question and answer breakdown</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 32 }}>
                {(scorecardData.history || []).map((item, idx) => (
                  <div key={idx} style={{ backgroundColor: "var(--paper)", border: "1px solid var(--rule)", borderRadius: "var(--radius-md)", padding: 18 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                      <span className="font-ui" style={{ fontSize: 13, fontWeight: 600, color: "var(--ink-soft)" }}>Question {idx + 1}</span>
                      {item.evaluation?.unavailable || typeof item.evaluation?.score !== "number" ? (
                        <span className="font-code" style={{ fontSize: 13, fontWeight: 600, color: "var(--ink-soft)" }}>Could not be marked</span>
                      ) : (
                        <span className="font-code" style={{ fontSize: 14, fontWeight: 700, color: "var(--mark-red)" }}>Score: {item.evaluation.score}/10</span>
                      )}
                    </div>
                    <p style={{ fontWeight: 600, fontSize: 15, margin: "0 0 8px" }}>{item.question}</p>
                    <p style={{ fontSize: 14, color: "var(--ink-soft)", margin: "0 0 12px", whiteSpace: "pre-wrap" }}>Your answer: {item.answer}</p>
                    {item.evaluation?.ideal_answer && (
                      <div style={{ backgroundColor: "var(--sheet)", border: "1px solid var(--rule)", padding: 12, borderRadius: "var(--radius-sm)", fontSize: 14, color: "var(--ink)" }}>
                        <strong>Ideal answer:</strong> {item.evaluation.ideal_answer}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <button className="btn-primary" onClick={() => setView("hero")}>Return to Overview</button>
            </div>
          </motion.div>
        )}
      </main>

      <Footer />
    </div>
  );
}
