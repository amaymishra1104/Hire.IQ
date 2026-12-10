"use client";

const PERSONAS = {
  "Harsh Tech Lead":         { initials: "TL", color: "var(--pen-blue)" },
  "Friendly Microsoft HR":   { initials: "HR", color: "var(--success)" },
  "Chaotic Startup Founder": { initials: "SF", color: "var(--warning)" },
};

export default function InterviewerAvatar({ persona, isSpeaking, isListening, size = 44 }) {
  const p = PERSONAS[persona] || PERSONAS["Harsh Tech Lead"];

  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <div
        className="font-ui"
        style={{
          width: size,
          height: size,
          borderRadius: "var(--radius-sm)",
          backgroundColor: "var(--paper)",
          border: `1.5px solid ${isSpeaking ? p.color : "var(--rule)"}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <span style={{ fontSize: size * 0.3, fontWeight: 700, color: p.color }}>
          {p.initials}
        </span>
      </div>

      {isListening && !isSpeaking && (
        <div
          aria-label="Listening"
          style={{
            position: "absolute",
            bottom: -2,
            right: -2,
            width: 12,
            height: 12,
            borderRadius: "50%",
            backgroundColor: "var(--success)",
            border: "2px solid var(--sheet)",
          }}
        />
      )}
    </div>
  );
}
