// What the player keeps between visits (saved in this browser only).
const KEY = 'davvPlay.v1';
const read = key => { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } };
export const save = Object.assign({ name: `Rider${Math.floor(100 + Math.random() * 900)}`, cycle: 0, helmet: 0, ghosts: {}, times: [], huntDay: '', huntStep: 0 }, read(KEY));
// Boost rings made races faster, so times set before them no longer count.
if (save.rules !== 2) Object.assign(save, { rules: 2, ghosts: {}, times: [] });
export const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
export const xp = () => read('davvAddon.v1').xp || 0;
export const award = points => dispatchEvent(new CustomEvent('davv:award', { detail: points }));
export const cleanName = value => String(value ?? '').replace(/[^\p{L}\p{M}\p{N} _.-]/gu, '').trim().slice(0, 16) || 'Rider';
