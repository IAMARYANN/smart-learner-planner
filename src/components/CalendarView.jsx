import { useState } from "react";
import { COLORS } from "../utils/constants.js";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

export function CalendarView({ schedule, onDayClick, examDate }) {
  const today = new Date(); today.setHours(0,0,0,0);
  const [viewDate, setViewDate] = useState(new Date(today.getFullYear(), today.getMonth(), 1));

  const year  = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Build lookup: dateStr → tasks
  const taskMap = {};
  (schedule || []).forEach(day => { taskMap[day.date] = day; });

  const prevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1));

  const cells = [];
  // Leading blanks
  for (let i = 0; i < firstDow; i++) cells.push(null);
  // Days
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const examStr = examDate;
  const todayStr = today.toISOString().split("T")[0];

  return (
    <div style={{
      background: COLORS.card,
      border: `1px solid ${COLORS.border}`,
      borderRadius: 18,
      overflow: "hidden",
    }}>
      {/* Header */}
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "1.2rem 1.5rem",
        borderBottom: `1px solid ${COLORS.border}`,
        background: COLORS.surface,
      }}>
        <button onClick={prevMonth} style={navBtn}>‹</button>
        <span style={{ color: COLORS.text, fontWeight: 900, fontSize: 18 }}>
          {MONTHS[month]} {year}
        </span>
        <button onClick={nextMonth} style={navBtn}>›</button>
      </div>

      {/* Weekday headers */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", background: COLORS.surface }}>
        {WEEKDAYS.map(w => (
          <div key={w} style={{
            textAlign: "center", padding: "8px 0",
            color: COLORS.textMuted, fontSize: 11, fontWeight: 700, letterSpacing: 0.5
          }}>{w}</div>
        ))}
      </div>

      {/* Calendar grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 1, background: COLORS.border }}>
        {cells.map((day, i) => {
          if (!day) return <div key={`empty-${i}`} style={{ background: COLORS.card, minHeight: 80 }} />;

          const dateStr = `${year}-${String(month+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
          const dayData = taskMap[dateStr];
          const tasks = dayData?.tasks || [];
          const done = tasks.filter(t => t.done).length;
          const total = tasks.length;
          const isToday = dateStr === todayStr;
          const isExam = dateStr === examStr;
          const isPast = dateStr < todayStr;
          const pct = total ? done / total : 0;
          const hasTasks = total > 0;

          // Collect unique subjects for dots
          const subjectColors = [...new Set(tasks.map(t => t.color))].slice(0, 4);

          return (
            <div
              key={dateStr}
              onClick={() => hasTasks && onDayClick && onDayClick(dateStr)}
              style={{
                background: isExam ? COLORS.danger + "22"
                  : isToday ? COLORS.accent + "18"
                  : COLORS.card,
                minHeight: 80,
                padding: "6px 8px",
                cursor: hasTasks ? "pointer" : "default",
                transition: "background 0.15s",
                position: "relative",
                borderTop: isToday ? `2px solid ${COLORS.accent}` : isExam ? `2px solid ${COLORS.danger}` : "none",
              }}
              onMouseEnter={e => { if (hasTasks) e.currentTarget.style.background = COLORS.cardHover; }}
              onMouseLeave={e => { e.currentTarget.style.background = isExam ? COLORS.danger+"22" : isToday ? COLORS.accent+"18" : COLORS.card; }}
            >
              {/* Day number */}
              <div style={{
                width: 24, height: 24, borderRadius: "50%",
                background: isToday ? COLORS.accent : isExam ? COLORS.danger : "transparent",
                display: "flex", alignItems: "center", justifyContent: "center",
                color: isToday || isExam ? "#fff" : isPast ? COLORS.textMuted : COLORS.text,
                fontSize: 12, fontWeight: isToday ? 900 : 600,
                marginBottom: 4,
              }}>{day}</div>

              {isExam && (
                <div style={{ fontSize: 9, color: COLORS.danger, fontWeight: 800, marginBottom: 2 }}>EXAM 🎯</div>
              )}

              {/* Task summary */}
              {hasTasks && (
                <>
                  {/* Progress bar */}
                  <div style={{ height: 3, background: COLORS.border, borderRadius: 2, marginBottom: 4, overflow: "hidden" }}>
                    <div style={{
                      height: "100%", borderRadius: 2,
                      width: `${pct * 100}%`,
                      background: pct === 1 ? COLORS.success : COLORS.accent,
                      transition: "width 0.3s"
                    }} />
                  </div>

                  {/* Subject dots */}
                  <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
                    {subjectColors.map((color, ci) => (
                      <div key={ci} style={{
                        width: 6, height: 6, borderRadius: "50%",
                        background: color, opacity: isPast && pct < 1 ? 0.4 : 1
                      }} />
                    ))}
                  </div>

                  {/* Task count */}
                  <div style={{ fontSize: 9, color: pct === 1 ? COLORS.success : COLORS.textMuted, marginTop: 3, fontWeight: 700 }}>
                    {pct === 1 ? "✓ Done" : `${done}/${total}`}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div style={{
        display: "flex", gap: 16, padding: "0.8rem 1.2rem",
        borderTop: `1px solid ${COLORS.border}`,
        background: COLORS.surface, flexWrap: "wrap"
      }}>
        {[
          [COLORS.accent,  "Today"],
          [COLORS.success, "Complete"],
          [COLORS.danger,  "Exam Day"],
          [COLORS.textMuted, "Pending"],
        ].map(([color, label]) => (
          <div key={label} style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: color }} />
            <span style={{ color: COLORS.textMuted, fontSize: 11 }}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const navBtn = {
  background: "transparent",
  border: `1px solid ${COLORS.border}`,
  color: COLORS.textMuted,
  borderRadius: 8,
  width: 32, height: 32,
  cursor: "pointer",
  fontSize: 18,
  display: "flex", alignItems: "center", justifyContent: "center",
};
