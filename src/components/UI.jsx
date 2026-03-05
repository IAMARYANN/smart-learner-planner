import { COLORS } from "../utils/constants.js";

export function Card({ children, style = {}, glow }) {
  return (
    <div style={{
      background: COLORS.card,
      border: `1px solid ${glow ? glow + "44" : COLORS.border}`,
      borderRadius: 18, padding: "1.5rem",
      boxShadow: glow ? `0 0 30px ${glow}18` : "none",
      transition: "box-shadow 0.3s",
      ...style
    }}>{children}</div>
  );
}

export function Tag({ label, color }) {
  return (
    <span style={{
      background: color + "22", color, border: `1px solid ${color}44`,
      borderRadius: 999, padding: "2px 10px", fontSize: 11, fontWeight: 700, letterSpacing: 0.3
    }}>{label}</span>
  );
}

export function ProgressBar({ value, max, color, height = 6 }) {
  const pct = max ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div style={{ height, background: COLORS.border, borderRadius: height }}>
      <div style={{
        height: "100%", background: color, borderRadius: height,
        width: `${pct}%`, transition: "width 0.6s cubic-bezier(0.34,1.56,0.64,1)"
      }} />
    </div>
  );
}

export function CircleProgress({ value, max, size = 80, color, label, sub }) {
  const pct = max ? value / max : 0;
  const r = (size - 12) / 2;
  const circ = 2 * Math.PI * r;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={COLORS.border} strokeWidth={8} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={8}
          strokeDasharray={circ} strokeDashoffset={circ * (1 - pct)}
          strokeLinecap="round" style={{ transition: "stroke-dashoffset 0.7s ease" }} />
      </svg>
      <div style={{ marginTop: -(size / 2) - 8, textAlign: "center" }}>
        <div style={{ color: COLORS.text, fontWeight: 900, fontSize: size / 4.2 }}>{label}</div>
        {sub && <div style={{ color: COLORS.textMuted, fontSize: 9 }}>{sub}</div>}
      </div>
      <div style={{ height: size / 2 }} />
    </div>
  );
}

export function BadgeToast({ badge }) {
  if (!badge) return null;
  return (
    <div style={{
      position: "fixed", top: 24, right: 24, zIndex: 9999,
      background: COLORS.card, border: `1px solid ${COLORS.accent}66`,
      borderRadius: 16, padding: "1rem 1.4rem",
      boxShadow: `0 8px 40px ${COLORS.accentGlow}, 0 0 0 1px ${COLORS.accent}22`,
      display: "flex", alignItems: "center", gap: 12,
      animation: "slideInRight 0.4s cubic-bezier(0.34,1.56,0.64,1)"
    }}>
      <span style={{ fontSize: 36 }}>{badge.icon}</span>
      <div>
        <div style={{ color: COLORS.accent, fontWeight: 800, fontSize: 11, letterSpacing: 1, textTransform: "uppercase" }}>Badge Unlocked!</div>
        <div style={{ color: COLORS.text, fontWeight: 800, fontSize: 15 }}>{badge.label}</div>
        <div style={{ color: COLORS.textMuted, fontSize: 11 }}>{badge.desc}</div>
      </div>
    </div>
  );
}
