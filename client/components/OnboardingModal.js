"use client";

import { useState, useEffect } from "react";
import { X, FileCheck2, Key, Target } from "lucide-react";

const STEPS = [
  {
    icon: FileCheck2,
    title: "Welcome to Hire.IQ",
    body: "Practice technical and behavioral interviews and get every answer marked on a 0–10 rubric with strengths, corrections, and an ideal answer to compare.",
  },
  {
    icon: Key,
    title: "Optional voice keys",
    body: "Interviews run on our Groq-backed server with no LLM key required. You can optionally enter Deepgram or ElevenLabs keys in-session for live transcription and voice playback.",
  },
  {
    icon: Target,
    title: "Pick a target company & role",
    body: "Choose a target role, company style, interviewer style, and round type. Question difficulty adjusts based on your previous score.",
  },
];

export default function OnboardingModal() {
  const [show, setShow] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!localStorage.getItem("Hire_onboarded")) {
      const id = setTimeout(() => setShow(true), 600);
      return () => clearTimeout(id);
    }
  }, []);

  const dismiss = () => {
    if (typeof window !== "undefined") localStorage.setItem("Hire_onboarded", "1");
    setShow(false);
  };

  if (!show) return null;

  const CurrentIcon = STEPS[step].icon;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(17, 24, 39, 0.55)",
        zIndex: 8000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
      onClick={(e) => { if (e.target === e.currentTarget) dismiss(); }}
    >
      <div
        className="sheet-panel"
        style={{
          padding: "32px 28px 24px",
          maxWidth: 460,
          width: "100%",
          position: "relative",
          boxShadow: "0 20px 48px rgba(17, 24, 39, 0.16)",
        }}
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close introduction modal"
          style={{
            position: "absolute",
            top: 12,
            right: 12,
            background: "none",
            border: "none",
            cursor: "pointer",
            color: "var(--ink-soft)",
            minWidth: 44,
            minHeight: 44,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <X size={18} />
        </button>

        {/* Progress indicators */}
        <div style={{ display: "flex", gap: 6, marginBottom: 24 }}>
          {STEPS.map((_, i) => (
            <div
              key={i}
              style={{
                height: 3,
                flex: 1,
                borderRadius: 2,
                backgroundColor: i <= step ? "var(--pen-blue)" : "var(--rule)",
              }}
            />
          ))}
        </div>

        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: "var(--radius-sm)",
            backgroundColor: "var(--paper)",
            border: "1px solid var(--rule)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 16,
          }}
        >
          <CurrentIcon size={20} color="var(--pen-blue)" />
        </div>

        <h2 id="onboarding-title" className="font-heading" style={{ fontSize: 22, color: "var(--ink)", margin: "0 0 10px" }}>
          {STEPS[step].title}
        </h2>

        <p style={{ fontSize: 15, color: "var(--ink-soft)", lineHeight: 1.6, margin: 0 }}>
          {STEPS[step].body}
        </p>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 28 }}>
          <button
            type="button"
            onClick={dismiss}
            className="font-ui"
            style={{
              fontSize: 14,
              color: "var(--ink-soft)",
              background: "none",
              border: "none",
              cursor: "pointer",
              minHeight: 44,
              padding: "0 10px",
            }}
          >
            Skip
          </button>

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep(p => p - 1)}
                className="btn-secondary"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => step < STEPS.length - 1 ? setStep(p => p + 1) : dismiss()}
              className="btn-primary"
            >
              {step < STEPS.length - 1 ? "Next" : "Get started"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
