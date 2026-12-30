import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Model of the university's main gate: white pillars, black wrought-iron double
// leaves with a wavy spiked top and gold lettering. Front of the gate faces +z.
const HALF = 5.5;                                        // width of one leaf
export const GATE = { half: HALF, wingEnd: 11 };

const iron = new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.45, metalness: 0.5 });
const white = new THREE.MeshStandardMaterial({ color: '#f3f1ea', roughness: 0.75 });
const green = new THREE.MeshStandardMaterial({ color: '#4d7a2c', roughness: 0.9 });
const red = new THREE.MeshStandardMaterial({ color: '#8a3b2e', roughness: 0.9 });

const ease = t => t * t * (3 - 2 * t);

// collects iron pieces so each section is drawn as one mesh
function smith() {
  const parts = [];
  const put = (geo, x, y, z = 0) => parts.push(geo.translate(x, y, z).toNonIndexed());
  return {
    post: (x, y0, y1, w = 0.07) => put(new THREE.BoxGeometry(w, y1 - y0, w), x, (y0 + y1) / 2),
    rail: (x0, y0, x1, y1, w = 0.1) => put(
      new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0) + 0.02, w, w).rotateZ(Math.atan((y1 - y0) / (x1 - x0))),
      (x0 + x1) / 2, (y0 + y1) / 2),
    ring: (x, y, r, a = 0, arc = Math.PI * 2) => put(new THREE.TorusGeometry(r, 0.032, 5, 18, arc).rotateZ(a), x, y),
    spike: (x, y) => { put(new THREE.ConeGeometry(0.07, 0.32, 6), x, y + 0.2); put(new THREE.SphereGeometry(0.055, 6, 5), x, y); },
    mesh: () => { const m = new THREE.Mesh(mergeGeometries(parts), iron); m.castShadow = true; return m; }
  };
}

function lettering(text) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#111214'; g.fillRect(0, 0, 1024, 128);
  g.fillStyle = '#e8b64a'; g.font = 'bold 92px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 512, 68, 980);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.25 });
}

// side: -1 left leaf, +1 right leaf. u runs from the hinge (0) to the middle (HALF).
function leaf(side, text) {
  const pivot = new THREE.Group(); pivot.position.x = side * HALF;
  const x = u => -side * u;
  const top = u => 6.2 + 1.2 * ease(u / HALF);
  const s = smith();
  const line = (from, to, drop, w) => {                 // a curve that follows the top
    for (let i = 0, n = 14; i < n; i++) {
      const a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n;
      s.rail(x(a), top(a) - drop, x(b), top(b) - drop, w);
    }
  };
  line(0, HALF, 0, 0.13); line(0, HALF, 0.85, 0.1);
  [0.05, 0.95].forEach(u => s.post(x(u), 0.15, top(u), 0.14));
  [HALF - 0.28, HALF - 0.04].forEach(u => s.post(x(u), 0.15, top(u), 0.1));
  for (let y = 0.55; y < 5.3; y += 0.42) {              // ornamented outer and middle strips
    s.ring(x(0.5), y, 0.2); s.ring(x(0.5), y + 0.21, 0.09); s.ring(x(HALF - 0.16), y, 0.09);
  }
  [0.2, 0.8].forEach(y => s.rail(x(0), y, x(HALF), y, 0.11));
  for (let u = 1.2; u < HALF - 0.3; u += 0.3) {
    s.ring(x(u), 0.5, 0.14);
    s.post(x(u), 0.8, top(u) - 0.85, 0.055);
    s.ring(x(u), 2.55, 0.06); s.ring(x(u), 4.55, 0.06);
  }
  for (let u = 0.3, i = 0; u < HALF - 0.1; u += 0.42, i++) { // scrollwork in the top band
    const y = top(u) - 0.43, f = i % 2 ? 0 : Math.PI;
    s.ring(x(u), y + 0.12, 0.22, f, Math.PI * 1.6); s.ring(x(u + 0.16), y - 0.17, 0.15, f + Math.PI, Math.PI * 1.7);
  }
  for (let u = 0.2; u <= HALF; u += 0.29) s.spike(x(u), top(u));
  pivot.add(s.mesh());

  // curved name plate, readable from both sides
  const from = 1.0, to = HALF - 0.3, mid = (from + to) / 2, mat = lettering(text);
  [1, -1].forEach(face => {
    const geo = new THREE.PlaneGeometry(to - from, 0.62, 16, 1);
    if (face < 0) geo.rotateY(Math.PI);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = mid - side * pos.getX(i);
      pos.setY(i, pos.getY(i) + 3.1 + 0.55 * ease(u / HALF));
    }
    const plate = new THREE.Mesh(geo, mat); plate.position.set(x(mid), 0, face * 0.09); pivot.add(plate);
  });
  return pivot;
}

function pillar() {
  const g = new THREE.Group();
  const add = (geo, m, x, y, z = 0, ry = 0) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; g.add(o); return o;
  };
  const block = (w, h, y, d = w) => add(new THREE.BoxGeometry(w, h, d), white, 0, y + h / 2);
  block(2.05, 0.5, 0); block(1.8, 4.7, 0.5);
  block(2.05, 0.18, 5.2); block(2.25, 0.22, 5.38);
  block(1.55, 4.7, 5.6);
  block(1.75, 0.16, 10.3); block(2.0, 0.2, 10.75); block(2.25, 0.25, 10.95);
  for (let i = -3; i <= 3; i++) [[i * 0.24, 0.85], [i * 0.24, -0.85]].forEach(([x, z]) => {
    add(new THREE.BoxGeometry(0.12, 0.24, 0.12), white, x, 10.6, z);
    add(new THREE.BoxGeometry(0.12, 0.24, 0.12), white, z, 10.6, x);
  });
  // raised panel frames on the front and back
  [[1.8, 1.0, 4.4], [1.55, 6.1, 9.9]].forEach(([w, y0, y1]) => [1, -1].forEach(f => {
    const z = f * (w / 2 + 0.03);
    [-0.4, 0.4].forEach(x => add(new THREE.BoxGeometry(0.08, y1 - y0, 0.07), white, x, (y0 + y1) / 2, z));
    [y0, y1].forEach(y => add(new THREE.BoxGeometry(0.88, 0.08, 0.07), white, 0, y, z));
  }));
  // tapered cap with a rounded tip
  add(new THREE.CylinderGeometry(0.75, 1.3, 0.85, 4), white, 0, 11.62, 0, Math.PI / 4);
  add(new THREE.SphereGeometry(0.53, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), white, 0, 12.04).scale.y = 1.15;
  // planter in front
  add(new THREE.BoxGeometry(2.5, 1.1, 1.1), white, 0, 0.55, 1.65);
  [-0.75, -0.2, 0.35, 0.8].forEach((x, i) =>
    add(new THREE.IcosahedronGeometry(0.45 + (i % 2) * 0.12, 1), i === 1 ? red : green, x, 1.4 + (i % 2) * 0.3, 1.65));
  return g;
}

export function buildGate(scene, x, z) {
  const root = new THREE.Group(); root.position.set(x, 0, z); scene.add(root);
  const PILLAR = HALF + 1.02;
  [-1, 1].forEach(side => {
    const p = pillar(); p.position.x = side * PILLAR; root.add(p);
    // fixed iron side panel beyond each pillar
    const s = smith(), a = PILLAR + 1.0, b = GATE.wingEnd;
    const top = u => 5.3 - 0.7 * ease((u - a) / (b - a));
    for (let u = a; u <= b; u += 0.3) { s.post(side * u, 0.15, top(u)); s.spike(side * u, top(u)); }
    for (let u = a; u < b - 0.1; u += 0.5) {
      s.rail(side * u, top(u), side * Math.min(b, u + 0.5), top(Math.min(b, u + 0.5)), 0.11);
      s.ring(side * (u + 0.25), top(u) - 0.45, 0.22); s.ring(side * (u + 0.25), 0.5, 0.2);
    }
    [0.2, 0.8, 3.6].forEach(y => s.rail(side * a, y, side * b, y, 0.1));
    root.add(s.mesh());
  });
  const leaves = [leaf(-1, 'DEVI   AHILYA'), leaf(1, 'VISHWAVIDYALAYA')];
  root.add(...leaves);

  let open = 0;
  return {
    pillars: [-PILLAR, PILLAR],
    isShut: () => open < 0.6,
    // swing inwards when the rider comes close, close again behind them
    update(rider, dt) {
      const near = Math.abs(rider.x - x) < 9 && Math.abs(rider.z - z) < 12;
      open = Math.min(1, Math.max(0, open + (near ? 0.9 : -0.5) * dt));
      leaves[0].rotation.y = ease(open) * 1.6;
      leaves[1].rotation.y = -ease(open) * 1.6;
    }
  };
}
