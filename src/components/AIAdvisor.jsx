import { useState } from "react";
import { COLORS } from "../utils/constants.js";

export function AIAdvisor({ subjects, schedule, daysLeft, onClose }) {
  const [advice, setAdvice] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const getAdvice = async () => {
    setLoading(true); setError(null);
    try {
      const weakSubjects = subjects.filter(s => s.weak).map(s => s.name);
      const allTopics = subjects.flatMap(s => s.topics.map(t => `${s.name}: ${t}`)).slice(0, 20);
      const completedCount = schedule.flatMap(d => d.tasks).filter(t => t.done).length;
      const totalCount = schedule.flatMap(d => d.tasks).length;

      const prompt = `You are a smart academic coach for a student preparing for an exam.

Student profile:
- Days until exam: ${daysLeft}
- Weak subjects: ${weakSubjects.join(", ") || "None marked"}
- Total topics: ${allTopics.join("; ")}
- Progress: ${completedCount}/${totalCount} tasks completed

Give a concise, actionable study improvement plan. Format your response with:
1. A brief assessment (2-3 sentences)
2. Top 3 specific recommendations (numbered list)
3. A daily routine suggestion for the next 7 days
4. One motivational insight

Keep it under 250 words. Be specific, practical, and encouraging.`;

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
           headers: {
            "Content-Type": "application/json",
            "x-api-key": import.meta.env.VITE_ANTHROPIC_KEY,
            "anthropic-version": "2023-06-01",
           "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          messages: [{ role: "user", content: prompt }]
        })
      });

      const data = await res.json();
      const text = data.content?.map(b => b.text || "").join("") || "No advice returned.";
      setAdvice(text);
    } catch (e) {
      setError("Could not connect to AI. Check your API key in the code.");
    }
    setLoading(false);
  };

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 1000,
      background: "#00000088", backdropFilter: "blur(8px)",
      display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem"
    }}>
      <div style={{
        background: COLORS.card, border: `1px solid ${COLORS.accent}55`,
        borderRadius: 20, padding: "2rem", maxWidth: 560, width: "100%",
        boxShadow: `0 0 60px ${COLORS.accentGlow}`,
        animation: "popIn 0.3s cubic-bezier(0.34,1.56,0.64,1)"
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
          <div>
            <h2 style={{ color: COLORS.text, margin: 0, fontWeight: 900, fontSize: 20 }}>🤖 AI Study Advisor</h2>
            <p style={{ color: COLORS.textMuted, fontSize: 12, margin: "4px 0 0" }}>Powered by Claude AI</p>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: COLORS.textMuted, cursor: "pointer", fontSize: 22, lineHeight: 1 }}>×</button>
        </div>

        {!advice && !loading && (
          <div>
            <div style={{ background: COLORS.surface, borderRadius: 12, padding: "1.2rem", marginBottom: "1.5rem" }}>
              <p style={{ color: COLORS.textMuted, fontSize: 13, margin: 0, lineHeight: 1.7 }}>
                Your AI coach will analyze your:<br />
                📊 Progress so far &nbsp;•&nbsp; ⚠️ Weak subjects<br />
                📅 Days remaining &nbsp;•&nbsp; 📚 Topic coverage
              </p>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: "1.5rem" }}>
              {subjects.filter(s => s.weak).map(s => (
                <span key={s.name} style={{
                  background: COLORS.danger + "22", color: COLORS.danger,
                  border: `1px solid ${COLORS.danger}44`, borderRadius: 999,
                  padding: "4px 12px", fontSize: 12, fontWeight: 700
                }}>⚠️ {s.name}</span>
              ))}
              {subjects.filter(s => s.weak).length === 0 && (
                <span style={{ color: COLORS.textMuted, fontSize: 12 }}>No weak subjects marked</span>
              )}
            </div>

            <button onClick={getAdvice} style={{
              width: "100%", padding: "14px",
              background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.accent2})`,
              color: "#fff", border: "none", borderRadius: 12,
              cursor: "pointer", fontWeight: 900, fontSize: 15,
              boxShadow: `0 4px 20px ${COLORS.accentGlow}`
            }}>✨ Improve My Plan</button>
          </div>
        )}

        {loading && (
          <div style={{ textAlign: "center", padding: "3rem" }}>
            <div style={{ fontSize: 40, marginBottom: "1rem", animation: "spin 2s linear infinite", display: "inline-block" }}>🧠</div>
            <div style={{ color: COLORS.accent, fontWeight: 700 }}>Analyzing your study plan...</div>
            <div style={{ color: COLORS.textMuted, fontSize: 12, marginTop: 6 }}>Claude is thinking</div>
          </div>
        )}

        {error && (
          <div style={{ background: COLORS.danger + "18", border: `1px solid ${COLORS.danger}44`, borderRadius: 10, padding: "1rem", color: COLORS.danger, fontSize: 13 }}>
            ⚠️ {error}
          </div>
        )}

        {advice && (
          <div>
            <div style={{
              background: COLORS.surface, borderRadius: 14, padding: "1.4rem",
              border: `1px solid ${COLORS.accent}22`, maxHeight: 340, overflowY: "auto"
            }}>
              <pre style={{
                color: COLORS.text, fontSize: 13, lineHeight: 1.8,
                margin: 0, whiteSpace: "pre-wrap", fontFamily: "inherit"
              }}>{advice}</pre>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: "1.2rem" }}>
              <button onClick={() => setAdvice(null)} style={{
                flex: 1, padding: "10px", background: "transparent",
                border: `1px solid ${COLORS.border}`, color: COLORS.textMuted,
                borderRadius: 10, cursor: "pointer", fontWeight: 700
              }}>← Try Again</button>
              <button onClick={onClose} style={{
                flex: 2, padding: "10px", background: COLORS.accent,
                border: "none", color: "#fff", borderRadius: 10,
                cursor: "pointer", fontWeight: 800
              }}>Got it! ✓</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
