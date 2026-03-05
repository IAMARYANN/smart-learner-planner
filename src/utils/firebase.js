import { FIREBASE_CONFIG, FIREBASE_ENABLED } from "./constants.js";

let auth = null;
let db   = null;
let initPromise = null; // single shared promise so init() runs exactly once

// ── Init ──────────────────────────────────────────────────────────────────────
function init() {
  if (!FIREBASE_ENABLED) return Promise.resolve();
  if (initPromise) return initPromise; // already initializing or done — reuse

  initPromise = (async () => {
    try {
      const { initializeApp, getApps } = await import("firebase/app");
      const { getAuth }                = await import("firebase/auth");
      const { getFirestore }           = await import("firebase/firestore");

      // Avoid "already initialized" error on hot reload
      const app = getApps().length
        ? getApps()[0]
        : initializeApp(FIREBASE_CONFIG);

      auth = getAuth(app);
      db   = getFirestore(app);
    } catch (e) {
      console.error("Firebase init failed:", e.message);
      initPromise = null; // allow retry
    }
  })();

  return initPromise;
}

// ── Auth ──────────────────────────────────────────────────────────────────────
export async function signInWithGoogle() {
  await init();
  if (!auth) return null;
  const { GoogleAuthProvider, signInWithPopup } = await import("firebase/auth");
  const result = await signInWithPopup(auth, new GoogleAuthProvider());
  return result.user;
}

export async function signOut() {
  await init();
  if (!auth) return;
  const { signOut: fbSignOut } = await import("firebase/auth");
  await fbSignOut(auth);
}

/**
 * Subscribe to auth state changes.
 * Calls callback(user) immediately with the current user on page load/reload,
 * then again whenever the user signs in or out.
 * Returns a real unsubscribe function.
 */
export function onAuthChange(callback) {
  if (!FIREBASE_ENABLED) {
    callback(null);
    return () => {};
  }

  // We can't return the unsubscribe synchronously because init() is async.
  // So we store it in a ref and return a wrapper that calls it when ready.
  let unsubscribe = null;
  let cancelled = false;

  init().then(() => {
    if (cancelled) return; // component unmounted before init finished
    if (!auth) { callback(null); return; }

    import("firebase/auth").then(({ onAuthStateChanged }) => {
      if (cancelled) return;
      // THIS is the key fix: store and use the real unsubscribe
      unsubscribe = onAuthStateChanged(auth, callback);
    });
  });

  // Return a cleanup function that cancels immediately or after init
  return () => {
    cancelled = true;
    if (unsubscribe) unsubscribe();
  };
}

// ── Firestore ─────────────────────────────────────────────────────────────────
export async function saveToCloud(uid, key, data) {
  await init();
  if (!db || !uid) return;
  try {
    const { doc, setDoc } = await import("firebase/firestore");
    await setDoc(
      doc(db, "users", uid, "data", key),
      { value: JSON.stringify(data), updatedAt: Date.now() }
    );
  } catch (e) {
    console.warn("saveToCloud failed:", e.message);
  }
}

export async function loadFromCloud(uid, key) {
  await init();
  if (!db || !uid) return null;
  try {
    const { doc, getDoc } = await import("firebase/firestore");
    const snap = await getDoc(doc(db, "users", uid, "data", key));
    if (!snap.exists()) return null;
    return JSON.parse(snap.data().value);
  } catch (e) {
    console.warn("loadFromCloud failed:", e.message);
    return null;
  }
}
