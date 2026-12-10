"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Sparkles, Key, Target } from "lucide-react";

const STEPS = [
  {
    icon: Sparkles,
    title: "Welcome to Hire.IQ",
    body: "The most realistic, warm editorial AI technical interview simulator. Adaptive questions, live real-time evaluation, and honest scored feedback.",
  },
  {
    icon: Key,
    title: "Zero LLM key setup needed",
    body: "Hire.IQ runs its AI interview pipeline server-side via Groq. You can optionally add Deepgram or ElevenLabs keys in-session for live voice transcription and neural-style TTS.",
  },
  {
    icon: Target,
    title: "Pick a target company & role",
    body: "Choose Google, Netflix, Amazon, or a custom target. Question difficulty tunes dynamically based on every answer you speak or type.",
  },
];

export default function OnboardingModal() {
  const [show, setShow] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!localStorage.getItem("Hire_onboarded")) {
      setTimeout(() => setShow(true), 600);
    }
  }, []);

  const dismiss = () => {
    if (typeof window !== "undefined") localStorage.setItem("Hire_onboarded", "1");
    setShow(false);
  };

  const CurrentIcon = STEPS[step].icon;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(17, 24, 39, 0.55)",
            zIndex: 8000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
          }}
          onClick={e => { if (e.target === e.currentTarget) dismiss(); }}
        >
          <motion.div
            initial={{ scale: 0.96, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="sheet-panel"
            style={{
              padding: "36px 32px 28px",
              maxWidth: 460,
              width: "100%",
              position: "relative",
              boxShadow: "0 20px 48px rgba(17, 24, 39, 0.16)",
            }}
          >
            {/* Close button */}
            <button
              onClick={dismiss}
              aria-label="Close modal"
              style={{
                position: "absolute",
                top: 16,
                right: 16,
                background: "none",
                border: "none",
                cursor: "pointer",
                color: "var(--ink-soft)",
                padding: 8,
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
                  style={{ height: 3, flex: 1, borderRadius: 2, backgroundColor: i <= step ? "var(--pen-blue)" : "var(--rule)" }}
                />
              ))}
            </div>

            {/* Step content */}
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                <div style={{
                  width: 44,
                  height: 44,
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: "var(--paper)",
                  border: "1px solid var(--rule)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 18,
                }}>
                  <CurrentIcon size={22} color="var(--pen-blue)" />
                </div>

                <h2 className="font-heading" style={{ fontSize: 22, color: "var(--ink)", margin: "0 0 10px" }}>
                  {STEPS[step].title}
                </h2>

                <p style={{ fontSize: 15, color: "var(--ink-soft)", lineHeight: 1.6, margin: 0 }}>
                  {STEPS[step].body}
                </p>

                {STEPS[step].cta && (
                  <a
                    href={STEPS[step].cta.href}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      display: "inline-block",
                      marginTop: 14,
                      fontSize: 13,
                      fontWeight: 500,
                      color: "var(--pen-blue)",
                      textDecoration: "underline",
                    }}
                  >
                    {STEPS[step].cta.label}
                  </a>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Modal Footer Controls */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 32 }}>
              <button
                onClick={dismiss}
                className="font-ui"
                style={{
                  fontSize: 14,
                  color: "var(--ink-soft)",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  minHeight: 44,
                  padding: "0 8px",
                }}
              >
                Skip
              </button>

              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                {step > 0 && (
                  <button
                    onClick={() => setStep(p => p - 1)}
                    className="btn-secondary"
                    style={{ padding: "8px 16px", fontSize: 13 }}
                  >
                    ← Back
                  </button>
                )}
                <button
                  onClick={() => step < STEPS.length - 1 ? setStep(p => p + 1) : dismiss()}
                  className="btn-primary"
                  style={{ padding: "8px 20px", fontSize: 13 }}
                >
                  {step < STEPS.length - 1 ? "Next →" : "Let's begin →"}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
