"use client";

import { useState, useRef, useEffect } from "react";
import { FEATURED, searchCompanies, getCompany } from "@/lib/companies";
import { Search, X } from "lucide-react";

export default function CompanyPicker({ value, onChange }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);
  const dropRef = useRef(null);
  const selected = getCompany(value);
  const isFeatured = FEATURED.some(c => c.id === value);
  const results = searchCompanies(query);

  useEffect(() => {
    const handler = (e) => {
      if (!dropRef.current?.contains(e.target) && !inputRef.current?.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const pick = (co) => {
    onChange(co.id);
    setQuery("");
    setOpen(false);
  };

  const clearCustom = () => {
    onChange("Agnostic");
    setQuery("");
  };

  return (
    <div>
      <label htmlFor="company-search-input" className="field-label">Target company</label>

      {/* Featured quick-pick grid */}
      <div className="company-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginBottom: 12 }}>
        {FEATURED.map((co) => {
          const sel = value === co.id;
          return (
            <button
              key={co.id}
              type="button"
              onClick={() => { onChange(co.id); setQuery(""); }}
              title={co.tagline}
              className="font-ui"
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 6,
                padding: "10px 6px",
                minHeight: 44,
                borderRadius: "var(--radius-sm)",
                cursor: "pointer",
                border: sel ? "1.5px solid var(--pen-blue)" : "1px solid var(--rule)",
                background: sel ? "var(--paper)" : "var(--sheet)",
              }}
            >
              <div style={{
                width: 30,
                height: 30,
                borderRadius: "var(--radius-sm)",
                fontWeight: 700,
                fontSize: co.initials.length > 1 ? 10 : 12,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: sel ? "var(--pen-blue)" : "var(--paper)",
                color: sel ? "#FFFFFF" : "var(--ink)",
                border: sel ? "none" : "1px solid var(--rule)",
              }}>
                {co.initials}
              </div>
              <span style={{ fontSize: 12, fontWeight: sel ? 600 : 500, color: sel ? "var(--ink)" : "var(--ink-soft)" }}>
                {co.name}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search input */}
      <div style={{ position: "relative" }} ref={dropRef}>
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          minHeight: 44,
          background: "var(--sheet)",
          border: open ? "1px solid var(--pen-blue)" : "1px solid var(--rule)",
          borderRadius: "var(--radius-sm)",
          padding: "8px 12px",
        }}>
          <Search size={15} color="var(--ink-soft)" />
          <input
            id="company-search-input"
            ref={inputRef}
            value={query}
            onChange={e => { setQuery(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            placeholder={isFeatured ? "Search any company (Google, Netflix, Stripe...)" : `Using: ${selected.name}`}
            className="font-ui"
            style={{
              flex: 1,
              background: "none",
              border: "none",
              outline: "none",
              color: "var(--ink)",
              fontSize: 14,
            }}
          />
          {!isFeatured && (
            <button
              type="button"
              onClick={clearCustom}
              aria-label="Clear selected company"
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--ink-soft)", minWidth: 44, minHeight: 44, padding: 8, display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Dropdown */}
        {open && query && (
          <div className="sheet-panel" style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            left: 0,
            right: 0,
            zIndex: 100,
            overflow: "hidden",
            boxShadow: "0 12px 28px rgba(17, 24, 39, 0.1)",
          }}>
            {results.length === 0 ? (
              <div className="font-ui" style={{ padding: "12px 14px", fontSize: 13, color: "var(--ink-soft)" }}>
                No direct match — using &ldquo;{query}&rdquo; as custom company
                <button
                  type="button"
                  onClick={() => { onChange(query); setQuery(""); setOpen(false); }}
                  className="btn-primary"
                  style={{ marginLeft: 10, minHeight: 44, padding: "8px 12px", fontSize: 13 }}
                >
                  Use it
                </button>
              </div>
            ) : (
              results.map(co => (
                <button
                  key={co.id}
                  type="button"
                  onClick={() => pick(co)}
                  className="font-ui"
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "10px 14px",
                    minHeight: 44,
                    background: value === co.id ? "var(--paper)" : "var(--sheet)",
                    border: "none",
                    cursor: "pointer",
                    textAlign: "left",
                    borderBottom: "1px solid var(--rule)",
                  }}
                >
                  <div style={{
                    width: 28,
                    height: 28,
                    borderRadius: "var(--radius-sm)",
                    background: "var(--paper)",
                    border: "1px solid var(--rule)",
                    color: "var(--ink)",
                    fontSize: co.initials.length > 1 ? 9 : 11,
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}>
                    {co.initials}
                  </div>
                  <div>
                    <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "var(--ink)" }}>{co.name}</p>
                    <p style={{ margin: 0, fontSize: 12, color: "var(--ink-soft)" }}>{co.tagline}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
