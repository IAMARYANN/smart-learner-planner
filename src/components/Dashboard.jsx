import { useState, useEffect, useCallback, useMemo } from "react";
import { COLORS, BADGES, STORAGE_KEYS } from "../utils/constants.js";
import { getDaysUntil, generateSchedule, moveTaskSmart, analyzeMissedDays } from "../utils/scheduler.js";
import { usePersistedState, useStreak, useBadges, useNotifications, useStats } from "../hooks/usePersistence.js";
import { PomodoroTimer } from "./PomodoroTimer.jsx";
import { AIAdvisor } from "./AIAdvisor.jsx";
import { CalendarView } from "./CalendarView.jsx";
import { AdaptiveBanner } from "./AdaptiveBanner.jsx";
import { Card, Tag, ProgressBar, CircleProgress, BadgeToast } from "./UI.jsx";

// ── useMediaQuery for responsive layout ──────────────────────────────────────
function useIsMobile() {
  const [mobile, setMobile] = useState(() => window.innerWidth < 768);
  useEffect(() => {
    const handler = () => setMobile(window.innerWidth < 768);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);
  return mobile;
}

// ── Task Card ─────────────────────────────────────────────────────────────────
function TaskCard({ task, dayIdx, onToggle, onMove, isLastDay }) {
  const [hovered, setHovered] = useState(false);
  const srLabel = task.srInterval ? `SR +${task.srInterval}d` : null;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "flex", alignItems: "center", gap: 12,
        background: task.done ? COLORS.surface : hovered ? COLORS.cardHover : COLORS.bg,
        border: `1px solid ${task.done ? COLORS.success + "33" : hovered ? COLORS.accent + "44" : COLORS.border}`,
        borderRadius: 14, padding: "13px 15px",
        transform: hovered && !task.done ? "scale(1.015)" : "scale(1)",
        boxShadow: hovered && !task.done ? `0 0 22px ${COLORS.accentGlow}` : "none",
        transition: "all 0.22s cubic-bezier(0.34,1.56,0.64,1)",
        opacity: task.done ? 0.65 : 1,
      }}
    >
      <button onClick={() => onToggle(dayIdx, task.id)} style={{
        width: 24, height: 24, borderRadius: "50%", flexShrink: 0,
        background: task.done ? COLORS.success : "transparent",
        border: `2px solid ${task.done ? COLORS.success : hovered ? COLORS.accent : COLORS.border}`,
        cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
        color: "#fff", fontSize: 13, transition: "all 0.2s"
      }}>{task.done ? "✓" : ""}</button>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <span style={{
            color: task.done ? COLORS.textMuted : COLORS.text,
            fontWeight: 700, fontSize: 14,
            textDecoration: task.done ? "line-through" : "none",
          }}>{task.topic}</span>
          <Tag label={task.subject} color={task.color || COLORS.accent} />
          {task.weak && <Tag label="⚠ Weak" color={COLORS.danger} />}
          {task.type === "review" && <Tag label={srLabel || "🔁 Review"} color={COLORS.purple} />}
        </div>
        <div style={{ color: COLORS.textMuted, fontSize: 11, marginTop: 3 }}>
          ⏱ {task.duration} min &nbsp;•&nbsp; ~{Math.ceil(task.duration / 25)} 🍅
        </div>
      </div>

      {!task.done && !isLastDay && (
        <button onClick={() => onMove(dayIdx, task.id)} style={{
          background: "transparent", border: `1px solid ${hovered ? COLORS.accent2 : COLORS.border}`,
          color: hovered ? COLORS.accent2 : COLORS.textMuted,
          borderRadius: 8, padding: "5px 11px",
          cursor: "pointer", fontSize: 11, fontWeight: 700, flexShrink: 0, transition: "all 0.2s"
        }}>→ Move</button>
      )}
    </div>
  );
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
export function Dashboard({ data, onReset, user, onScheduleChange }) {
  const { examDate, goal, dailyTime, subjects } = data;
  const isMobile = useIsMobile();

  const [schedule, setScheduleRaw] = usePersistedState(
    STORAGE_KEYS.SCHEDULE,
    () => generateSchedule(subjects, dailyTime, examDate)
  );

  // Wrap setter so every change is also synced to cloud
  const setSchedule = useCallback((valOrFn) => {
    setScheduleRaw(prev => {
      const next = typeof valOrFn === "function" ? valOrFn(prev) : valOrFn;
      onScheduleChange?.(next);
      return next;
    });
  }, [setScheduleRaw, onScheduleChange]);

  // Guard: ensure schedule is always an array
  const safeSchedule = Array.isArray(schedule) ? schedule : [];

  const [activeDay, setActiveDay] = useState(0);
  const [tab, setTab] = useState("today");
  const [showAI, setShowAI] = useState(false);
  const [dismissedBanner, setDismissedBanner] = useState(false);

  const { streak, markToday } = useStreak();
  const { unlocked, unlock, toastBadge } = useBadges();
  const { stats, addTask, addPomodoro } = useStats();
  const { permission, requestPermission, notify } = useNotifications();

  const daysLeft = getDaysUntil(examDate);
  const todayTasks = safeSchedule[activeDay]?.tasks || [];
  const doneTasks = todayTasks.filter(t => t.done).length;
  const totalTasks = todayTasks.length;
  const allTasks = useMemo(() => safeSchedule.flatMap(d => d.tasks || []), [safeSchedule]);
  const totalTopics = allTasks.length;
  const completedTopics = allTasks.filter(t => t.done).length;
  const missedData = useMemo(() => analyzeMissedDays(safeSchedule), [safeSchedule]);

  // Study reminder notification
  useEffect(() => {
    const timeout = setTimeout(() => {
      const remaining = todayTasks.filter(t => !t.done).length;
      if (remaining > 0) notify("📚 Study Reminder", `You still have ${remaining} task${remaining > 1 ? "s" : ""} left today!`);
    }, 8 * 60 * 60 * 1000);
    return () => clearTimeout(timeout);
  }, [activeDay]);

  const toggleTask = useCallback((dayIdx, taskId) => {
    setSchedule(prev => {
      if (!Array.isArray(prev)) return prev;
      return prev.map((day, di) => {
        if (di !== dayIdx) return day;
        return { ...day, tasks: (day.tasks || []).map(t => t.id === taskId ? { ...t, done: !t.done } : t) };
      });
    });
    const task = safeSchedule[dayIdx]?.tasks?.find(t => t.id === taskId);
    if (task && !task.done) {
      addTask(task.duration);
      markToday();
      unlock("first_day");
      if (doneTasks + 1 === totalTasks) {
        unlock("all_done");
        notify("🏆 Day Complete!", "You finished all tasks for today!");
      }
    }
  }, [safeSchedule, doneTasks, totalTasks]);

  const moveTask = useCallback((dayIdx, taskId) => {
    setSchedule(prev => Array.isArray(prev) ? moveTaskSmart(prev, dayIdx, taskId, dailyTime) : prev);
  }, [dailyTime]);

  // Handle calendar day click → switch to Today tab on that day
  const handleCalendarDayClick = (dateStr) => {
    const idx = safeSchedule.findIndex(d => d.date === dateStr);
    if (idx !== -1) { setActiveDay(idx); setTab("today"); }
  };

  useEffect(() => { if (streak >= 3) unlock("streak_3"); }, [streak]);
  useEffect(() => { if (streak >= 7) unlock("streak_7"); }, [streak]);
  useEffect(() => { if (streak >= 14) unlock("streak_14"); }, [streak]);
  useEffect(() => { if (stats.pomodoroSessions >= 5) unlock("pomodoro_5"); }, [stats.pomodoroSessions]);
  useEffect(() => { if (stats.pomodoroSessions >= 20) unlock("pomodoro_20"); }, [stats.pomodoroSessions]);

  const weekDays = safeSchedule.slice(0, 7);

  const TABS = [
    { id: "today",    label: isMobile ? "📅" : "📅 Today" },
    { id: "calendar", label: isMobile ? "🗓" : "🗓 Calendar" },
    { id: "schedule", label: isMobile ? "📋" : "📋 Schedule" },
    { id: "priority", label: isMobile ? "⚡" : "⚡ Priority" },
    { id: "progress", label: isMobile ? "📊" : "📊 Progress" },
    { id: "pomodoro", label: isMobile ? "🍅" : "🍅 Focus" },
  ];

  const twoCol = { display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: "1.5rem" };

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto" }}>
      <BadgeToast badge={toastBadge} />
      {showAI && (
        <AIAdvisor subjects={subjects} schedule={safeSchedule} daysLeft={daysLeft}
          onClose={() => { setShowAI(false); unlock("ai_used"); }} />
      )}

      {/* Header */}
      <div style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        marginBottom: "1.5rem", flexWrap: "wrap", gap: 12
      }}>
        <div>
          <h1 style={{ fontSize: isMobile ? 22 : 26, fontWeight: 900, color: COLORS.text, margin: 0 }}>
            <span style={{ color: COLORS.accent }}>Smart</span> Planner
          </h1>
          <p style={{ color: COLORS.textMuted, fontSize: 12, margin: "2px 0 0" }}>🎯 {goal}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {/* Streak */}
          <div style={{
            display: "flex", alignItems: "center", gap: 5,
            background: "#ff650418", border: "1px solid #ff650444",
            borderRadius: 999, padding: "5px 12px"
          }}>
            <span style={{ fontSize: 16 }}>🔥</span>
            <span style={{ color: COLORS.accent4, fontWeight: 900, fontSize: 16 }}>{streak}</span>
            {!isMobile && <span style={{ color: COLORS.textMuted, fontSize: 11 }}>streak</span>}
          </div>

          {/* Days left */}
          <div style={{
            background: daysLeft < 7 ? COLORS.danger + "18" : COLORS.accentGlow,
            border: `1px solid ${daysLeft < 7 ? COLORS.danger : COLORS.accent}`,
            borderRadius: 999, padding: "5px 12px",
            color: daysLeft < 7 ? COLORS.danger : COLORS.accent,
            fontWeight: 800, fontSize: 12
          }}>⏰ {daysLeft}d left</div>

          {/* AI Advisor */}
          <button onClick={() => setShowAI(true)} style={{
            background: COLORS.accent + "22", border: `1px solid ${COLORS.accent}55`,
            color: COLORS.accent, borderRadius: 10, padding: "7px 14px",
            cursor: "pointer", fontWeight: 800, fontSize: 12
          }}>🤖 {isMobile ? "AI" : "AI Advisor"}</button>

          {permission !== "granted" && (
            <button onClick={requestPermission} style={{
              background: "transparent", border: `1px solid ${COLORS.border}`,
              color: COLORS.textMuted, borderRadius: 10, padding: "7px 10px",
              cursor: "pointer", fontSize: 12
            }}>🔔</button>
          )}

          <button onClick={onReset} style={{
            background: "transparent", border: `1px solid ${COLORS.border}`,
            color: COLORS.textMuted, borderRadius: 8, padding: "5px 10px",
            cursor: "pointer", fontSize: 11
          }}>New Plan</button>
        </div>
      </div>

      {/* Adaptive Banner */}
      {!dismissedBanner && (
        <AdaptiveBanner
          missedData={missedData}
          schedule={safeSchedule}
          subjects={subjects}
          dailyMinutes={dailyTime}
          examDate={examDate}
          onReplan={(newSchedule) => { setSchedule(newSchedule); setDismissedBanner(true); }}
          onDismiss={() => setDismissedBanner(true)}
        />
      )}

      {/* Stats */}
      <div style={{
        display: "grid",
        gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4, 1fr)",
        gap: 10, marginBottom: "1.5rem"
      }}>
        {[
          { icon: "✅", value: completedTopics, max: totalTopics,            label: "Topics Done",  color: COLORS.accent3 },
          { icon: "📋", value: doneTasks,        max: totalTasks,             label: "Today",        color: COLORS.accent },
          { icon: "🍅", value: stats.pomodoroSessions, max: 20,              label: "Pomodoros",    color: COLORS.accent2 },
          { icon: "🏅", value: unlocked.size,    max: BADGES.length,         label: "Badges",       color: COLORS.accent4 },
        ].map(s => (
          <Card key={s.label} style={{ textAlign: "center", padding: "0.9rem" }}>
            <div style={{ fontSize: 20 }}>{s.icon}</div>
            <div style={{ color: s.color, fontWeight: 900, fontSize: 22, lineHeight: 1 }}>{s.value}</div>
            <div style={{ color: COLORS.textMuted, fontSize: 10, fontWeight: 700, textTransform: "uppercase", margin: "3px 0 6px" }}>{s.label}</div>
            <ProgressBar value={s.value} max={s.max} color={s.color} />
          </Card>
        ))}
      </div>

      {/* Tabs */}
      <div style={{
        display: "flex", gap: 4, marginBottom: "1.5rem",
        background: COLORS.surface, borderRadius: 14, padding: 4,
        overflowX: "auto"
      }}>
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            background: tab === t.id ? COLORS.accent : "transparent",
            color: tab === t.id ? "#fff" : COLORS.textMuted,
            border: "none", borderRadius: 10, padding: "8px 14px",
            cursor: "pointer", fontWeight: 700, fontSize: isMobile ? 16 : 12,
            transition: "all 0.2s", whiteSpace: "nowrap", flexShrink: 0,
            boxShadow: tab === t.id ? `0 2px 12px ${COLORS.accentGlow}` : "none"
          }}>{t.label}</button>
        ))}
      </div>

      {/* ── TODAY TAB ── */}
      {tab === "today" && (
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 300px", gap: "1.5rem" }}>
          <div>
            {/* Day selector */}
            <div style={{ display: "flex", gap: 8, marginBottom: "1rem", overflowX: "auto", paddingBottom: 4 }}>
              {safeSchedule.slice(0, 8).map((day, i) => {
                const done = (day.tasks || []).filter(t => t.done).length;
                const full = day.tasks?.length > 0 && done === day.tasks.length;
                return (
                  <button key={i} onClick={() => setActiveDay(i)} style={{
                    background: activeDay === i ? COLORS.accent : full ? COLORS.success + "18" : COLORS.surface,
                    color: activeDay === i ? "#fff" : full ? COLORS.success : COLORS.textMuted,
                    border: `1px solid ${activeDay === i ? COLORS.accent : full ? COLORS.success + "55" : COLORS.border}`,
                    borderRadius: 10, padding: "7px 13px", cursor: "pointer",
                    fontSize: 11, fontWeight: 700, whiteSpace: "nowrap", flexShrink: 0, transition: "all 0.2s",
                    position: "relative"
                  }}>
                    {full && <span style={{ position: "absolute", top: -6, right: -4, fontSize: 10 }}>✅</span>}
                    {day.dayLabel}
                  </button>
                );
              })}
            </div>

            <Card>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.2rem" }}>
                <div>
                  <h3 style={{ color: COLORS.text, margin: 0, fontWeight: 900 }}>{safeSchedule[activeDay]?.dayLabel}</h3>
                  <span style={{ color: COLORS.textMuted, fontSize: 12 }}>{safeSchedule[activeDay]?.date}</span>
                </div>
                <CircleProgress value={doneTasks} max={totalTasks || 1} size={52} color={COLORS.accent}
                  label={`${Math.round((doneTasks / (totalTasks || 1)) * 100)}%`} />
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {todayTasks.length === 0 && (
                  <div style={{ textAlign: "center", padding: "2.5rem", color: COLORS.textMuted }}>🎉 Rest day!</div>
                )}
                {/* Learn tasks first, then reviews */}
                {[...todayTasks].sort((a, b) => {
                  if (a.type === "learn" && b.type !== "learn") return -1;
                  if (a.type !== "learn" && b.type === "learn") return 1;
                  return 0;
                }).map(task => (
                  <TaskCard key={task.id} task={task} dayIdx={activeDay}
                    onToggle={toggleTask} onMove={moveTask}
                    isLastDay={activeDay >= safeSchedule.length - 1} />
                ))}
              </div>

              {doneTasks === totalTasks && totalTasks > 0 && (
                <div style={{ marginTop: "1rem", textAlign: "center", padding: "1rem", background: COLORS.success + "0e", borderRadius: 12, border: `1px solid ${COLORS.success}33` }}>
                  <div style={{ fontSize: 28 }}>🎉</div>
                  <div style={{ color: COLORS.success, fontWeight: 900 }}>Day complete!</div>
                </div>
              )}
            </Card>
          </div>

          {/* Sidebar */}
          {!isMobile && (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <Card>
                <div style={{ color: COLORS.textMuted, fontSize: 11, fontWeight: 700, textTransform: "uppercase", marginBottom: "1rem" }}>🏅 Badges</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
                  {BADGES.map(b => (
                    <div key={b.id} title={b.desc} style={{
                      background: unlocked.has(b.id) ? COLORS.accent + "18" : COLORS.surface,
                      border: `1px solid ${unlocked.has(b.id) ? COLORS.accent + "55" : COLORS.border}`,
                      borderRadius: 10, padding: "8px", textAlign: "center",
                      opacity: unlocked.has(b.id) ? 1 : 0.3, transition: "all 0.3s",
                    }}>
                      <div style={{ fontSize: 20 }}>{b.icon}</div>
                      <div style={{ color: COLORS.text, fontSize: 9, fontWeight: 700, lineHeight: 1.3, marginTop: 3 }}>{b.label}</div>
                    </div>
                  ))}
                </div>
              </Card>
              <Card style={{ padding: "1.2rem" }}>
                <div style={{ color: COLORS.textMuted, fontSize: 11, fontWeight: 700, textTransform: "uppercase", marginBottom: "0.8rem" }}>Overall</div>
                <div style={{ display: "flex", justifyContent: "center" }}>
                  <CircleProgress value={completedTopics} max={totalTopics || 1} size={90}
                    color={COLORS.accent3}
                    label={`${Math.round((completedTopics / (totalTopics || 1)) * 100)}%`}
                    sub="Complete" />
                </div>
                <ProgressBar value={completedTopics} max={totalTopics || 1} color={COLORS.accent3} height={8} />
              </Card>
            </div>
          )}
        </div>
      )}

      {/* ── CALENDAR TAB ── */}
      {tab === "calendar" && (
        <CalendarView
          schedule={safeSchedule}
          examDate={examDate}
          onDayClick={handleCalendarDayClick}
        />
      )}

      {/* ── SCHEDULE TAB ── */}
      {tab === "schedule" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "1rem" }}>
          {safeSchedule.map((day, di) => {
            const done = (day.tasks || []).filter(t => t.done).length;
            const pct = day.tasks?.length ? done / day.tasks.length : 0;
            const learnCount = (day.tasks || []).filter(t => t.type === "learn").length;
            const reviewCount = (day.tasks || []).filter(t => t.type === "review").length;
            return (
              <div key={di} onClick={() => { setActiveDay(di); setTab("today"); }}
                style={{
                  background: di === activeDay ? COLORS.accent + "18" : COLORS.card,
                  border: `1px solid ${di === activeDay ? COLORS.accent : pct === 1 && day.tasks?.length ? COLORS.success + "55" : COLORS.border}`,
                  borderRadius: 16, padding: "1.1rem", cursor: "pointer", transition: "all 0.22s",
                }}
                onMouseEnter={e => e.currentTarget.style.transform = "scale(1.02)"}
                onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}
              >
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 7 }}>
                  <span style={{ color: COLORS.text, fontWeight: 800, fontSize: 12 }}>{day.dayLabel}</span>
                  <Tag label={`${done}/${day.tasks?.length || 0}`} color={pct === 1 ? COLORS.success : COLORS.accent} />
                </div>
                <ProgressBar value={done} max={day.tasks?.length || 1} color={pct === 1 ? COLORS.success : COLORS.accent} height={4} />
                <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                  {learnCount > 0 && <span style={{ color: COLORS.accent, fontSize: 10 }}>📖 {learnCount} learn</span>}
                  {reviewCount > 0 && <span style={{ color: COLORS.purple, fontSize: 10 }}>🔁 {reviewCount} review</span>}
                </div>
                <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }}>
                  {(day.tasks || []).slice(0, 2).map(t => (
                    <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 5 }}>
                      <div style={{ width: 5, height: 5, borderRadius: "50%", background: t.color || COLORS.accent, flexShrink: 0 }} />
                      <span style={{ color: t.done ? COLORS.textMuted : COLORS.text, fontSize: 10, textDecoration: t.done ? "line-through" : "none" }}>{t.topic}</span>
                    </div>
                  ))}
                  {(day.tasks?.length || 0) > 2 && <span style={{ color: COLORS.textMuted, fontSize: 9 }}>+{day.tasks.length - 2} more</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── PRIORITY TAB ── */}
      {tab === "priority" && (
        <div style={twoCol}>
          <Card>
            <h3 style={{ color: COLORS.text, fontWeight: 900, marginBottom: "1.5rem" }}>⚡ Topic Priority</h3>
            {[...subjects].sort((a, b) => (b.weak ? 1 : 0) - (a.weak ? 1 : 0)).map(sub => (
              <div key={sub.name} style={{ marginBottom: "1.4rem" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ width: 10, height: 10, borderRadius: "50%", background: sub.color }} />
                    <span style={{ color: COLORS.text, fontWeight: 800 }}>{sub.name}</span>
                  </div>
                  {sub.weak && <Tag label="⚠ Weak" color={COLORS.danger} />}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {sub.topics.map((t, i) => (
                    <span key={i} style={{
                      background: sub.color + "18", color: sub.color,
                      border: `1px solid ${sub.color}44`, borderRadius: 8,
                      padding: "4px 12px", fontSize: 12, fontWeight: 600
                    }}>{t}</span>
                  ))}
                </div>
              </div>
            ))}
          </Card>

          <Card>
            <h3 style={{ color: COLORS.text, fontWeight: 900, marginBottom: "1rem" }}>🔁 Spaced Repetition</h3>
            <div style={{ background: COLORS.surface, borderRadius: 12, padding: "1rem", marginBottom: "1rem", border: `1px solid ${COLORS.purple}33` }}>
              <div style={{ color: COLORS.purple, fontWeight: 800, fontSize: 12, marginBottom: 8 }}>HOW IT WORKS</div>
              {[["Day 0","Learn topic — initial session"],["Day +1","First review — 20 min"],["Day +3","Second review"],["Day +7","Third review"],["Day +14","Final consolidation"]].map(([d, desc]) => (
                <div key={d} style={{ display: "flex", gap: 10, marginBottom: 6, alignItems: "center" }}>
                  <span style={{ color: COLORS.accent, fontWeight: 800, fontSize: 11, minWidth: 46 }}>{d}</span>
                  <span style={{ color: COLORS.textMuted, fontSize: 12 }}>{desc}</span>
                </div>
              ))}
            </div>
            <div style={{ color: COLORS.textMuted, fontSize: 11, marginBottom: "1rem" }}>
              Upcoming reviews in your schedule:
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 280, overflowY: "auto" }}>
              {safeSchedule.flatMap(d => (d.tasks || []).filter(t => t.type === "review" && !t.done).map(t => ({ ...t, date: d.date, dayLabel: d.dayLabel }))).slice(0, 12).map(task => (
                <div key={task.id} style={{ background: COLORS.surface, borderRadius: 10, padding: "8px 12px", border: `1px solid ${COLORS.purple}22`, display: "flex", justifyContent: "space-between" }}>
                  <div>
                    <div style={{ color: COLORS.text, fontSize: 12, fontWeight: 700 }}>{task.topic.replace("🔁 Review: ", "")}</div>
                    <div style={{ color: COLORS.textMuted, fontSize: 10 }}>{task.subject}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <Tag label={`+${task.srInterval}d`} color={COLORS.purple} />
                    <div style={{ color: COLORS.textMuted, fontSize: 10, marginTop: 2 }}>{task.dayLabel}</div>
                  </div>
                </div>
              ))}
              {safeSchedule.flatMap(d => (d.tasks || []).filter(t => t.type === "review" && !t.done)).length === 0 && (
                <div style={{ color: COLORS.textMuted, fontSize: 12, textAlign: "center", padding: "1rem" }}>
                  Complete some learn tasks to generate reviews!
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* ── PROGRESS TAB ── */}
      {tab === "progress" && (
        <div style={twoCol}>
          <Card>
            <h3 style={{ color: COLORS.text, fontWeight: 900, marginBottom: "1.5rem" }}>📊 7-Day Progress</h3>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 150 }}>
              {weekDays.map((d, i) => {
                const done = (d.tasks || []).filter(t => t.done).length;
                const total = (d.tasks || []).length;
                const pct = total ? done / total : 0;
                return (
                  <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                    <span style={{ color: pct === 1 ? COLORS.success : COLORS.accent, fontSize: 9, fontWeight: 800 }}>{done}/{total}</span>
                    <div style={{ width: "100%", background: COLORS.border, borderRadius: 6, height: 110, display: "flex", alignItems: "flex-end", overflow: "hidden" }}>
                      <div style={{
                        width: "100%", borderRadius: 6, minHeight: 2, height: `${pct * 100}%`,
                        background: pct === 1 ? COLORS.success : `linear-gradient(180deg, ${COLORS.accent}, ${COLORS.accent2})`,
                        transition: "height 0.7s cubic-bezier(0.34,1.56,0.64,1)"
                      }} />
                    </div>
                    <span style={{ fontSize: 9, color: COLORS.textMuted }}>{d.weekday || d.dayLabel?.slice(0, 3)}</span>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card>
            <h3 style={{ color: COLORS.text, fontWeight: 900, marginBottom: "1.5rem" }}>📈 By Subject</h3>
            {subjects.map(sub => {
              const total = sub.topics.length;
              const done = allTasks.filter(t => t.subject === sub.name && t.done && t.type === "learn").length;
              const pct = total ? done / total : 0;
              return (
                <div key={sub.name} style={{ marginBottom: "1rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <div style={{ width: 8, height: 8, borderRadius: "50%", background: sub.color }} />
                      <span style={{ color: COLORS.text, fontWeight: 700, fontSize: 13 }}>{sub.name}</span>
                    </div>
                    <span style={{ color: sub.color, fontWeight: 800, fontSize: 13 }}>{Math.round(pct * 100)}%</span>
                  </div>
                  <ProgressBar value={done} max={total || 1} color={sub.color} height={7} />
                </div>
              );
            })}
            <div style={{ marginTop: "1.2rem", background: COLORS.surface, borderRadius: 12, padding: "1rem" }}>
              <div style={{ color: COLORS.textMuted, fontSize: 11, fontWeight: 700, textTransform: "uppercase", marginBottom: 8 }}>Weekly Report</div>
              {[
                ["Study Days", `${weekDays.filter(d => (d.tasks||[]).some(t => t.done)).length}/7`, COLORS.accent],
                ["Topics Done", completedTopics, COLORS.accent3],
                ["Total Minutes", `${stats.totalMinutes}m`, COLORS.accent4],
                ["Completion", `${totalTopics ? Math.round((completedTopics / totalTopics) * 100) : 0}%`, COLORS.purple],
                ["Days Left", daysLeft, daysLeft < 7 ? COLORS.danger : COLORS.accent2],
                ["Missed Days", missedData.missedDays, missedData.missedDays > 2 ? COLORS.danger : COLORS.textMuted],
              ].map(([k, v, c]) => (
                <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 5 }}>
                  <span style={{ color: COLORS.textMuted }}>{k}</span>
                  <span style={{ color: c, fontWeight: 800 }}>{v}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ── POMODORO TAB ── */}
      {tab === "pomodoro" && (
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "360px 1fr", gap: "1.5rem", alignItems: "start" }}>
          <PomodoroTimer
            sessions={stats.pomodoroSessions}
            focusTasks={todayTasks.filter(t => !t.done)}
            onSessionComplete={() => {
              addPomodoro();
              notify("🍅 Pomodoro Done!", "Take a break!");
            }}
          />
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <Card>
              <h3 style={{ color: COLORS.text, fontWeight: 900, marginBottom: "1.1rem" }}>🧠 Pomodoro Technique</h3>
              {[["🍅","Work 25 min","Full focus"],["☕","Short Break 5 min","Rest your eyes"],["🌿","Long Break 15 min","After 4 sessions"],["🔁","Repeat","Build habits"]].map(([icon,title,desc]) => (
                <div key={title} style={{ display: "flex", gap: 10, marginBottom: 12 }}>
                  <span style={{ fontSize: 22, flexShrink: 0 }}>{icon}</span>
                  <div>
                    <div style={{ color: COLORS.text, fontWeight: 700, fontSize: 13 }}>{title}</div>
                    <div style={{ color: COLORS.textMuted, fontSize: 11 }}>{desc}</div>
                  </div>
                </div>
              ))}
            </Card>
            <Card>
              <h3 style={{ color: COLORS.text, fontWeight: 900, marginBottom: "1rem" }}>📊 Focus Stats</h3>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                {[["Total Sessions", stats.pomodoroSessions, "🍅", COLORS.accent2],["Focus Min", stats.pomodoroSessions * 25, "⏱", COLORS.accent],["Tasks Done", stats.totalTasksDone, "✅", COLORS.accent3],["Study Min", stats.totalMinutes, "📚", COLORS.accent4]].map(([label, val, icon, color]) => (
                  <div key={label} style={{ background: COLORS.surface, borderRadius: 10, padding: "0.8rem", textAlign: "center" }}>
                    <div style={{ fontSize: 20 }}>{icon}</div>
                    <div style={{ color, fontWeight: 900, fontSize: 18 }}>{val}</div>
                    <div style={{ color: COLORS.textMuted, fontSize: 9, fontWeight: 700, textTransform: "uppercase" }}>{label}</div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
