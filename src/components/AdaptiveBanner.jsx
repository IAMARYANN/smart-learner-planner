import { useState } from "react";
import { COLORS } from "../utils/constants.js";
import { adaptiveReplan } from "../utils/scheduler.js";

export function AdaptiveBanner({ missedData, schedule, subjects, dailyMinutes, examDate, onReplan, onDismiss }) {
  const [loading, setLoading] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState(null);
  const { consecutiveMissed, missedTasks, missedDays } = missedData;

  if (consecutiveMissed < 2) return null;

  const getAISuggestion = async () => {
    setLoading(true);
    try {
      const weakSubjects = subjects.filter(s => s.weak).map(s => s.name);
      const prompt = `A student has missed ${consecutiveMissed} consecutive study days with ${missedTasks} incomplete tasks. 
Weak subjects: ${weakSubjects.join(", ") || "none marked"}.
Suggest a brief adaptive plan adjustment in 3 bullet points. Be concise and specific. Max 80 words.`;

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
      const text = data.content?.map(b => b.text || "").join("") || "";
      setAiSuggestion(text);
    } catch {
      setAiSuggestion("• Reduce daily task load by 20%\n• Prioritize weak subjects first each day\n• Add short 15-min review sessions before new topics");
    }
    setLoading(false);
  };

  const handleReplan = () => {
    const newSchedule = adaptiveReplan(schedule, subjects, dailyMinutes, examDate);
    onReplan(newSchedule);
  };

  return (
    <div style={{
      background: `linear-gradient(135deg, ${COLORS.warning}14, ${COLORS.danger}0e)`,
      border: `1px solid ${COLORS.warning}44`,
      borderRadius: 16, padding: "1.2rem 1.5rem",
      marginBottom: "1.5rem",
      animation: "fadeUp 0.4s ease",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <span style={{ fontSize: 20 }}>⚠️</span>
            <span style={{ color: COLORS.warning, fontWeight: 900, fontSize: 15 }}>
              Adaptive AI — {consecutiveMissed} missed day{consecutiveMissed > 1 ? "s" : ""} detected
            </span>
          </div>
          <p style={{ color: COLORS.textMuted, fontSize: 13, margin: "0 0 12px", lineHeight: 1.6 }}>
            You have <strong style={{ color: COLORS.warning }}>{missedTasks} incomplete tasks</strong> from the past {missedDays} day{missedDays > 1 ? "s" : ""}.
            The AI can redistribute your remaining workload to keep you on track.
          </p>

          {aiSuggestion && (
            <div style={{
              background: COLORS.surface, borderRadius: 10, padding: "0.9rem",
              marginBottom: 12, border: `1px solid ${COLORS.border}`
            }}>
              <div style={{ color: COLORS.accent, fontSize: 11, fontWeight: 800, marginBottom: 6 }}>🤖 AI RECOMMENDATION</div>
              <pre style={{ color: COLORS.text, fontSize: 12, margin: 0, whiteSpace: "pre-wrap", fontFamily: "inherit", lineHeight: 1.7 }}>
                {aiSuggestion}
              </pre>
            </div>
          )}

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {!aiSuggestion && (
              <button onClick={getAISuggestion} disabled={loading} style={{
                background: COLORS.accent + "22", border: `1px solid ${COLORS.accent}`,
                color: COLORS.accent, borderRadius: 9, padding: "7px 16px",
                cursor: loading ? "wait" : "pointer", fontWeight: 700, fontSize: 12
              }}>
                {loading ? "🤖 Thinking..." : "🤖 Get AI Advice"}
              </button>
            )}
            <button onClick={handleReplan} style={{
              background: COLORS.warning, border: "none",
              color: "#000", borderRadius: 9, padding: "7px 16px",
              cursor: "pointer", fontWeight: 800, fontSize: 12
            }}>⚡ Auto-Replan Schedule</button>
            <button onClick={onDismiss} style={{
              background: "transparent", border: `1px solid ${COLORS.border}`,
              color: COLORS.textMuted, borderRadius: 9, padding: "7px 14px",
              cursor: "pointer", fontSize: 12
            }}>Dismiss</button>
          </div>
        </div>
      </div>
    </div>
  );
}
