const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = n => Math.round(n || 0).toLocaleString("vi-VN");
const TMT_LOGO = "data:image/png;base64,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";
const BRAND = `<div class="brand"><img src="${TMT_LOGO}" alt="TMT"><h1>Be one - Beyond</h1><div class="year">YEAR END PARTY 2026</div></div>`;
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
