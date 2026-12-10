"use client";

export default function Footer() {
  return (
    <footer style={{
      backgroundColor: "var(--sheet)",
      color: "var(--ink-soft)",
      borderTop: "1px solid var(--rule)",
      padding: "24px 20px",
    }}>
      <div
        className="font-ui"
        style={{
          maxWidth: 1120,
          margin: "0 auto",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          fontSize: 14,
        }}
      >
        <span style={{ color: "var(--ink-soft)" }}>
          Hire.IQ — Technical &amp; behavioral interview practice
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <a
            href="https://github.com/amaymishra1104/Hire.IQ"
            target="_blank"
            rel="noreferrer"
            style={{
              color: "var(--pen-blue)",
              textDecoration: "none",
              fontWeight: 500,
              minHeight: 44,
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            GitHub repository
          </a>
          <a
            href="https://www.linkedin.com/in/amay-mishra-419766331"
            target="_blank"
            rel="noreferrer"
            style={{
              color: "var(--pen-blue)",
              textDecoration: "none",
              fontWeight: 500,
              minHeight: 44,
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            Author on LinkedIn
          </a>
        </div>
      </div>
    </footer>
  );
}
