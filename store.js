// طبقة البيانات: نفس الدوال بنسختين، تجربة (على الجهاز) و Firebase (حقيقي).
import { FILE_UPLOAD } from "./config.js";

// firebaseConfig بييجي من firebase-config.js. لو الملف لسه فاضي السيستم بيشتغل تجربة.
const fbConfig = typeof firebaseConfig === "undefined" ? {} : firebaseConfig;

export const DEMO = !fbConfig.apiKey;
export const CAN_UPLOAD = DEMO || FILE_UPLOAD;
const STAFF_DOMAIN = "@creative-staff.local";
const pad = n => String(n).padStart(3, "0");
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// الحقول اللي كل كرييتف جديد بيبدأ بيها قبل ما الميديا باير يلمسه
const fresh = { used: "new", result: "", rej: false, rejWhy: "", bNote: "", ask: "", askDone: false, rAt: 0, rName: "" };

/* ---------- وضع التجربة ---------- */
function demoStore() {
  const KEY = "creative-machine-demo";
  const urls = {}; // الملفات نفسها في الذاكرة بس
  let on = () => {};
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (!s) s = sample();
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
    push();
  };
  const push = () => on({
    products: s.products.map(x => ({ ...x })),
    creatives: s.creatives.map(x => ({ ...x, fileUrl: urls[x.id] || "" })),
    users: s.users.map(x => ({ ...x }))
  });
  const find = (k, id) => s[k].find(x => x.id === id);
  const names = { owner: "الأونر", leader: "هدى", uploader: "سارة", buyer: "كريم" };
  return {
    start(cb, role) { cb({ id: "demo-" + role, name: names[role], role }); },
    watch(cb) { on = cb; push(); },
    async logout() {},
    async addProduct(p) { s.products.push({ id: uid(), seq: 0, active: true, at: Date.now(), ...p }); save(); },
    async editProduct(id, p) { Object.assign(find("products", id), p); save(); },
    async delProduct(id) { s.products = s.products.filter(x => x.id !== id); save(); },
    async addCreative(me, d, file) {
      const p = find("products", d.productId); p.seq++;
      const id = uid();
      if (file) urls[id] = URL.createObjectURL(file);
      s.creatives.push({ id, ...fresh, ...d, code: p.prefix + "-" + pad(p.seq), by: me.id, byName: me.name, at: Date.now(), log: [] });
      save();
    },
    async editCreative(id, d, log) { const c = find("creatives", id); Object.assign(c, d); if (log) c.log = [...(c.log || []), log]; save(); },
    async delCreative(c) { s.creatives = s.creatives.filter(x => x.id !== c.id); save(); },
    async addUser(u) {
      if (s.users.some(x => x.username === u.username)) throw new Error("اسم الدخول ده مستخدم قبل كده.");
      s.users.push({ id: uid(), name: u.name, username: u.username, role: u.role, active: true, at: Date.now() }); save();
    },
    async editUser(id, d) { Object.assign(find("users", id), d); save(); }
  };
}

function sample() {
  const D = 864e5, now = Date.now();
  const products = [["p1", "تركيبة بيوتين", "BIO"], ["p2", "تركيبة بونتوجو", "BON"], ["p3", "لابيل كوريكت", "LAB"]]
    .map(([id, name, prefix], i) => ({ id, name, prefix, seq: 0, active: true, at: now - (60 - i) * D }));
  const users = [["demo-uploader", "سارة", "sara", "uploader"], ["u2", "منة", "menna", "uploader"], ["demo-buyer", "كريم", "karim", "buyer"]]
    .map(([id, name, username, role]) => ({ id, name, username, role, active: true, at: now }));
  // منتج، نوع، عنوان، من كام يوم، استخدام، نتيجة، رفض، سبب، رافع
  const rows = [
    ["p1", "ugc", "بنت بتحكي تجربتها مع تساقط الشعر", 24, "yes", "win", false, ""],
    ["p1", "blogger", "بلوجر بتفتح العلبة لأول مرة", 21, "yes", "win", true, "ادعاء طبي"],
    ["p1", "ai", "بصيلة شعر بتتكلم", 18, "yes", "lose", false, ""],
    ["p1", "image", "عرض علبتين بسعر واحدة", 12, "yes", "lose", true, "قبل وبعد"],
    ["p1", "egc", "موظفة التغليف بتجهز الأوردر", 6, "yes", "test", false, ""],
    ["p1", "ugc", "روتين الصبح في 20 ثانية", 1, "new", "", false, ""],
    ["p2", "ai", "ركبة بتشتكي من السلم", 20, "yes", "win", false, ""],
    ["p2", "ugc", "أب بيرجع يلعب مع ولاده", 15, "yes", "win", false, ""],
    ["p2", "image", "3 أسباب تختار بونتوجو", 9, "no", "", false, ""],
    ["p2", "blogger", "يوم كامل مع بلوجر رياضي", 5, "new", "", false, ""],
    ["p3", "egc", "الصيدلانية بتشرح طريقة الاستخدام", 13, "yes", "lose", false, ""],
    ["p3", "image", "صورة المجموعة كاملة", 4, "new", "", false, ""],
    ["p3", "ugc", "أول أسبوع استخدام", 2, "yes", "test", true, "محتوى حساس"]
  ];
  const creatives = rows.map(([productId, type, title, ago, used, result, rej, rejWhy], i) => {
    const p = products.find(x => x.id === productId); p.seq++;
    const me = i % 3 === 1 ? users[1] : users[0];
    return { id: "c" + i, ...fresh, productId, type, title, notes: "", link: "", thumb: "", kind: "", parent: "", code: p.prefix + "-" + pad(p.seq),
      by: me.id, byName: me.name, at: now - ago * D, used, result, rej, rejWhy, rAt: used === "new" ? 0 : now - (ago - 1) * D, rName: used === "new" ? "" : "كريم", log: [] };
  });
  Object.assign(creatives[0], { ask: "الفيديو ده كسبان، عايز منه 3 هوكات جديدة لأول 3 ثواني.", bNote: "أحسن نتيجة مع الستات من 25 لـ 40." });
  return { products, users, creatives };
}

/* ---------- Firebase ---------- */
async function fireStore() {
  const base = "https://www.gstatic.com/firebasejs/10.14.1/firebase-";
  const [A, U, F, S] = await Promise.all(["app", "auth", "firestore", "storage"].map(m => import(base + m + ".js")));
  const app = A.initializeApp(fbConfig), auth = U.getAuth(app);
  const db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  const st = CAN_UPLOAD ? S.getStorage(app) : null;
  const ref = (k, id) => F.doc(db, k, id);
  let stops = [];
  const stopAll = () => { stops.forEach(f => f()); stops = []; };
  const list = q => q.docs.map(d => ({ ...d.data(), id: d.id }));

  return {
    start(cb) {
      let stopMe = () => {}, why = "";
      const kick = m => { why = m; return U.signOut(auth); }; // السبب يفضل ظاهر بعد الخروج
      U.onAuthStateChanged(auth, async u => {
        stopMe(); stopAll();
        if (!u) { const m = why; why = ""; return cb(null, m); }
        const mine = ref("users", u.uid);
        // دخول جوجل = الأونر. القواعد في Firestore هي اللي بتتأكد من الإيميل فعلا.
        if (u.providerData.some(p => p.providerId === "google.com")) {
          try { await F.setDoc(mine, { name: u.displayName || "الأونر", username: "", role: "owner", active: true }, { merge: true }); }
          catch { return kick("إيميل جوجل ده مش إيميل الأونر المسجل، أو قواعد Firestore لسه ما اتنشرتش."); }
        }
        stopMe = F.onSnapshot(mine, d => {
          const m = d.data();
          if (!m && d.metadata.fromCache) return;
          if (!m || !m.active) return void kick("الحساب ده موقوف أو مش متسجل. كلم الأونر.");
          cb({ id: u.uid, name: m.name, role: m.role, google: u.providerData.some(p => p.providerId === "google.com") });
        }, () => cb(null, "تعذر تحميل الحساب. راجع الاتصال وقواعد Firestore."));
      });
    },
    async login(username, pass) {
      try { await U.signInWithEmailAndPassword(auth, username.trim().toLowerCase() + STAFF_DOMAIN, pass); }
      catch (e) { throw new Error(authMsg(e)); }
    },
    async loginGoogle() {
      try { await U.signInWithPopup(auth, new U.GoogleAuthProvider()); } catch (e) { throw new Error(authMsg(e)); }
    },
    logout: () => U.signOut(auth),
    async changePass(p) {
      try { await U.updatePassword(auth.currentUser, p); } catch (e) { throw new Error(authMsg(e)); }
    },
    watch(cb, me, fail) {
      stopAll();
      const full = me.role === "owner" || me.role === "leader";
      const data = { products: null, creatives: null, users: full ? null : [] };
      for (const k of ["products", "creatives", ...(full ? ["users"] : [])])
        stops.push(F.onSnapshot(F.collection(db, k), q => {
          data[k] = list(q);
          if (data.products && data.creatives && data.users) cb({ ...data });
        }, fail));
    },
    addProduct: p => F.addDoc(F.collection(db, "products"), { seq: 0, active: true, at: Date.now(), ...p }),
    editProduct: (id, p) => F.updateDoc(ref("products", id), p),
    delProduct: id => F.deleteDoc(ref("products", id)),
    async addCreative(me, d, file, progress) {
      const p = ref("products", d.productId);
      // كود متسلسل لكل منتج من غير تكرار حتى لو اتنين رفعوا في نفس اللحظة
      const code = await F.runTransaction(db, async t => {
        const x = (await t.get(p)).data(), seq = (x.seq || 0) + 1;
        t.update(p, { seq });
        return x.prefix + "-" + pad(seq);
      });
      const extra = { fileUrl: "", filePath: "" };
      if (file) {
        const ext = (file.name.match(/\.([a-z0-9]{2,5})$/i) || [, "bin"])[1].toLowerCase();
        extra.filePath = `creatives/${me.id}/${uid()}.${ext}`;
        const r = S.ref(st, extra.filePath);
        const task = S.uploadBytesResumable(r, file, { contentType: file.type, contentDisposition: `attachment; filename="${code}.${ext}"` });
        try {
          await new Promise((ok, no) => task.on("state_changed", x => progress?.(x.bytesTransferred / x.totalBytes), no, ok));
          extra.fileUrl = await S.getDownloadURL(r);
        } catch { throw new Error("الملف ما اترفعش. راجع الاتصال وإن Storage متفعل، أو استخدم لينك درايف."); }
      }
      await F.addDoc(F.collection(db, "creatives"), { ...fresh, ...d, ...extra, code, by: me.id, byName: me.name, at: Date.now(), log: [] });
    },
    editCreative: (id, d, log) => F.updateDoc(ref("creatives", id), log ? { ...d, log: F.arrayUnion(log) } : d),
    async delCreative(c) {
      await F.deleteDoc(ref("creatives", c.id));
      if (c.filePath && st) await S.deleteObject(S.ref(st, c.filePath)).catch(() => {});
    },
    async addUser(u) {
      // تطبيق تاني عشان إنشاء حساب الموظف ما يخرجش الأونر من حسابه
      const app2 = A.initializeApp(fbConfig, "staff-" + uid()), auth2 = U.getAuth(app2);
      try {
        const r = await U.createUserWithEmailAndPassword(auth2, u.username + STAFF_DOMAIN, u.pass);
        await F.setDoc(ref("users", r.user.uid), { name: u.name, username: u.username, role: u.role, active: true, at: Date.now() });
      } catch (e) { throw new Error(authMsg(e)); }
      finally { await A.deleteApp(app2); }
    },
    editUser: (id, d) => F.updateDoc(ref("users", id), d)
  };
}

function authMsg(e) {
  return ({
    "auth/invalid-credential": "اسم الدخول أو الباسورد غلط.",
    "auth/user-not-found": "اسم الدخول أو الباسورد غلط.",
    "auth/wrong-password": "اسم الدخول أو الباسورد غلط.",
    "auth/invalid-email": "اسم الدخول مش مكتوب صح.",
    "auth/too-many-requests": "محاولات كتير. استنى شوية وجرب تاني.",
    "auth/email-already-in-use": "اسم الدخول ده مستخدم قبل كده. اختار اسم تاني.",
    "auth/weak-password": "الباسورد ضعيف. خليه 8 حروف أو أكتر.",
    "auth/requires-recent-login": "اخرج وادخل تاني، وبعدها غير الباسورد.",
    "auth/unauthorized-domain": "ضيف دومين الموقع في Authorized domains جوه Firebase.",
    "auth/operation-not-allowed": "طريقة الدخول دي مش متفعلة في Firebase Authentication.",
    "auth/popup-closed-by-user": "نافذة جوجل اتقفلت قبل ما الدخول يكمل.",
    "auth/network-request-failed": "مفيش اتصال بالإنترنت."
  })[e.code] || "حصلت مشكلة: " + (e.code || e.message);
}

export const openStore = async () => DEMO ? demoStore() : fireStore();
