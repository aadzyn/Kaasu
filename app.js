"use strict";
/* Kaasu: private, offline money tracker. No network calls, no tracking. */
const APP_VERSION = "1.1.0", KEY = "kaasu.data.v1", CURS = ["₹", "$", "€", "£", "AED"];
const $ = s => document.querySelector(s);
const h = (t, a = {}, ...k) => {
  const e = document.createElement(t);
  for (const [n, v] of Object.entries(a)) {
    if (n === "class") e.className = v;
    else if (n.startsWith("on")) e.addEventListener(n.slice(2), v);
    else if (v === true) e.setAttribute(n, "");
    else if (v !== false && v != null) e.setAttribute(n, v);
  }
  for (const c of k.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
  return e; // user text only ever goes in via text nodes, never innerHTML
};
const NS = "http://www.w3.org/2000/svg";
const sv = (t, a = {}, ...k) => { const e = document.createElementNS(NS, t); for (const [n, v] of Object.entries(a)) e.setAttribute(n, v); for (const c of k.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(String(c))); return e; };
const clean = (s, n = 40) => String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, n);
const num = (v, max = 1e9) => { if (v === "" || v == null) return null; const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= max ? Math.round(n * 100) / 100 : null; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, "0");
const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const ym = () => iso().slice(0, 7);
const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
const monthShift = (s, d) => { const [y, m] = s.split("-").map(Number), dt = new Date(y, m - 1 + d, 1); return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}`; };
function until(day) {
  const n = new Date(), t = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  let d = new Date(t.getFullYear(), t.getMonth(), Math.min(day, daysIn(t.getFullYear(), t.getMonth())));
  if (d < t) d = new Date(t.getFullYear(), t.getMonth() + 1, Math.min(day, daysIn(t.getFullYear(), t.getMonth() + 1)));
  return Math.round((d - t) / 864e5);
}

/* ---------- language ---------- */
const t = s => (S.lang === "ml" && Object.hasOwn(ML, s) && ML[s]) || s; // hasOwn: user text like "__proto__" must not hit the prototype
const tf = (s, ...a) => t(s).replace(/\{(\d)\}/g, (m, i) => a[i]);
const loc = () => S.lang === "ml" ? "ml-IN" : "en-IN";
const monthName = (s, long) => { const [y, m] = s.split("-").map(Number); try { return new Date(y, m - 1, 1).toLocaleDateString(loc(), long ? { month: "long", year: "numeric" } : { month: "short" }); } catch (e) { return s; } };
const dueText = n => n === 0 ? t("Due today") : n === 1 ? t("Due tomorrow") : tf("Due in {0} days", n);
const expText = n => n === 0 ? t("Expected today") : n === 1 ? t("Expected tomorrow") : tf("Expected in {0} days", n);

/* ---------- data ---------- */
const def = () => ({ v: 2, setup: false, name: "", cur: "₹", savePct: 20, lang: (navigator.language || "").startsWith("ml") ? "ml" : "en",
  cats: ["Food", "Transport", "Shopping", "Other"], tx: [], bills: [], goals: [], incomes: [], log: [], lastSplit: "", theme: "auto", pin: null });
function sanitize(o) {
  if (!o || typeof o !== "object") return null;
  const d = def(), arr = x => Array.isArray(x) ? x : [], mon = s => /^\d{4}-\d{2}$/.test(s) ? s : "", dy = x => Math.min(28, Math.max(1, parseInt(x, 10) || 1));
  d.name = clean(o.name, 30); d.cur = CURS.includes(o.cur) ? o.cur : "₹"; d.savePct = num(o.savePct, 90) ?? 20; d.setup = !!o.setup;
  if (o.lang === "ml" || o.lang === "en") d.lang = o.lang;
  d.theme = ["auto", "dark", "light"].includes(o.theme) ? o.theme : "auto"; d.lastSplit = mon(o.lastSplit);
  const cats = [...new Set(arr(o.cats).map(c => clean(c, 20)).filter(Boolean))].slice(0, 20);
  if (cats.length) d.cats = cats;
  d.tx = arr(o.tx).slice(-5000).map(x => x || {}).map(x => ({ id: clean(x.id, 20) || uid(), a: num(x.a), c: clean(x.c, 20) || "Other",
    note: clean(x.note), d: /^\d{4}-\d{2}-\d{2}$/.test(x.d) ? x.d : iso() })).filter(x => x.a);
  d.bills = arr(o.bills).slice(0, 200).map(x => x || {}).map(x => ({ id: clean(x.id, 20) || uid(), n: clean(x.n), a: num(x.a), day: dy(x.day), paidMonth: mon(x.paidMonth) })).filter(x => x.n && x.a);
  d.incomes = arr(o.incomes).slice(0, 50).map(x => x || {}).map(x => ({ id: clean(x.id, 20) || uid(), n: clean(x.n), a: num(x.a), day: dy(x.day), recvMonth: mon(x.recvMonth) })).filter(x => x.n && x.a);
  if (!d.incomes.length && num(o.salary) > 0) d.incomes = [{ id: uid(), n: "Salary", a: num(o.salary), day: 1, recvMonth: "" }]; // migrate v1 data
  d.log = arr(o.log).slice(-600).map(x => x || {}).map(x => ({ src: clean(x.src, 20), n: clean(x.n), a: num(x.a), m: mon(x.m) })).filter(x => x.a && x.m);
  d.goals = arr(o.goals).slice(0, 50).map(x => x || {}).map(x => ({ id: clean(x.id, 20) || uid(), n: clean(x.n), t: num(x.t), s: num(x.s) ?? 0 })).filter(x => x.n && x.t);
  const p = o.pin; if (p && typeof p.salt === "string" && typeof p.hash === "string" && p.salt.length < 100 && p.hash.length < 100) d.pin = { salt: p.salt, hash: p.hash };
  return d;
}
function load() { try { const r = localStorage.getItem(KEY); if (r && r.length < 6e6) return sanitize(JSON.parse(r)) || def(); } catch (e) {} return def(); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { toast(t("Could not save: storage is full or blocked.")); return false; } }
let S = load(), tab = "today", rm = ym(), locked = !!S.pin, hiddenAt = 0, fails = 0, waitUntil = 0;
const commit = () => { save(); render(); };
let tt; function toast(m) { const e = $("#toast"); e.textContent = m; e.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => e.classList.remove("show"), 2600); }

/* ---------- calculations ---------- */
const money = n => (n < 0 ? "−" : "") + S.cur + Math.round(Math.abs(n)).toLocaleString("en-IN");
const income = () => S.incomes.reduce((s, i) => s + i.a, 0);
const savings = () => income() * S.savePct / 100;
const billsTotal = () => S.bills.reduce((s, b) => s + b.a, 0);
const daily = () => { const n = new Date(); return Math.max(0, Math.floor((income() - savings() - billsTotal()) / daysIn(n.getFullYear(), n.getMonth()))); };
const spentOn = d => S.tx.filter(x => x.d === d).reduce((s, x) => s + x.a, 0);
const spentIn = m => S.tx.filter(x => x.d.startsWith(m)).reduce((s, x) => s + x.a, 0);
const recvIn = m => S.log.filter(x => x.m === m).reduce((s, x) => s + x.a, 0);
const dueSoon = () => S.bills.filter(b => b.paidMonth !== ym() && until(b.day) <= 3);
const incSoon = () => S.incomes.filter(i => i.recvMonth !== ym() && until(i.day) <= 3);

/* ---------- form dialog ---------- */
function form(title, fields, init, ok, opt = {}) {
  const d = $("#dlg"), f = h("form"), err = h("p", { class: "err", role: "alert" }), els = {};
  f.append(opt.top || null, h("h2", {}, t(title)));
  for (const x of fields) {
    const el = x.t === "select" ? h("select", { id: "f_" + x.k }, x.o.map(o => h("option", { value: o }, t(o))))
      : h("input", { id: "f_" + x.k, type: x.t === "number" ? "number" : x.t === "password" ? "password" : "text",
        inputmode: x.t === "number" ? "decimal" : x.t === "password" ? "numeric" : null, maxlength: x.t === "password" ? 8 : 40,
        min: x.t === "number" ? 0 : null, step: "any", placeholder: x.p ? t(x.p) : "", autocomplete: "off" });
    el.value = init && init[x.k] != null ? init[x.k] : (x.d ?? ""); els[x.k] = el;
    f.append(h("label", { for: "f_" + x.k }, t(x.l)), el);
  }
  f.append(err, h("div", { class: "acts" },
    opt.lock ? null : h("button", { type: "button", class: "btn ghost sm", onclick: () => d.close() }, t("Cancel")),
    h("button", { type: "submit", class: "btn sm" }, t(opt.btn || "Save"))));
  f.addEventListener("submit", e => {
    e.preventDefault(); const v = {};
    for (const x of fields) {
      const r = els[x.k].value;
      if (x.t === "number") { const n = num(r, x.max || 1e9); if (n === null || (x.req && n <= 0)) { err.textContent = tf(x.req ? "{0}: enter a valid number above 0" : "{0}: enter a valid number", t(x.l)); return; } v[x.k] = n; }
      else if (x.t === "select" || x.t === "password") v[x.k] = r;
      else { const s = clean(r); if (x.req && !s) { err.textContent = tf("{0} is required", t(x.l)); return; } v[x.k] = s; }
    }
    const m = ok(v); if (m) { err.textContent = m; return; } d.close();
  });
  d.replaceChildren(f); d.oncancel = opt.lock ? e => e.preventDefault() : null;
  if (!d.open) d.showModal();
}

/* ---------- PIN lock ---------- */
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));
const unb = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function hashPin(p, salt) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(p), "PBKDF2", false, ["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 150000 }, k, 256));
}
function lockScreen() {
  const inp = h("input", { type: "password", inputmode: "numeric", maxlength: 8, placeholder: t("PIN"), autocomplete: "off", "aria-label": t("PIN") }), err = h("p", { class: "err", role: "alert" });
  const go = async () => {
    if (Date.now() < waitUntil) { err.textContent = t("Too many tries. Wait 30 seconds."); return; }
    let okp = false; try { okp = (await hashPin(inp.value, unb(S.pin.salt))) === S.pin.hash; } catch (e) {}
    if (okp) { fails = 0; locked = false; render(); }
    else { if (++fails >= 5) { waitUntil = Date.now() + 30000; fails = 0; } err.textContent = t("Wrong PIN."); inp.value = ""; }
  };
  $("#app").replaceChildren(h("div", { class: "lock" }, h("img", { src: "icons/icon.svg", alt: "" }), h("h2", {}, S.lang === "ml" ? "കാശു" : "Kaasu"),
    h("form", { onsubmit: e => { e.preventDefault(); go(); } }, inp, err, h("button", { class: "btn" }, t("Unlock")))));
  inp.focus();
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (S.pin && hiddenAt && Date.now() - hiddenAt > 60000) { locked = true; $("#dlg").open && $("#dlg").close(); render(); }
});

/* ---------- views ---------- */
const TABS = [["today", "Today"], ["plan", "Plan"], ["goals", "Goals"], ["reports", "Reports"], ["settings", "Settings"]];
function render() {
  document.documentElement.lang = S.lang;
  if (S.theme === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = S.theme;
  if (locked && S.pin) return lockScreen();
  const views = { today: vToday, plan: vPlan, goals: vGoals, reports: vReports, settings: vSettings };
  $("#app").replaceChildren(h("main", {}, views[tab]()),
    h("nav", {}, TABS.map(([k, l]) => h("button", { class: k === tab ? "on" : "", "aria-current": k === tab ? "page" : null, onclick: () => { tab = k; render(); } }, t(l)))));
  if (!S.setup && !$("#dlg").open) welcome();
}
function welcome() {
  const sw = h("button", { type: "button", class: "btn ghost sm", onclick: () => { S.lang = S.lang === "ml" ? "en" : "ml"; save(); $("#dlg").close(); render(); } }, S.lang === "ml" ? "English" : "മലയാളം");
  form("Welcome to Kaasu", [
    { k: "name", l: "Your name", req: 1 }, { k: "cur", l: "Currency", t: "select", o: CURS, d: "₹" },
    { k: "salary", l: "Monthly salary", t: "number", req: 1 }, { k: "day", l: "Payday (day of month, 1–28)", t: "number", max: 28, req: 1, d: 1 },
    { k: "savePct", l: "Save % of income", t: "number", max: 90, d: 20 }], null, v => {
    S.name = v.name; S.cur = v.cur; S.savePct = v.savePct; S.setup = true;
    S.incomes = [{ id: uid(), n: "Salary", a: v.salary, day: Math.max(1, Math.min(28, Math.round(v.day))), recvMonth: "" }]; commit(); toast(t("All set. Add your bills next.")); },
    { lock: true, btn: "Start", top: h("div", { class: "acts" }, sw) });
}
function vToday() {
  const lim = daily(), sp = spentOn(iso()), left = lim - sp, pc = lim ? Math.min(100, sp / lim * 100) : 100, hr = new Date().getHours();
  const fill = h("i"); fill.style.width = pc + "%";
  const mfill = h("i"), budget = Math.max(0, income() - savings() - billsTotal()); mfill.style.width = (budget ? Math.min(100, spentIn(ym()) / budget * 100) : 100) + "%";
  const amt = h("input", { type: "number", inputmode: "decimal", min: 0, step: "any", placeholder: S.cur + "20", "aria-label": t("Amount") });
  const cat = h("select", { "aria-label": t("Category") }, S.cats.map(c => h("option", { value: c }, t(c))));
  const note = h("input", { maxlength: 40, placeholder: t("Note (optional)"), "aria-label": t("Note") }), err = h("p", { class: "err", role: "alert" });
  const list = S.tx.filter(x => x.d === iso());
  return h("div", {},
    h("h1", {}, t(hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening") + (S.name ? ", " + S.name : "") + ". " + t("Safe to spend today")),
    dueSoon().map(b => h("div", { class: "alert" }, `${b.n}: ${dueText(until(b.day))} · ${money(b.a)}`)),
    incSoon().map(i => h("div", { class: "alert good" }, `${t(i.n)}: ${expText(until(i.day))} · ${money(i.a)}`)),
    h("div", { class: "card" }, h("div", { class: "big " + (left < 0 ? "bad-t" : "ok") }, money(left)),
      h("div", { class: "mu" }, income() ? (left < 0 ? t("Over today’s limit") : tf("Daily limit {0}", money(lim))) : t("Set your income in Plan to get a daily limit")),
      h("div", { class: "bar" + (left < 0 ? " bad" : "") }, fill)),
    h("div", { class: "card" }, h("div", { class: "mu" }, tf("This month: {0} of {1} spendable", money(spentIn(ym())), money(budget))), h("div", { class: "bar" }, mfill)),
    h("form", { class: "card", onsubmit: e => { e.preventDefault(); const a = num(amt.value); if (!a) { err.textContent = t("Enter an amount above 0."); return; }
      S.tx.push({ id: uid(), a, c: cat.value, note: clean(note.value), d: iso() }); commit(); } },
      h("label", {}, t("Add a spend")), amt, cat, note, err, h("button", { class: "btn" }, t("Add spend"))),
    h("div", { class: "card" }, h("b", {}, t("Today")), list.length ? list.map(txRow) : h("p", { class: "mu" }, t("Nothing spent yet today."))));
}
function txRow(x) {
  return h("div", { class: "row" }, h("div", {}, h("b", {}, t(x.c)), h("div", { class: "mu" }, x.note || x.d)),
    h("div", { class: "acts" }, money(x.a), h("button", { class: "btn ghost sm", onclick: () => editTx(x) }, t("Edit")),
      h("button", { class: "btn danger sm", "aria-label": t("Delete"), onclick: () => { if (confirm(t("Delete this spend?"))) { S.tx = S.tx.filter(y => y.id !== x.id); commit(); } } }, "✕")));
}
function editTx(x) {
  form("Edit spend", [{ k: "a", l: "Amount", t: "number", req: 1 }, { k: "c", l: "Category", t: "select", o: S.cats.includes(x.c) ? S.cats : [...S.cats, x.c] }, { k: "note", l: "Note" }],
    x, v => { Object.assign(x, v); commit(); });
}
function incForm(i) {
  form(i ? "Edit income" : "Add income", [{ k: "n", l: "Name", req: 1, p: "Salary" }, { k: "a", l: "Amount", t: "number", req: 1 }, { k: "day", l: "Day of month (1–28)", t: "number", max: 28, req: 1, d: 1 }],
    i, v => { v.day = Math.max(1, Math.min(28, Math.round(v.day)));
      if (i) { Object.assign(i, v); S.log.forEach(x => { if (x.src === i.id && x.m === ym()) { x.a = i.a; x.n = i.n; } }); }
      else S.incomes.push({ id: uid(), recvMonth: "", ...v }); commit(); });
}
function toggleInc(i) {
  if (i.recvMonth === ym()) { i.recvMonth = ""; S.log = S.log.filter(x => !(x.src === i.id && x.m === ym())); }
  else { i.recvMonth = ym(); S.log.push({ src: i.id, n: i.n, a: i.a, m: ym() }); }
  commit();
}
function billForm(b) {
  form(b ? "Edit bill" : "Add bill", [{ k: "n", l: "Name", req: 1, p: "Rent" }, { k: "a", l: "Amount", t: "number", req: 1 }, { k: "day", l: "Due day of month (1–28)", t: "number", max: 28, req: 1 }],
    b, v => { v.day = Math.max(1, Math.min(28, Math.round(v.day))); if (b) Object.assign(b, v); else S.bills.push({ id: uid(), paidMonth: "", ...v }); commit(); });
}
const delBtn = fn => h("button", { class: "btn danger sm", "aria-label": t("Delete"), onclick: fn }, "✕");
function vPlan() {
  const once = S.log.filter(x => x.m === ym() && !x.src);
  return h("div", {},
    h("h1", {}, t("Income · repeats every month")),
    h("div", { class: "card" }, S.incomes.length ? S.incomes.map(i => { const got = i.recvMonth === ym(), n = until(i.day);
      return h("div", { class: "row" }, h("div", {}, h("b", {}, t(i.n)), h("div", {}, h("span", { class: "chip " + (got ? "paid" : n <= 3 ? "due" : "") }, got ? t("Received this month") : expText(n))),
        h("div", { class: "mu" }, tf("{0} on day {1}", money(i.a), i.day))),
        h("div", { class: "acts" }, h("button", { class: "btn sm", onclick: () => toggleInc(i) }, got ? t("Undo") : t("Received")),
          h("button", { class: "btn ghost sm", onclick: () => incForm(i) }, t("Edit")),
          delBtn(() => { if (confirm(tf("Delete {0}?", t(i.n)))) { S.incomes = S.incomes.filter(x => x.id !== i.id); commit(); } })));
    }) : h("p", { class: "mu" }, t("No income yet. Add your salary.")), h("p", { class: "mu" }, tf("Total expected: {0} a month", money(income())))),
    h("div", { class: "acts" }, h("button", { class: "btn sm", onclick: () => incForm() }, t("Add income")),
      h("button", { class: "btn ghost sm", onclick: () => form("Extra income (one-time)", [{ k: "n", l: "Name", req: 1, p: "Bonus" }, { k: "a", l: "Amount", t: "number", req: 1 }], null,
        v => { S.log.push({ src: "", n: v.n, a: v.a, m: ym() }); commit(); toast(t("Income added.")); }) }, t("Extra income (one-time)"))),
    once.length ? h("div", { class: "card" }, h("b", {}, t("One-time income this month")), once.map(x => h("div", { class: "row" }, h("span", {}, x.n), h("div", { class: "acts" }, money(x.a),
      delBtn(() => { S.log = S.log.filter(y => y !== x); commit(); }))))) : null,
    h("h1", {}, t("Bills · repeat every month")),
    h("div", { class: "card" }, S.bills.length ? S.bills.map(b => { const paid = b.paidMonth === ym(), n = until(b.day);
      return h("div", { class: "row" }, h("div", {}, h("b", {}, t(b.n)), h("div", {}, h("span", { class: "chip " + (paid ? "paid" : n <= 3 ? "due" : "") }, paid ? t("Paid this month") : dueText(n))), h("div", { class: "mu" }, tf("{0} on day {1}", money(b.a), b.day))),
        h("div", { class: "acts" }, h("button", { class: "btn sm", onclick: () => { b.paidMonth = paid ? "" : ym(); commit(); } }, paid ? t("Undo") : t("Paid")),
          h("button", { class: "btn ghost sm", onclick: () => billForm(b) }, t("Edit")),
          delBtn(() => { if (confirm(tf("Delete {0}?", b.n))) { S.bills = S.bills.filter(x => x.id !== b.id); commit(); } })));
    }) : h("p", { class: "mu" }, t("No bills yet. Add rent, EMI or recharge."))),
    h("button", { class: "btn", onclick: () => billForm() }, t("Add bill")));
}
function goalForm(g) {
  form(g ? "Edit goal" : "Add goal", [{ k: "n", l: "Goal name", req: 1, p: "Bike down payment" }, { k: "t", l: "Target amount", t: "number", req: 1 }],
    g, v => { if (g) Object.assign(g, v); else S.goals.push({ id: uid(), s: 0, ...v }); commit(); });
}
function vGoals() {
  const sel = h("select", { "aria-label": t("Goal for the split") }, S.goals.map(g => h("option", { value: g.id }, g.n)));
  return h("div", {}, h("h1", {}, t("Savings goals")),
    h("div", { class: "card" }, h("b", {}, t("Payday split")), h("p", { class: "mu" }, tf("{0}% of {1} = {2} to save. Bills {3}. Left to spend {4}.", S.savePct, money(income()), money(savings()), money(billsTotal()), money(income() - savings() - billsTotal()))),
      S.goals.length ? [sel, h("button", { class: "btn", onclick: () => {
        if (S.lastSplit === ym() && !confirm(t("You already split this month. Split again?"))) return;
        const g = S.goals.find(x => x.id === sel.value); if (!g) return; g.s += savings(); S.lastSplit = ym(); commit(); toast(tf("{0} added to {1}.", money(savings()), g.n)); } }, t("Split in one tap"))]
        : h("p", { class: "mu" }, t("Add a goal first to receive your savings."))),
    S.goals.map(g => { const p = Math.min(100, Math.round(g.s / g.t * 100)), i = h("i"); i.style.width = p + "%";
      return h("div", { class: "card" }, h("b", {}, g.n), h("div", { class: "big ok" }, p + "%"), h("div", { class: "bar" }, i),
        h("p", { class: "mu" }, tf("{0} of {1}", money(g.s), money(g.t))), h("div", { class: "acts" },
          h("button", { class: "btn sm", onclick: () => form("Add money", [{ k: "a", l: "Amount", t: "number", req: 1 }], null, v => { g.s += v.a; commit(); }) }, t("Add money")),
          h("button", { class: "btn ghost sm", onclick: () => goalForm(g) }, t("Edit")),
          delBtn(() => { if (confirm(tf("Delete {0}?", g.n))) { S.goals = S.goals.filter(x => x.id !== g.id); commit(); } })));
    }), h("button", { class: "btn", onclick: () => goalForm() }, t("Add goal")));
}
function chart() {
  const data = [...Array(6)].map((_, k) => { const m = monthShift(rm, k - 5); return { m, i: recvIn(m), s: spentIn(m) }; }), mx = Math.max(1, ...data.flatMap(d => [d.i, d.s]));
  const svg = sv("svg", { viewBox: "0 0 300 150", role: "img", class: "chart", "aria-label": t("Income and spending, last 6 months") });
  svg.append(sv("line", { x1: 0, x2: 300, y1: 120, y2: 120, class: "cl" }));
  data.forEach((d, k) => {
    const x = k * 50 + 9;
    [[d.i, "bi", t("Income")], [d.s, "bs", t("Spent")]].forEach(([v, c, l], j) => { const ht = v ? Math.max(2, Math.round(v / mx * 100)) : 0;
      svg.append(sv("rect", { x: x + j * 17, y: 120 - ht, width: 15, height: ht, rx: 3, class: c }, sv("title", {}, `${monthName(d.m, true)} · ${l}: ${money(v)}`))); });
    svg.append(sv("text", { x: x + 16, y: 138, "text-anchor": "middle", class: "ct" }, monthName(d.m)));
  });
  return h("div", { class: "card" }, svg, h("div", { class: "legend" }, h("span", {}, h("i", { class: "dot i" }), t("Income")), h("span", {}, h("i", { class: "dot s" }), t("Spent"))));
}
function vReports() {
  const inc = recvIn(rm), sp = spentIn(rm), txs = S.tx.filter(x => x.d.startsWith(rm)).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 100);
  const by = new Map(); txs.length && S.tx.filter(x => x.d.startsWith(rm)).forEach(x => by.set(x.c, (by.get(x.c) || 0) + x.a)); // Map: safe for any category name
  const rows = [...by].sort((a, b) => b[1] - a[1]);
  return h("div", {},
    h("div", { class: "mnav" }, h("button", { "aria-label": t("Previous month"), onclick: () => { rm = monthShift(rm, -1); render(); } }, "‹"), h("b", {}, monthName(rm, true)),
      h("button", { "aria-label": t("Next month"), onclick: () => { rm = monthShift(rm, 1); render(); } }, "›")),
    h("div", { class: "sum" }, h("div", {}, h("span", { class: "mu" }, t("Income")), h("b", { class: "ok" }, money(inc))), h("div", {}, h("span", { class: "mu" }, t("Spent")), h("b", {}, money(sp))),
      h("div", {}, h("span", { class: "mu" }, t("Balance")), h("b", { class: inc - sp < 0 ? "bad-t" : "" }, money(inc - sp)))),
    rm === ym() && !inc && income() ? h("p", { class: "mu" }, tf("Expected {0}", money(income()))) : null,
    chart(),
    h("div", { class: "card" }, h("b", {}, t("Where the money went")), rows.length ? rows.map(([c, a]) => { const p = Math.round(a / sp * 100), i = h("i"); i.style.width = p + "%";
      return h("div", { class: "cat" }, h("div", { class: "row nb" }, h("span", {}, t(c)), h("span", {}, `${money(a)} · ${p}%`)), h("div", { class: "bar" }, i)); }) : h("p", { class: "mu" }, t("No spends this month."))),
    h("div", { class: "card" }, h("b", {}, t("Spends this month")), txs.length ? txs.map(x => h("div", {}, h("span", { class: "mu" }, x.d), txRow(x))) : h("p", { class: "mu" }, t("No spends this month."))));
}
function vSettings() {
  const file = h("input", { type: "file", accept: "application/json,.json", hidden: true, onchange: e => importData(e.target.files[0]) });
  return h("div", {}, h("h1", {}, t("Settings")),
    h("div", { class: "card" }, h("b", {}, t("Language")), h("select", { "aria-label": t("Language"), onchange: e => { S.lang = e.target.value; commit(); } },
      [["en", "English"], ["ml", "മലയാളം"]].map(([v, l]) => h("option", { value: v, selected: v === S.lang }, l)))),
    h("div", { class: "card" }, h("b", {}, t("Profile")), h("p", { class: "mu" }, tf("{0} · {1} a month · save {2}%", S.name || t("No name"), money(income()), S.savePct)),
      h("button", { class: "btn ghost", onclick: () => form("Edit profile", [{ k: "name", l: "Your name", req: 1 }, { k: "cur", l: "Currency", t: "select", o: CURS }, { k: "savePct", l: "Save % of income", t: "number", max: 90 }], S, v => { Object.assign(S, v); commit(); }) }, t("Edit profile"))),
    h("div", { class: "card" }, h("b", {}, t("Spend categories")), h("div", { class: "chips" }, S.cats.map(c => h("button", { "aria-label": tf("Remove {0}", t(c)), onclick: () => {
        if (S.cats.length < 2) return toast(t("Keep at least one category.")); S.cats = S.cats.filter(x => x !== c); commit(); } }, t(c) + " ✕"))),
      h("button", { class: "btn ghost", onclick: () => form("Add category", [{ k: "c", l: "Name", req: 1 }], null, v => { if (S.cats.includes(v.c)) return t("Already exists."); if (S.cats.length >= 20) return t("Max 20."); S.cats.push(v.c); commit(); }) }, t("Add category"))),
    h("div", { class: "card" }, h("b", {}, t("Theme")), h("select", { "aria-label": t("Theme"), onchange: e => { S.theme = e.target.value; commit(); } },
      [["auto", "Auto"], ["dark", "Dark"], ["light", "Light"]].map(([v, l]) => h("option", { value: v, selected: v === S.theme }, t(l))))),
    h("div", { class: "card" }, h("b", {}, t("App lock")), h("p", { class: "mu" }, t("A PIN keeps casual snoops out. It does not encrypt your data.")),
      h("div", { class: "acts" }, h("button", { class: "btn ghost sm", onclick: setPin }, t(S.pin ? "Change PIN" : "Set PIN")),
        S.pin ? h("button", { class: "btn danger sm", onclick: () => { if (confirm(t("Remove the PIN?"))) { S.pin = null; commit(); } } }, t("Remove PIN")) : null)),
    h("div", { class: "card" }, h("b", {}, t("Backup")), h("p", { class: "mu" }, t("Data lives only on this device. Export a backup now and then.")),
      h("div", { class: "acts" }, h("button", { class: "btn ghost sm", onclick: exportData }, t("Export")), h("button", { class: "btn ghost sm", onclick: () => file.click() }, t("Import")), file)),
    h("button", { class: "btn danger", onclick: () => { if (confirm(t("Erase ALL data on this device?")) && confirm(t("This cannot be undone. Erase everything?"))) { const l = S.lang; S = def(); S.lang = l; locked = false; save(); render(); } } }, t("Erase all data")),
    h("p", { class: "mu" }, tf("Kaasu v{0} · works offline · no account, no tracking", APP_VERSION)));
}
function setPin() {
  form("Set PIN", [{ k: "p1", l: "New PIN (4–8 digits)", t: "password" }, { k: "p2", l: "Repeat PIN", t: "password" }], null, v => {
    if (!/^\d{4,8}$/.test(v.p1)) return t("Use 4 to 8 digits."); if (v.p1 !== v.p2) return t("PINs do not match.");
    const salt = crypto.getRandomValues(new Uint8Array(16));
    hashPin(v.p1, salt).then(hs => { S.pin = { salt: b64(salt), hash: hs }; commit(); toast(t("PIN set.")); }).catch(() => toast(t("PIN needs a secure (https) connection.")));
  });
}
function exportData() {
  const o = { ...S, pin: null, exportedAt: new Date().toISOString(), app: "kaasu" };
  const a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(o, null, 2)], { type: "application/json" })), download: `kaasu-backup-${iso()}.json` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function importData(f) {
  if (!f) return; if (f.size > 1e6) return toast(t("File too large."));
  f.text().then(x => { const d = sanitize(JSON.parse(x)); if (!d) throw 0;
    if (!confirm(tf("Replace current data with this backup ({0} spends, {1} bills, {2} goals)?", d.tx.length, d.bills.length, d.goals.length))) return;
    d.pin = S.pin; d.setup = true; S = d; commit(); toast(t("Backup restored.")); }).catch(() => toast(t("That file is not a valid Kaasu backup.")));
}

/* ---------- start + updates ---------- */
let updating = false; // reload only after the user taps the update banner
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").then(reg => {
    reg.addEventListener("updatefound", () => { const w = reg.installing;
      w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) {
        const b = $("#banner"); b.textContent = t("Update ready. Tap to reload."); b.hidden = false; b.onclick = () => { updating = true; w.postMessage("skip"); }; } }); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (updating) location.reload(); });
}
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
render();
