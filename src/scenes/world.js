import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildGate, GATE } from './gate.js';
import { signs } from '../data/signs.js';
import { wing, entrance } from './college.js';
import { cloudySky, meadow, grassMask } from './nature.js';
import treeUrl from '../assets/tree.webp';
import bushUrl from '../assets/bush.webp';
import { S, toWorld, buildings, roads, grounds, boundaryWall, frontWall, playArea } from '../data/campusMap.js';
import { places } from '../data/places.js';

let mainGate, gateAt;
const solids = [];               // rotated rectangles the rider cannot enter
const FLOOR = 3.4;
const isCollege = b => b.type === 'Academic' || b.type === 'Study';
const TREE_ASPECT = 0.884, TREE_TRUNK = 0.529;   // shape of src/assets/tree.webp
const rad = d => d * Math.PI / 180;
const wp = ([px, py]) => toWorld(px, py);
const area = playArea.map(wp);

const inRect = (x, z, s, pad) => {
  const dx = x - s.x, dz = z - s.z, c = Math.cos(s.a), n = Math.sin(s.a);
  return Math.abs(dx * c + dz * n) < s.w / 2 + pad && Math.abs(-dx * n + dz * c) < s.d / 2 + pad;
};
const inPoly = (x, z, poly) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
};
export const blocked = (x, z) => !inPoly(x, z, area) ||
  (mainGate?.isShut() && Math.abs(x - gateAt.x) < GATE.half && Math.abs(z - gateAt.z) < 0.6) || solids.some(s => inRect(x, z, s, 0.6));

// deterministic random so the campus looks the same on every visit
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const speckle = (base, dots, n) => (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { g.fillStyle = dots[i % dots.length]; g.fillRect(rnd() * w, rnd() * h, 2, 2 + rnd() * 3); }
};
const cache = new Map();
const flat = color => {
  if (!cache.has(color)) cache.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
  return cache.get(color);
};

export function buildWorld(scene) {
  solids.length = 0; seed = 7;
  const labels = [];
  const add = (geo, material, x, y, z, ry = 0, shadow = true, parent = scene) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = shadow; m.receiveShadow = true;
    parent.add(m); return m;
  };
  const box = (w, h, d, color, x, y, z, ry = 0, parent = scene) =>
    add(new THREE.BoxGeometry(w, h, d), flat(color), x, y, z, ry, true, parent);

  // ---------- sky and light ----------
  scene.background = cloudySky();
  scene.fog = new THREE.Fog('#c3d0d4', 70, 520);
  scene.add(new THREE.HemisphereLight('#e4eeff', '#566b3a', 1.8));
  const sun = new THREE.DirectionalLight('#fff1d6', 2.0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005;
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 260 });
  scene.add(sun, sun.target);

  // ---------- ground ----------
  const soil = canvasTex(256, 256, speckle('#54702f', ['#486229', '#628038', '#6f8a40', '#3f5825'], 3200), [120, 120]);
  add(new THREE.PlaneGeometry(1800, 1800), new THREE.MeshStandardMaterial({ map: soil, roughness: 1 }), 0, 0, 0, 0, false).rotation.x = -Math.PI / 2;

  // ---------- roads ----------
  // Each road is one flat ribbon with mitred bends. Texture coordinates come from
  // world position, so the surface never stretches and junctions join without seams.
  const tile = 12;                                   // world units per texture repeat
  const grain = (base, dots, n) => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { g.fillStyle = dots[i % dots.length]; g.fillRect(rnd() * w, rnd() * h, 1.5, 1.5); }
  }, [1, 1]);
  const paved = map => new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
  const asphalt = paved(grain('#4b4e52', ['#44474b', '#54575b', '#5d5f62'], 9000));
  const kerb = paved(grain('#b7ae9c', ['#aaa18f', '#c3bbaa'], 5000));
  const paint = color => new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const white = paint('#ecebe4'), yellow = paint('#e8b93c');

  const mesh = (pos, material) => {
    for (let i = 0; i < pos.length; i += 9) {          // make every triangle face up
      if ((pos[i + 5] - pos[i + 2]) * (pos[i + 6] - pos[i]) - (pos[i + 3] - pos[i]) * (pos[i + 8] - pos[i + 2]) < 0) {
        for (let k = 0; k < 3; k++) [pos[i + 3 + k], pos[i + 6 + k]] = [pos[i + 6 + k], pos[i + 3 + k]];
      }
    }
    const geo = new THREE.BufferGeometry(), uv = [], normal = [];
    for (let i = 0; i < pos.length; i += 3) { uv.push(pos[i] / tile, pos[i + 2] / tile); normal.push(0, 1, 0); }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    add(geo, material, 0, 0, 0, 0, false);
  };
  const quad = (out, a, b, c, d, y) => [a, b, c, b, d, c].forEach(v => out.push(v.x, y, v.z));
  const ribbon = (pts, width, y, material) => {
    const unit = (p, q) => { const l = Math.hypot(q.x - p.x, q.z - p.z); return { x: (q.x - p.x) / l, z: (q.z - p.z) / l }; };
    const sides = pts.map((p, i) => {
      const d1 = i > 0 ? unit(pts[i - 1], p) : unit(p, pts[i + 1]);
      const d2 = i < pts.length - 1 ? unit(p, pts[i + 1]) : d1;
      const n = { x: -(d1.z + d2.z), z: d1.x + d2.x }, l = Math.hypot(n.x, n.z) || 1;
      n.x /= l; n.z /= l;
      const k = width / 2 / Math.max(0.5, -n.x * d1.z + n.z * d1.x);   // mitre length
      return [{ x: p.x + n.x * k, z: p.z + n.z * k }, { x: p.x - n.x * k, z: p.z - n.z * k }];
    });
    const out = [];
    for (let i = 0; i < sides.length - 1; i++) quad(out, sides[i][0], sides[i][1], sides[i + 1][0], sides[i + 1][1], y);
    mesh(out, material);
    [pts[0], pts[pts.length - 1]].forEach(p => {       // rounded ends
      const fan = [];
      for (let i = 0; i < 24; i++) {
        const t = i / 24 * Math.PI * 2, u = (i + 1) / 24 * Math.PI * 2, r = width / 2;
        fan.push(p.x, y, p.z, p.x + Math.cos(t) * r, y, p.z + Math.sin(t) * r, p.x + Math.cos(u) * r, y, p.z + Math.sin(u) * r);
      }
      mesh(fan, material);
    });
  };

  const segments = [];
  roads.forEach((r, road) => {
    const pts = r.pts.map(wp), w = r.w * S;
    ribbon(pts, w + 1.6, 0.03, kerb);                  // concrete shoulder
    ribbon(pts, w, 0.06, asphalt);
    pts.slice(1).forEach((q, i) => {
      const p = pts[i], len = Math.hypot(q.x - p.x, q.z - p.z);
      segments.push({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, w, d: len, a: -Math.atan2(q.x - p.x, q.z - p.z),
        p, q, road, main: !r.outer && r.w > 11 });
    });
  });
  // Markings and the planted divider stop wherever another road crosses.
  const edges = [], centre = [];
  segments.forEach(s => {
    const dx = (s.q.x - s.p.x) / s.d, dz = (s.q.z - s.p.z) / s.d, median = roads[s.road].median;
    const at = (t, off) => ({ x: s.p.x + dx * t - dz * off, z: s.p.z + dz * t + dx * off });
    const free = v => !segments.some(o => o.road !== s.road && inRect(v.x, v.z, o, 0.6));
    const strip = (out, from, to, off, width, y) => {
      if (to <= from || !free(at((from + to) / 2, off))) return;
      quad(out, at(from, off - width / 2), at(from, off + width / 2), at(to, off - width / 2), at(to, off + width / 2), y);
    };
    for (let t = 0; t < s.d; t += 1) [-1, 1].forEach(k => strip(edges, t, Math.min(t + 1, s.d), k * (s.w / 2 - 0.35), 0.14, 0.075));
    if (median) {
      for (let t = 1; t < s.d - 1; t += 2) {
        const v = at(t + 1, 0);
        if (free(v)) box(0.8, 0.22, Math.min(2, s.d - 1 - t), '#4e8a3a', v.x, 0.17, v.z, -s.a);
      }
    } else if (s.w >= 6) {
      for (let t = 1.5; t < s.d - 3; t += 6) strip(centre, t, t + 3, 0, 0.16, 0.075);
    }
  });
  mesh(edges, white); mesh(centre, yellow);

  // ---------- buildings ----------
  const facade = color => canvasTex(128, 128, g => {   // one window bay, one floor
    speckle(color, ['#00000012', '#ffffff18'], 260)(g, 128, 128);
    g.fillStyle = '#f4efe2'; g.fillRect(30, 34, 68, 66);
    g.fillStyle = '#2f4650'; g.fillRect(35, 39, 58, 56);
    g.fillStyle = '#8fb4c4'; g.fillRect(37, 41, 25, 22);
    g.fillStyle = '#f4efe2'; g.fillRect(62, 39, 4, 56); g.fillRect(35, 64, 58, 4);
    g.fillStyle = '#8a7a62'; g.fillRect(24, 24, 80, 9);      // chajja (sun shade)
    g.fillStyle = '#00000030'; g.fillRect(30, 33, 68, 6);
    g.fillStyle = '#c9bfa8'; g.fillRect(0, 118, 128, 10);    // floor band
  });
  const facades = new Map();
  const wallMat = color => {
    if (!facades.has(color)) facades.set(color, new THREE.MeshStandardMaterial({ map: facade(color), roughness: 0.9 }));
    return facades.get(color);
  };
  const block = (w, h, d, floors, color) => {
    const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
    const bays = [d, d, w, w, w, w];                         // face order: +x -x +y -y +z -z
    for (let i = 0; i < uv.count; i++) {
      const f = Math.floor(i / 4);
      uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(bays[f] / 3.2)), uv.getY(i) * floors);
    }
    const side = wallMat(color), top = flat('#a79c8a');
    return [geo, [side, side, top, top, side, side]];
  };

  const college = b => {
    let main = null;
    b.parts.forEach((p, i) => {
      const c = toWorld(p.cx, p.cy), w = p.w * S, d = p.d * S, h = Math.max(3, b.floors) * FLOOR + i * 0.04;
      const g = new THREE.Group(); g.position.set(c.x, 0, c.z); g.rotation.y = -rad(p.a); scene.add(g);
      wing(g, w, h, d);
      solids.push({ x: c.x, z: c.z, w, d, a: rad(p.a) });
      const score = c.z + d / 2 + w * 0.6;            // wide, south-facing wing gets the door
      if (!main || score > main.score) main = { score, g, w, h, d, c, a: rad(p.a) };
    });
    const { g, w, h, d, c, a } = main, width = Math.min(w, 11) + 0.8;
    const at = (x, z) => ({ x: c.x + x * Math.cos(a) - z * Math.sin(a), z: c.z + x * Math.sin(a) + z * Math.cos(a) });
    const roomFor = depth => [-width / 2, 0, width / 2].every(x => {
      const q = at(x, d / 2 + depth);
      return !segments.some(s => inRect(q.x, q.z, s, 0.3));
    });
    const depth = [2.6, 1.6].find(roomFor) || 0;
    entrance(g, w, h, d, b.name, depth);
    const mid = at(0, d / 2 + Math.max(depth, 1.8) / 2);
    solids.push({ x: mid.x, z: mid.z, w: width, d: Math.max(depth, 1.8), a });
  };

  buildings.forEach(b => {
    if (isCollege(b)) return college(b);
    let front = null;
    b.parts.forEach((p, i) => {
      const c = toWorld(p.cx, p.cy), w = p.w * S, d = p.d * S, ry = -rad(p.a);
      const h = b.floors * FLOOR + i * 0.04;                 // offset stops roofs flickering
      const g = new THREE.Group(); g.position.set(c.x, 0, c.z); g.rotation.y = ry; scene.add(g);
      const [geo, mats] = block(w, h, d, b.floors, b.color);
      add(geo, mats, 0, h / 2, 0, 0, true, g);
      box(w + 0.5, 0.35, d + 0.5, '#8d6f55', 0, 0.18, 0, 0, g);                  // plinth
      [[0, d / 2, w + 0.3, 0.3], [0, -d / 2, w + 0.3, 0.3], [w / 2, 0, 0.3, d], [-w / 2, 0, 0.3, d]]
        .forEach(([x, z, pw, pd]) => box(pw, 0.7, pd, '#cdbfa3', x, h + 0.35, z, 0, g));   // parapet
      if (w > 6 && d > 6) {
        add(new THREE.CylinderGeometry(0.8, 0.8, 1.4, 12), flat('#2b2b2e'), w / 4, h + 0.7, -d / 4, 0, true, g); // water tank
        box(2.4, 1.8, 2.4, '#bfb29a', -w / 4, h + 0.9, -d / 4, 0, g);             // stair room
      }
      solids.push({ x: c.x, z: c.z, w, d, a: rad(p.a) });
      if (!front || c.z + d / 2 > front.z) front = { x: c.x, z: c.z + d / 2, w, g, d };
    });
    // entrance porch on the most southern wing
    const { g, d, w } = front, pw = Math.min(6, w * 0.8);
    box(pw, 0.35, 2.2, '#9b4a34', 0, 3, d / 2 + 1.1, 0, g);
    [-1, 1].forEach(s => box(0.3, 3, 0.3, '#efe8d6', s * (pw / 2 - 0.3), 1.5, d / 2 + 2, 0, g));
    box(Math.min(2.2, w * 0.5), 2.5, 0.15, '#4a3526', 0, 1.25, d / 2 + 0.08, 0, g);
  });
  // dome on the management institute
  const dome = toWorld(228, 1040);
  add(new THREE.CylinderGeometry(13, 13, 5, 32), wallMat('#e6d5ae'), dome.x, 2.5, dome.z);
  add(new THREE.SphereGeometry(13, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), flat('#9fb2c2'), dome.x, 5, dome.z).scale.y = 0.45;
  solids.push({ x: dome.x, z: dome.z, w: 22, d: 22, a: 0 });

  // ---------- grounds ----------
  const M = 8; // texture pixels per world unit
  const surface = (r, base, dots, draw) => {
    const c = toWorld(r.cx, r.cy), w = r.w * S, d = r.d * S;
    const tex = canvasTex(Math.round(w * M), Math.round(d * M), (g, cw, ch) => {
      speckle(base, dots, cw * ch / 90)(g, cw, ch);
      g.strokeStyle = '#f5f5ee'; g.lineWidth = 3; draw?.(g, cw, ch);
    });
    add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }), c.x, 0.07, c.z, -rad(r.a), false);
    return { c, w, d, ry: -rad(r.a) };
  };
  const goals = ({ c, w, ry }, gw, gh) => [-1, 1].forEach(s => {
    const g = new THREE.Group(); g.position.set(c.x, 0, c.z); g.rotation.y = ry; scene.add(g);
    [-1, 1].forEach(k => box(0.18, gh, 0.18, '#ffffff', s * (w / 2 - 1), gh / 2, k * gw / 2, 0, g));
    box(0.18, 0.18, gw, '#ffffff', s * (w / 2 - 1), gh, 0, 0, g);
  });
  const lines = (g, w, h) => {
    g.strokeRect(8, 8, w - 16, h - 16);
    g.beginPath(); g.moveTo(w / 2, 8); g.lineTo(w / 2, h - 8); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, h * 0.15, 0, 7); g.stroke();
    g.strokeRect(8, h * 0.25, w * 0.14, h * 0.5); g.strokeRect(w - 8 - w * 0.14, h * 0.25, w * 0.14, h * 0.5);
  };
  const grass = ['#4f8a35', '#66a447', '#3f7a2c'];
  goals(surface(grounds.football, '#589a3c', grass, lines), 7, 2.6);
  goals(surface(grounds.hockey, '#4a9450', grass, lines), 4, 2);
  const bb = surface(grounds.basketball, '#b5523a', ['#a84a34', '#c05c42'], lines);
  [-1, 1].forEach(s => {
    const g = new THREE.Group(); g.position.set(bb.c.x, 0, bb.c.z); g.rotation.y = bb.ry; scene.add(g);
    box(0.25, 3.2, 0.25, '#444444', s * (bb.w / 2 - 0.5), 1.6, 0, 0, g);
    box(0.12, 1.1, 1.8, '#ffffff', s * (bb.w / 2 - 0.8), 3.4, 0, 0, g);
  });
  grounds.tennis.forEach(t => {
    const q = surface(t, '#2f7f9c', ['#2a748f', '#358aa8'], lines);
    box(0.12, 1, q.d * 0.9, '#e8e8e8', q.c.x, 0.55, q.c.z, q.ry);
  });
  // athletics track: red oval with lanes
  const tr = grounds.track, tc = toWorld(tr.cx, tr.cy), tw = tr.w * S, td = tr.d * S;
  const oval = (k, color, y) => {
    const m = add(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), flat(color), tc.x, y, tc.z, -rad(tr.a), false);
    m.scale.set(tw / 2 - k, 1, td / 2 - k);
  };
  oval(0, '#f0ead8', 0.08); oval(0.25, '#a8482e', 0.09);
  [2.5, 5, 7.5].forEach((k, i) => { oval(k, '#f0ead8', 0.1 + i * 0.02); oval(k + 0.2, '#a8482e', 0.11 + i * 0.02); });
  oval(10, '#5d9a40', 0.17);
  // cricket
  const cc = toWorld(grounds.cricket.cx, grounds.cricket.cy), cr = grounds.cricket.r * S;
  const disc = (r, color, y) => add(new THREE.CircleGeometry(r, 64).rotateX(-Math.PI / 2), flat(color), cc.x, y, cc.z, 0, false);
  disc(cr, '#f0ead8', 0.07); disc(cr - 0.35, '#63a344', 0.08); disc(cr * 0.5, '#70ae4e', 0.09);
  box(3, 0.04, 17, '#c9ad7a', cc.x, 0.11, cc.z);
  [-8, 8].forEach(z => [-0.3, 0, 0.3].forEach(x => box(0.07, 0.75, 0.07, '#f3e3b0', cc.x + x, 0.45, cc.z + z)));
  // pavilion beside the hockey ground
  const pv = toWorld(1555, 490);
  box(30, 0.5, 14, '#7a3b24', pv.x, 4.4, pv.z, -rad(10));
  for (let i = -2; i <= 2; i++) box(0.4, 4.4, 0.4, '#e8e0cc', pv.x + i * 6, 2.2, pv.z + i * 1.05);
  // central garden: paths, hedges, fountain, benches
  const gd = surface({ cx: 513, cy: 1014, w: 126, d: 192, a: 0 }, '#5fa043', grass);
  box(2.4, 0.04, gd.d, '#c8b28c', gd.c.x, 0.1, gd.c.z); box(gd.w, 0.04, 2.4, '#c8b28c', gd.c.x, 0.11, gd.c.z);
  [-1, 1].forEach(s => {
    box(0.8, 0.9, gd.d, '#2f6b2c', gd.c.x + s * gd.w / 2, 0.45, gd.c.z);
    [-30, -15, 15, 30].forEach(z => {
      box(0.7, 0.15, 2.4, '#7b5233', gd.c.x + s * 2.2, 0.55, gd.c.z + z);
      box(0.15, 0.6, 2.4, '#7b5233', gd.c.x + s * 2.55, 0.9, gd.c.z + z);
    });
  });
  add(new THREE.CylinderGeometry(4, 4.3, 0.8, 32), flat('#cfc6b4'), gd.c.x, 0.4, gd.c.z);
  add(new THREE.CylinderGeometry(3.5, 3.5, 0.1, 32), flat('#4f9fc0'), gd.c.x, 0.82, gd.c.z);
  add(new THREE.ConeGeometry(0.5, 2.2, 12), flat('#d9f1f7'), gd.c.x, 1.9, gd.c.z);
  solids.push({ x: gd.c.x, z: gd.c.z, w: 7, d: 7, a: 0 });

  // ---------- compound walls and main gate ----------
  const wall = (a, b) => {
    const p = wp(a), q = wp(b), len = Math.hypot(q.x - p.x, q.z - p.z), ry = Math.atan2(q.x - p.x, q.z - p.z);
    const x = (p.x + q.x) / 2, z = (p.z + q.z) / 2;
    box(0.5, 2.1, len, '#b0624a', x, 1.05, z, ry); box(0.75, 0.2, len, '#e3d7bd', x, 2.2, z, ry);
    solids.push({ x, z, w: 0.75, d: len, a: -ry });
  };
  boundaryWall.slice(1).forEach((p, i) => wall(boundaryWall[i], p));
  frontWall.forEach(([a, b]) => wall(a, b));
  const gate = toWorld(500, 1176);
  gateAt = gate;
  mainGate = buildGate(scene, gate.x, gate.z);
  mainGate.pillars.forEach(dx => solids.push({ x: gate.x + dx, z: gate.z, w: 2.1, d: 2.1, a: 0 }));
  [-1, 1].forEach(s => {
    solids.push({ x: gate.x + s * 9.3, z: gate.z, w: 3.6, d: 0.5, a: 0 });        // iron side panels
    wall([500 + s * GATE.wingEnd / S, 1176], [500 + s * 42, 1176]);
  });

  // ---------- direction boards ----------
  const boards = [];
  signs.forEach(sign => {
    const h = rad(sign.heading), f = { x: Math.sin(h), z: -Math.cos(h) }, left = { x: -Math.cos(h), z: -Math.sin(h) };
    const j = wp(sign.at);
    // stand before the junction on the left of the road, nudging until the spot is free
    const free = (x, z) => !segments.some(s => inRect(x, z, s, 3.2)) && !solids.some(s => inRect(x, z, s, 3));
    let spot;
    for (let back = 9; back <= 30 && !spot; back += 2) for (const side of [8, 10, 12, -8, -10, -12]) {
      const x = j.x - f.x * back + left.x * side, z = j.z - f.z * back + left.z * side;
      if (free(x, z)) { spot = { x, z }; break; }
    }
    if (!spot) return console.warn('No room for sign', sign.at);
    const rows = sign.rows.length, ph = 0.95 * rows + 0.35;
    const tex = canvasTex(768, Math.round(ph * 128), (g, w, hh) => {
      g.fillStyle = '#0d5c3f'; g.fillRect(0, 0, w, hh);
      g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, hh - 20);
      g.fillStyle = '#ffffff'; g.textBaseline = 'middle';
      sign.rows.forEach(([arrow, text], i) => {
        const y = (i + 0.5) * (hh - 36) / rows + 20;
        g.font = 'bold 76px Arial'; g.textAlign = 'center'; g.fillText(arrow, 70, y);
        g.font = 'bold 44px Arial'; g.textAlign = 'left'; g.fillText(text, 135, y, w - 165);
      });
    });
    const g = new THREE.Group(); g.position.set(spot.x, 0, spot.z); g.rotation.y = -h; scene.add(g);
    [-2.3, 2.3].forEach(x => box(0.18, 1.9 + ph, 0.18, '#8d9296', x, (1.9 + ph) / 2, -0.12, 0, g));
    const face = new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.3 });
    const edge = flat('#8d9296');
    add(new THREE.BoxGeometry(6, ph, 0.14), [edge, edge, edge, edge, face, edge], 0, 1.8 + ph / 2, 0, 0, true, g);
    [-2.3, 2.3].forEach(x => solids.push({ x: spot.x + x * Math.cos(h), z: spot.z + x * Math.sin(h), w: 0.3, d: 0.3, a: 0 }));
    boards.push({ x: spot.x, z: spot.z, f });
  });
  // keep trees from hiding a board
  const hidesBoard = (x, z) => boards.some(b => {
    const along = (b.x - x) * b.f.x + (b.z - z) * b.f.z, across = Math.abs((x - b.x) * b.f.z - (z - b.z) * b.f.x);
    return (along > -8 && along < 26 && across < 9);
  });

  // ---------- trees and street lamps ----------
  const fields = [grounds.garden, grounds.botanical].map(g => g.poly.map(wp));
  const sports = [grounds.football, grounds.hockey, grounds.basketball, grounds.track, ...grounds.tennis]
    .map(r => ({ ...toWorld(r.cx, r.cy), w: r.w * S, d: r.d * S, a: rad(r.a) }));
  const clear = (x, z, pad) =>
    !segments.some(s => inRect(x, z, s, pad)) && !solids.some(s => inRect(x, z, s, pad + 1)) &&
    !sports.some(s => inRect(x, z, s, pad)) && Math.hypot(x - cc.x, z - cc.z) > cr + pad &&
    Math.hypot(x - gate.x, z - gate.z) > 22;
  // Every tree is the same photographed tree, shown on three crossed cards.
  const spots = [];
  for (let i = 0; i < 14000 && spots.length < 800; i++) {
    const x = rnd() * 960 - 500, z = rnd() * 600 - 300;
    const botanical = inPoly(x, z, fields[1]);
    if (inPoly(x, z, fields[0]) || !clear(x, z, 4.5) || hidesBoard(x, z)) continue;
    if (!botanical && rnd() < 0.3) continue;
    if (spots.some(t => Math.hypot(t.x - x, t.z - z) < (botanical ? 5 : 7))) continue;
    spots.push({ x, z, s: 0.75 + rnd() * 0.55 });
  }
  const height = 12, width = height * TREE_ASPECT;
  const card = new THREE.PlaneGeometry(width, height).translate((0.5 - TREE_TRUNK) * width, height / 2, 0);
  const cards = mergeGeometries([0, 1, 2].map(i => card.clone().rotateY(i * Math.PI / 3)));
  const bark = new THREE.TextureLoader().load(treeUrl);
  bark.colorSpace = THREE.SRGBColorSpace; bark.anisotropy = 8;
  const foliage = new THREE.MeshBasicMaterial({ map: bark, alphaTest: 0.4, side: THREE.DoubleSide, toneMapped: false });
  const trees = new THREE.InstancedMesh(cards, foliage, spots.length);
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  spots.forEach((t, i) => {
    dummy.position.set(t.x, 0, t.z); dummy.scale.setScalar(t.s); dummy.rotation.y = rnd() * Math.PI * 2; dummy.updateMatrix();
    trees.setMatrixAt(i, dummy.matrix);
    const shade = 0.8 + rnd() * 0.2;
    trees.setColorAt(i, tint.setRGB(shade * 0.82, shade * 0.95, shade * 0.9));   // cooler, fresher green
    solids.push({ x: t.x, z: t.z, w: 0.8 * t.s, d: 0.8 * t.s, a: 0 });
  });
  trees.castShadow = true; scene.add(trees);
  const scatter = (geo, color, list, y) => {
    const m = new THREE.InstancedMesh(geo, flat(color), list.length);
    list.forEach((t, i) => { dummy.position.set(t.x, y, t.z); dummy.scale.setScalar(1); dummy.rotation.y = 0; dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); });
    m.castShadow = true; scene.add(m);
  };
  // Bushes: the leafy part of the same tree, sitting on the ground.
  const bushCard = new THREE.PlaneGeometry(3.4, 2.4).translate(0, 1.05, 0);
  const bushGeo = mergeGeometries([0, 1, 2].map(i => bushCard.clone().rotateY(i * Math.PI / 3)));
  const thickets = [];
  for (let i = 0; i < 9000 && thickets.length < 420; i++) {
    const x = rnd() * 960 - 500, z = rnd() * 600 - 300;
    if (!inPoly(x, z, fields[0]) && clear(x, z, 3) && !hidesBoard(x, z)) thickets.push({ x, z });
  }
  const leafMap = new THREE.TextureLoader().load(bushUrl);
  leafMap.colorSpace = THREE.SRGBColorSpace;
  const bushMat = foliage.clone(); bushMat.map = leafMap;
  const bushes = new THREE.InstancedMesh(bushGeo, bushMat, thickets.length);
  thickets.forEach((t, i) => {
    dummy.position.set(t.x, 0, t.z); dummy.scale.setScalar(0.55 + rnd() * 0.8); dummy.rotation.y = rnd() * 7; dummy.updateMatrix();
    bushes.setMatrixAt(i, dummy.matrix);
    bushes.setColorAt(i, tint.setRGB(0.6, 0.9, 0.62));
  });
  bushes.castShadow = true; scene.add(bushes);

  // Grass and flowers grow everywhere except roads, buildings and playing fields.
  const plots = solids.filter(s => s.w > 1.5 || s.d > 1.5);
  const nature = meadow(scene, grassMask(roads, S, toWorld, [...plots, ...sports], [{ ...cc, r: cr }], [fields[0]]));

  const lamps = [];
  segments.filter(s => s.main).forEach(s => {
    const n = Math.floor(s.d / 28);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n, off = s.w / 2 + 1.2, dx = (s.q.x - s.p.x) / s.d, dz = (s.q.z - s.p.z) / s.d;
      const x = s.p.x + (s.q.x - s.p.x) * k - dz * off, z = s.p.z + (s.q.z - s.p.z) * k + dx * off;
      if (!solids.some(o => inRect(x, z, o, 0.5))) lamps.push({ x, z, s: 1 });
    }
  });
  scatter(new THREE.CylinderGeometry(0.1, 0.14, 6, 8), '#3b4042', lamps, 3);
  scatter(new THREE.SphereGeometry(0.35, 10, 8), '#fff0b8', lamps, 6.1);

  // ---------- name boards ----------
  places.forEach(p => {
    const tex = canvasTex(640, 96, g => {
      g.fillStyle = 'rgba(18,31,27,.82)'; g.roundRect(4, 4, 632, 88, 18); g.fill();
      g.fillStyle = '#fff4d8'; g.font = 'bold 36px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(p.name, 320, 50, 610);
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    const b = buildings.find(v => v.id === p.id);
    sprite.position.set(p.x, b ? b.floors * FLOOR + 3.5 : 6, p.z);
    sprite.scale.set(10, 1.5, 1);
    if (p.id !== 'gate' && !(b && isCollege(b))) { scene.add(sprite); labels.push(sprite); }   // the gate has its own lettering
  });

  return { sun, labels, gate: mainGate, nature };
}
