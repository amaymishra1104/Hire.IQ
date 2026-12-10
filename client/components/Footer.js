"use client";

import Link from "next/link";
import { RadialSpikeMark } from "./TopNav";

export default function Footer() {
  return (
    <footer style={{
      backgroundColor: "var(--sheet)",
      color: "var(--ink-soft)",
      padding: "48px 24px 36px",
      borderTop: "1px solid var(--rule)",
    }}>
      <div style={{ maxWidth: 1120, margin: "0 auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 36, marginBottom: 36 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <RadialSpikeMark size={18} color="var(--ink)" />
              <span className="font-heading" style={{ fontSize: 20, fontWeight: 700, color: "var(--ink)" }}>
                Hire.<span style={{ color: "var(--pen-blue)" }}>IQ</span>
              </span>
            </div>
            <p style={{ fontSize: 14, lineHeight: 1.6, color: "var(--ink-soft)", maxWidth: 280 }}>
              Interview practice with rubric-based scoring and marked feedback.
            </p>
          </div>

          <div>
            <h4 className="font-ui" style={{ fontSize: 13, fontWeight: 600, color: "var(--ink)", marginBottom: 12 }}>
              Platform
            </h4>
            <ul className="font-ui" style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8, fontSize: 14 }}>
              <li><Link href="/" style={{ color: "var(--ink-soft)", textDecoration: "none" }}>Practice</Link></li>
              <li><Link href="/mentor" style={{ color: "var(--ink-soft)", textDecoration: "none" }}>Mentor</Link></li>
              <li><Link href="/profile" style={{ color: "var(--ink-soft)", textDecoration: "none" }}>Profile</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-ui" style={{ fontSize: 13, fontWeight: 600, color: "var(--ink)", marginBottom: 12 }}>
              Interviews
            </h4>
            <ul className="font-ui" style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8, fontSize: 14 }}>
              <li>Technical</li>
              <li>HR &amp; Culture</li>
              <li>System Design</li>
              <li>Coding Round</li>
            </ul>
          </div>
        </div>

        <div className="font-ui" style={{
          paddingTop: 24,
          borderTop: "1px solid var(--rule)",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          fontSize: 13,
          color: "var(--ink-soft)",
        }}>
          <div>© {new Date().getFullYear()} Hire.IQ</div>
        </div>
      </div>
    </footer>
  );
}
