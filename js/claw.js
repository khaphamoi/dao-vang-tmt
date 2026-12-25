/* Mỏ chung: mọi điện thoại dựng cùng một bãi vàng từ cùng một hạt giống.
   Ai "nhận" món đồ trước trên máy chủ thì được, người sau bị hụt. */
const logoImg = new Image(); logoImg.src = TMT_LOGO;

function createMine(canvas, o) {
  const ctx = canvas.getContext("2d");
  const HOOK = { out: 950, back: 1300, pull: 800, swing: 2.4, ...RULES.hook };
  const FIELD = { depth: 720, gap: 170, respawn: 3.5, min: 12, max: 20, ...RULES.field };
  const W = 390, H = FIELD.depth, TOP = 74, COLS = 5, ROWS = 6;
  const KINDS = [ // [tỉ lệ, loại, giá trị, bán kính, độ nặng, icon]
    [22, "gold", 50, 14, 1.3], [18, "gold", 120, 20, 2.3], [9, "gold", 320, 28, 4.2],
    [13, "rock", 12, 22, 3.6], [6, "gem", 400, 14, 1.2, "💎"], [10, "bag", 0, 18, 1.8, "🧧"],
    [6, "gift", 200, 18, 2, "🎁"], [3, "logo", 800, 24, 1.6], [9, "bomb", -100, 17, 1, "💣"]];
  const total = KINDS.reduce((a, k) => a + k[0], 0);
  const hash = str => [...str].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const rand = str => { let x = hash(str); x = Math.imul(x ^ x >>> 16, 2246822507); x = Math.imul(x ^ x >>> 13, 3266489909); return ((x ^ x >>> 16) >>> 0) / 4294967296; };
  // Ít món hơn số người để phải tranh nhau
  const count = Math.min(COLS * ROWS, Math.max(FIELD.min, Math.min(FIELD.max, Math.round(10 + o.miners * .25))));
  const cells = [...Array(COLS * ROWS).keys()].sort((a, b) => rand(o.seed + "c" + a) - rand(o.seed + "c" + b)).slice(0, count);
  // Hai ô đầu (chứa logo) lấy ở nửa sâu của mỏ
  cells.sort((a, b) => (b >= COLS * 3) - (a >= COLS * 3));
  const xOf = id => 40 + rand(o.seed + "x" + id) * (W - 80);
  const myX = xOf(o.pid);

  let taken = {}, items = [], texts = [], others = [], raf, last, stun = 0, t = 0, run = true;
  const hook = { a: 0, len: 34, mode: "swing", got: null };

  function make(cell, gen) {
    const key = cell + "_" + gen, r = n => rand(o.seed + key + n);
    let n = r("k") * total; let k = KINDS.find(k => (n -= k[0]) < 0) || KINDS[0];
    if (gen === 0 && (cell === cells[0] || cell === cells[1])) k = KINDS.find(k => k[1] === "logo"); // đầu lượt luôn có 2 logo
    const cw = W / COLS, ch = (H - TOP - FIELD.gap - 20) / ROWS;
    return { key, type: k[1], val: k[2], r: k[3], w: k[4], icon: k[5],
      x: Math.max(k[3] + 6, Math.min(W - k[3] - 6, (cell % COLS + .5) * cw + (r("x") - .5) * (cw - 52))), y: TOP + FIELD.gap + (Math.floor(cell / COLS) + .5) * ch + (r("y") - .5) * 22 };
  }
  const mine = new Set(); // món mình đang kéo, chờ máy chủ xác nhận
  const seen = {}; // thời điểm mỗi món bị lấy, để chờ rồi mới mọc món mới
  let spawnAt = Infinity;
  function rebuild() {
    const now = performance.now(); spawnAt = Infinity;
    items = cells.map(cell => {
      let g = 0, last = 0;
      while (taken[cell + "_" + g] || mine.has(cell + "_" + g)) last = seen[cell + "_" + g++] ??= now;
      if (g && now - last < FIELD.respawn * 1000) { spawnAt = Math.min(spawnAt, last + FIELD.respawn * 1000); return null; }
      return make(cell, g);
    }).filter(Boolean);
  }
  const float = (x, y, msg, color) => texts.push({ x, y, msg, color, life: 1 });
  rebuild();
  const offGrab = o.onTaken(v => {
    const next = v || {};
    for (const [key, id] of Object.entries(next)) {
      if (taken[key] || id === o.pid) continue;
      const it = items.find(i => i.key === key);
      if (it) float(it.x, it.y, o.avatarOf(id), "#fff");
    }
    taken = next; rebuild();
  });
  // Dây móc của người khác (chỉ bật khi ít người, tránh rối màn hình)
  const offDrop = o.onDrops(v => {
    for (const [id, d] of Object.entries(v || {})) {
      if (id === o.pid || o.now() - d.t > 1500) continue;
      if (!others.some(h => h.id === id && h.t === d.t)) others.push({ id, t: d.t, a: d.a, x: xOf(id), len: 34 });
    }
  });

  function resize() {
    const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    if (!r.width) return;
    canvas.width = r.width * d; canvas.height = r.height * d;
    const k = Math.min(canvas.width / W, canvas.height / H);
    ctx.setTransform(k, 0, 0, k, (canvas.width - W * k) / 2, 0);
  }
  resize();

  const tip = (h, x) => ({ x: x + Math.sin(h.a) * h.len, y: TOP + Math.cos(h.a) * h.len });

  function step(dt) {
    if (performance.now() >= spawnAt) rebuild();
    others = others.filter(h => {
      h.len += HOOK.out * dt; const p = tip(h, h.x);
      return p.x > 0 && p.x < W && p.y < H && !items.some(i => Math.hypot(i.x - p.x, i.y - p.y) < i.r + 6);
    });
    if (stun > 0) stun -= dt;
    else if (hook.mode === "swing") { t += dt; hook.a = Math.sin(t * HOOK.swing) * 1.25; }
    else if (hook.mode === "out") {
      hook.len += HOOK.out * dt;
      const p = tip(hook, myX);
      const it = items.find(i => Math.hypot(i.x - p.x, i.y - p.y) < i.r + 6);
      if (it) {
        mine.add(it.key); rebuild(); navigator.vibrate?.(30); beep(520, .08);
        hook.got = it; hook.mode = "back";
        it.ok = o.claim(it.key);
        it.ok.then(ok => {
          if (!run) return;
          if (!ok) { if (hook.got === it) hook.got = null; float(p.x, p.y, "Hụt!", "#ff9d8a"); }
          else if (it.type === "bomb") { stun = 1.3; if (hook.got === it) hook.got = null; float(p.x, p.y, "💥 " + it.val, "#ff6b5b"); o.onGain(it.val); beep(90, .35, "sawtooth"); }
        });
      } else if (p.x < 4 || p.x > W - 4 || p.y > H - 4) hook.mode = "back";
    } else {
      hook.len -= (hook.got ? HOOK.pull / hook.got.w : HOOK.back) * dt;
      if (hook.len <= 34) {
        hook.len = 34; hook.mode = "swing";
        const g = hook.got; hook.got = null;
        if (g && g.type !== "bomb") g.ok.then(ok => {
          if (!ok) return;
          const v = g.type === "bag" ? [20, 60, 150, 300, 600][Math.floor(Math.random() * 5)] : g.val;
          float(myX, TOP + 50, "+" + v, "#ffe27a"); o.onGain(v); beep(880, .12);
        });
      }
    }
  }
  function blob(it, x, y) {
    if (it.type === "logo") { // huy hiệu vàng mang logo TMT
      ctx.save(); ctx.shadowColor = "#ffe27a"; ctx.shadowBlur = 14;
      ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.arc(x, y, it.r + 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.fillStyle = "#a81414"; ctx.beginPath(); ctx.arc(x, y, it.r - 2, 0, Math.PI * 2); ctx.fill();
      const w = it.r * 1.6, h = w * (logoImg.height / logoImg.width || .22);
      if (logoImg.width) ctx.drawImage(logoImg, x - w / 2, y - h / 2, w, h);
      return;
    }
    if (it.icon) {
      ctx.fillStyle = "#fff"; ctx.font = it.r * 2 + "px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(it.icon, x, y); return;
    }
    const g = ctx.createRadialGradient(x - it.r / 3, y - it.r / 3, 2, x, y, it.r);
    const c = it.type === "gold" ? ["#fff3a8", "#f4b400", "#9a6500"] : ["#cfc8bd", "#8b8278", "#4d463f"];
    c.forEach((v, i) => g.addColorStop(i / 2, v));
    ctx.fillStyle = g; ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, r = it.r * (1 + (i % 3 - 1) * .1);
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill();
  }
  function rope(h, x, color, width) {
    const p = tip(h, x);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x, TOP); ctx.lineTo(p.x, p.y); ctx.stroke();
    return p;
  }
  function draw(dt) {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#a31515"); bg.addColorStop(1, "#4a0505");
    ctx.clearRect(-W, 0, W * 3, H * 2);
    ctx.fillStyle = bg; ctx.fillRect(-W, 0, W * 3, H * 2);
    ctx.fillStyle = "#fff1cf"; ctx.fillRect(0, 0, W, TOP - 14);
    ctx.fillStyle = "#e8a317"; ctx.fillRect(0, TOP - 18, W, 6);
    items.forEach(i => blob(i, i.x, i.y));
    others.forEach(h => { const p = rope(h, h.x, "#ffffff55", 1.5); ctx.font = "18px sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.fillText(o.avatarOf(h.id), p.x, p.y); });
    const p = rope(hook, myX, "#f5e9d0", 2);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-hook.a);
    ctx.strokeStyle = "#dfe6ee"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 6, 9, Math.PI * 1.05, Math.PI * 1.95, false); ctx.moveTo(-9, 5); ctx.lineTo(-7, 14); ctx.moveTo(9, 5); ctx.lineTo(7, 14); ctx.stroke(); ctx.restore();
    if (hook.got) blob(hook.got, p.x, p.y + hook.got.r);
    ctx.fillStyle = "#fff"; ctx.font = "34px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(stun > 0 ? "😵" : o.avatarOf(o.pid), myX, TOP - 36);
    texts = texts.filter(f => (f.life -= dt) > 0);
    texts.forEach(f => { ctx.globalAlpha = f.life; ctx.fillStyle = f.color; ctx.font = "bold 26px sans-serif"; ctx.fillText(f.msg, f.x, f.y - (1 - f.life) * 40); });
    ctx.globalAlpha = 1;
  }
  function loop(now) {
    if (!run) return;
    const dt = Math.min((now - (last ?? now)) / 1000, .05); last = now;
    step(dt); draw(dt); raf = requestAnimationFrame(loop);
  }
  const drop = e => {
    e.preventDefault();
    if (hook.mode === "swing" && stun <= 0 && o.now() < o.endsAt) { hook.mode = "out"; o.sendDrop(+hook.a.toFixed(3)); }
  };
  canvas.addEventListener("pointerdown", drop);
  raf = requestAnimationFrame(loop);
  return { stop() { run = false; cancelAnimationFrame(raf); offGrab(); offDrop(); canvas.removeEventListener("pointerdown", drop); } };
}
