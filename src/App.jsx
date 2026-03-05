import { useState, useEffect, useRef, Component } from "react";
import { COLORS, STORAGE_KEYS, FIREBASE_ENABLED } from "./utils/constants.js";
import { storage } from "./utils/storage.js";
import { onAuthChange, loadFromCloud, saveToCloud } from "./utils/firebase.js";
import { SetupWizard } from "./components/SetupWizard.jsx";
import { Dashboard } from "./components/Dashboard.jsx";
import { AuthButton } from "./components/AuthButton.jsx";

// ── Helpers ───────────────────────────────────────────────────────────────────
function isValidPlan(plan) {
  return (
    plan &&
    typeof plan === "object" &&
    !plan.__deleted &&                      // skip intentionally deleted plans
    typeof plan.examDate === "string" &&
    plan.examDate.length > 0 &&
    typeof plan.goal === "string" &&
    Array.isArray(plan.subjects) &&
    plan.subjects.length > 0 &&
    typeof plan.dailyTime === "number"
  );
}

async function fetchUserData(uid) {
  const [cloudPlan, cloudSchedule] = await Promise.all([
    loadFromCloud(uid, STORAGE_KEYS.PLAN),
    loadFromCloud(uid, STORAGE_KEYS.SCHEDULE),
  ]);
  return { cloudPlan, cloudSchedule };
}

function applyCloudData(cloudPlan, cloudSchedule) {
  storage.set(STORAGE_KEYS.PLAN, cloudPlan);
  if (Array.isArray(cloudSchedule) && cloudSchedule.length > 0) {
    storage.set(STORAGE_KEYS.SCHEDULE, cloudSchedule);
  } else {
    storage.remove(STORAGE_KEYS.SCHEDULE);
  }
}

// ── Screens ───────────────────────────────────────────────────────────────────
function SplashScreen() {
  return (
    <div style={{
      minHeight: "100vh", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", gap: 20,
      background: COLORS.bg,
    }}>
      <div style={{ fontSize: 56 }}>🎓</div>
      <h2 style={{
        fontSize: 28, fontWeight: 900, margin: 0,
        background: `linear-gradient(135deg, ${COLORS.accent}, ${COLORS.accent2})`,
        WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
      }}>Smart Learner Planner</h2>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{
          width: 20, height: 20, borderRadius: "50%",
          border: `3px solid ${COLORS.accent}`, borderTopColor: "transparent",
          animation: "spin 0.8s linear infinite",
        }} />
        <span style={{ color: COLORS.textMuted, fontSize: 14 }}>Restoring your session...</span>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

function LoadingScreen() {
  return (
    <div style={{
      minHeight: "60vh", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", gap: 16,
    }}>
      <div style={{
        width: 40, height: 40, borderRadius: "50%",
        border: `4px solid ${COLORS.accent}`, borderTopColor: "transparent",
        animation: "spin 0.8s linear infinite",
      }} />
      <div style={{ color: COLORS.accent, fontWeight: 700, fontSize: 16 }}>Loading your dashboard...</div>
      <div style={{ color: COLORS.textMuted, fontSize: 13 }}>Fetching your saved plan from the cloud</div>
    </div>
  );
}

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { crashed: false }; }
  static getDerivedStateFromError() { return { crashed: true }; }
  componentDidCatch() { this.props.onError?.(); }
  render() {
    if (this.state.crashed) return null;
    return this.props.children;
  }
}

// ── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [authReady, setAuthReady]       = useState(!FIREBASE_ENABLED);
  const [user, setUser]                 = useState(null);
  const [loadingCloud, setLoadingCloud] = useState(false);

  // planData starts null when Firebase is enabled.
  // It only gets set after Firebase confirms who the user is.
  // This prevents showing the dashboard to a logged-out user on reload.
  const [planData, setPlanData] = useState(() => {
    if (FIREBASE_ENABLED) return null; // wait for Firebase auth before loading anything
    const saved = storage.get(STORAGE_KEYS.PLAN, null);
    return isValidPlan(saved) ? saved : null;
  });

  const lastSavedPlan = useRef(null);
  // Track if this is the first auth event (page load) vs a later one (sign-in/out)
  const isFirstAuthEvent = useRef(true);

  // ── Core auth listener — runs once on mount ───────────────────────────────
  useEffect(() => {
    if (!FIREBASE_ENABLED) {
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthChange(async (firebaseUser) => {
      const isFirst = isFirstAuthEvent.current;
      isFirstAuthEvent.current = false;

      if (firebaseUser) {
        // ── Logged in (either page reload or fresh sign-in) ──────────────
        setUser(firebaseUser);
        setLoadingCloud(true);

        try {
          const { cloudPlan, cloudSchedule } = await fetchUserData(firebaseUser.uid);

          if (isValidPlan(cloudPlan)) {
            // ✅ Firestore has valid data → use it and update localStorage
            console.log("[Auth] Loaded plan from Firestore");
            applyCloudData(cloudPlan, cloudSchedule);
            setPlanData(cloudPlan);
          } else {
            // Firestore empty or deleted → check localStorage as fallback
            const local = storage.get(STORAGE_KEYS.PLAN, null);
            if (isValidPlan(local)) {
              console.log("[Auth] No cloud data, using localStorage and uploading");
              setPlanData(local);
              // Upload local data to Firestore so it's saved for next time
              saveToCloud(firebaseUser.uid, STORAGE_KEYS.PLAN, local);
              const localSched = storage.get(STORAGE_KEYS.SCHEDULE, null);
              if (Array.isArray(localSched) && localSched.length > 0) {
                saveToCloud(firebaseUser.uid, STORAGE_KEYS.SCHEDULE, localSched);
              }
            } else {
              console.log("[Auth] No data anywhere — show setup");
              setPlanData(null);
            }
          }
        } catch (e) {
          // Network error — use whatever localStorage has
          console.warn("[Auth] Firestore fetch failed, using local:", e.message);
          const local = storage.get(STORAGE_KEYS.PLAN, null);
          if (isValidPlan(local)) setPlanData(local);
        } finally {
          setLoadingCloud(false);
          setAuthReady(true);
        }

      } else {
        // ── Not logged in ────────────────────────────────────────────────
        // Whether this is a page reload or a sign-out, show landing page.
        // Data stays safe in Firestore — it loads again when they sign in.
        setUser(null);
        setPlanData(null); // always show landing page when not authenticated
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []); // ← empty deps, runs once only

  // ── Auto-save plan to Firestore when it changes ───────────────────────────
  useEffect(() => {
    if (!user || !FIREBASE_ENABLED || !isValidPlan(planData)) return;
    if (planData === lastSavedPlan.current) return;
    lastSavedPlan.current = planData;
    saveToCloud(user.uid, STORAGE_KEYS.PLAN, planData);
  }, [user, planData]);

  // ── Handlers ──────────────────────────────────────────────────────────────

  // Called by AuthButton when user signs in or out
  const handleUserChange = async (u) => {
    if (!u) {
      // ── SIGN OUT ────────────────────────────────────────────────────────
      // Only clear React state. Do NOT touch localStorage or Firestore.
      // On next reload Firebase will restore session and fetch from Firestore.
      setUser(null);
      setPlanData(null);
      return;
    }

    // ── FRESH SIGN IN (user clicked button while already on landing page) ──
    setUser(u);
    if (!FIREBASE_ENABLED) return;

    setLoadingCloud(true);
    try {
      const { cloudPlan, cloudSchedule } = await fetchUserData(u.uid);
      if (isValidPlan(cloudPlan)) {
        applyCloudData(cloudPlan, cloudSchedule);
        setPlanData(cloudPlan);
      } else {
        // New user — check if they had local data before signing in
        const local = storage.get(STORAGE_KEYS.PLAN, null);
        if (isValidPlan(local)) {
          setPlanData(local);
          saveToCloud(u.uid, STORAGE_KEYS.PLAN, local);
          const localSched = storage.get(STORAGE_KEYS.SCHEDULE, null);
          if (Array.isArray(localSched)) saveToCloud(u.uid, STORAGE_KEYS.SCHEDULE, localSched);
        }
        // else: new user, no data anywhere → show setup wizard
      }
    } catch (e) {
      console.warn("Sign-in fetch failed:", e.message);
      const local = storage.get(STORAGE_KEYS.PLAN, null);
      if (isValidPlan(local)) setPlanData(local);
    } finally {
      setLoadingCloud(false);
    }
  };

  const handleSubmit = (data) => {
    storage.remove(STORAGE_KEYS.SCHEDULE);
    storage.set(STORAGE_KEYS.PLAN, data);
    if (user && FIREBASE_ENABLED) {
      saveToCloud(user.uid, STORAGE_KEYS.PLAN, data);
      saveToCloud(user.uid, STORAGE_KEYS.SCHEDULE, []);
    }
    lastSavedPlan.current = data;
    setPlanData(data);
  };

  const handleReset = () => {
    if (!confirm("Start a new plan? This will clear your current schedule and progress.")) return;
    Object.values(STORAGE_KEYS).forEach(k => storage.remove(k));
    if (user && FIREBASE_ENABLED) {
      // Mark as intentionally deleted so reload doesn't restore old data
      saveToCloud(user.uid, STORAGE_KEYS.PLAN, { __deleted: true });
      saveToCloud(user.uid, STORAGE_KEYS.SCHEDULE, []);
    }
    lastSavedPlan.current = null;
    setPlanData(null);
  };

  const handleScheduleError = () => {
    storage.remove(STORAGE_KEYS.SCHEDULE);
    const plan = storage.get(STORAGE_KEYS.PLAN, null);
    if (isValidPlan(plan)) {
      setPlanData(null);
      setTimeout(() => setPlanData(plan), 50);
    } else {
      Object.values(STORAGE_KEYS).forEach(k => storage.remove(k));
      setPlanData(null);
    }
  };

  const handleScheduleChange = (newSchedule) => {
    if (user && FIREBASE_ENABLED && Array.isArray(newSchedule)) {
      saveToCloud(user.uid, STORAGE_KEYS.SCHEDULE, newSchedule);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────
  if (!authReady) return <SplashScreen />;

  return (
    <div style={{
      minHeight: "100vh", background: COLORS.bg, color: COLORS.text,
      fontFamily: "'Segoe UI', system-ui, sans-serif", padding: "1.5rem 1rem",
    }}>
      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 0 }}>
        <div style={{ position: "absolute", top: "-5%", left: "15%", width: 500, height: 500, borderRadius: "50%", background: `radial-gradient(circle, ${COLORS.accent}14 0%, transparent 70%)`, animation: "blob1 12s ease-in-out infinite" }} />
        <div style={{ position: "absolute", bottom: "5%", right: "10%", width: 350, height: 350, borderRadius: "50%", background: `radial-gradient(circle, ${COLORS.accent2}0e 0%, transparent 70%)`, animation: "blob2 16s ease-in-out infinite" }} />
      </div>

      <div style={{ position: "relative", zIndex: 1 }}>
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "1rem" }}>
          <AuthButton user={user} onUserChange={handleUserChange} />
        </div>

        {loadingCloud ? (
          <LoadingScreen />
        ) : !planData ? (
          <>
            <div style={{ textAlign: "center", marginBottom: "3rem", animation: "fadeUp 0.6s ease" }}>
              <div style={{ fontSize: 56, marginBottom: "0.5rem" }}>🎓</div>
              <h1 style={{
                fontSize: 38, fontWeight: 900, margin: 0,
                background: `linear-gradient(135deg, ${COLORS.accent} 0%, ${COLORS.accent2} 100%)`,
                WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
              }}>Smart Learner Planner</h1>
              <p style={{ color: COLORS.textMuted, fontSize: 14, marginTop: 10, lineHeight: 1.6 }}>
                AI-powered plans · Spaced repetition · Pomodoro · Adaptive replanning
              </p>
              <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 14, flexWrap: "wrap" }}>
                {["🧠 Spaced Repetition","🤖 AI Advisor","📅 Calendar View","⚡ Adaptive Replanning","💾 Cloud Sync"].map(f => (
                  <span key={f} style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 999, padding: "4px 12px", color: COLORS.textMuted, fontSize: 11 }}>{f}</span>
                ))}
              </div>
              {user && (
                <div style={{ marginTop: 16, display: "inline-flex", alignItems: "center", gap: 8, background: COLORS.accent+"18", border: `1px solid ${COLORS.accent}44`, borderRadius: 10, padding: "8px 16px" }}>
                  <span style={{ fontSize: 16 }}>👋</span>
                  <span style={{ color: COLORS.accent, fontWeight: 700, fontSize: 13 }}>
                    Welcome, {user.displayName?.split(" ")[0]}! Create your first plan below.
                  </span>
                </div>
              )}
            </div>
            <SetupWizard onSubmit={handleSubmit} />
          </>
        ) : (
          <ErrorBoundary onError={handleScheduleError}>
            <Dashboard
              data={planData}
              onReset={handleReset}
              user={user}
              onScheduleChange={handleScheduleChange}
            />
          </ErrorBoundary>
        )}
      </div>

      <style>{`
        * { box-sizing: border-box; } body { margin: 0; }
        @keyframes fadeUp { from { opacity:0; transform:translateY(18px); } to { opacity:1; transform:translateY(0); } }
        @keyframes spin   { from { transform:rotate(0deg); } to { transform:rotate(360deg); } }
        @keyframes blob1  { 0%,100% { transform:translate(0,0) scale(1); } 50% { transform:translate(30px,20px) scale(1.08); } }
        @keyframes blob2  { 0%,100% { transform:translate(0,0) scale(1); } 50% { transform:translate(-20px,30px) scale(1.05); } }
        input[type=date]::-webkit-calendar-picker-indicator { filter:invert(0.5); cursor:pointer; }
        ::-webkit-scrollbar { width:4px; height:4px; }
        ::-webkit-scrollbar-track { background:transparent; }
        ::-webkit-scrollbar-thumb { background:${COLORS.border}; border-radius:2px; }
        ::-webkit-scrollbar-thumb:hover { background:${COLORS.accent}; }
        button:focus-visible { outline:2px solid ${COLORS.accent}; outline-offset:2px; }
      `}</style>
    </div>
  );
}
