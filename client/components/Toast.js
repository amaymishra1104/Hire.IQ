"use client";
import { useState, useEffect } from "react";
import { X, CheckCircle2, AlertCircle, Info } from "lucide-react";
import { subscribeToast } from "@/lib/toast";

const ICONS = {
  success: <CheckCircle2 size={16} color="var(--success)" />,
  error:   <AlertCircle  size={16} color="var(--mark-red)" />,
  info:    <Info         size={16} color="var(--pen-blue)" />,
};

const BORDER = {
  success: "var(--success)",
  error:   "var(--mark-red)",
  info:    "var(--pen-blue)",
};

export default function ToastContainer() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    return subscribeToast(t => {
      setToasts(prev => [...prev, t]);
      setTimeout(() => setToasts(prev => prev.filter(x => x.id !== t.id)), t.duration);
    });
  }, []);

  const dismiss = (id) => setToasts(prev => prev.filter(x => x.id !== id));

  return (
    <div
      aria-live="polite"
      style={{
        position: "fixed", bottom: 24, right: 24, zIndex: 9999,
        display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end",
        pointerEvents: "none",
      }}
    >
      {toasts.map(t => (
        <div
          key={t.id}
          className="sheet-panel"
          style={{
            borderLeft: `4px solid ${BORDER[t.type] || "var(--pen-blue)"}`,
            padding: "12px 16px",
            display: "flex",
            alignItems: "center",
            gap: 12,
            maxWidth: 360,
            fontSize: 14,
            color: "var(--ink)",
            boxShadow: "0 8px 24px rgba(17, 24, 39, 0.08)",
            pointerEvents: "all",
          }}
        >
          <span style={{ flexShrink: 0, display: "flex" }}>{ICONS[t.type]}</span>
          <span className="font-ui" style={{ flex: 1, lineHeight: 1.4 }}>{t.msg}</span>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            aria-label="Dismiss notification"
            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ink-soft)", padding: 8, flexShrink: 0, minWidth: 44, minHeight: 44, display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
