import { S, toWorld, buildings, grounds } from './campusMap.js';

const place = (id, name, type, px, py, r) => ({ id, name, type, ...toWorld(px, py), r: r * S + 9, description: `${type} · Takshashila Campus` });

const fromBuildings = buildings.map(b => {
  const xs = b.parts.flatMap(p => [p.cx - p.w / 2, p.cx + p.w / 2]);
  const ys = b.parts.flatMap(p => [p.cy - p.d / 2, p.cy + p.d / 2]);
  const x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
  return place(b.id, b.name, b.type, (x1 + x2) / 2, (y1 + y2) / 2, Math.min(x2 - x1, y2 - y1) / 2);
});

export const places = [
  place('gate', 'Main Gate', 'Landmark', 500, 1165, 10),
  ...fromBuildings,
  place('garden', grounds.garden.name, 'Hangout', 513, 1014, 62),
  place('botanical', grounds.botanical.name, 'Landmark', 1090, 400, 60),
  place('cricket', grounds.cricket.name, 'Recreation', 1072, 795, 75),
  place('football', grounds.football.name, 'Recreation', 1061, 995, 48),
  place('hockey', grounds.hockey.name, 'Recreation', 1410, 460, 36),
  place('track', grounds.track.name, 'Recreation', 1255, 595, 50),
  place('courts', 'Basketball and Tennis Courts', 'Recreation', 1495, 405, 30)
];
