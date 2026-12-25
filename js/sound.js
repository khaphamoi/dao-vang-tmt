/* Âm thanh: nhạc nền tự tổng hợp (ngũ cung, không dùng bản thu có sẵn) + hiệu ứng + bảng chỉnh âm lượng */
const SOUND = (() => {
  const KEY = "tmt-sound";
  const cfg = { music: 60, sfx: 80, muted: false };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY))); } catch {}
  let ctx, musicBus, sfxBus, timer, scene = "lobby", step = 0, next = 0, custom = null, isHost = false;

  function init() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC(); musicBus = ctx.createGain(); sfxBus = ctx.createGain();
      musicBus.connect(ctx.destination); sfxBus.connect(ctx.destination); apply();
    }
    if (ctx.state === "suspended") ctx.resume();
    return true;
  }
  function apply() {
    const m = cfg.muted ? 0 : 1;
    if (ctx) { musicBus.gain.value = m * cfg.music / 100; sfxBus.gain.value = m * cfg.sfx / 100; }
    if (custom) custom.volume = m * cfg.music / 100;
    try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch {}
  }
  function tone(bus, freq, at, dur, type, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(.001, at); g.gain.linearRampToValueAtTime(vol, at + .012);
    g.gain.exponentialRampToValueAtTime(.001, at + dur);
    o.connect(g).connect(bus); o.start(at); o.stop(at + dur + .02);
  }
  function beep(freq = 660, dur = .12, type = "triangle", vol = .12) {
    if (!cfg.muted && init()) tone(sfxBus, freq, ctx.currentTime, dur, type, vol);
  }

  // Nốt là vị trí trong thang ngũ cung Đô; null = nghỉ
  const HZ = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880];
  const SCENES = {
    lobby: { bpm: 100, drum: 4, notes: [5,null,7,8,7,null,5,4, 3,null,4,5,4,null,3,null, 5,null,7,8,9,null,8,7, 5,4,3,4,5,null,null,null] },
    mine:  { bpm: 144, drum: 2, notes: [5,5,7,5,8,7,5,4, 3,3,4,3,5,4,3,1, 5,5,7,8,9,8,7,5, 8,7,5,4,5,null,5,null] },
    think: { bpm: 112, drum: 2, notes: [0,null,3,null,0,null,4,null, 0,null,3,null,1,null,4,null] },
    party: { bpm: 126, drum: 2, notes: [5,7,8,null,9,8,7,null, 8,9,8,7,5,null,7,null, 5,7,8,null,9,null,9,8, 7,8,7,4,5,null,5,null] }
  };
  function play() {
    if (!ctx || custom) return;
    const s = SCENES[scene], len = 60 / s.bpm / 2;
    if (next < ctx.currentTime) next = ctx.currentTime + .05;
    while (next < ctx.currentTime + .3) {
      const n = s.notes[step % s.notes.length];
      if (n != null) tone(musicBus, HZ[n], next, len * 1.8, "triangle", .16);
      if (step % 8 === 0) tone(musicBus, HZ[step % 16 ? 3 : 0] / 2, next, len * 6, "sine", .2);
      if (step % s.drum === 0) tone(musicBus, 110, next, .1, "sine", .22);
      else if (s.drum === 2) tone(musicBus, 1200, next, .03, "square", .025);
      step++; next += len;
    }
  }
  function startMusic() {
    if (!isHost || !init()) return;
    if (custom) { if (custom.paused) custom.play().catch(() => {}); return; }
    timer ??= setInterval(play, 80);
  }
  function setScene(phase) {
    const s = { mine: "mine", bet: "think", answer: "think", topic: "think", ready: "mine", board: "party", final: "party", reveal: "party" }[phase] || "lobby";
    if (s !== scene) { scene = s; step = 0; }
    startMusic();
  }

  function panel(host) {
    isHost = host;
    const el = document.createElement("div");
    el.className = "sound";
    const row = (k, label) => `<label>${label}<input type="range" min="0" max="100" data-k="${k}" value="${cfg[k]}"></label>`;
    el.innerHTML = `<div class="menu" hidden>${host ? row("music", "🎵 Nhạc") : ""}${row("sfx", "🔔 Hiệu ứng")}
      <button type="button" data-mute></button>
      ${host ? `<label class="file">📂 Nhạc của bạn (MP3)<input type="file" accept="audio/*"></label><button type="button" data-own hidden>↩ Dùng nhạc game</button>` : ""}</div>
      <button type="button" class="toggle" aria-label="Âm thanh"></button>`;
    document.body.append(el);
    const q = s => el.querySelector(s);
    const paint = () => { q(".toggle").textContent = cfg.muted ? "🔇" : "🔊"; q("[data-mute]").textContent = cfg.muted ? "Bật tiếng" : "Tắt tiếng"; };
    q(".toggle").onclick = () => { q(".menu").hidden = !q(".menu").hidden; init(); };
    el.querySelectorAll("[data-k]").forEach(i => i.oninput = () => { cfg[i.dataset.k] = Number(i.value); cfg.muted = false; apply(); paint(); });
    q("[data-mute]").onclick = () => { cfg.muted = !cfg.muted; apply(); paint(); };
    if (host) {
      const stopOwn = () => { if (custom) { custom.pause(); URL.revokeObjectURL(custom.src); custom = null; } q("[data-own]").hidden = true; };
      q("[type=file]").onchange = e => {
        const f = e.target.files[0]; if (!f) return;
        stopOwn(); clearInterval(timer); timer = undefined;
        custom = new Audio(URL.createObjectURL(f)); custom.loop = true; apply(); startMusic(); q("[data-own]").hidden = false;
      };
      q("[data-own]").onclick = () => { stopOwn(); q("[type=file]").value = ""; startMusic(); };
    }
    paint();
    // Trình duyệt chỉ cho phát tiếng sau lần chạm đầu tiên
    addEventListener("pointerdown", () => { init(); startMusic(); });
  }
  return { beep, panel, setScene };
})();
const beep = SOUND.beep;
