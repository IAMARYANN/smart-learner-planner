// Spaced repetition intervals in days after first learning
export const SR_INTERVALS = [1, 3, 7, 14];

export function getDaysUntil(dateStr) {
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const exam = new Date(dateStr); exam.setHours(0, 0, 0, 0);
  return Math.max(0, Math.ceil((exam - now) / 86400000));
}

export function formatTime(secs) {
  const m = Math.floor(secs / 60).toString().padStart(2, "0");
  const s = (secs % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export function getTodayStr() {
  return new Date().toISOString().split("T")[0];
}

export function generateSchedule(subjects, dailyMinutes, examDate) {
  const days = getDaysUntil(examDate);
  if (!days || !subjects.length) return [];

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const totalDays = Math.min(days, 90);

  const daySlots = Array.from({ length: totalDays }, (_, d) => {
    const date = new Date(today); date.setDate(today.getDate() + d);
    return {
      date: date.toISOString().split("T")[0],
      weekday: date.toLocaleDateString("en", { weekday: "short" }),
      dayLabel: d === 0 ? "Today" : d === 1 ? "Tomorrow"
        : date.toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" }),
      tasks: [],
      minutesUsed: 0,
    };
  });

  const pool = [];
  subjects.forEach(sub => {
    sub.topics.forEach(topic => {
      pool.push({ subject: sub.name, topic, color: sub.color, weak: sub.weak });
      if (sub.weak) pool.push({ subject: sub.name, topic, color: sub.color, weak: true, _extra: true });
    });
  });
  const interleaved = smartInterleave(pool);

  let qIdx = 0;
  for (let d = 0; d < totalDays && qIdx < interleaved.length; d++) {
    const slot = daySlots[d];
    while (slot.minutesUsed + 40 <= dailyMinutes && qIdx < interleaved.length) {
      const t = interleaved[qIdx++];
      const duration = t.weak ? 50 : 40;
      const actualDuration = Math.min(duration, dailyMinutes - slot.minutesUsed);
      if (actualDuration < 20) break;

      const taskId = `learn-d${d}-${qIdx}-${Math.random().toString(36).slice(2, 7)}`;
      slot.tasks.push({
        id: taskId, subject: t.subject, topic: t.topic,
        color: t.color, weak: t.weak || false,
        duration: actualDuration, done: false, type: "learn",
      });
      slot.minutesUsed += actualDuration;

      SR_INTERVALS.forEach((interval, ri) => {
        const revDay = d + interval;
        if (revDay >= totalDays) return;
        const revSlot = daySlots[revDay];
        if (revSlot.minutesUsed + 20 <= dailyMinutes * 1.15) {
          revSlot.tasks.push({
            id: `sr-${ri}-${taskId}`,
            subject: t.subject,
            topic: `🔁 Review: ${t.topic}`,
            color: t.color,
            weak: t.weak || false,
            duration: 20,
            done: false,
            type: "review",
            isRevision: true,
            srInterval: interval,
          });
          revSlot.minutesUsed += 20;
        }
      });
    }
  }

  return daySlots.map(({ minutesUsed, ...day }) => day);
}

function smartInterleave(items) {
  const groups = {};
  items.forEach(item => {
    const key = item.subject;
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  });
  const queues = Object.values(groups);
  const result = [];
  let last = null;
  while (queues.some(q => q.length)) {
    queues.sort((a, b) => b.length - a.length);
    const queue = queues.find(q => q.length && q[0].subject !== last) || queues.find(q => q.length);
    if (!queue) break;
    const item = queue.shift();
    result.push(item);
    last = item.subject;
  }
  return result;
}

export function moveTaskSmart(schedule, fromDayIdx, taskId, dailyMinutes) {
  const newSched = schedule.map(d => ({ ...d, tasks: [...d.tasks] }));
  const taskIdx = newSched[fromDayIdx].tasks.findIndex(t => t.id === taskId);
  if (taskIdx === -1) return schedule;
  const [task] = newSched[fromDayIdx].tasks.splice(taskIdx, 1);
  task.id = `moved-${Date.now()}`;

  for (let i = fromDayIdx + 1; i < newSched.length; i++) {
    const used = newSched[i].tasks.reduce((a, t) => a + t.duration, 0);
    if (used + task.duration <= dailyMinutes * 1.2) {
      newSched[i].tasks.unshift(task);
      return newSched;
    }
  }
  if (fromDayIdx + 1 < newSched.length) newSched[fromDayIdx + 1].tasks.unshift(task);
  return newSched;
}

export function analyzeMissedDays(schedule) {
  if (!Array.isArray(schedule)) return { missedDays: 0, missedTasks: 0, consecutiveMissed: 0 };
  const todayStr = getTodayStr();
  let missedDays = 0, missedTasks = 0, consecutiveMissed = 0;
  let stillConsecutive = true;

  for (let i = schedule.length - 1; i >= 0; i--) {
    const day = schedule[i];
    if (day.date >= todayStr) continue;
    const incomplete = (day.tasks || []).filter(t => !t.done).length;
    if (incomplete > 0) {
      missedDays++;
      missedTasks += incomplete;
      if (stillConsecutive) consecutiveMissed++;
    } else {
      stillConsecutive = false;
    }
  }
  return { missedDays, missedTasks, consecutiveMissed };
}

export function adaptiveReplan(schedule, subjects, dailyMinutes, examDate) {
  if (!Array.isArray(schedule)) return schedule;
  const todayStr = getTodayStr();

  const pendingTasks = [];
  schedule.forEach(day => {
    (day.tasks || []).forEach(task => {
      if (!task.done) pendingTasks.push({ ...task, id: `replan-${Date.now()}-${Math.random().toString(36).slice(2,6)}` });
    });
  });

  pendingTasks.sort((a, b) => {
    if (a.weak && !b.weak) return -1;
    if (!a.weak && b.weak) return 1;
    if (a.type === "learn" && b.type !== "learn") return -1;
    if (a.type !== "learn" && b.type === "learn") return 1;
    return 0;
  });

  const daysLeft = getDaysUntil(examDate);
  const today = new Date(); today.setHours(0, 0, 0, 0);

  const newSched = Array.from({ length: Math.min(daysLeft, 90) }, (_, d) => {
    const date = new Date(today); date.setDate(today.getDate() + d);
    const dateStr = date.toISOString().split("T")[0];
    const existing = schedule.find(s => s.date === dateStr);
    return {
      date: dateStr,
      weekday: date.toLocaleDateString("en", { weekday: "short" }),
      dayLabel: d === 0 ? "Today" : d === 1 ? "Tomorrow"
        : date.toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" }),
      tasks: existing ? existing.tasks.filter(t => t.done) : [],
    };
  });

  let tIdx = 0;
  for (let d = 0; d < newSched.length && tIdx < pendingTasks.length; d++) {
    const slot = newSched[d];
    const used = slot.tasks.reduce((a, t) => a + t.duration, 0);
    let left = dailyMinutes - used;
    while (left >= 20 && tIdx < pendingTasks.length) {
      const task = { ...pendingTasks[tIdx], duration: Math.min(pendingTasks[tIdx].duration, left) };
      slot.tasks.push(task);
      left -= task.duration;
      tIdx++;
    }
  }

  return newSched;
}
