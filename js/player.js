const app = $("#app");
SOUND.panel(false);
const store = DB.local ? sessionStorage : localStorage;
let pid = store.getItem("tmt-pid") || "p" + Math.random().toString(36).slice(2, 10);
store.setItem("tmt-pid", pid);
let code = new URLSearchParams(location.search).get("room") || "", me = null, state = null, result = null;
let mine = null, shownKey = "", avatar = AVATARS[Math.floor(Math.random() * AVATARS.length)];
const room = p => `rooms/${code}/${p}`;

function joinScreen(err = "") {
  app.innerHTML = `<div class="card">${BRAND}<p>⛏️ ${esc(RULES.game)}</p>
  <input id="code" inputmode="numeric" maxlength="4" placeholder="Mã phòng" value="${esc(code)}">
  <input id="name" maxlength="18" placeholder="Tên của bạn">
  <div class="avatars">${AVATARS.map(a => `<button data-a="${a}" class="${a === avatar ? "on" : ""}">${a}</button>`).join("")}</div>
  <button class="btn" id="go">Vào chơi</button><p class="err">${esc(err)}</p></div>`;
  app.querySelectorAll("[data-a]").forEach(b => b.onclick = () => {
    avatar = b.dataset.a; app.querySelectorAll("[data-a]").forEach(x => x.classList.toggle("on", x === b));
  });
  $("#go").onclick = async () => {
    code = $("#code").value.trim(); const name = $("#name").value.trim();
    const bad = m => { $(".err").textContent = m; };
    if (!/^\d{4}$/.test(code) || !name) return bad("Nhập mã phòng 4 số và tên nhé.");
    $("#go").disabled = true;
    try {
      if (!(await DB.get(room("state")))) { $("#go").disabled = false; return bad("Không tìm thấy phòng này."); }
      me = { name, avatar };
      await DB.set(room("players/" + pid), me);
      store.setItem("tmt-room", JSON.stringify({ code, me }));
      listen();
    } catch { $("#go").disabled = false; bad("Không kết nối được. Thử lại nhé."); }
  };
}

function listen() {
  DB.on(room("state"), v => { state = v; render(); });
  DB.on(room("results/" + pid), v => { result = v; render(true); });
}

const wait = (icon, title, sub = "") => `<div class="card"><div class="big">${icon}</div><h2>${title}</h2><p>${sub}</p></div>`;
const header = () => `<header><span>${me.avatar} ${esc(me.name)}</span><span>🏦 ${fmt(result?.bank)}</span><span id="timer"></span></header>`;

async function render(fromResult) {
  if (!state) return;
  const { phase, q } = state, key = phase + ":" + q;
  if (key === shownKey && !(fromResult && ["board", "final", "reveal"].includes(phase))) return;
  shownKey = key;
  mine?.stop(); mine = null;
  const r = result && result.q === q ? result : null;
  let body = "";
  if (phase === "lobby") body = wait(me.avatar, "Bạn đã vào phòng!", "Nhìn lên màn chiếu và chờ bắt đầu.");
  else if (phase === "ready") body = wait("⛏️", `Câu ${q + 1}/${state.total}`, "Chuẩn bị đào! Chạm màn hình để thả móc.");
  else if (phase === "mine") body = `<div class="pocket">Túi vàng: <b id="pocket">0</b></div><canvas id="mine"></canvas>`;
  else if (phase === "topic") body = wait("🔎", esc(state.theme), state.betting ? "Câu này ĐƯỢC ĐẶT CƯỢC!" : "Chuẩn bị trả lời.");
  else if (phase === "bet") body = `<div class="card"><h2>${esc(state.theme)}</h2><p>${state.final ? "Đêm vàng: cược cả két, thắng x2!" : "Cược bằng vàng vừa đào"}</p>
      ${RULES.bets.map(b => `<button class="btn opt" data-bet="${b}">${b === 0 ? "Không cược" : b === 100 ? "ALL-IN 🔥" : b + "%"}</button>`).join("")}</div>`;
  else if (phase === "answer") body = `<div class="card"><h2>${esc(state.question)}</h2>
      ${state.options.map((o, i) => `<button class="btn opt o${i}" data-ans="${i}">${"ABCD"[i]}. ${esc(o)}</button>`).join("")}</div>`;
  else if (phase === "reveal" || phase === "board") body = !r ? wait("⏳", "Đang tính điểm…") :
      wait(r.ok ? "🎉" : "😢", r.ok ? "Chính xác!" : "Chưa đúng",
        `Vàng đào: +${fmt(r.pocket)}<br>${r.gain >= 0 ? "Thưởng" : "Mất cược"}: ${r.gain >= 0 ? "+" : ""}${fmt(r.gain)}<br><b>Két: ${fmt(r.bank)} · Hạng ${r.rank}</b>`);
  else body = wait(result?.rank <= 3 ? "🏆" : "🎊", `Hạng ${result?.rank ?? "-"}`, `Tổng két: ${fmt(result?.bank)}<br>Cảm ơn bạn đã chơi!`);
  app.innerHTML = header() + body;

  if (phase === "mine") {
    // Ghi nhớ túi vàng để tải lại trang không bị mất
    const sk = `tmt-pocket-${code}-${q}-${state.endsAt}`;
    let pocket = Number(store.getItem(sk)) || 0;
    $("#pocket").textContent = fmt(pocket);
    const people = (await DB.get(room("players"))) || {};
    if (shownKey !== key) return;
    const miners = state.miners || Object.keys(people).length, ropes = miners <= 30;
    mine = createMine($("#mine"), {
      pid, miners, seed: `${code}-${q}-${state.endsAt}`, endsAt: state.endsAt, now: DB.now,
      avatarOf: id => people[id]?.avatar || "⛏️",
      claim: k => DB.claim(room(`grab/${q}/${k}`), pid),
      onTaken: cb => DB.on(room(`grab/${q}`), cb),
      onDrops: cb => ropes ? DB.on(room(`drop/${q}`), cb) : () => {},
      sendDrop: ang => { if (ropes) DB.set(room(`drop/${q}/${pid}`), { a: ang, t: DB.now() }); },
      onGain: v => {
        if (DB.now() > state.endsAt + 1500) return;
        pocket = Math.max(0, Math.min(RULES.maxMine, pocket + v));
        store.setItem(sk, pocket);
        const el = $("#pocket"); if (el) el.textContent = fmt(pocket);
        DB.set(room(`mine/${q}/${pid}`), pocket);
      }
    });
  }
  const choose = (sel, path, value) => app.querySelectorAll(sel).forEach(b => b.onclick = () => {
    if (DB.now() > state.endsAt) return;
    DB.set(room(path), value(b));
    app.querySelectorAll(sel).forEach(x => { x.disabled = true; x.classList.toggle("on", x === b); });
  });
  if (phase === "bet") choose("[data-bet]", `bets/${q}/${pid}`, b => Number(b.dataset.bet));
  if (phase === "answer") {
    const start = state.endsAt - RULES.dur.answer * 1000;
    choose("[data-ans]", `answers/${q}/${pid}`, b => ({ c: Number(b.dataset.ans), t: DB.now() - start }));
    const prev = await DB.get(room(`answers/${q}/${pid}`));
    if (prev && shownKey === key) app.querySelectorAll("[data-ans]").forEach((x, i) => { x.disabled = true; x.classList.toggle("on", i === prev.c); });
  }
}

setInterval(() => {
  const el = $("#timer");
  if (el) el.textContent = state?.endsAt ? "⏱ " + Math.max(0, Math.ceil((state.endsAt - DB.now()) / 1000)) : "";
}, 200);

(async () => {
  try {
    const saved = JSON.parse(store.getItem("tmt-room"));
    if (saved && (!code || code === saved.code)) {
      code = saved.code;
      if (await DB.get(room("players/" + pid))) { me = saved.me; return listen(); }
    }
  } catch {}
  joinScreen();
})();
