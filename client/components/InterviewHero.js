"use client";

import { getCompany } from "@/lib/companies";

const PREVIEW_LINES = {
  Technical: "Thanks for joining us today. I'd like to start with something practical from your recent work...",
  "HR & Culture": "Great to meet you. Tell me about a time you had to navigate a difficult team situation.",
  "System Design": "Let's walk through a design problem — imagine you're launching a new service at scale.",
  "Coding Round": "I'll share a coding problem. Talk me through your approach as you work through it.",
};

const PERSONA_META = {
  "Harsh Tech Lead": { vibe: "Direct · Deep Probe", avatar: "TL" },
  "Friendly Microsoft HR": { vibe: "Warm · STAR Format", avatar: "HR" },
  "Chaotic Startup Founder": { vibe: "Fast · Trade-offs", avatar: "SF" },
};

export default function InterviewHero({ company, persona, interviewType, role, candidateName }) {
  const co = getCompany(company);
  const meta = PERSONA_META[persona] || { vibe: "Professional", avatar: "AI" };
  const preview = PREVIEW_LINES[interviewType] || PREVIEW_LINES.Technical;

  return (
    <div className="sheet-panel" style={{ overflow: "hidden" }}>
      <div style={{
        padding: "12px 16px",
        borderBottom: "1px solid var(--rule)",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        backgroundColor: "var(--paper)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div className="font-ui" style={{
            width: 32,
            height: 32,
            borderRadius: "var(--radius-sm)",
            backgroundColor: "var(--pen-blue)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 700,
            fontSize: 12,
            color: "#FFFFFF",
          }}>
            {meta.avatar}
          </div>
          <div>
            <p className="font-ui" style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "var(--ink)" }}>{persona}</p>
            <p className="font-ui" style={{ margin: 0, fontSize: 12, color: "var(--ink-soft)" }}>
              {co.name} · {interviewType}
            </p>
          </div>
        </div>
        <span className="font-code" style={{ fontSize: 12, color: "var(--ink-soft)" }}>{meta.vibe}</span>
      </div>

      <div style={{ padding: 16 }}>
        <p className="font-ui" style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-soft)", margin: "0 0 8px" }}>
          {role ? `Preview for ${role}` : "Select a role to preview"}
        </p>
        <div style={{
          backgroundColor: "var(--paper)",
          border: "1px solid var(--rule)",
          borderRadius: "var(--radius-sm)",
          padding: "12px 14px",
        }}>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: "var(--ink)" }}>
            {candidateName ? `Hi ${candidateName}, ` : ""}{preview}
          </p>
        </div>
      </div>
    </div>
  );
}
