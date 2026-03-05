export const COLORS = {
  bg: "#07070f",
  surface: "#0f0f1a",
  card: "#13131f",
  cardHover: "#18182a",
  border: "#1e1e32",
  borderHover: "#2e2e50",
  accent: "#6c63ff",
  accentGlow: "#6c63ff33",
  accentDim: "#6c63ff18",
  accent2: "#ff6584",
  accent2Glow: "#ff658433",
  accent3: "#43e97b",
  accent3Glow: "#43e97b33",
  accent4: "#f7971e",
  accent4Glow: "#f7971e33",
  text: "#eeeef8",
  textMuted: "#8888aa",
  success: "#43e97b",
  warning: "#f7971e",
  danger: "#ff6584",
  purple: "#a78bfa",
  cyan: "#22d3ee",
};

export const SUBJECT_COLORS = [
  "#6c63ff","#ff6584","#43e97b","#f7971e",
  "#38bdf8","#a78bfa","#fb923c","#34d399",
  "#f472b6","#facc15"
];

export const POMODORO_WORK = 25 * 60;
export const POMODORO_SHORT = 5 * 60;
export const POMODORO_LONG = 15 * 60;

export const BADGES = [
  { id: "first_day",   icon: "🌱", label: "First Step",      desc: "Complete your first study task" },
  { id: "streak_3",    icon: "🔥", label: "On Fire",         desc: "3-day streak" },
  { id: "streak_7",    icon: "⚡", label: "Weekly Warrior",  desc: "7-day streak" },
  { id: "streak_14",   icon: "💎", label: "Fortnight Focus", desc: "14-day streak" },
  { id: "pomodoro_5",  icon: "🍅", label: "Focus Master",    desc: "Complete 5 Pomodoros" },
  { id: "pomodoro_20", icon: "🧠", label: "Deep Worker",     desc: "Complete 20 Pomodoros" },
  { id: "all_done",    icon: "🏆", label: "Overachiever",    desc: "Complete all tasks in a day" },
  { id: "ai_used",     icon: "🤖", label: "AI Student",      desc: "Used AI Study Advisor" },
];

export const STORAGE_KEYS = {
  PLAN:     "slp-plan-v3",
  SCHEDULE: "slp-schedule-v3",
  STATS:    "slp-stats-v3",
  STREAK:   "slp-streak-v3",
  BADGES:   "slp-badges-v3",
  USER:     "slp-user-v3",
  MISSED:   "slp-missed-v3",
};

// ── Firebase config ──────────────────────────────────────────────────────────
// Replace these values with your own from Firebase Console:
// https://console.firebase.google.com → Project Settings → Your apps → SDK setup
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDEzRp_h2BIgrLhaXUs-my7YcyG1XjqNqQ",
  authDomain: "smart-learner-planner.firebaseapp.com",
  projectId: "smart-learner-planner",
  storageBucket: "smart-learner-planner.firebasestorage.app",
  messagingSenderId: "717629935504",
  appId: "1:717629935504:web:2dd3f6e9390a07e8e12d15"
};

// Set this to true once you've filled in FIREBASE_CONFIG above
export const FIREBASE_ENABLED = true;
