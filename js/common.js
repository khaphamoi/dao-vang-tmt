const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = n => Math.round(n || 0).toLocaleString("vi-VN");
const AVATARS = ["🐯","🐼","🦊","🐸","🐵","🦁","🐨","🐷","🐰","🐲","🦄","🐙","🐝","🐢","🦉","🐳"];

/* Lớp dữ liệu: Firebase khi đã cấu hình, ngược lại dùng localStorage để chạy thử */
const DB = (() => {
  const cfg = window.FIREBASE_CONFIG || {};
  if (cfg.databaseURL) {
    if (!window.firebase) { alert("Không tải được Firebase. Kiểm tra mạng rồi tải lại trang."); throw new Error("no firebase"); }
    firebase.initializeApp(cfg);
    const d = firebase.database();
    let offset = 0;
    d.ref(".info/serverTimeOffset").on("value", s => offset = s.val() || 0);
    const fail = e => console.error("Firebase:", e);
    return {
      local: false,
      now: () => Date.now() + offset,
      set: (p, v) => d.ref(p).set(v).catch(fail),
      get: p => d.ref(p).get().then(s => s.val()),
      claim: (p, v) => d.ref(p).transaction(cur => cur === null ? v : undefined, undefined, false).then(r => r.committed).catch(e => (fail(e), false)),
      on: (p, cb) => { const r = d.ref(p), f = r.on("value", s => cb(s.val()), fail); return () => r.off("value", f); }
    };
  }
  const KEY = "tmt-testdb", subs = new Set();
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const read = (p, t = load()) => p.split("/").reduce((o, k) => (o == null ? null : o[k]), t) ?? null;
  const emit = () => subs.forEach(s => { const v = read(s.p), j = JSON.stringify(v); if (j !== s.last) { s.last = j; s.cb(v); } });
  addEventListener("storage", e => { if (e.key === KEY) emit(); });
  return {
    local: true,
    now: () => Date.now(),
    async claim(p, v) { if (read(p) !== null) return false; await this.set(p, v); return true; },
    set: async (p, v) => {
      const t = load(), ks = p.split("/"), last = ks.pop();
      let o = t; for (const k of ks) o = o[k] ??= {};
      if (v === null) delete o[last]; else o[last] = v;
      localStorage.setItem(KEY, JSON.stringify(t)); queueMicrotask(emit);
    },
    get: async p => read(p),
    on: (p, cb) => { const s = { p, cb }; subs.add(s); queueMicrotask(() => { const v = read(p); s.last = JSON.stringify(v); cb(v); }); return () => subs.delete(s); }
  };
})();

let actx;
function beep(freq = 660, dur = .12, type = "triangle", vol = .12) {
  try {
    actx ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(vol, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + dur);
    o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
  } catch {}
}
