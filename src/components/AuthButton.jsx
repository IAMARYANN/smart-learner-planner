import { useState } from "react";
import { COLORS, FIREBASE_ENABLED } from "../utils/constants.js";
import { signInWithGoogle, signOut } from "../utils/firebase.js";

/**
 * AuthButton is purely a UI component.
 * It does NOT manage auth state — App.jsx owns that via onAuthChange.
 * This component just triggers sign-in / sign-out actions.
 */
export function AuthButton({ user, onUserChange }) {
  const [loading, setLoading] = useState(false);

  if (!FIREBASE_ENABLED) {
    return (
      <div title="Set FIREBASE_ENABLED=true in constants.js" style={{
        background: COLORS.surface, border: `1px solid ${COLORS.border}`,
        borderRadius: 10, padding: "6px 12px", cursor: "help",
        display: "flex", alignItems: "center", gap: 6
      }}>
        <span style={{ fontSize: 14 }}>☁️</span>
        <span style={{ color: COLORS.textMuted, fontSize: 11, fontWeight: 600 }}>
          Cloud Sync (Setup Required)
        </span>
      </div>
    );
  }

  const handleSignIn = async () => {
    setLoading(true);
    try {
      const u = await signInWithGoogle();
      if (u) onUserChange?.(u);
    } catch (e) {
      console.warn("Sign in failed:", e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOut();
      onUserChange?.(null);
    } catch (e) {
      console.warn("Sign out failed:", e.message);
    } finally {
      setLoading(false);
    }
  };

  if (user) {
    return (
      <div style={{
        display: "flex", alignItems: "center", gap: 8,
        background: COLORS.surface, border: `1px solid ${COLORS.border}`,
        borderRadius: 10, padding: "5px 10px 5px 6px"
      }}>
        {user.photoURL && (
          <img src={user.photoURL} alt=""
            style={{ width: 24, height: 24, borderRadius: "50%", flexShrink: 0 }} />
        )}
        <span style={{ color: COLORS.text, fontSize: 12, fontWeight: 600 }}>
          {user.displayName?.split(" ")[0] || "User"}
        </span>
        <button onClick={handleSignOut} disabled={loading} style={{
          background: "none", border: "none", color: COLORS.textMuted,
          cursor: loading ? "wait" : "pointer", fontSize: 11,
          padding: "0 0 0 6px", borderLeft: `1px solid ${COLORS.border}`, marginLeft: 2
        }}>
          {loading ? "..." : "Sign out"}
        </button>
      </div>
    );
  }

  return (
    <button onClick={handleSignIn} disabled={loading} style={{
      background: loading ? COLORS.surface : "white",
      border: `1px solid ${COLORS.border}`, borderRadius: 10,
      padding: "7px 14px", cursor: loading ? "wait" : "pointer",
      display: "flex", alignItems: "center", gap: 8,
      fontWeight: 700, fontSize: 12, color: "#333",
      opacity: loading ? 0.7 : 1
    }}>
      {loading ? (
        <span style={{ color: COLORS.textMuted }}>Connecting...</span>
      ) : (
        <>
          <svg width="16" height="16" viewBox="0 0 48 48">
            <path fill="#FFC107" d="M43.6 20H24v8h11.3C33.6 32.9 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.7-.4-4z"/>
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.5 15.1 18.9 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-1.9 13.5-5l-6.2-5.2C29.4 35.6 26.8 36 24 36c-5.2 0-9.6-3-11.3-7.5L6 33.6C9.4 39.6 16.2 44 24 44z"/>
            <path fill="#1976D2" d="M43.6 20H24v8h11.3c-.8 2.3-2.3 4.3-4.2 5.8l6.2 5.2C41 35.5 44 30.1 44 24c0-1.3-.1-2.7-.4-4z"/>
          </svg>
          Sign in with Google
        </>
      )}
    </button>
  );
}
