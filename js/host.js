const app = $("#app");
const SAVE = "tmt-host", QKEY = "tmt-questions";
let G = null, players = {}, live = {}, unsub = [], liveOff = null, busy = false;
const room = p => `rooms/${G.code}/${p}`;

function parseQuestions(text) {
  return text.split("\n").map(l => l.trim()).filter(Boolean).map((l, i) => {
    const p = l.split("|").map(x => x.trim()), a = "ABCD".indexOf((p[6] || "").toUpperCase());
    if (p.length !== 7 || a < 0 || p[6].length !== 1 || p.some(x => !x)) throw new Error(`Dòng ${i + 1} chưa đúng định dạng.`);
    return { theme: p[0], q: p[1], o: p.slice(2, 6), a };
  });
}
const questionText = () => localStorage.getItem(QKEY) || DEFAULT_QUESTIONS;
const save = () => localStorage.setItem(SAVE, JSON.stringify(G));
const saved = () => { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } };

function home() {
  const s = saved();
  app.innerHTML = `<div class="card">${BRAND}<h2>⛏️ ${esc(RULES.game)}</h2>
  <p>Đào vàng · Hé chủ đề · Đặt cược · Trả lời</p>
  <button class="btn" id="new">Tạo phòng mới</button>
  ${s ? `<button class="btn ghost" id="resume">Tiếp tục phòng ${esc(s.code)}</button>` : ""}
  <button class="btn ghost" id="edit">Soạn câu hỏi</button>
  ${DB.local ? `<p class="err">Chế độ chạy thử: chưa cấu hình Firebase, điện thoại khác chưa vào được.</p>` : ""}</div>`;
  $("#new").onclick = create;
  $("#edit").onclick = editor;
  if (s) $("#resume").onclick = () => { G = s; attach(); show(); };
}

function editor() {
  app.innerHTML = `<div class="card wide"><h2>Soạn câu hỏi</h2>
  <p>Mỗi dòng: <code>Chủ đề | Câu hỏi | A | B | C | D | Đáp án (A-D)</code><br>Dòng cuối cùng là câu "Đêm vàng". Chỉ lưu trên máy này.</p>
  <textarea id="qs" rows="14">${esc(questionText())}</textarea>
  <button class="btn" id="ok">Lưu</button><button class="btn ghost" id="reset">Về câu hỏi mẫu</button><p class="err"></p></div>`;
  $("#ok").onclick = () => {
    try { if (!parseQuestions($("#qs").value).length) throw new Error("Cần ít nhất 1 câu."); localStorage.setItem(QKEY, $("#qs").value); home(); }
    catch (e) { $(".err").textContent = e.message; }
  };
  $("#reset").onclick = () => { localStorage.removeItem(QKEY); editor(); };
}

async function create() {
  let code;
  do code = String(1000 + Math.floor(Math.random() * 9000)); while (await DB.get(`rooms/${code}/state`));
  const qs = parseQuestions(questionText());
  const others = [...qs.keys()].slice(0, -1).sort(() => Math.random() - .5).slice(0, RULES.betCount - 1);
  G = { code, qs, q: 0, phase: "lobby", endsAt: 0, betQ: [...others, qs.length - 1], bank: {}, stats: {}, hit: [], last: {} };
  await DB.set(`rooms/${code}`, null);
  attach(); go("lobby");
}

function attach() {
  unsub.forEach(f => f());
  unsub = [DB.on(room("players"), v => { players = v || {}; if (G.phase === "lobby") show(); else updateCount(); })];
  watchLive();
}
function watchLive() {
  liveOff?.(); liveOff = null; live = {};
  const path = { mine: "mine", bet: "bets", answer: "answers" }[G.phase];
  if (path) liveOff = DB.on(room(`${path}/${G.q}`), v => { live = v || {}; updateCount(); });
}

/* Chỉ gửi cho điện thoại những gì giai đoạn hiện tại cần: đáp án luôn nằm ở máy host */
function publish() {
  const Q = G.qs[G.q], p = G.phase;
  const s = { phase: p, q: G.q, total: G.qs.length, endsAt: G.endsAt, betting: G.betQ.includes(G.q), final: G.q === G.qs.length - 1 };
  if (p === "mine") s.miners = Object.keys(players).length;
  if (["topic", "bet", "answer"].includes(p)) s.theme = Q.theme;
  if (p === "answer") { s.question = Q.q; s.options = Q.o; }
  return DB.set(room("state"), s);
}

function go(phase) {
  G.phase = phase;
  G.endsAt = RULES.dur[phase] ? DB.now() + RULES.dur[phase] * 1000 : 0;
  save(); publish(); watchLive(); show();
}

async function next() {
  if (busy) return;
  busy = true;
  try {
    const p = G.phase, betting = G.betQ.includes(G.q);
    if (p === "lobby") go("ready");
    else if (p === "ready") go("mine");
    else if (p === "mine") go("topic");
    else if (p === "topic") go(betting ? "bet" : "answer");
    else if (p === "bet") go("answer");
    else if (p === "answer") { await score(); go("reveal"); }
    else if (p === "reveal") go("board");
    else if (p === "board") {
      if (G.q < G.qs.length - 1) { G.q++; go("ready"); } else go("final");
    }
  } finally { busy = false; }
}

async function score() {
  const q = G.q, Q = G.qs[q], betting = G.betQ.includes(q), final = q === G.qs.length - 1;
  const [mines, bets, answers] = await Promise.all(["mine", "bets", "answers"].map(n => DB.get(room(`${n}/${q}`))));
  const counts = [0, 0, 0, 0], res = {};
  for (const id in players) {
    // Kẹp mọi giá trị máy khách gửi lên vào khoảng hợp lệ
    const pocket = Math.max(0, Math.min(RULES.maxMine, Number(mines?.[id]) || 0));
    const pct = betting && RULES.bets.includes(bets?.[id]) ? bets[id] : 0;
    const a = answers?.[id], ok = a?.c === Q.a, before = G.bank[id] || 0;
    if (a && counts[a.c] !== undefined) counts[a.c]++;
    const stake = Math.round((final ? pocket + before : pocket) * pct / 100);
    const speed = ok ? Math.round(RULES.speed * Math.max(0, Math.min(1, 1 - a.t / (RULES.dur.answer * 1000)))) : 0;
    const gain = ok ? (pct ? stake * (final ? 2 : 1) : RULES.correct) + speed : -stake;
    const bank = Math.max(0, before + pocket + gain);
    const st = G.stats[id] ||= { ok: 0, allin: 0 };
    if (ok) st.ok++;
    if (pct === 100) st.allin++;
    G.bank[id] = bank;
    res[id] = { q, pocket, gain, bank, ok, pct };
  }
  const prevRank = Object.fromEntries(Object.entries(G.last).map(([id, r]) => [id, r.rank]));
  ranking().forEach((r, i) => { if (res[r.id]) { res[r.id].rank = i + 1; res[r.id].move = prevRank[r.id] ? prevRank[r.id] - i - 1 : 0; } });
  G.last = res; G.counts = counts;
  const n = Object.keys(res).length;
  G.hit[q] = n ? Math.round(Object.values(res).filter(r => r.ok).length / n * 100) : 0;
  save();
  await DB.set(room("results"), res);
}

const ranking = () => Object.entries(players).map(([id, p]) => ({ id, ...p, bank: G.bank[id] || 0, ...(G.stats[id] || { ok: 0, allin: 0 }) }))
  .sort((a, b) => b.bank - a.bank || a.name.localeCompare(b.name, "vi"));

function updateCount() {
  const n = Object.keys(players).length, el = $("#count");
  if (!el) return;
  if (G.phase === "mine") {
    const top = Object.entries(live).filter(([id]) => players[id]).sort((a, b) => b[1] - a[1]).slice(0, 8);
    el.innerHTML = `<div class="total">${fmt(Object.values(live).reduce((a, b) => a + (Number(b) || 0), 0))} 💰</div>` +
      top.map(([id, v], i) => `<div class="row"><span>${i === 0 ? "👑" : i + 1}</span><span>${players[id].avatar} ${esc(players[id].name)}</span><b>${fmt(v)}</b></div>`).join("");
  } else if (G.phase === "bet" || G.phase === "answer") {
    el.textContent = `${Object.keys(live).length}/${n} người đã ${G.phase === "bet" ? "đặt cược" : "trả lời"}`;
  }
}

function show() {
  const { phase, q } = G, Q = G.qs[q], list = Object.values(players), final = q === G.qs.length - 1;
  const bar = phase === "lobby" || phase === "final" ? "" :
    `<header><span>Phòng <b>${G.code}</b></span><span>${final ? "🌟 Đêm vàng" : `Câu ${q + 1}/${G.qs.length}`}${G.betQ.includes(q) && !["ready", "mine"].includes(phase) ? " · 🎲 Có cược" : ""}</span><span>👥 ${list.length}</span><span id="timer"></span></header>`;
  const nextBtn = (label, off) => `<button class="btn" id="next" ${off ? "disabled" : ""}>${label}</button>`;
  let body = "";
  if (phase === "lobby") {
    const url = new URL("index.html?room=" + G.code, location.href).href;
    body = `<div class="lobby"><div class="card"><h2>Quét để vào chơi</h2><div id="qr"></div><p class="url">${esc(url)}</p><div class="code">${G.code}</div></div>
    <div class="card grow">${BRAND}<p>⛏️ ${esc(RULES.game)} · ${list.length} thợ mỏ</p>
    <div class="chips">${list.map(p => `<span>${p.avatar} ${esc(p.name)}</span>`).join("")}</div>
    <p class="rules">1. Chạm để thả móc, gom vàng 💰 (logo TMT giá trị nhất, tránh 💣)<br>2. Xem chủ đề rồi đặt cược (câu nào cũng được cược)<br>3. Trả lời đúng và nhanh để được thưởng</p>
    ${nextBtn("Bắt đầu", !list.length)}</div></div>`;
  }
  else if (phase === "ready") body = `<div class="card"><div class="big">⛏️</div><h1>${final ? "Đêm vàng!" : "Câu " + (q + 1)}</h1><p>Cầm điện thoại lên, chuẩn bị đào!</p></div>`;
  else if (phase === "mine") body = `<div class="card wide"><h2>Đang đào vàng…</h2><div id="count"></div></div>`;
  else if (phase === "topic") body = `<div class="card"><p>Chủ đề</p><h1><b>${esc(Q.theme)}</b></h1>${G.betQ.includes(q) ? "<h2>🎲 Câu này được đặt cược!</h2>" : ""}</div>`;
  else if (phase === "bet") body = `<div class="card"><h1>🎲 Đặt cược</h1><h2>${esc(Q.theme)}</h2>${final ? "<p>Cược tính trên cả két + vàng vừa đào, thắng x2</p>" : ""}<p id="count"></p>${nextBtn("Sang câu hỏi")}</div>`;
  else if (phase === "answer" || phase === "reveal") {
    const rev = phase === "reveal";
    body = `<div class="card wide"><h2 class="question">${esc(Q.q)}</h2><div class="grid">
      ${Q.o.map((o, i) => `<div class="ans o${i} ${rev ? (i === Q.a ? "right" : "dim") : ""}">${"ABCD"[i]}. ${esc(o)}${rev ? `<small>${G.counts[i]} người${i === Q.a ? " ✔" : ""}</small>` : ""}</div>`).join("")}</div>
      ${rev ? `<p>${G.hit[q]}% trả lời đúng</p>${nextBtn("Xem bảng xếp hạng")}` : `<p id="count"></p>${nextBtn("Công bố đáp án", true)}`}</div>`;
  }
  else if (phase === "board") {
    const rows = ranking().slice(0, 5), names = ok => Object.entries(G.last).filter(([id, r]) => r.pct === 100 && r.ok === ok && players[id]).map(([id]) => esc(players[id].name)).slice(0, 6).join(", ");
    body = `<div class="card wide"><h2>🏆 Top 5</h2>${rows.map((r, i) => { const l = G.last[r.id] || {}; return `<div class="row"><span>${i + 1}</span><span>${r.avatar} ${esc(r.name)} ${l.move > 0 ? "▲" + l.move : l.move < 0 ? "▼" + -l.move : ""}</span><small>${(l.pocket + l.gain >= 0 ? "+" : "") + fmt(l.pocket + l.gain)}</small><b>${fmt(r.bank)}</b></div>`; }).join("")}
      ${names(true) ? `<p>💰 Thần tài: ${names(true)}</p>` : ""}${names(false) ? `<p>💸 All-in thất bại: ${names(false)}</p>` : ""}
      ${nextBtn(final ? "Trao giải" : "Câu tiếp theo")}</div>`;
  }
  else {
    const all = ranking();
    body = `<div class="card wide"><h1>🎉 <b>Vinh danh</b></h1><div class="podium">${[1, 0, 2].filter(i => all[i]).map(i => `<div class="p${i}"><div class="big">${all[i].avatar}</div><b>${esc(all[i].name)}</b><span>${fmt(all[i].bank)}</span><em>${["🥇", "🥈", "🥉"][i]}</em></div>`).join("")}</div>
      <div class="scroll">${all.map((r, i) => `<div class="row"><span>${i + 1}</span><span>${r.avatar} ${esc(r.name)}</span><small>${r.ok}/${G.qs.length} đúng · ${r.allin} all-in</small><b>${fmt(r.bank)}</b></div>`).join("")}</div>
      <details><summary>Đáp án</summary>${G.qs.map((x, i) => `<p>${i + 1}. ${esc(x.q)} → <b>${esc(x.o[x.a])}</b> (${G.hit[i] ?? 0}% đúng)</p>`).join("")}</details>
      <button class="btn" id="csv">Tải kết quả CSV</button><button class="btn ghost" id="again">Chơi ván mới</button></div>`;
  }
  app.innerHTML = bar + body;
  SOUND.setScene(phase);

  if (phase === "lobby") {
    const url = $(".url").textContent;
    if (window.QRCode) new QRCode($("#qr"), { text: url, width: 260, height: 260 });
  }
  $("#next")?.addEventListener("click", () => { beep(); next(); });
  if (phase === "final") {
    $("#csv").onclick = exportCsv;
    $("#again").onclick = () => { if (confirm("Xóa ván này và chơi ván mới?")) { localStorage.removeItem(SAVE); location.reload(); } };
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, .3), i * 160));
  }
  updateCount();
}

function exportCsv() {
  // Dấu ' chặn tên bắt đầu bằng = + - @ bị Excel chạy như công thức
  const cell = v => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
  const rows = [["Hạng", "Tên", "Vàng", "Số câu đúng", "Số lần all-in"], ...ranking().map((r, i) => [i + 1, r.name, r.bank, r.ok, r.allin])];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map(r => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
  a.download = `dao-vang-${G.code}.csv`; a.click();
}

setInterval(() => {
  if (!G) return;
  const left = G.endsAt ? Math.max(0, Math.ceil((G.endsAt - DB.now()) / 1000)) : 0;
  const el = $("#timer");
  if (el && G.endsAt) {
    if (el.textContent !== "⏱ " + left && left <= 5 && left > 0) beep(440, .08);
    el.textContent = "⏱ " + left;
  }
  const all = Object.keys(players).length, done = G.endsAt && DB.now() > G.endsAt + 700; // chờ thêm cho mạng chậm
  if (G.phase === "answer") { const b = $("#next"); if (b) b.disabled = !(done || Object.keys(live).length >= all); }
  if (done && ["ready", "mine", "topic", "bet"].includes(G.phase)) next();
}, 200);

SOUND.panel(true);
home();
