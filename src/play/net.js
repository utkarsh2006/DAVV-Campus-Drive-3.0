// Online play and leaderboard. With Supabase keys it works across the internet.
// Without them, rooms connect tabs of the same browser (for testing) and times stay local.
import { createClient } from '@supabase/supabase-js';
import { save, persist } from './store.js';

const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const db = url && key ? createClient(url, key) : null;
export const online = !!db;
export const myId = Math.random().toString(36).slice(2, 10);

// onEvent(event, data) receives messages; onPeople(ids) receives who is in the room.
export function joinRoom(code, onEvent, onPeople, onStatus) {
  if (db) {
    const channel = db.channel(`davv-${code}`, { config: { presence: { key: myId } } });
    channel.on('broadcast', { event: 'm' }, ({ payload }) => onEvent(payload.e, payload.d))
      .on('presence', { event: 'sync' }, () => onPeople(Object.keys(channel.presenceState())))
      .subscribe(status => {
        if (status === 'SUBSCRIBED') { channel.track({ id: myId }); onStatus('Connected'); }
        else if (status !== 'CLOSED') onStatus('Connection problem, retrying…');
      });
    return {
      send: (e, d) => channel.send({ type: 'broadcast', event: 'm', payload: { e, d } }),
      leave: () => db.removeChannel(channel)
    };
  }
  const bus = new BroadcastChannel(`davv-${code}`), seen = new Map();
  const post = (e, d) => bus.postMessage({ e, d, from: myId });
  const people = () => onPeople([myId, ...seen.keys()]);
  bus.onmessage = ({ data }) => {
    if (data.e === '_bye') seen.delete(data.from);
    else { const fresh = !seen.has(data.from); seen.set(data.from, Date.now()); if (fresh) { post('_hi'); people(); } }
    if (data.e === '_bye') people(); else if (data.e !== '_hi') onEvent(data.e, data.d);
  };
  const beat = setInterval(() => {
    post('_hi');
    seen.forEach((t, id) => Date.now() - t > 5000 && seen.delete(id));
    people();
  }, 1500);
  post('_hi'); people(); onStatus('Test mode: tabs in this browser only');
  addEventListener('pagehide', () => post('_bye'));
  return { send: post, leave: () => { post('_bye'); clearInterval(beat); bus.close(); } };
}

const since = period => {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (period === 'week') d.setDate(d.getDate() - 6);
  return d.toISOString();
};
export async function submitTime(course, ms) {
  const row = { name: save.name, course, ms: Math.round(ms), created_at: new Date().toISOString() };
  save.times = [...save.times, row].slice(-60); persist();
  if (db) {
    const { error } = await db.from('scores').insert({ name: row.name, course, ms: row.ms });
    if (error) console.warn('Score not sent:', error.message);
  }
}
export async function topTimes(course, period) {
  let rows = save.times.filter(r => r.course === course && r.created_at >= since(period));
  if (db) {
    const { data, error } = await db.from('scores').select('name, ms').eq('course', course)
      .gte('created_at', since(period)).order('ms').limit(100);
    if (error) throw error;
    rows = data;
  }
  const best = new Map();                                  // one line per rider
  [...rows].sort((a, b) => a.ms - b.ms).forEach(r => best.has(r.name) || best.set(r.name, r.ms));
  return [...best].slice(0, 10);
}
