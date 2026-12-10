"use client";

import { useEffect, useState } from "react";
import { useAuth, useUser } from "@clerk/nextjs";
import { motion } from "framer-motion";
import {
  ArrowLeft, BrainCircuit, Target, TrendingUp, BookOpen,
  FolderGit2, Sparkles, Loader2, AlertCircle, Download,
  Brain, Zap, ChevronRight, CheckCircle2
} from "lucide-react";

import { apiGet, apiPost } from "@/lib/api";
import { toast } from "@/lib/toast";
import TopNav from "@/components/TopNav";
import Footer from "@/components/Footer";

export default function MentorPage() {
  const { user, isLoaded, isSignedIn } = useUser();
  const { getToken } = useAuth();

  const userId = user?.id;
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [stats, setStats] = useState(null);
  const [roadmap, setRoadmap] = useState(null);
  const [hasData, setHasData] = useState(false);
  const [error, setError] = useState("");
  const [targetRole, setTargetRole] = useState("Fullstack AI Engineer");

  useEffect(() => {
    if (!isLoaded || !userId) return;
    let cancelled = false;
    const loadProfile = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await apiGet(`/mentor/${userId}`, getToken);
        if (cancelled) return;
        setStats(res.data.stats);
        setRoadmap(res.data.roadmap);
        setHasData(res.data.hasData);
        if (res.data.stats?.roles?.[0]) setTargetRole(res.data.stats.roles[0]);
      } catch {
        if (!cancelled) setError("Could not load mentor profile.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadProfile();
    return () => { cancelled = true; };
  }, [userId, isLoaded, getToken]);

  const downloadRoadmap = async () => {
    if (!roadmap) return;
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF();
    const W = doc.internal.pageSize.getWidth();
    let y = 20;

    doc.setFontSize(20); doc.setFont("helvetica", "bold");
    doc.text("Hire.IQ — Career Growth Roadmap", W / 2, y, { align: "center" }); y += 10;
    doc.setFontSize(10); doc.setFont("helvetica", "normal"); doc.setTextColor(120);
    doc.text(`Target Role: ${roadmap.targetRole || targetRole} · Generated ${new Date().toLocaleDateString()}`, W / 2, y, { align: "center" }); y += 16;

    if (roadmap.weakness_analysis) {
      doc.setTextColor(0); doc.setFontSize(13); doc.setFont("helvetica", "bold");
      doc.text("Weakness Analysis", 14, y); y += 8;
      doc.setFontSize(9); doc.setFont("helvetica", "normal"); doc.setTextColor(40);
      const sumLines = doc.splitTextToSize(roadmap.weakness_analysis.summary || "", W - 28);
      doc.text(sumLines, 14, y); y += sumLines.length * 5 + 6;
      (roadmap.weakness_analysis.priority_areas || []).forEach(a => {
        doc.text(`• ${a}`, 18, y); y += 5;
      });
      y += 4;
    }

    if ((roadmap.learning_roadmap || []).length) {
      doc.setDrawColor(220); doc.line(14, y, W - 14, y); y += 8;
      doc.setTextColor(0); doc.setFontSize(13); doc.setFont("helvetica", "bold");
      doc.text("4-Week Learning Roadmap", 14, y); y += 8;
      (roadmap.learning_roadmap || []).forEach(w => {
        if (y > 250) { doc.addPage(); y = 20; }
        doc.setFontSize(11); doc.setFont("helvetica", "bold"); doc.setTextColor(0);
        doc.text(`Week ${w.week}: ${w.focus}`, 14, y); y += 6;
        doc.setFontSize(9); doc.setFont("helvetica", "normal"); doc.setTextColor(60);
        (w.topics || []).forEach(t => { doc.text(`  Topic: ${t}`, 16, y); y += 4; });
        (w.resources || []).forEach(r => { doc.text(`  Resource: ${r}`, 16, y); y += 4; });
        (w.goals || []).forEach(g => { doc.text(`  ✓ ${g}`, 16, y); y += 4; });
        y += 4;
      });
    }

    doc.save(`Hire-IQ-Roadmap-${Date.now()}.pdf`);
  };

  const generatePlan = async () => {
  if (!isLoaded) {
    toast.error("Authentication is loading...");
    return;
  }

  if (!isSignedIn || !userId) {
    toast.error("Please sign in first.");
    return;
  }

  setGenerating(true);
  setError("");

  try {
    const res = await apiPost(
      "/mentor/generate",
      { targetRole },
      getToken,
      { timeout: 90000 }
    );

    setStats(res.data.stats);
    setRoadmap(res.data.roadmap);
    setHasData(true);

    toast.success("AI Growth Roadmap generated!");
  } catch (e) {
    console.error(e);
    const fallbackMsg = "The AI could not generate a plan right now. Please try again.";
    const message = e.response?.data?.error || fallbackMsg;
    setError(message);
    toast.error(message);
  } finally {
    setGenerating(false);
  }
};

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", backgroundColor: "var(--paper)", color: "var(--ink)" }}>
      <TopNav />

      <main style={{ flex: 1, position: "relative", zIndex: 10, padding: "40px 24px", maxWidth: 1100, margin: "0 auto", width: "100%" }}>
        {/* Header */}
        <div style={{ marginBottom: 32 }}>
          <h1 className="font-heading" style={{ fontSize: 34, margin: "0 0 8px", color: "var(--ink)" }}>
            Career mentor &amp; roadmap
          </h1>
          <p style={{ fontSize: 16, color: "var(--ink-soft)", maxWidth: 640, margin: 0 }}>
            Weakness analysis, 4-week study milestones, and project ideas generated from your marked sessions.
          </p>
        </div>

        {/* Target Role & Controls Bar */}
        <div className="sheet-panel" style={{ padding: 24, marginBottom: 32, display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 16 }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <label htmlFor="mentor-target-role" className="field-label">
              Target role
            </label>
            <input
              id="mentor-target-role"
              className="input-field"
              value={targetRole}
              onChange={e => setTargetRole(e.target.value)}
              placeholder="e.g. Senior Frontend Engineer"
            />
          </div>

          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <button
              className="btn-primary"
              onClick={generatePlan}
              disabled={generating}
            >
              {generating ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
              <span>{generating ? "Generating roadmap..." : "Generate growth plan"}</span>
            </button>

            {roadmap && (
              <button
                className="btn-secondary"
                onClick={downloadRoadmap}
              >
                <Download size={15} color="var(--pen-blue)" />
                <span>Export PDF</span>
              </button>
            )}
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="font-ui" style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "12px 16px",
            marginBottom: 24,
            borderRadius: "var(--radius-sm)",
            border: "1px solid var(--mark-red)",
            backgroundColor: "var(--sheet)",
            color: "var(--mark-red)",
            fontSize: 14,
          }}>
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {/* Content Section */}
        {!isLoaded ? (
          <div className="font-ui" style={{ textAlign: "center", padding: 60, color: "var(--ink-soft)" }}>
            Checking sign-in status...
          </div>
        ) : !userId ? (
          <div className="sheet-panel" style={{ padding: 48, textAlign: "center" }}>
            <h2 className="font-heading" style={{ fontSize: 22, margin: "0 0 8px" }}>Sign in to view your mentor roadmap</h2>
            <p style={{ fontSize: 15, color: "var(--ink-soft)", margin: 0 }}>
              Roadmaps are generated from your completed practice sessions.
            </p>
          </div>
        ) : loading ? (
          <div className="font-ui" style={{ textAlign: "center", padding: 60, color: "var(--ink-soft)" }}>
            <Loader2 size={24} className="animate-spin" style={{ margin: "0 auto 12px", color: "var(--pen-blue)" }} />
            <p>Loading mentor profile...</p>
          </div>
        ) : !roadmap ? (
          <div className="sheet-panel" style={{ padding: 48, textAlign: "center" }}>
            <BrainCircuit size={36} color="var(--pen-blue)" style={{ margin: "0 auto 16px" }} />
            <h2 className="font-heading" style={{ fontSize: 22, margin: "0 0 8px" }}>No roadmap generated yet</h2>
            <p style={{ fontSize: 15, color: "var(--ink-soft)", maxWidth: 480, margin: "0 auto 24px" }}>
              Complete an interview practice session or click <strong>Generate growth plan</strong> above to analyze your performance and receive a 4-week study plan.
            </p>
            <button className="btn-primary" onClick={generatePlan} disabled={generating}>
              {generating ? "Generating..." : "Generate roadmap now"}
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
            {/* Weakness Analysis & Priorities */}
            {roadmap.weakness_analysis && (
              <div className="two-col-grid">
                <div className="sheet-panel" style={{ padding: 24 }}>
                  <h2 className="font-heading" style={{ fontSize: 20, margin: "0 0 12px", color: "var(--ink)" }}>
                    Weakness &amp; gap analysis
                  </h2>
                  <p style={{ fontSize: 15, color: "var(--ink-soft)", lineHeight: 1.6, margin: 0 }}>
                    {roadmap.weakness_analysis.summary}
                  </p>
                </div>

                <div className="sheet-panel" style={{ padding: 24 }}>
                  <h2 className="font-heading" style={{ fontSize: 20, margin: "0 0 12px", color: "var(--mark-red)" }}>
                    Priority focus areas
                  </h2>
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {(roadmap.weakness_analysis.priority_areas || []).map((area, i) => (
                      <div key={i} className="font-ui" style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, color: "var(--ink)" }}>
                        <CheckCircle2 size={16} color="var(--pen-blue)" />
                        <span>{area}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 4-Week Timeline */}
            {(roadmap.learning_roadmap || []).length > 0 && (
              <div>
                <h2 className="font-heading" style={{ fontSize: 24, margin: "0 0 16px" }}>
                  4-week skill roadmap
                </h2>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 }}>
                  {(roadmap.learning_roadmap || []).map((w, idx) => (
                    <div key={idx} className="sheet-panel" style={{ padding: 20 }}>
                      <div className="font-code" style={{ marginBottom: 8, fontSize: 12, fontWeight: 600, color: "var(--pen-blue)" }}>
                        Week {w.week}
                      </div>
                      <h3 className="font-heading" style={{ fontSize: 17, margin: "0 0 12px", color: "var(--ink)" }}>
                        {w.focus}
                      </h3>

                      <div style={{ marginBottom: 12 }}>
                        <div className="font-ui" style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-soft)", marginBottom: 4 }}>Topics</div>
                        {(w.topics || []).map((t, i) => (
                          <div key={i} style={{ fontSize: 14, color: "var(--ink)", marginBottom: 2 }}>• {t}</div>
                        ))}
                      </div>

                      <div>
                        <div className="font-ui" style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-soft)", marginBottom: 4 }}>Milestone goals</div>
                        {(w.goals || []).map((g, i) => (
                          <div key={i} style={{ fontSize: 14, color: "var(--success-ink)", marginBottom: 2 }}>✓ {g}</div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recommended Projects */}
            {(roadmap.recommended_projects || []).length > 0 && (
              <div>
                <h2 className="font-heading" style={{ fontSize: 24, margin: "0 0 16px" }}>
                  Recommended portfolio projects
                </h2>
                <div className="two-col-grid">
                  {(roadmap.recommended_projects || []).map((p, idx) => (
                    <div key={idx} className="sheet-panel" style={{ padding: 24 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                        <span className="font-code" style={{ fontSize: 12, color: "var(--pen-blue)" }}>
                          {p.difficulty || "Medium"} · ~{p.estimated_weeks || 2} weeks
                        </span>
                        <FolderGit2 size={18} color="var(--ink-soft)" />
                      </div>
                      <h3 className="font-heading" style={{ fontSize: 19, margin: "0 0 8px", color: "var(--ink)" }}>
                        {p.title}
                      </h3>
                      <p style={{ fontSize: 15, color: "var(--ink-soft)", lineHeight: 1.55, margin: 0 }}>
                        {p.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
