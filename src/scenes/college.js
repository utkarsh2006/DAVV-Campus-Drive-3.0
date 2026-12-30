import * as THREE from 'three';

// College-block style: beige concrete frame, green recessed panels, slim windows,
// and an entrance with steps, blue pillars, a name canopy and a clock tower.
const BEIGE = '#dcc291', GREEN = '#7d9670', DARK = '#222a2d', BAY = 6;

const texture = (w, h, draw) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
};
const material = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });
let kit;
function materials() {
  // one bay of wall, full height: ground floor, middle floor, tall top floor
  const bay = texture(384, 640, g => {
    g.fillStyle = BEIGE; g.fillRect(0, 0, 384, 640);
    for (let i = 0; i < 1600; i++) { g.fillStyle = i % 2 ? '#00000010' : '#ffffff18'; g.fillRect((i * 97) % 384, (i * 53) % 640, 3, 3); }
    const pane = (x, y, w, h) => {
      g.fillStyle = '#f0e6cc'; g.fillRect(x - 4, y - 4, w + 8, h + 8);
      g.fillStyle = DARK; g.fillRect(x, y, w, h);
      g.fillStyle = '#7fa6bb'; g.fillRect(x + 3, y + 3, w * 0.35, h - 6);
    };
    g.fillStyle = GREEN; g.fillRect(0, 34, 384, 210); g.fillRect(0, 462, 384, 178);
    [60, 172, 290].forEach(x => pane(x, 70, 34, 170));
    [70, 184, 292].forEach(x => pane(x, 300, 46, 76));
    g.fillStyle = '#c7ab78'; g.fillRect(0, 400, 384, 58);
    g.fillStyle = '#00000035'; g.fillRect(0, 458, 384, 12); g.fillRect(0, 34, 384, 10);
    [80, 250].forEach(x => pane(x, 500, 58, 92));
  });
  const clock = texture(256, 256, g => {
    g.fillStyle = BEIGE; g.fillRect(0, 0, 256, 256);
    g.beginPath(); g.arc(128, 128, 116, 0, 7); g.fillStyle = '#f7f3e6'; g.fill(); g.lineWidth = 12; g.strokeStyle = '#555049'; g.stroke();
    g.strokeStyle = '#222';
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6; g.lineWidth = 7;
      g.beginPath(); g.moveTo(128 + Math.sin(a) * 85, 128 - Math.cos(a) * 85); g.lineTo(128 + Math.sin(a) * 104, 128 - Math.cos(a) * 104); g.stroke();
    }
    g.lineWidth = 11; g.beginPath(); g.moveTo(128, 128); g.lineTo(82, 98); g.stroke();   // ten past ten
    g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(202, 86); g.stroke();
  });
  return {
    bay: new THREE.MeshStandardMaterial({ map: bay, roughness: 0.88 }),
    clock: new THREE.MeshStandardMaterial({ map: clock }),
    beige: material(BEIGE), green: material(GREEN), roof: material('#a79c8a'), stone: material('#d9cfb4'),
    blue: material('#4f86b8', { roughness: 0.35 }),
    glass: material('#35505c', { roughness: 0.12, metalness: 0.6 }),
    frame: material('#b9bdbf', { roughness: 0.4, metalness: 0.5 })
  };
}

function nameBoard(name) {
  const words = name.toUpperCase().split(' ');
  let rows = [words.join(' ')];
  if (rows[0].length > 22) {
    let cut = 1;
    while (cut < words.length - 1 && words.slice(0, cut + 1).join(' ').length <= rows[0].length / 2 + 3) cut++;
    rows = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
  }
  const map = texture(1024, 192, g => {
    g.fillStyle = '#e6d3a8'; g.fillRect(0, 0, 1024, 192);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${rows.length > 1 ? 72 : 92}px Arial`;
    rows.forEach((r, i) => {
      const y = 192 * (i + 0.5) / rows.length + 4;
      g.fillStyle = '#5c4314'; g.fillText(r, 515, y + 4, 975);   // shadow
      g.fillStyle = '#c8901c'; g.fillText(r, 512, y, 975);       // gold letters
    });
  });
  return new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.18 });
}

function put(group, w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m); return m;
}

// one wing of the building, centred on the group
export function wing(group, w, h, d) {
  kit ||= materials();
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
  const bays = [d, d, w, w, w, w];
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * Math.max(1, Math.round(bays[Math.floor(i / 4)] / BAY)));
  const body = new THREE.Mesh(geo, [kit.bay, kit.bay, kit.roof, kit.roof, kit.bay, kit.bay]);
  body.position.y = h / 2; body.castShadow = body.receiveShadow = true; group.add(body);
  // projecting columns and roof beam
  const nx = Math.max(1, Math.round(w / BAY)), nz = Math.max(1, Math.round(d / BAY));
  for (let i = 0; i <= nx; i++) [-1, 1].forEach(s => put(group, 0.6, h + 0.3, 0.55, kit.beige, -w / 2 + i * w / nx, (h + 0.3) / 2, s * d / 2));
  for (let i = 1; i < nz; i++) [-1, 1].forEach(s => put(group, 0.55, h + 0.3, 0.6, kit.beige, s * w / 2, (h + 0.3) / 2, -d / 2 + i * d / nz));
  [-1, 1].forEach(s => {
    put(group, w + 0.7, 0.6, 0.6, kit.beige, 0, h + 0.3, s * d / 2);
    put(group, 0.6, 0.6, d, kit.beige, s * w / 2, h + 0.3, 0);
  });
}

// entrance on the wing's +z face. stepDepth may be 0 where a road leaves no room.
export function entrance(group, w, h, d, name, stepDepth) {
  const front = d / 2, width = Math.min(w, 11), base = stepDepth ? 0.9 : 0;
  const sign = nameBoard(name), side = kit.beige;
  // clock tower
  const tw = Math.min(4, w * 0.45), th = h + 3.4;
  put(group, tw, th - 4, 0.9, kit.beige, 0, 4 + (th - 4) / 2, front + 0.15);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(Math.min(1.35, tw * 0.36), 32), kit.clock);
  clock.position.set(0, th - 1.8, front + 0.62); group.add(clock);
  // steps with a green runner and side walls
  if (stepDepth) {
    for (let i = 0; i < 5; i++) {
      const depth = stepDepth * (5 - i) / 5, y = 0.09 + i * 0.18;
      put(group, width, 0.18, depth, kit.stone, 0, y, front + depth / 2);
      put(group, width * 0.3, 0.02, stepDepth / 5, kit.green, 0, y + 0.1, front + depth - stepDepth / 10);
    }
    [-1, 1].forEach(s => put(group, 0.4, 1.15, stepDepth, kit.green, s * (width / 2 + 0.2), 0.575, front + stepDepth / 2));
  }
  // glass doors
  const dw = width * 0.62;
  put(group, dw, 2.9, 0.16, kit.glass, 0, base + 1.45, front + 0.12);
  for (let i = 0; i <= 4; i++) put(group, 0.1, 2.9, 0.22, kit.frame, -dw / 2 + i * dw / 4, base + 1.45, front + 0.14);
  // blue tiled pillars carrying the name canopy
  [-1, 1].forEach(s => put(group, 0.7, 3.2, 0.7, kit.blue, s * (width / 2 - 0.5), base + 1.6, front + 1.5));
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 1.7, 2.1), [side, side, kit.roof, side, sign, side]);
  canopy.position.set(0, base + 4.05, front + 0.95); canopy.castShadow = true; group.add(canopy);
  // the name again on the back wall, for riders coming from behind
  const back = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 192 / 1024), sign);
  back.position.set(0, Math.min(h - 1.4, 7.4), -front - 0.34); back.rotation.y = Math.PI; group.add(back);
}
