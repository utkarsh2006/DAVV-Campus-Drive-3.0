/* DAVV Explorer add-on: sounds, missions, combos, levels, daily streak.
   Imported by src/main.js.
   Keys: N = mute all, J = music on/off */
(function () {
  if (window.__davvAddon) return;
  window.__davvAddon = true;

  // ---------- saved progress ----------
  const KEY = 'davvAddon.v1';
  let save = { xp: 0, best: 0, streak: 0, lastDay: '', badges: [], music: true, muted: false };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };

  // ---------- sound (generated in code, no audio files) ----------
  let ac, master, windGain;
  function initAudio() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = save.muted ? 0 : 0.6;
    master.connect(ac.destination);
    const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
    windGain = ac.createGain(); windGain.gain.value = 0;
    src.connect(lp); lp.connect(windGain); windGain.connect(master); src.start();
  }
  function tone(freq, dur, type = 'sine', vol = 0.2, delay = 0, slideTo) {
    if (!ac) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
  }
  const sfx = {
    bell: () => [0, 0.14].forEach(d => { tone(2090, 0.5, 'sine', 0.2, d); tone(3140, 0.35, 'sine', 0.08, d); }),
    pedal: () => tone(140, 0.05, 'triangle', 0.12),
    brake: () => tone(1500, 0.3, 'sawtooth', 0.05, 0, 700),
    coin: () => { tone(988, 0.08, 'square', 0.08); tone(1319, 0.18, 'square', 0.08, 0.07); },
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'square', 0.1, i * 0.09)),
    discover: () => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.35, 'triangle', 0.18, i * 0.08)),
    fail: () => tone(300, 0.5, 'sawtooth', 0.1, 0, 90),
    tick: () => tone(1200, 0.04, 'square', 0.07)
  };
  // short original background loop
  const notes = [262, 330, 392, 440, 392, 330, 294, 330, 262, 392, 523, 440, 392, 330, 294, 0];
  let step = 0;
  setInterval(() => {
    if (!ac || !save.music || save.muted || document.hidden) return;
    const n = notes[step % notes.length];
    if (n) tone(n, 0.28, 'triangle', 0.05);
    if (step % 4 === 0) tone(step % 16 < 8 ? 131 : 98, 0.6, 'sine', 0.09);
    step++;
  }, 260);

  // ---------- on-screen panel ----------
  const ui = document.createElement('div');
  ui.id = 'davv-addon';
  ui.innerHTML = `<style>
#davv-addon{position:fixed;top:92px;right:16px;z-index:6;pointer-events:none;width:min(290px,46vw);
 font:600 12px 'DM Mono',ui-monospace,monospace;color:#e8fbff;font-variant-numeric:tabular-nums}
#davv-addon .box{position:relative;background:linear-gradient(160deg,rgba(6,20,32,.9),rgba(8,34,48,.78));border:1px solid #2ee6ff66;
 padding:12px 14px;box-shadow:0 0 22px #00d5ff33,inset 0 0 24px #00d5ff14;backdrop-filter:blur(8px);
 clip-path:polygon(14px 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%,0 14px)}
#davv-addon .row{display:flex;justify-content:space-between;align-items:center;gap:10px}
#davv-addon small{display:block;font-size:8px;letter-spacing:.2em;color:#69c9da}
#davv-lv{width:38px;height:42px;flex:none;display:grid;place-items:center;font-size:18px;color:#04141d;background:#2ee6ff;
 clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)}
#davv-rank{font-size:13px;letter-spacing:.06em;text-transform:uppercase}
#davv-score{font-size:30px;letter-spacing:.04em;text-shadow:0 0 12px #2ee6ff}
#davv-addon .bar{height:6px;background:#ffffff1a;margin-top:5px;overflow:hidden}
#davv-addon .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#2ee6ff,#7dffb2);box-shadow:0 0 8px #2ee6ff;transition:width .2s}
#davv-addon .chips{margin:9px 0;border-block:1px solid #2ee6ff33;padding:6px 0;text-align:center}
#davv-addon .chips b{display:block;font-size:15px}
#davv-combo{color:#ffd34d}
#davv-mission{margin-top:2px;line-height:1.4}
#davv-timer{color:#ffd34d;white-space:nowrap}
#davv-fill{background:linear-gradient(90deg,#ffb02e,#ffe36b)!important}
#davv-toast{margin-top:10px;font-size:17px;text-align:center;text-shadow:0 0 10px #000,0 0 8px #2ee6ff;opacity:0;transition:opacity .3s}
#davv-addon button{pointer-events:auto;background:#2ee6ff14;border:1px solid #2ee6ff55;color:#e8fbff;font:inherit;font-size:9px;letter-spacing:.1em;margin-top:9px;padding:4px 8px;cursor:pointer;flex:1}
</style><div class="box">
<div class="row"><div id="davv-lv">1</div><div style="flex:1"><div id="davv-rank"></div><div class="bar"><i id="davv-xpbar"></i></div><small id="davv-xp"></small></div></div>
<div class="row" style="margin-top:8px"><div><small>SCORE</small><div id="davv-score">000000</div></div><div style="text-align:right"><small>BEST</small><div id="davv-best">0</div></div></div>
<div class="row chips"><div style="flex:1"><small>COMBO</small><b id="davv-combo">x1</b></div><div style="flex:1"><small>STREAK</small><b id="davv-streak">0d</b></div><div style="flex:1"><small>BADGES</small><b id="davv-badges">0</b></div></div>
<div class="row"><small>MISSION</small><span id="davv-timer"></span></div><div id="davv-mission"></div><div class="bar"><i id="davv-fill"></i></div>
<div class="row"><button id="davv-mute">SOUND [N]</button><button id="davv-music">MUSIC [J]</button></div></div><div id="davv-toast"></div>`;
  document.body.appendChild(ui);
  const $ = id => document.getElementById(id);

  let toastTimer;
  function toast(msg) {
    $('davv-toast').textContent = msg;
    $('davv-toast').style.opacity = 1;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($('davv-toast').style.opacity = 0), 2500);
  }
  function toggleMute() {
    save.muted = !save.muted; persist(); initAudio();
    if (master) master.gain.value = save.muted ? 0 : 0.6;
    toast(save.muted ? 'Sound off' : 'Sound on');
  }
  function toggleMusic() { save.music = !save.music; persist(); initAudio(); toast(save.music ? 'Music on' : 'Music off'); }
  for (const [id, fn] of [['davv-mute', toggleMute], ['davv-music', toggleMusic]]) {
    $(id).addEventListener('click', e => { e.stopPropagation(); e.currentTarget.blur(); fn(); });
  }

  // ---------- reading the game's HUD ----------
  const read = id => { const el = document.getElementById(id); return el ? parseFloat(el.textContent) : null; };
  let shownScore = 0;

  // ---------- game layer ----------
  const RANKS = ['Fresher', 'Cycle Rookie', 'Campus Rider', 'Senior', 'Topper', 'Takshashila Legend'];
  const level = () => Math.floor(Math.sqrt(save.xp / 100)) + 1;
  let score = 0, combo = 1, dist = 0, coinAt = 25, bells = 0, hold = 0, lastPlaces = null;
  let mission = null, gap = 3;

  function award(points) {
    const before = level();
    score += points; save.xp += points; save.best = Math.max(save.best, score); persist();
    if (level() > before) { toast('LEVEL ' + level() + '!'); sfx.win(); }
  }
  function badge(name) {
    if (save.badges.includes(name)) return;
    save.badges.push(name); persist(); toast('Badge unlocked: ' + name); sfx.discover();
  }
  function markDay() {
    const day = d => d.toLocaleDateString('en-CA');
    const today = day(new Date()), y = new Date(); y.setDate(y.getDate() - 1);
    if (save.lastDay === today) return;
    save.streak = save.lastDay === day(y) ? save.streak + 1 : 1;
    save.lastDay = today; persist();
    toast('Day ' + save.streak + ' streak!');
  }

  function newMission() {
    const hard = Math.min(level() - 1, 8);
    const list = [
      () => { const m = 80 + hard * 20; return { text: `Ride ${m} m`, goal: m, time: 45 + hard * 3, kind: 'dist' }; },
      () => { const v = 8 + hard, s = 5 + Math.floor(hard / 2); return { text: `Stay above ${v} km/h for ${s}s`, goal: s, time: 35, kind: 'speed', v }; },
      () => { const n = 3 + Math.floor(hard / 3); return { text: `Ring the bell ${n} times while riding (B)`, goal: n, time: 20, kind: 'bell' }; }
    ];
    list.push(() => ({ text: 'Discover a new place', goal: 1, time: 120, kind: 'place' }));
    const m = list[Math.floor(Math.random() * list.length)]();
    m.left = m.time; m.done = 0;
    m.golden = Math.random() < 0.15; // surprise triple reward
    if (m.golden) { toast('GOLDEN MISSION x3'); sfx.discover(); }
    return m;
  }

  addEventListener('davv:boost', () => { tone(220, 0.5, 'sawtooth', 0.12, 0, 1400); tone(660, 0.3, 'triangle', 0.15, 0.1, 1320); });
  addEventListener('davv:award', e => award(e.detail));
  addEventListener('keydown', e => {
    if (e.target.matches?.('input, select')) return;
    initAudio();
    if (e.repeat) return;
    if (e.code === 'KeyN') toggleMute();
    if (e.code === 'KeyJ') toggleMusic();
    if (e.code === 'KeyB') {
      sfx.bell();
      if (speed > 1) { bells++; if (mission && mission.kind === 'bell') mission.done++; if (bells === 25) badge('Ghanti Master'); }
    }
    if ((e.code === 'Space' || e.code === 'KeyS' || e.code === 'ArrowDown') && speed > 4) sfx.brake();
  }, true);
  addEventListener('pointerdown', initAudio, true);

  let speed = 0, last = performance.now(), pedalT = 0, lastSec = 0;
  setInterval(() => {
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.5); last = now;

    speed = Math.abs(read('speed') || 0);

    const paused = document.hidden || !!document.querySelector('#mapOverlay.open');

    if (windGain) windGain.gain.value = paused ? 0 : Math.min(speed / 60, 0.35);

    const places = read('found');
    if (places !== null) {
      if (lastPlaces !== null && places > lastPlaces) {
        sfx.discover(); award(100 * combo); toast('New place found! +' + 100 * combo);
        if (mission && mission.kind === 'place') mission.done++;
        if (places >= 5) badge('Campus Scout');
      }
      lastPlaces = places;
    }

    if (!paused && speed > 1) {
      markDay();
      pedalT -= dt;
      if (pedalT <= 0) { sfx.pedal(); pedalT = Math.max(0.16, 4 / speed); }
      dist += speed / 3.6 * dt;
      if (dist >= coinAt) { coinAt += 25; sfx.coin(); award(5 * combo); }
      if (dist >= 1000) badge('1 km Club');
      if (!mission) { gap -= dt; if (gap <= 0) mission = newMission(); }
    }

    if (mission && !paused) {
      mission.left -= dt;
      if (mission.kind === 'dist') mission.done += speed / 3.6 * dt;
      if (mission.kind === 'speed') { hold = speed >= mission.v ? hold + dt : 0; mission.done = hold; }
      const sec = Math.ceil(mission.left);
      if (sec <= 5 && sec > 0 && sec !== lastSec) { sfx.tick(); lastSec = sec; }
      if (mission.done >= mission.goal) {
        const pts = 50 * combo * (mission.golden ? 3 : 1);
        sfx.win(); award(pts); toast('Mission complete! +' + pts);
        combo = Math.min(combo + 1, 5); if (combo === 5) badge('Unstoppable');
        mission = null; gap = 2; hold = 0;
      } else if (mission.left <= 0) {
        sfx.fail(); toast('Time up! Combo reset'); combo = 1; mission = null; gap = 3; hold = 0;
      }
    }

    const lv = level(), floor = 100 * (lv - 1) ** 2, next = 100 * lv ** 2;
    shownScore += Math.ceil((score - shownScore) * 0.3);          // digits roll up
    $('davv-lv').textContent = lv;
    $('davv-rank').textContent = RANKS[Math.min(lv - 1, RANKS.length - 1)];
    $('davv-xpbar').style.width = (save.xp - floor) / (next - floor) * 100 + '%';
    $('davv-xp').textContent = `${save.xp} / ${next} XP`;
    $('davv-score').textContent = String(shownScore).padStart(6, '0');
    $('davv-best').textContent = save.best;
    $('davv-combo').textContent = 'x' + combo;
    $('davv-streak').textContent = save.streak + 'd';
    $('davv-badges').textContent = save.badges.length;
    $('davv-timer').textContent = mission ? Math.ceil(mission.left) + 's' : '';
    $('davv-mission').textContent = mission ? `${mission.golden ? '★ ' : ''}${mission.text}` : 'Start pedalling for your next mission';
    $('davv-fill').style.width = mission ? Math.min(100, mission.done / mission.goal * 100) + '%' : '0';
  }, 100);
})();
