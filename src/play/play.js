// The game modes: races with a ghost, treasure hunt, rooms, tag, leaderboard, garage.
import './play.css';
import { places } from '../data/places.js';
import { courses, clues } from './courses.js';
import { save, persist, xp, award, cleanName } from './store.js';
import { joinRoom, myId, online, submitTime, topTimes } from './net.js';
import { makeRider, paint, CYCLES, HELMETS } from './riders.js';
import { touchControls } from './touch.js';
import { boostRings } from './boost.js';

const byId = Object.fromEntries(places.map(p => [p.id, p]));
const clock = ms => `${Math.floor(ms / 60000)}:${(ms / 1000 % 60).toFixed(2).padStart(5, '0')}`;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const button = (text, onclick, extra = {}) => el('button', { type: 'button', textContent: text, onclick: e => { e.currentTarget.blur(); onclick(); }, ...extra });
const finite = (...v) => v.every(Number.isFinite);

export function startPlay(game) {
  const shell = document.querySelector('.game-shell');
  const banner = el('div', { className: 'play-banner' });
  const panel = el('aside', { className: 'play-panel' });
  const open = button('🏁 PLAY', () => toggle(), { className: 'icon-button play-open', title: 'Game modes (P)' });
  document.querySelector('.top-actions').prepend(open);
  shell.append(banner, panel);
  touchControls(game);
  const rings = boostRings(game);

  let flash = '', flashUntil = 0;
  const say = (text, seconds = 3) => { flash = text; flashUntil = performance.now() + seconds * 1000; };
  const me = () => game.rider.position;
  const near = (place) => Math.hypot(me().x - place.x, me().z - place.z) < place.r;
  const beginRide = () => document.querySelector('#intro:not(.hidden) #startButton')?.click();
  const dress = () => { paint(game.rider, save.cycle, save.helmet); paint(game.cockpit, save.cycle, save.helmet); };
  dress();

  // ---------- races and ghost ----------
  let race = null, ghost = null;
  function endRace() {
    race = null; game.frozen = false; game.setWaypoint(null);
    if (ghost) { game.scene.remove(ghost); ghost = null; }
  }
  function startRace(course, together = false) {
    endRace(); beginRide(); hunting = false;
    const first = byId[course.stops[0]], lane = together ? (people.indexOf(myId) % 4) - 1.5 : 0;
    me().set(course.start.x + lane * 0.9, 0, course.start.z);
    game.heading = Math.atan2(first.x - course.start.x, first.z - course.start.z); game.speed = 0; game.boostTime = 0; game.frozen = true;
    race = { course, together, go: performance.now() + 3500, step: 0, track: [], sampled: 0, last: me().clone() };
    game.setWaypoint(first);
    const best = save.ghosts[course.id];
    if (best) ghost = makeRider(game, { name: `Your best ${clock(best.ms)}`, ghost: true });
    panel.classList.remove('open');
  }
  function raceTick(now) {
    if (!race) return;
    const t = now - race.go;
    if (t < 0) { if (ghost) ghost.visible = false; return `Get ready… ${Math.ceil(t / -1000)}`; }
    game.frozen = false;
    if (me().distanceTo(race.last) > 25) { endRace(); return say('Race cancelled'); }   // respawned
    race.last.copy(me());
    if (t - race.sampled >= 200) { race.sampled = t; race.track.push([+me().x.toFixed(1), +me().z.toFixed(1), +game.heading.toFixed(2)]); }
    const best = save.ghosts[race.course.id];
    if (ghost && best) {
      const f = best.track[Math.min(best.track.length - 1, Math.floor(t / 200))];
      if (f) { ghost.visible = true; ghost.position.set(f[0], 0, f[1]); ghost.children[0].rotation.y = f[2]; }
    }
    const target = byId[race.course.stops[race.step]];
    if (near(target)) {
      race.step++;
      if (race.step === race.course.stops.length) return finish(t);
      game.setWaypoint(byId[race.course.stops[race.step]]);
    }
    return `⏱ ${clock(t)} · next: ${byId[race.course.stops[race.step]].name} (${race.step + 1}/${race.course.stops.length})`;
  }
  function finish(ms) {
    const { course, track, together } = race, old = save.ghosts[course.id], record = !old || ms < old.ms;
    if (record) { save.ghosts[course.id] = { ms, track }; persist(); }
    endRace(); award(record ? 150 : 50); submitTime(course.id, ms);
    if (together) room?.send('finish', { name: save.name, ms });
    say(`${record ? 'NEW BEST! ' : 'Finished '}${clock(ms)}`, 6);
  }

  // ---------- daily treasure hunt ----------
  let hunting = false;
  const today = () => new Date().toLocaleDateString('en-CA');
  function huntList() {                                   // same five clues for everyone each day
    let seed = [...today()].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 2147483647, 7);
    const pool = [...clues], out = [];
    while (out.length < 5) { seed = seed * 16807 % 2147483647; out.push(pool.splice(seed % pool.length, 1)[0]); }
    return out;
  }
  function startHunt() {
    endRace(); beginRide();
    if (save.huntDay !== today()) { save.huntDay = today(); save.huntStep = 0; persist(); }
    if (save.huntStep >= 5) return say('Today’s hunt is done. New clues tomorrow!');
    hunting = true; panel.classList.remove('open');
  }
  function huntTick() {
    if (!hunting) return;
    const list = huntList(), [id, clue] = list[save.huntStep];
    if (near(byId[id])) {
      save.huntStep++; persist(); award(120);
      say(`Found it: ${byId[id].name}!`, 4);
      if (save.huntStep >= 5) { hunting = false; award(400); say('TREASURE HUNT COMPLETE! +400', 6); }
      return;
    }
    return `🔍 Clue ${save.huntStep + 1}/5: ${clue}`;
  }

  // ---------- rooms, live riders, tag ----------
  let room = null, code = '', status = '', people = [myId], tag = null, sent = 0, lastSent = '';
  const others = new Map();
  const isHost = () => people.slice().sort()[0] === myId;
  const nameOf = id => id === myId ? save.name : others.get(id)?.userData.name || 'A rider';
  const mine = () => ({ id: myId, name: save.name, cycle: save.cycle, helmet: save.helmet, x: +me().x.toFixed(1), z: +me().z.toFixed(1), h: +game.heading.toFixed(2) });
  function drop(id) { const r = others.get(id); if (r) { game.scene.remove(r); others.delete(id); } }
  function onEvent(event, d) {
    if (!d) return;
    if (event === 'pos') {
      if (typeof d.id !== 'string' || !finite(d.x, d.z, d.h) || (!others.has(d.id) && others.size >= 7)) return;
      let r = others.get(d.id);
      const look = `${cleanName(d.name)}|${d.cycle}|${d.helmet}`;
      if (!r || r.userData.look !== look) {
        drop(d.id);
        r = makeRider(game, { name: cleanName(d.name), cycle: d.cycle | 0, helmet: d.helmet | 0 });
        r.position.set(d.x, 0, d.z); r.userData.look = look; others.set(d.id, r);
      }
      Object.assign(r.userData, { x: d.x, z: d.z, h: d.h, seen: performance.now() });
    }
    if (event === 'bell') { say(`🔔 ${cleanName(d.name)} rang the bell`, 2); }
    if (event === 'race') { const c = courses.find(v => v.id === d.course); if (c) { tag = null; startRace(c, true); } }
    if (event === 'finish' && finite(d.ms)) say(`🏁 ${cleanName(d.name)} finished in ${clock(d.ms)}`, 5);
    if (event === 'tag' && typeof d.it === 'string' && finite(d.left)) {
      const changed = tag?.it !== d.it;
      if (!tag) { endRace(); hunting = false; }              // tag replaces other modes
      tag = { it: d.it, until: performance.now() + d.left, safe: performance.now() + 3000 };
      if (changed) say(d.it === myId ? 'You are IT! Catch someone!' : `${nameOf(d.it)} is IT. Run!`);
    }
  }
  function onPeople(ids) {
    if (ids.slice().sort().join() === people.slice().sort().join()) return;   // nothing changed
    const joined = ids.length > people.length;
    people = ids;
    others.forEach((_, id) => ids.includes(id) || drop(id));
    if (joined) lastSent = '';                             // show newcomers where we are
    render();
  }
  function join(value) {
    leave();
    code = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || Math.random().toString(36).slice(2, 6).toUpperCase();
    room = joinRoom(code, onEvent, onPeople, s => { status = s; render(); });
    beginRide(); render();
  }
  function leave() { room?.leave(); room = null; tag = null; people = [myId]; [...others.keys()].forEach(drop); render(); }
  function sendTag(it, left) { const d = { it, left }; room.send('tag', d); onEvent('tag', d); }
  function startTag() {
    if (people.length < 2) return say('Tag needs at least two riders');
    endRace(); hunting = false; panel.classList.remove('open');
    sendTag(people[Math.floor(Math.random() * people.length)], 120000);
  }
  function roomTick(now, dt) {
    if (!room) return;
    const state = mine(), text = JSON.stringify(state);
    // About 4 updates a second while moving, one every 3 s while still, none when alone.
    if (people.length > 1 && now - sent > (text === lastSent ? 3000 : 250)) { room.send('pos', state); sent = now; lastSent = text; }
    others.forEach((r, id) => {
      const u = r.userData, k = Math.min(1, dt * 8);
      if (now - u.seen > 12000) return drop(id);
      r.position.x += (u.x - r.position.x) * k; r.position.z += (u.z - r.position.z) * k;
      const body = r.children[0];
      body.rotation.y += Math.atan2(Math.sin(u.h - body.rotation.y), Math.cos(u.h - body.rotation.y)) * k;
      u.mark.visible = tag?.it === id;
    });
    if (!tag) return;
    const left = tag.until - now;
    if (left <= 0) { say(tag.it === myId ? 'Time! You were left as IT' : 'Time! You escaped. +100', 5); if (tag.it !== myId) award(100); tag = null; return; }
    if (!people.includes(tag.it)) { if (isHost()) sendTag(myId, left); return; }
    if (tag.it === myId && now > tag.safe) {
      for (const [id, r] of others) if (Math.hypot(r.position.x - me().x, r.position.z - me().z) < 2.6) { award(60); sendTag(id, left); break; }
    }
    return `${tag.it === myId ? '🔴 YOU are IT' : `${nameOf(tag.it)} is IT`} · ${Math.ceil(left / 1000)}s`;
  }
  addEventListener('keydown', e => {
    if (e.target.matches?.('input, select')) return;
    if (e.code === 'KeyP') toggle();
    if (e.code === 'KeyB' && !e.repeat) room?.send('bell', { name: save.name });
  });
  addEventListener('pagehide', () => room?.leave());

  // ---------- panel ----------
  let tab = 'race', boardCourse = courses[0].id, period = 'day';
  function toggle() { panel.classList.toggle('open'); render(); }
  function render() {
    if (!panel.classList.contains('open')) return;
    if (panel.contains(document.activeElement) && document.activeElement.matches('input')) return;
    const body = el('div', { className: 'play-body' });
    const tabs = el('nav', {}, ...[['race', 'Race'], ['hunt', 'Hunt'], ['room', 'Friends'], ['board', 'Ranks'], ['garage', 'Garage']]
      .map(([id, label]) => button(label, () => { tab = id; render(); }, { className: tab === id ? 'on' : '' })));
    const note = text => el('p', { textContent: text });
    if (tab === 'race') {
      courses.forEach(c => body.append(el('div', { className: 'card' }, el('b', { textContent: c.name }),
        note(`${c.stops.map(s => byId[s].name).join(' → ')}${save.ghosts[c.id] ? ` · best ${clock(save.ghosts[c.id].ms)}` : ''}`),
        button('Ride solo', () => startRace(c)),
        ...(room ? [button('Race the room', () => { tag = null; room.send('race', { course: c.id }); startRace(c, true); })] : []))));
      body.append(note('Your best run returns as a see-through ghost. Beat it!'));
      if (race) body.append(button('Quit race', () => { endRace(); render(); }));
    }
    if (tab === 'hunt') {
      const done = save.huntDay === today() ? save.huntStep : 0;
      body.append(note('Five clues a day. Ride to the place each clue describes.'), note(`Today: ${done}/5 found`),
        done < 5 ? button(hunting ? 'Stop hunting' : 'Start today’s hunt', () => { if (hunting) { hunting = false; render(); } else startHunt(); }) : note('All found. Come back tomorrow!'));
    }
    if (tab === 'room') {
      const nameBox = el('input', { value: save.name, maxLength: 16, onchange: e => { save.name = cleanName(e.target.value); persist(); lastSent = ''; } });
      body.append(el('label', { textContent: 'Your name (others can see it)' }), nameBox);
      if (!room) {
        const codeBox = el('input', { placeholder: 'Room code', maxLength: 6 });
        body.append(codeBox, button('Join room', () => codeBox.value && join(codeBox.value)), button('Create new room', () => join('')));
      } else {
        body.append(el('div', { className: 'code', textContent: code }), note(`${status} · ${people.length} rider(s). Share the code with friends.`),
          button('Start tag (2 min)', startTag), button('Leave room', leave));
      }
      if (!online) body.append(note('Online play is off until the Supabase keys are added (see README).'));
    }
    if (tab === 'board') {
      const course = el('select', { onchange: e => { boardCourse = e.target.value; render(); } }, ...courses.map(c => el('option', { value: c.id, textContent: c.name })));
      course.value = boardCourse;
      const list = el('ol', {}, el('li', { textContent: 'Loading…' }));
      body.append(course, button('Today', () => { period = 'day'; render(); }, { className: period === 'day' ? 'on' : '' }),
        button('This week', () => { period = 'week'; render(); }, { className: period === 'week' ? 'on' : '' }), list,
        ...(online ? [] : [note('Showing times from this device only.')]));
      topTimes(boardCourse, period).then(rows => list.replaceChildren(...(rows.length
        ? rows.map(([name, ms]) => el('li', { textContent: `${cleanName(name)} · ${clock(ms)}` }))
        : [el('li', { textContent: 'No times yet. Set the first!' })])))
        .catch(() => list.replaceChildren(el('li', { textContent: 'Could not load the leaderboard.' })));
    }
    if (tab === 'garage') {
      body.append(note(`Your XP: ${xp()}. Ride, race and hunt to unlock more.`));
      [['Cycle', CYCLES, 'cycle'], ['Helmet', HELMETS, 'helmet']].forEach(([title, items, key]) => {
        body.append(el('b', { textContent: title }), el('div', { className: 'swatches' }, ...items.map(([name, colour, need], i) => {
          const locked = xp() < need;
          const b = button(locked ? `🔒 ${need} XP` : name, () => { save[key] = i; persist(); dress(); lastSent = ''; render(); },
            { disabled: locked, title: name, className: save[key] === i ? 'on' : '' });
          b.style.borderBottomColor = colour; return b;
        })));
      });
    }
    panel.replaceChildren(el('header', {}, el('b', { textContent: 'PLAY' }), button('×', toggle)), tabs, body);
  }

  let last = performance.now();
  (function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const lines = [roomTick(now, dt), raceTick(now), huntTick(), rings(now)].filter(Boolean);
    if (now < flashUntil) lines.unshift(flash);
    const text = lines.join('\n');
    if (banner.textContent !== text) banner.textContent = text;
  })(last);
}
