import { toWorld, buildings, roads, grounds, boundaryWall } from './data/campusMap.js';

const VIEW = { x: 0, y: 170, w: 1800, h: 1100 };
export function mapPercent(x, z) {
  const o = toWorld(0, 0), u = toWorld(1, 1);
  const px = (x - o.x) / (u.x - o.x), py = (z - o.z) / (u.z - o.z);
  return { left: `${(px - VIEW.x) / VIEW.w * 100}%`, top: `${(py - VIEW.y) / VIEW.h * 100}%` };
}

const rect = (p, fill) => `<rect x="${p.cx - p.w / 2}" y="${p.cy - p.d / 2}" width="${p.w}" height="${p.d}" fill="${fill}" transform="rotate(${p.a} ${p.cx} ${p.cy})"/>`;
const line = (pts, color, width) => `<polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"/>`;

export function mapSvg() {
  const g = grounds, green = '#9fd08a';
  return `<svg viewBox="${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}" aria-hidden="true">
    ${roads.map(r => line(r.pts, '#b9b9b4', r.w)).join('')}
    ${line(boundaryWall, '#5b3fb0', 8)}
    <polygon points="${g.garden.poly.join(' ')}" fill="${green}"/><polygon points="${g.botanical.poly.join(' ')}" fill="${green}"/>
    <circle cx="${g.cricket.cx}" cy="${g.cricket.cy}" r="${g.cricket.r}" fill="${green}"/>
    ${rect(g.football, green)}${rect(g.hockey, green)}${rect(g.basketball, '#d5573c')}${g.tennis.map(t => rect(t, '#3fb6c4')).join('')}
    <ellipse cx="${g.track.cx}" cy="${g.track.cy}" rx="${g.track.w / 2 - 10}" ry="${g.track.d / 2 - 10}" fill="none" stroke="#a5492f" stroke-width="20" transform="rotate(${g.track.a} ${g.track.cx} ${g.track.cy})"/>
    ${buildings.map(b => b.parts.map(p => rect(p, b.color === '#e7e4da' ? '#b9b2c8' : b.color)).join('')).join('')}
  </svg>`;
}
