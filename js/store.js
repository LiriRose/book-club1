/* Loads and saves everything. Two versions with the same functions:
   - Firebase: shared between the two of you, used once config.js is filled in
   - Practice: add ?demo to the address; saved only in that browser */
const Store = (function () {
  const SDK = "https://www.gstatic.com/firebasejs/13.5.1/firebase-";
  const PUBLIC = ["books", "grades"], PRIVATE = ["meetings", "meetingGrades"];
  const starter = () => CONTENT.books.map((b, i) => ({ ...b, created: i + 1 }));

  const store = {
    mode: new URLSearchParams(location.search).has("demo") ? "demo" : FIREBASE_CONFIG ? "firebase" : "off",
    user: null,          /* "liri", "shiran" or null */
    ready: false,
    data: { books: starter(), grades: [], meetings: [], meetingGrades: [] },
    onChange: () => {},
    onProblem: () => {}
  };
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  /* Change our own copy right away, without waiting for the database */
  function putHere(list, id, values) {
    const old = store.data[list].find((x) => x.id === id);
    const row = old || { id: id || newId() };
    for (const key in values) {
      const v = values[key];
      row[key] = v && typeof v === "object" ? { ...row[key], ...v } : v;
    }
    if (!old) store.data[list].push(row);
    return row.id;
  }
  const failed = (e) => { console.error(e); store.onProblem("save"); };

  /* ---------- Practice ---------- */
  if (store.mode === "demo") {
    const KEY = "book-club-demo";
    try { store.data = JSON.parse(localStorage.getItem(KEY)) || store.data; } catch (e) { /* start fresh */ }
    const keep = () => {
      try { localStorage.setItem(KEY, JSON.stringify(store.data)); } catch (e) { /* private browsing */ }
      store.onChange();
    };
    store.start = () => { store.ready = true; store.onChange(); };
    store.signIn = (person) => { store.user = person; store.onChange(); };
    store.signOut = () => { store.user = null; store.onChange(); };
    store.save = (list, id, values) => {
      const key = putHere(list, id, values);
      keep();
      return key;
    };
    store.remove = (list, id) => { store.data[list] = store.data[list].filter((x) => x.id !== id); keep(); };
    return store;
  }

  /* ---------- No database yet: the page just shows content.js ---------- */
  if (store.mode === "off") {
    store.start = () => store.onChange();
    return store;
  }

  /* ---------- Firebase ---------- */
  let fs, db, auth, authApi, stopPrivate = [];

  function listen(name) {
    return fs.onSnapshot(fs.collection(db, name), (snap) => {
      const rows = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
      /* Until the first login fills the database, keep showing content.js */
      if (name === "books" && !rows.length && !store.user) return;
      store.data[name] = rows;
      store.onChange();
    }, (e) => { console.error(e); store.onProblem("load"); });
  }

  async function whoIs() {
    for (const p of CONTENT.people) {
      try { await fs.getDoc(fs.doc(db, "who", p.id)); return p.id; }
      catch (e) { if (e.code !== "permission-denied") throw e; }
    }
    return null;
  }

  async function fillFirstTime() {
    const flag = fs.doc(db, "settings", "started");
    if ((await fs.getDoc(flag)).exists()) return;
    const batch = fs.writeBatch(db);
    starter().forEach(({ id, ...book }) => batch.set(fs.doc(db, "books", id), book));
    batch.set(flag, { at: Date.now() });
    await batch.commit();
  }

  store.start = async () => {
    store.onChange();
    try {
      const [appApi, a, f] = await Promise.all(["app", "auth", "firestore"].map((n) => import(SDK + n + ".js")));
      authApi = a; fs = f;
      const app = appApi.initializeApp(FIREBASE_CONFIG);
      auth = authApi.getAuth(app); db = fs.getFirestore(app);
      auth.languageCode = "he";
      PUBLIC.forEach(listen);
      authApi.onAuthStateChanged(auth, async (account) => {
        stopPrivate.forEach((stop) => stop()); stopPrivate = [];
        store.user = null; store.data.meetings = []; store.data.meetingGrades = [];
        if (account) {
          store.ready = false;
          store.onChange();
          try {
            const person = await whoIs();
            if (person) {
              await fillFirstTime();
              store.user = person;
              stopPrivate = PRIVATE.map(listen);
            } else {
              store.onProblem("stranger", account.email);
              await authApi.signOut(auth);
            }
          } catch (e) { console.error(e); store.onProblem("load"); }
        }
        store.ready = true;
        store.onChange();
      });
    } catch (e) { console.error(e); store.onProblem("load"); }
  };
  store.signIn = async () => {
    const provider = new authApi.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try { await authApi.signInWithPopup(auth, provider); }
    catch (e) {
      if (/popup-closed|cancelled-popup/.test(e.code)) return;
      console.error(e); store.onProblem("login");
    }
  };
  store.signOut = () => authApi.signOut(auth);
  store.save = (list, id, values) => {
    const key = putHere(list, id, values);
    fs.setDoc(fs.doc(db, list, key), values, { merge: true }).catch(failed);
    store.onChange();
    return key;
  };
  store.remove = (list, id) => { fs.deleteDoc(fs.doc(db, list, id)).catch(failed); };
  return store;
})();
