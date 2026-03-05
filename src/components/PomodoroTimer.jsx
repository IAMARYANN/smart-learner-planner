import { useState, useEffect, useRef } from "react";
import { COLORS, POMODORO_WORK, POMODORO_SHORT, POMODORO_LONG } from "../utils/constants.js";
import { formatTime } from "../utils/scheduler.js";

const MODES = [
  { id: "work",  label: "Focus",  secs: POMODORO_WORK,  color: COLORS.accent },
  { id: "short", label: "Break",  secs: POMODORO_SHORT, color: COLORS.accent3 },
  { id: "long",  label: "Rest",   secs: POMODORO_LONG,  color: COLORS.accent4 },
];

export function PomodoroTimer({ sessions, onSessionComplete, focusTasks = [] }) {
  const [modeIdx, setModeIdx] = useState(0);
  const [secs, setSecs] = useState(POMODORO_WORK);
  const [running, setRunning] = useState(false);
  const intervalRef = useRef(null);
  const mode = MODES[modeIdx];

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setSecs(s => {
          if (s <= 1) {
            clearInterval(intervalRef.current);
            setRunning(false);
            if (mode.id === "work") onSessionComplete?.();
            // Auto-switch to break
            if (mode.id === "work") {
              const nextMode = sessions > 0 && (sessions + 1) % 4 === 0 ? 2 : 1;
              setTimeout(() => { setModeIdx(nextMode); setSecs(MODES[nextMode].secs); }, 500);
            }
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [running, mode.id]);

  const switchMode = (i) => {
    setModeIdx(i); setRunning(false); setSecs(MODES[i].secs);
  };
  const reset = () => { setRunning(false); setSecs(mode.secs); };
  const pct = secs / mode.secs;
  const size = 160;
  const r = (size - 14) / 2;
  const circ = 2 * Math.PI * r;

  return (
    <div style={{
      background: COLORS.card, border: `1px solid ${mode.color}44`,
      borderRadius: 20, padding: "1.5rem",
      boxShadow: running ? `0 0 40px ${mode.color}22` : "none",
      transition: "box-shadow 0.5s ease"
    }}>
      {/* Mode tabs */}
      <div style={{ display: "flex", gap: 6, marginBottom: "1.5rem", justifyContent: "center" }}>
        {MODES.map((m, i) => (
          <button key={m.id} onClick={() => switchMode(i)} style={{
            background: modeIdx === i ? m.color + "22" : "transparent",
            color: modeIdx === i ? m.color : COLORS.textMuted,
            border: `1px solid ${modeIdx === i ? m.color : COLORS.border}`,
            borderRadius: 8, padding: "6px 14px", cursor: "pointer",
            fontWeight: 700, fontSize: 12, transition: "all 0.2s"
          }}>{m.label}</button>
        ))}
      </div>

      {/* Timer ring */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1.2rem" }}>
        <div style={{ position: "relative", width: size, height: size }}>
          <svg width={size} height={size} style={{ transform: "rotate(-90deg)", position: "absolute" }}>
            <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={COLORS.border} strokeWidth={10} />
            <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={mode.color} strokeWidth={10}
              strokeDasharray={circ} strokeDashoffset={circ * (1 - pct)}
              strokeLinecap="round"
              style={{ transition: running ? "stroke-dashoffset 1s linear" : "stroke-dashoffset 0.3s ease" }} />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2 }}>
            <span style={{ fontSize: 32, fontWeight: 900, color: COLORS.text, fontVariantNumeric: "tabular-nums", letterSpacing: -1 }}>
              {formatTime(secs)}
            </span>
            <span style={{ fontSize: 11, color: mode.color, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1 }}>
              {mode.label}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button onClick={reset} style={{
            width: 38, height: 38, borderRadius: "50%", background: "transparent",
            border: `1px solid ${COLORS.border}`, color: COLORS.textMuted,
            cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center"
          }}>↺</button>

          <button onClick={() => setRunning(r => !r)} style={{
            width: 58, height: 58, borderRadius: "50%",
            background: running ? mode.color + "22" : mode.color,
            border: `2px solid ${mode.color}`,
            color: running ? mode.color : "#fff",
            cursor: "pointer", fontSize: 20,
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: running ? `0 0 20px ${mode.color}66` : "none",
            transition: "all 0.2s"
          }}>{running ? "⏸" : "▶"}</button>

          <div style={{ width: 38, height: 38, borderRadius: "50%", background: COLORS.surface,
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11,
            color: COLORS.textMuted, fontWeight: 800, border: `1px solid ${COLORS.border}` }}>
            {sessions}
          </div>
        </div>

        {/* Tomato dots */}
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", justifyContent: "center" }}>
          {Array.from({ length: Math.min(sessions, 12) }).map((_, i) => (
            <span key={i} style={{ fontSize: 14, opacity: i < sessions % 4 || sessions % 4 === 0 ? 1 : 0.3 }}>🍅</span>
          ))}
          {sessions === 0 && <span style={{ color: COLORS.textMuted, fontSize: 11 }}>No sessions yet</span>}
        </div>
      </div>

      {/* Focus queue */}
      {focusTasks.length > 0 && (
        <div style={{ marginTop: "1.2rem", borderTop: `1px solid ${COLORS.border}`, paddingTop: "1rem" }}>
          <div style={{ color: COLORS.textMuted, fontSize: 11, fontWeight: 700, textTransform: "uppercase", marginBottom: 8 }}>Next Up</div>
          {focusTasks.slice(0, 3).map(t => (
            <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: t.color || COLORS.accent, flexShrink: 0 }} />
              <span style={{ color: COLORS.text, fontSize: 12, flex: 1 }}>{t.topic}</span>
              <span style={{ color: COLORS.textMuted, fontSize: 11 }}>~{Math.ceil(t.duration / 25)}🍅</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
