import { useState, useEffect, useCallback, useRef } from "react";
import { storage } from "../utils/storage.js";
import { STORAGE_KEYS, BADGES, FIREBASE_ENABLED } from "../utils/constants.js";
import { saveToCloud, loadFromCloud } from "../utils/firebase.js";

// ── Persisted state with optional cloud sync ─────────────────────────────────
export function usePersistedState(key, initialValue) {
  const [state, setState] = useState(() => {
    const saved = storage.get(key, null);
    if (saved !== null) {
      // Validate: if we expect an array, make sure we got one
      const expected = typeof initialValue === "function" ? initialValue() : initialValue;
      if (Array.isArray(expected) && !Array.isArray(saved)) return expected;
      return saved;
    }
    return typeof initialValue === "function" ? initialValue() : initialValue;
  });

  useEffect(() => { storage.set(key, state); }, [key, state]);

  return [state, setState];
}

// ── Cloud-synced state (wraps usePersistedState + Firestore) ─────────────────
export function useCloudState(key, initialValue, uid) {
  const [state, setState] = usePersistedState(key, initialValue);
  const syncedRef = useRef(false);

  // Load from cloud on sign-in
  useEffect(() => {
    if (!uid || !FIREBASE_ENABLED || syncedRef.current) return;
    syncedRef.current = true;
    loadFromCloud(uid, key).then(cloudVal => {
      if (cloudVal !== null) setState(cloudVal);
    });
  }, [uid, key]);

  const setStateAndSync = useCallback((valOrFn) => {
    setState(prev => {
      const next = typeof valOrFn === "function" ? valOrFn(prev) : valOrFn;
      if (uid && FIREBASE_ENABLED) saveToCloud(uid, key, next);
      return next;
    });
  }, [uid, key]);

  return [state, setStateAndSync];
}

// ── Streak tracker ───────────────────────────────────────────────────────────
export function useStreak() {
  const [streakData, setStreakData] = usePersistedState(STORAGE_KEYS.STREAK, {
    count: 0, lastDate: null
  });

  const markToday = useCallback(() => {
    const today = new Date().toISOString().split("T")[0];
    setStreakData(prev => {
      if (prev.lastDate === today) return prev;
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yStr = yesterday.toISOString().split("T")[0];
      const isConsecutive = prev.lastDate === yStr;
      return { count: isConsecutive ? prev.count + 1 : 1, lastDate: today };
    });
  }, [setStreakData]);

  return { streak: streakData.count, markToday };
}

// ── Badge system ─────────────────────────────────────────────────────────────
export function useBadges() {
  const [unlocked, setUnlocked] = usePersistedState(STORAGE_KEYS.BADGES, []);
  const [toastBadge, setToastBadge] = useState(null);

  const unlock = useCallback((id) => {
    if (Array.isArray(unlocked) && unlocked.includes(id)) return;
    setUnlocked(prev => (Array.isArray(prev) ? [...prev, id] : [id]));
    const badge = BADGES.find(b => b.id === id);
    if (badge) {
      setToastBadge(badge);
      setTimeout(() => setToastBadge(null), 3800);
    }
  }, [unlocked, setUnlocked]);

  return { unlocked: new Set(Array.isArray(unlocked) ? unlocked : []), unlock, toastBadge };
}

// ── Browser notifications ────────────────────────────────────────────────────
export function useNotifications() {
  const [permission, setPermission] = useState(
    typeof Notification !== "undefined" ? Notification.permission : "default"
  );

  const requestPermission = useCallback(async () => {
    if (!("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setPermission(result);
    return result;
  }, []);

  const notify = useCallback((title, body) => {
    if (permission !== "granted") return;
    try { new Notification(title, { body }); } catch {}
  }, [permission]);

  return { permission, requestPermission, notify };
}

// ── Stats tracker ─────────────────────────────────────────────────────────────
export function useStats() {
  const [stats, setStats] = usePersistedState(STORAGE_KEYS.STATS, {
    totalTasksDone: 0, totalMinutes: 0,
    pomodoroSessions: 0, daysStudied: 0,
  });

  const addTask = useCallback((minutes = 0) => {
    setStats(p => ({ ...p, totalTasksDone: p.totalTasksDone + 1, totalMinutes: p.totalMinutes + minutes }));
  }, [setStats]);

  const addPomodoro = useCallback(() => {
    setStats(p => ({ ...p, pomodoroSessions: p.pomodoroSessions + 1 }));
  }, [setStats]);

  return { stats, addTask, addPomodoro };
}
