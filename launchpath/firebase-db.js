// Google Cloud Firestore DB 연동 모듈 (브라우저 로컬 폴백 지원)
(() => {
  const cfg = window.LAUNCHPATH_FIREBASE_CONFIG || {};
  const isConfigured = Boolean(cfg.apiKey && cfg.projectId && cfg.appId);

  let db = null;
  let auth = null;
  let uid = null;
  let sdk = null;
  let initPromise = null;

  async function init() {
    if (!isConfigured) {
      return { enabled: false, reason: "Firebase 설정값 미입력 (localStorage 모드)" };
    }
    if (initPromise) return initPromise;

    initPromise = (async () => {
      try {
        const appMod = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js");
        const authMod = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js");
        const fsMod = await import("https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js");

        const app = appMod.initializeApp(cfg);
        auth = authMod.getAuth(app);
        db = fsMod.getFirestore(app);
        sdk = { ...fsMod };

        const cred = await authMod.signInAnonymously(auth);
        uid = cred.user.uid;
        return { enabled: true, uid };
      } catch (err) {
        console.warn("Firebase 초기화 실패, localStorage 모드로 전환:", err);
        return { enabled: false, reason: err.message };
      }
    })();

    return initPromise;
  }

  async function loadPlan() {
    const status = await init();
    if (!status.enabled || !db || !uid) return null;
    try {
      const ref = sdk.doc(db, "users", uid, "plans", "default");
      const snap = await sdk.getDoc(ref);
      return snap.exists() ? snap.data() : null;
    } catch (err) {
      console.warn("Firestore 불러오기 오류:", err);
      return null;
    }
  }

  async function savePlan(payload) {
    const status = await init();
    if (!status.enabled || !db || !uid) return false;
    try {
      const ref = sdk.doc(db, "users", uid, "plans", "default");
      await sdk.setDoc(
        ref,
        {
          track: payload.track,
          sim: payload.sim,
          canvas: payload.canvas,
          checks: payload.checks,
          score: Number(payload.score) || 0,
          updatedAt: sdk.serverTimestamp()
        },
        { merge: true }
      );
      return true;
    } catch (err) {
      console.warn("Firestore 저장 오류:", err);
      return false;
    }
  }

  async function loadCachedNotices() {
    const status = await init();
    if (!status.enabled || !db) return null;
    try {
      const ref = sdk.doc(db, "notices_cache", "kstartup");
      const snap = await sdk.getDoc(ref);
      return snap.exists() ? snap.data() : null;
    } catch {
      return null;
    }
  }

  window.LaunchPathDB = {
    isConfigured,
    init,
    loadPlan,
    savePlan,
    loadCachedNotices
  };
})();
