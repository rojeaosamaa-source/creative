import { openStore, DEMO, CAN_UPLOAD } from "./store.js?v=3";

const TYPES = { image: "صورة", ai: "فيديو AI", blogger: "بلوجر", ugc: "UGC", egc: "EGC" };
const ROLES = { uploader: "رافع الكرييتف", buyer: "ميديا باير", owner: "الأونر", leader: "تيم ليدر" };
const full = r => r === "owner" || r === "leader"; // التيم ليدر له كل صلاحيات الأونر
const PAGES = { uploader: "upload.html", buyer: "buyer.html", owner: "owner.html" };
const WHY = ["ادعاء طبي", "قبل وبعد", "محتوى حساس", "صفحة الهبوط", "حقوق ملكية", "مشكلة في الحساب الإعلاني", "سبب غير محدد"];
const STATES = { new: "جديد", test: "تحت التجربة", win: "نجح", lose: "فشل", no: "مش هيستخدم" };
const COLORS = { new: "#6d6477", test: "#5b3aa8", win: "#157a41", lose: "#b52a20", no: "#a79fb0", rej: "#8a5700" };
const LATE = 3; // أيام قبل ما الكرييتف الجديد يتحسب متأخر

const $ = s => document.querySelector(s);
const e = v => String(v ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const day = t => new Date(t).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short" });
const age = c => Math.floor((Date.now() - c.at) / 864e5);
const state = c => c.used === "yes" ? c.result || "test" : c.used;
const safe = u => /^https:\/\//i.test(u || "") ? u : "";
const pct = (a, b) => b ? Math.round(a / b * 100) + "%" : "لسه";
const driveId = u => (/^https:\/\/(?:drive|docs)\.google\.com\/.*?(?:\/d\/|[?&]id=)([\w-]{15,})/.exec(u || "") || [])[1];

let store, me, view, tab, D = { products: [], creatives: [], users: [] }, loaded = false, limit = 40;
const pageRole = document.body.dataset.role || "";
let F = clean();
function clean() { return { product: "", state: "", type: "", q: "", mine: true, days: 0 }; }

/* ---------- أدوات ---------- */
let tt;
function toast(m) { const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 3500); }
async function run(fn, ok) {
  try { await fn(); if (ok) toast(ok); return true; }
  catch (x) { toast(x.code === "permission-denied" ? "مش مسموح لحسابك بالخطوة دي." : x.message || "ما اتحفظش. جرب تاني."); return false; }
}
function dialog(html) {
  const d = $("#dlg"); d.innerHTML = html; d.onclose = () => d.innerHTML = "";
  if (!d.open) d.showModal();
  d.querySelectorAll("[data-x]").forEach(b => b.onclick = () => d.close());
  return d;
}
function ask(title, text, label, fn) {
  const d = dialog(`<div class="body"><h2>${e(title)}</h2><p>${e(text)}</p><div class="row"><button class="bad" id="yes">${e(label)}</button><button data-x>رجوع</button></div></div>`);
  d.querySelector("#yes").onclick = async () => { d.close(); await fn(); };
}
// فورم جوه نافذة: يقفل الزرار وقت الحفظ ويعرض الخطأ مكانه
function formDialog(title, body, label, save) {
  const d = dialog(`<form><h2>${e(title)}</h2>${body}<p class="err" role="alert"></p><div class="row"><button class="pri">${e(label)}</button><button type="button" data-x>إلغاء</button></div></form>`);
  const f = d.querySelector("form");
  f.onsubmit = async ev => {
    ev.preventDefault();
    const b = f.querySelector(".pri"), err = f.querySelector(".err");
    b.disabled = true; err.textContent = "";
    try { await save(f); d.close(); toast("اتحفظ."); }
    catch (x) { err.textContent = x.code === "permission-denied" ? "مش مسموح لحسابك بالخطوة دي." : x.message; b.disabled = false; }
  };
  return f;
}
const product = id => D.products.find(p => p.id === id);
const tags = c => { const s = state(c); return `<span class="tag t-${s}">${STATES[s]}</span>${c.rej ? ` <span class="tag t-rej">بياخد رفض</span>` : ""}`; };
const options = (o, cur, all) => `<option value="">${all}</option>` + Object.entries(o).map(([k, v]) => `<option value="${e(k)}"${k === cur ? " selected" : ""}>${e(v)}</option>`).join("");

/* ---------- الدخول ---------- */
function login(msg = "") {
  if ($("#dlg").open) $("#dlg").close();
  const google = pageRole === "owner" || !pageRole;
  $("#app").innerHTML = `<div class="login"><form><div><h1>مكنة الكرييتف</h1><p class="mut">دخول ${e(ROLES[pageRole] || "الفريق")}</p></div>
    <label>اسم الدخول<input id="lu" dir="ltr" autocomplete="username" autocapitalize="none" required></label>
    <label>الباسورد<input id="lp" type="password" dir="ltr" autocomplete="current-password" required></label>
    <p class="err" role="alert">${e(msg)}</p><button class="pri">دخول</button>
    ${google ? `<button type="button" id="lg">الأونر نسي الباسورد؟ ادخل بجوجل</button>` : ""}</form></div>`;
  const f = $(".login form"), go = async fn => { f.querySelector(".err").textContent = ""; try { await fn(); } catch (x) { f.querySelector(".err").textContent = x.message; } };
  f.onsubmit = ev => { ev.preventDefault(); go(() => store.login($("#lu").value, $("#lp").value)); };
  if (google) $("#lg").onclick = () => go(store.loginGoogle);
}

function enter(user, msg) {
  if (!user) { me = null; return login(msg); }
  const same = me && me.id === user.id && me.role === user.role;
  me = user; if (same) return;
  view = !DEMO && full(me.role) && pageRole ? pageRole : me.role === "leader" ? "owner" : me.role;
  if (!DEMO && pageRole && !full(me.role) && me.role !== pageRole) {
    $("#app").innerHTML = `<div class="login"><form><h2>الحساب ده بتاع ${ROLES[me.role]}</h2><p>اللينك اللي فتحته مخصص لـ${ROLES[pageRole]}.</p><a href="${PAGES[me.role]}">افتح صفحتك</a><button type="button" id="out">خروج</button></form></div>`;
    $("#out").onclick = () => store.logout(); return;
  }
  shell();
  store.watch(d => { D = d; D.products.sort((a, b) => a.at - b.at); D.creatives.sort((a, b) => b.at - a.at); loaded = true; draw(); }, me,
    () => { if (me && $("#main")) $("#main").innerHTML = `<div class="empty"><h2>البيانات ما اتحملتش</h2><p>راجع الاتصال وافتح الصفحة تاني.</p></div>`; });
}

/* ---------- هيكل الصفحة ---------- */
const TABS = {
  owner: { home: "المتابعة", list: "الكرييتف", products: "المنتجات", team: "الفريق" },
  buyer: { list: "الكرييتف" }, uploader: { list: "الكرييتف" }
};
function shell() {
  tab = Object.keys(TABS[view])[0]; F = clean();
  const demo = DEMO ? `<div class="demo"><div class="w row sp"><span>نسخة تجربة ببيانات مثال، ومحفوظة على جهازك بس.</span><label class="row" for="as">شوفها كـ <select id="as">${Object.entries(ROLES).map(([k, v]) => `<option value="${k}"${k === me.role ? " selected" : ""}>${v}</option>`).join("")}</select></label></div></div>` : "";
  const nav = Object.entries(TABS[view]);
  $("#app").innerHTML = `${demo}<header class="top"><div class="w"><div class="row sp"><div><h1>مكنة الكرييتف</h1><p>${me.name === ROLES[me.role] ? "" : e(me.name) + "، "}${ROLES[me.role]}</p></div>
    <div class="row">${view === "buyer" ? "" : `<button id="add">ارفع كرييتف</button>`}${DEMO ? "" : `${me.google ? "" : `<button id="pw">الباسورد</button>`}<button id="out">خروج</button>`}</div></div>
    <nav aria-label="الأقسام">${nav.map(([k, v]) => `<button data-tab="${k}">${v}</button>`).join("")}</nav></div></header><main class="w" id="main"><p class="mut">بيتم التحميل…</p></main>`;
  if ($("#add")) $("#add").onclick = () => upload();
  if ($("#out")) $("#out").onclick = () => store.logout();
  if ($("#pw")) $("#pw").onclick = () => formDialog("تغيير الباسورد", `<label>الباسورد الجديد<input type="password" name="p" minlength="8" autocomplete="new-password" required></label>`, "غير الباسورد", f => store.changePass(f.p.value));
  if ($("#as")) $("#as").onchange = ev => { const r = ev.target.value; me = null; store.start(u => enter(u), r); };
  document.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => go(b.dataset.tab));
}
function go(t, f) { tab = t; if (f) F = { ...clean(), ...f }; limit = 40; $("#main").innerHTML = ""; draw(); }
function draw() {
  if (!loaded || !$("#main")) return;
  document.querySelectorAll("[data-tab]").forEach(b => b.dataset.tab === tab ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  ({ home, list, products, team })[tab]();
}

/* ---------- الكرييتف ---------- */
// "بتوعي" للرافع بس، والباقي بيشوف الكل
const scope = () => D.creatives.filter(c => view !== "uploader" || !F.mine || c.by === me.id);
const pending = c => view === "uploader" ? c.ask && !c.askDone : c.used === "new";
function list() {
  if (!$("#cards")) {
    $("#main").innerHTML = `<div class="rail" id="rail" aria-label="المنتجات"></div>
      <div class="filters"><label>بحث<input id="fq" type="search" placeholder="الكود أو العنوان أو الاسم"></label>
      <label>الحالة<select id="fs">${options({ ...STATES, rej: "بياخد رفض", winrej: "نجح وبياخد رفض", loserej: "فشل وبياخد رفض", ask: "مطلوب تعديل أو نسخ", late: `جديد من ${LATE} أيام أو أكتر` }, F.state, "كل الحالات")}</select></label>
      <label>النوع<select id="ft">${options(TYPES, F.type, "كل الأنواع")}</select></label>
      ${view === "uploader" ? `<label>العرض<select id="fm"><option value="1">اللي أنا رفعته</option><option value="">كل الفريق</option></select></label>` : ""}</div>
      <p class="mut" id="count" aria-live="polite"></p><div class="cards" id="cards"></div><div id="more"></div>`;
    $("#fq").value = F.q;
    $("#fq").oninput = ev => { F.q = ev.target.value; limit = 40; cards(); };
    $("#fs").onchange = ev => { F.state = ev.target.value; limit = 40; cards(); };
    $("#ft").onchange = ev => { F.type = ev.target.value; limit = 40; cards(); };
    if ($("#fm")) $("#fm").onchange = ev => { F.mine = !!ev.target.value; list(); };
  }
  const all = scope(), n = id => all.filter(c => (!id || c.productId === id) && pending(c)).length;
  const left = $("#rail").scrollLeft;
  $("#rail").innerHTML = [{ id: "", name: "كل المنتجات" }, ...D.products.filter(p => p.active || p.id === F.product)].map(p =>
    `<button data-p="${e(p.id)}" aria-pressed="${p.id === F.product}">${e(p.name)}${n(p.id) ? `<em title="${view === "uploader" ? "مطلوب منك" : "جديد"}">${n(p.id)}</em>` : ""}</button>`).join("");
  $("#rail").scrollLeft = left;
  document.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { F.product = b.dataset.p; limit = 40; list(); });
  cards();
}
function match(c) {
  const s = state(c), q = F.q.trim().toLowerCase();
  const byState = { rej: c.rej, winrej: s === "win" && c.rej, loserej: s === "lose" && c.rej, ask: c.ask && !c.askDone, late: s === "new" && age(c) >= LATE };
  return (!F.product || c.productId === F.product) && (!F.type || c.type === F.type) && (!F.state || (F.state in byState ? byState[F.state] : s === F.state))
    && (!q || [c.code, c.title, c.byName, c.notes].join(" ").toLowerCase().includes(q));
}
const thumb = c => safe(c.thumb) || /^data:image\/jpeg;base64,[\w+/=]+$/.test(c.thumb || "") ? c.thumb : driveId(c.link) && !DEMO ? `https://drive.google.com/thumbnail?id=${driveId(c.link)}&sz=w500` : "";
function seg(c, key, legend, opts, cur) {
  return `<fieldset><legend>${legend}</legend><div class="seg">${opts.map(([v, l, col]) => `<button data-set="${key}" data-v="${v}" data-id="${e(c.id)}" aria-pressed="${v === cur}"${col ? ` style="--c:var(--${col})"` : ""}>${l}</button>`).join("")}</div></fieldset>`;
}
function card(c) {
  const p = product(c.productId), t = thumb(c), edit = view !== "uploader", mine = c.by === me.id;
  return `<article class="card"><button class="th" data-open="${e(c.id)}" aria-label="افتح ${e(c.code)}"><span>${TYPES[c.type]}</span>${t ? `<img src="${e(t)}" alt="" loading="lazy">` : ""}<small dir="ltr">${e(c.code)}</small></button>
  <div class="in"><h3>${e(c.title)}</h3><p class="mut">${e(p?.name || "منتج محذوف")}، ${TYPES[c.type]}، ${e(c.byName)}، ${day(c.at)}</p>
  <div class="row">${tags(c)}${state(c) === "new" && age(c) >= LATE ? `<span class="mut">مستني من ${age(c)} يوم</span>` : ""}</div>
  ${edit ? seg(c, "used", "استخدمته؟", [["new", "لسه"], ["yes", "أيوه"], ["no", "مش هستخدمه"]], c.used)
    + (c.used === "yes" ? seg(c, "result", "النتيجة", [["test", "بيتجرب", "test"], ["win", "نجح", "win"], ["lose", "فشل", "lose"]], c.result)
      + seg(c, "rej", "بياخد رفض؟", [["", "لأ"], ["1", "بياخد رفض", "rej"]], c.rej ? "1" : "")
      + (c.rej ? `<label>سبب الرفض<select data-why="${e(c.id)}">${options(Object.fromEntries(WHY.map(w => [w, w])), c.rejWhy, "اختار السبب")}</select></label>` : "") : "") : ""}
  ${!edit && c.rej && c.rejWhy ? `<p class="mut">سبب الرفض: ${e(c.rejWhy)}</p>` : ""}
  ${c.bNote ? `<p class="note">${e(c.bNote)}</p>` : ""}
  ${c.ask ? `<p class="note ${c.askDone ? "" : "ask"}"><b>${c.askDone ? "طلب اتنفذ:" : "مطلوب:"}</b> ${e(c.ask)}</p>` : ""}
  <div class="row">${edit ? `<button data-note="${e(c.id)}">ملاحظة أو طلب</button>` : ""}
  ${view !== "buyer" && c.ask && !c.askDone ? `<button class="pri" data-ver="${e(c.id)}">ارفع النسخة المطلوبة</button>` : ""}
  ${view === "owner" || view === "uploader" && mine && c.used === "new" ? `<button data-edit="${e(c.id)}">تعديل</button><button class="bad" data-del="${e(c.id)}">حذف</button>` : ""}</div></div></article>`;
}
function cards() {
  const r = scope().filter(match), box = $("#cards");
  // نرجع المؤشر لنفس الزرار بعد ما الكارت يترسم من جديد
  const a = document.activeElement?.dataset, back = a?.set ? `[data-set="${a.set}"][data-v="${a.v}"][data-id="${CSS.escape(a.id)}"]` : "";
  $("#count").textContent = r.length ? `${r.length} كرييتف` : "";
  box.innerHTML = r.slice(0, limit).map(card).join("");
  if (!r.length) box.innerHTML = `<div class="empty" style="grid-column:1/-1"><h2>${D.creatives.length ? "مفيش كرييتف بالاختيارات دي" : "المكنة لسه فاضية"}</h2><p>${D.creatives.length ? "غير المنتج أو الحالة أو كلمة البحث." : !D.products.length ? "الأونر يضيف أول منتج، وبعدها الرفع يبدأ." : view === "buyer" ? "أول ما يترفع كرييتف هيظهر هنا على طول." : "ارفع أول صورة أو فيديو."}</p></div>`;
  $("#more").innerHTML = r.length > limit ? `<button id="mb">اعرض كمان</button>` : "";
  if ($("#mb")) $("#mb").onclick = () => { limit += 40; cards(); };
  if (back) $(back)?.focus({ preventScroll: true });
}
// ضغطات الكروت كلها من مكان واحد
document.addEventListener("click", ev => {
  const b = ev.target.closest("button"); if (!b || !me) return;
  const d = b.dataset, c = D.creatives.find(x => x.id === (d.id || d.open || d.note || d.ver || d.edit || d.del));
  if (!c) return;
  if (d.set) review(c, d.set, d.v);
  else if (d.open) details(c);
  else if (d.note) noteForm(c);
  else if (d.ver) upload(c);
  else if (d.edit) editForm(c);
  else if (d.del) ask(`حذف ${c.code}؟`, "الكرييتف ونتيجته هيتمسحوا، ومفيش رجوع.", "احذف", () => run(() => store.delCreative(c), "اتحذف."));
});
document.addEventListener("change", ev => {
  const id = ev.target.dataset?.why; if (id) { const c = D.creatives.find(x => x.id === id); save(c, { rejWhy: ev.target.value }, "سبب الرفض: " + (ev.target.value || "اتشال")); }
});
document.addEventListener("error", ev => { if (ev.target.matches?.(".th img")) ev.target.remove(); }, true);

const save = (c, d, text) => run(() => store.editCreative(c.id, { ...d, rAt: Date.now(), rName: me.name }, { t: Date.now(), by: me.name, s: text }));
function review(c, key, v) {
  if (key === "used" && v !== c.used) return save(c, { used: v, result: v === "yes" ? "test" : "", rej: false, rejWhy: "" }, { new: "رجع لجديد", yes: "استخدمه", no: "مش هيستخدمه" }[v]);
  if (key === "result" && v !== c.result) return save(c, { result: v }, STATES[v]);
  if (key === "rej" && !!v !== c.rej) return save(c, { rej: !!v, rejWhy: "" }, v ? "بياخد رفض" : "مبقاش ياخد رفض");
}
function noteForm(c) {
  formDialog(`${c.code}: ملاحظة أو طلب`, `<label>ملاحظتك على الأداء<textarea name="n" rows="3" maxlength="600">${e(c.bNote)}</textarea></label>
    <label>مطلوب من اللي بيرفع (تعديل أو نسخ جديدة)<textarea name="a" rows="3" maxlength="600" placeholder="مثال: نفس الفيديو بأول 3 ثواني مختلفة">${e(c.askDone ? "" : c.ask)}</textarea></label>`, "احفظ", f => {
    const a = f.a.value.trim(), d = { bNote: f.n.value.trim(), rAt: Date.now(), rName: me.name };
    if (a || !c.askDone) Object.assign(d, { ask: a, askDone: false });
    return store.editCreative(c.id, d, { t: Date.now(), by: me.name, s: a && a !== c.ask ? "طلب: " + a : "كتب ملاحظة" });
  });
}
function details(c) {
  const url = c.fileUrl && (DEMO || safe(c.fileUrl)) ? c.fileUrl : "", link = safe(c.link), id = driveId(link), par = D.creatives.find(x => x.id === c.parent);
  const kids = D.creatives.filter(x => x.parent === c.id);
  const media = url ? c.kind === "image" ? `<img class="big" src="${e(url)}" alt="${e(c.title)}">` : `<video src="${e(url)}" controls playsinline></video>`
    : id && !DEMO ? `<iframe src="https://drive.google.com/file/d/${id}/preview" allow="fullscreen" title="معاينة"></iframe>`
    : link ? "" : `<p class="note">${DEMO ? "مفيش ملف هنا. في نسخة التجربة الملف اللي بترفعه بيفضل لحد ما تقفل الصفحة بس." : "مفيش ملف."}</p>`;
  dialog(`<div class="body"><div class="row sp"><h2><span dir="ltr">${e(c.code)}</span></h2><button data-x>إغلاق</button></div>${media}
    <h3>${e(c.title)}</h3><div class="row">${tags(c)}<span class="mut">${e(product(c.productId)?.name || "")}، ${TYPES[c.type]}، رفعه ${e(c.byName)} يوم ${day(c.at)}</span></div>
    ${c.notes ? `<p class="note">${e(c.notes)}</p>` : ""}${c.rej && c.rejWhy ? `<p>سبب الرفض: ${e(c.rejWhy)}</p>` : ""}
    ${par ? `<p class="mut">نسخة من ${e(par.code)}</p>` : ""}${kids.length ? `<p class="mut">اتعمل منه: ${kids.map(k => `${e(k.code)} (${STATES[state(k)]})`).join("، ")}</p>` : ""}
    <div class="row">${url && !DEMO ? `<a href="${e(url)}" target="_blank" rel="noopener">نزل الملف</a>` : ""}${link ? `<a href="${e(link)}" target="_blank" rel="noopener">افتح اللينك</a>` : ""}</div>
    ${c.log?.length ? `<h3>سجل الميديا باير</h3><ul class="log">${[...c.log].reverse().map(l => `<li>${day(l.t)}، ${e(l.by)}: ${e(l.s)}</li>`).join("")}</ul>` : ""}</div>`);
}

/* ---------- الرفع ---------- */
const typeBox = cur => `<fieldset><legend>نوع الكرييتف</legend><div class="types">${Object.entries(TYPES).map(([k, v]) => `<label><input type="radio" name="type" value="${k}" required${k === cur ? " checked" : ""}><span>${v}</span></label>`).join("")}</div></fieldset>`;
// صورة مصغرة صغيرة بتتحفظ مع البيانات عشان الكروت تفتح بسرعة
async function makeThumb(file) {
  const url = URL.createObjectURL(file), vid = file.type.startsWith("video");
  try {
    const el = document.createElement(vid ? "video" : "img");
    await Promise.race([new Promise((ok, no) => {
      el.onerror = no;
      if (vid) { el.muted = true; el.playsInline = true; el.preload = "auto"; el.onloadeddata = () => el.currentTime = Math.min(1, (el.duration || 2) / 2); el.onseeked = ok; } else el.onload = ok;
      el.src = url;
    }), new Promise((_, no) => setTimeout(no, 8000))]);
    const w = el.videoWidth || el.naturalWidth, h = el.videoHeight || el.naturalHeight, k = Math.min(1, 360 / Math.max(w, h));
    const cv = document.createElement("canvas"); cv.width = w * k; cv.height = h * k;
    const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(el, 0, 0, cv.width, cv.height);
    return cv.toDataURL("image/jpeg", .7);
  } catch { return ""; } finally { URL.revokeObjectURL(url); }
}
function upload(parent) {
  const ps = D.products.filter(p => p.active);
  if (!ps.length) return dialog(`<div class="body"><h2>مفيش منتجات لسه</h2><p>${full(me.role) ? "ضيف أول منتج من قسم المنتجات، وبعدها ارفع." : "الأونر لازم يضيف منتج الأول."}</p><button data-x>تمام</button></div>`);
  const cur = parent?.productId || F.product;
  const f = formDialog(parent ? `نسخة جديدة من ${parent.code}` : "ارفع كرييتف", `${parent?.ask ? `<p class="note ask">${e(parent.ask)}</p>` : ""}
    <label>المنتج<select name="product" required>${options(Object.fromEntries(ps.map(p => [p.id, p.name])), cur, "اختار المنتج")}</select></label>${typeBox(parent?.type)}
    ${CAN_UPLOAD ? `<label>الملفات (صورة أو فيديو، وممكن أكتر من ملف)<input type="file" name="files" accept="image/*,video/*" multiple></label>` : ""}
    <label>${CAN_UPLOAD ? "أو لينك درايف" : "لينك درايف"}<input name="link" type="url" dir="ltr" placeholder="https://drive.google.com/..."${CAN_UPLOAD ? "" : " required"}></label>
    <p class="mut">لو لينك درايف، خليه متاح لأي حد معاه اللينك عشان يفتح مع الميديا باير.</p>
    <label>عنوان أو فكرة الكرييتف<input name="title" maxlength="120" required></label><label>ملاحظات للميديا باير (اختياري)<textarea name="notes" rows="2" maxlength="600"></textarea></label>
    <div id="prog" hidden><p class="mut"></p><progress max="1" value="0"></progress></div>`, "ارفع", async f => {
    const files = [...(f.files?.files || [])], link = f.link.value.trim();
    if (!files.length && !link) throw new Error("اختار ملف أو حط لينك.");
    if (files.length && link) throw new Error("اختار طريقة واحدة: ملف أو لينك.");
    if (link && !safe(link)) throw new Error("اللينك لازم يبدأ بـ https://");
    const bad = files.find(x => !/^(image|video)\//.test(x.type) || x.size >= 500 * 1048576);
    if (bad) throw new Error(`${bad.name}: لازم صورة أو فيديو أقل من 500 ميجا.`);
    const base = { productId: f.product.value, type: f.type.value, notes: f.notes.value.trim(), parent: parent?.id || "", title: f.title.value.trim(), link, thumb: "", kind: "" };
    const box = f.querySelector("#prog"), lock = ev => ev.preventDefault(), warn = ev => ev.preventDefault(), dlg = $("#dlg");
    box.hidden = !files.length; dlg.addEventListener("cancel", lock); addEventListener("beforeunload", warn);
    f.querySelector("[data-x]").disabled = true;
    let done = 0;
    try {
      for (const [i, file] of (files.length ? files : [null]).entries()) {
        if (file) box.querySelector("p").textContent = `ملف ${i + 1} من ${files.length}: ${file.name}`;
        await store.addCreative(me, { ...base, title: base.title + (files.length > 1 ? ` (${i + 1})` : ""), thumb: file ? await makeThumb(file) : "", kind: file ? file.type.split("/")[0] : "" }, file, v => box.querySelector("progress").value = v);
        done++;
      }
      if (parent?.ask && !parent.askDone) await store.editCreative(parent.id, { askDone: true });
    } catch (x) {
      if (done && f.files) { // اللي اترفع خلاص ما يترفعش تاني
        const rest = new DataTransfer(); files.slice(done).forEach(z => rest.items.add(z)); f.files.files = rest.files;
        throw new Error(`اترفع ${done} والباقي ${files.length - done} لسه. اضغط ارفع تاني لتكملة الباقي.`);
      }
      throw x;
    } finally { dlg.removeEventListener("cancel", lock); removeEventListener("beforeunload", warn); f.querySelector("[data-x]").disabled = false; box.hidden = true; }
  });
  // الصورة نوعها معروف من الملف نفسه
  if (f.files) f.files.onchange = () => { const x = [...f.files.files]; if (x.length && x.every(z => z.type.startsWith("image/"))) f.type.value = "image"; };
}
function editForm(c) {
  formDialog(`تعديل ${c.code}`, `${typeBox(c.type)}<label>العنوان<input name="title" maxlength="120" required value="${e(c.title)}"></label><label>ملاحظات<textarea name="notes" rows="2" maxlength="600">${e(c.notes)}</textarea></label>`, "احفظ",
    f => store.editCreative(c.id, { type: f.type.value, title: f.title.value.trim(), notes: f.notes.value.trim() }));
}

/* ---------- الأونر: المتابعة ---------- */
function sum(a) {
  const s = { all: a.length, new: 0, test: 0, win: 0, lose: 0, no: 0, rej: 0 };
  a.forEach(c => { s[state(c)]++; if (c.rej) s.rej++; }); s.done = s.win + s.lose; s.used = s.done + s.test; return s;
}
const bar = s => `<div class="bar" role="img" aria-label="${["win", "lose", "test", "new", "no"].map(k => STATES[k] + " " + s[k]).join("، ")}">${["win", "lose", "test", "new", "no"].map(k => s[k] ? `<i style="width:${s[k] / s.all * 100}%;background:${COLORS[k]}"></i>` : "").join("")}</div>`;
const line = (name, s) => `<div class="line"><b>${e(name)}</b>${bar(s)}<span class="mut">نجاح ${pct(s.win, s.done)}، رفض ${pct(s.rej, s.used)}، عدد ${s.all}</span></div>`;
const group = (a, key, name) => { const m = new Map(); a.forEach(c => { const k = c[key]; m.has(k) ? m.get(k).push(c) : m.set(k, [c]); }); return [...m].map(([k, v]) => [name(k, v), sum(v)]).sort((x, y) => y[1].win - x[1].win || y[1].all - x[1].all); };
function home() {
  const a = D.creatives.filter(c => !F.days || Date.now() - c.at < F.days * 864e5), s = sum(a);
  if (!D.products.length) { $("#main").innerHTML = `<div class="empty"><h2>ابدأ بأول منتج</h2><p>ضيف منتجاتك، وبعدها اعمل حسابات للفريق وابعت لكل واحد اللينك بتاعه.</p><button class="pri" id="fp">ضيف منتج</button></div>`; $("#fp").onclick = () => productForm(); return; }
  const late = D.creatives.filter(c => c.used === "new" && age(c) >= LATE).length, asks = D.creatives.filter(c => c.ask && !c.askDone).length;
  const types = group(a, "type", k => TYPES[k]), ppl = group(a, "by", (k, v) => v[0].byName), why = {};
  a.filter(c => c.rej).forEach(c => { const w = c.rejWhy || "من غير سبب مكتوب"; why[w] = (why[w] || 0) + 1; });
  const top = Math.max(1, ...Object.values(why));
  $("#main").innerHTML = `<div class="row sp"><h2>المكنة ماشية إزاي</h2><label>حسب تاريخ الرفع<select id="fd"><option value="0">كل الوقت</option><option value="7">آخر 7 أيام</option><option value="30">آخر 30 يوم</option></select></label></div>
  <div class="flow">${[["new", "جديد"], ["test", "تحت التجربة"], ["win", "نجح"], ["lose", "فشل"], ["rej", "بياخد رفض"]].map(([k, l]) => `<button data-go="${k}" style="--c:${COLORS[k]}"><b>${s[k]}</b>${l}</button>`).join("")}</div>
  <p class="mut">اللي بياخد رفض محسوب كمان جوه حالته الأصلية (تجربة أو نجح أو فشل). نسبة النجاح من اللي ظهرت نتيجته بس.</p>
  ${late || asks ? `<div class="row">${late ? `<button data-go="late">${late} كرييتف مستني الميديا باير من ${LATE} أيام أو أكتر</button>` : ""}${asks ? `<button data-go="ask">${asks} طلب تعديل لسه ما اتنفذش</button>` : ""}</div>` : ""}
  <section><h2>كل منتج</h2><div class="lines">${D.products.filter(p => p.active).map(p => line(p.name, sum(a.filter(c => c.productId === p.id)))).join("")}</div></section>
  <div class="two"><section><h2>أنهي نوع بينجح</h2><div class="lines">${types.map(x => line(...x)).join("") || `<p class="mut">مفيش بيانات في المدة دي.</p>`}</div></section>
  <section><h2>أسباب الرفض</h2><div class="lines">${Object.entries(why).sort((x, y) => y[1] - x[1]).map(([w, n]) => `<div class="line"><b>${e(w)}</b><div class="bar"><i style="width:${n / top * 100}%;background:${COLORS.rej}"></i></div><span class="mut">${n}</span></div>`).join("") || `<p class="mut">مفيش رفض في المدة دي.</p>`}</div></section></div>
  <section><h2>اللي بيرفعوا</h2><div class="lines">${ppl.map(x => line(...x)).join("") || `<p class="mut">مفيش بيانات في المدة دي.</p>`}</div></section>`;
  $("#fd").value = F.days; $("#fd").onchange = ev => { F.days = +ev.target.value; home(); };
  document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => go("list", { state: b.dataset.go }));
}

/* ---------- الأونر: المنتجات والفريق ---------- */
function productForm(p) {
  formDialog(p ? "تعديل المنتج" : "ضيف منتج", `<label>اسم المنتج<input name="n" maxlength="60" required value="${e(p?.name)}"></label>
    <label>رمز الكود بالإنجليزي (حرفين لـ 5)<input name="x" dir="ltr" pattern="[A-Za-z]{2,5}" required placeholder="BIO" value="${e(p?.prefix)}"></label><p class="mut">كل كرييتف بياخد كود زي BIO-001. الميديا باير يكتبه في اسم الإعلان عشان تعرفوا كل إعلان راجع لأنهي كرييتف.</p>`, "احفظ", f => {
    const d = { name: f.n.value.trim(), prefix: f.x.value.trim().toUpperCase() };
    if (D.products.some(q => q.id !== p?.id && q.prefix === d.prefix)) throw new Error("الرمز ده مستخدم مع منتج تاني.");
    return p ? store.editProduct(p.id, d) : store.addProduct(d);
  });
}
function products() {
  $("#main").innerHTML = `<div class="row sp"><h2>المنتجات</h2><button class="pri" id="np">ضيف منتج</button></div><div class="lines">${D.products.map(p => {
    const n = D.creatives.filter(c => c.productId === p.id).length;
    return `<div class="row sp line" style="display:flex"><div><b>${e(p.name)}</b> <span class="mut" dir="ltr">${e(p.prefix)}</span><p class="mut">${n} كرييتف${p.active ? "" : "، موقوف ومخفي عن الفريق"}</p></div><div class="row"><button data-pe="${e(p.id)}">تعديل</button><button data-pa="${e(p.id)}">${p.active ? "إيقاف" : "تشغيل"}</button>${n ? "" : `<button class="bad" data-pd="${e(p.id)}">حذف</button>`}</div></div>`;
  }).join("") || `<div class="empty"><h2>مفيش منتجات</h2><p>ضيف أول منتج عشان الرفع يبدأ.</p></div>`}</div>`;
  $("#np").onclick = () => productForm();
  const on = (k, fn) => document.querySelectorAll(`[data-${k}]`).forEach(b => b.onclick = () => fn(product(b.getAttribute("data-" + k))));
  on("pe", productForm); on("pa", p => run(() => store.editProduct(p.id, { active: !p.active }), p.active ? "المنتج اتوقف." : "المنتج رجع."));
  on("pd", p => ask(`حذف ${p.name}؟`, "المنتج هيتمسح، ومفيش رجوع.", "احذف", () => run(() => store.delProduct(p.id), "اتحذف.")));
}
function team() {
  const url = r => DEMO ? "بيظهر بعد التشغيل على اللينك بتاعك" : new URL(PAGES[r], location.href).href;
  const staff = D.users.filter(u => u.username);
  $("#main").innerHTML = `<section><h2>لينكات الدخول</h2><div class="lines">${Object.keys(PAGES).map(r => `<div class="row sp line" style="display:flex"><div><b>${ROLES[r]}${r === "owner" ? " والتيم ليدر" : ""}</b><p class="mut" dir="auto" style="overflow-wrap:anywhere">${e(url(r))}</p></div>${DEMO ? "" : `<button data-cp="${r}">انسخ اللينك</button>`}</div>`).join("")}</div></section>
  <section><div class="row sp"><h2>الحسابات</h2><button class="pri" id="nu">ضيف حساب</button></div><div class="lines">${staff.map(u => `<div class="row sp line" style="display:flex"><div><b>${e(u.name)}</b><p class="mut">${ROLES[u.role] || ""}، اسم الدخول <bdi>${e(u.username)}</bdi>${u.active ? "" : "، موقوف"}</p></div>${u.id === me.id ? `<span class="mut">حسابك</span>` : `<button data-ua="${e(u.id)}">${u.active ? "وقف الحساب" : "شغل الحساب"}</button>`}</div>`).join("") || `<p class="mut">لسه مفيش حسابات. ضيف حساب للي بيرفع وحساب للميديا باير.</p>`}</div></section>`;
  document.querySelectorAll("[data-cp]").forEach(b => b.onclick = () => run(() => navigator.clipboard.writeText(url(b.dataset.cp)), "اللينك اتنسخ."));
  document.querySelectorAll("[data-ua]").forEach(b => b.onclick = () => { const u = staff.find(x => x.id === b.dataset.ua); run(() => store.editUser(u.id, { active: !u.active }), u.active ? "الحساب اتوقف." : "الحساب اشتغل."); });
  $("#nu").onclick = () => formDialog("ضيف حساب", `<label>الاسم<input name="n" maxlength="40" required></label><label>الدور<select name="r"><option value="uploader">${ROLES.uploader}</option><option value="buyer">${ROLES.buyer}</option><option value="leader">تيم ليدر (كل صلاحيات الأونر)</option><option value="owner">أونر (كل الصلاحيات)</option></select></label>
    <label>اسم الدخول بالإنجليزي<input name="u" dir="ltr" pattern="[A-Za-z0-9._\\-]{3,20}" autocapitalize="none" autocomplete="off" required></label>${DEMO ? "" : `<label>باسورد مبدئي (8 حروف أو أكتر)<input name="p" dir="ltr" minlength="8" autocomplete="off" required></label><p class="mut">ابعته للموظف، وهو يقدر يغيره بعد الدخول.</p>`}`, "اعمل الحساب",
    f => store.addUser({ name: f.n.value.trim(), role: f.r.value, username: f.u.value.trim().toLowerCase(), pass: f.p?.value }));
}

/* ---------- البداية ---------- */
try { store = await openStore(); store.start(enter, pageRole || "owner"); }
catch { $("#app").innerHTML = `<div class="login"><form><h2>السيستم ما فتحش</h2><p>راجع الاتصال وإعدادات config.js وافتح الصفحة تاني.</p></form></div>`; }
