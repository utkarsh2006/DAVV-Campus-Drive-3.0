import * as THREE from 'three';

// Meadow and weather: cloudy sky, swaying grass and wild flowers around the rider.
const HALF_X = 500, HALF_Z = 320;                 // area covered by the "where may grass grow" mask
let seed = 41;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function cloudySky() {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), img = g.createImageData(W, H);
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h);
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
  };
  const fbm = (x, y) => noise(x, y) * 0.5 + noise(x * 2.1, y * 2.1) * 0.27 + noise(x * 4.3, y * 4.3) * 0.15 + noise(x * 8.7, y * 8.7) * 0.08;
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let py = 0; py < H; py++) {
    const el = (0.5 - py / H) * Math.PI, up = Math.max(0, Math.sin(el));
    for (let px = 0; px < W; px++) {
      const az = px / W * Math.PI * 2, k = Math.cos(el) / (up + 0.18);   // flat cloud layer overhead
      const x = Math.cos(az) * k * 1.3, y = Math.sin(az) * k * 1.3;
      let col = mix([200, 214, 222], [104, 148, 198], smooth(0, 0.6, up));
      const cover = smooth(0.42, 0.68, fbm(x + 3, y + 7)) * smooth(0.02, 0.2, up);
      const shade = smooth(0.4, 0.75, fbm(x * 1.7 + 11, y * 1.7));
      col = mix(col, mix([247, 248, 246], [152, 164, 182], shade), cover);
      const o = (py * W + px) * 4;
      img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

// geometry made of coloured triangles
function triangles(list) {
  const pos = [], col = [], c = new THREE.Color();
  list.forEach(([pts, colors]) => pts.forEach((p, i) => { pos.push(...p); c.set(colors[i]); col.push(c.r, c.g, c.b); }));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}
function tuft() {
  const out = [];
  for (let i = 0; i < 9; i++) {
    const a = rnd() * 7, r = rnd() * 0.32, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 0.35 + rnd() * 0.5, lean = 0.28, w = 0.035, b = rnd() * 7, dx = Math.cos(b) * w, dz = Math.sin(b) * w;
    out.push([[[x - dx, 0, z - dz], [x + dx, 0, z + dz], [x + (rnd() - 0.5) * lean * 2, h, z + (rnd() - 0.5) * lean * 2]],
      ['#3d5a22', '#3d5a22', i % 4 ? '#86ac45' : '#b5ae63']]);
  }
  return triangles(out);
}
function flower(stem, head, petals, size, spike) {
  const out = [[[[-0.015, 0, 0], [0.015, 0, 0], [0, stem, 0]], ['#4d6b2a', '#4d6b2a', '#5d7d33']]];
  if (spike) for (let k = 0; k < 5; k++) {
    const y = stem - k * 0.09;
    [0, 2.1, 4.2].forEach(a => out.push([[[0, y - 0.04, 0], [Math.cos(a) * size, y, Math.sin(a) * size], [0, y + 0.08, 0]], [head, petals, head]]));
  } else for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, b = a + 0.6;
    out.push([[[0, stem + 0.02, 0], [Math.cos(a) * size, stem, Math.sin(a) * size], [Math.cos(b) * size, stem, Math.sin(b) * size]], [head, petals, petals]]);
  }
  return triangles(out);
}

export function meadow(scene, mask) {
  const texture = new THREE.CanvasTexture(mask.canvas);
  texture.flipY = false; texture.generateMipmaps = false; texture.minFilter = THREE.LinearFilter;
  const shared = { uCenter: { value: new THREE.Vector2() }, uTime: { value: 0 }, uMask: { value: texture } };

  // A square patch of plants that wraps around the rider, so grass is never ending
  // but only as many plants as fit in view are drawn.
  const patch = (geo, count, size, clumps, colors) => {
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, shared);
      shader.vertexShader = 'uniform vec2 uCenter; uniform float uTime; uniform sampler2D uMask;\n' +
        shader.vertexShader.replace('#include <project_vertex>', `
          vec4 p = instanceMatrix * vec4(transformed, 1.0);
          vec2 base = instanceMatrix[3].xz;
          vec2 at = mod(base - uCenter + ${size / 2}.0, ${size}.0) - ${size / 2}.0 + uCenter;
          float grow = step(0.5, texture2D(uMask, (at + vec2(${HALF_X}.0, ${HALF_Z}.0)) / vec2(${2 * HALF_X}.0, ${2 * HALF_Z}.0)).r);
          grow *= 1.0 - smoothstep(${(size * 0.36).toFixed(1)}, ${(size * 0.5).toFixed(1)}, distance(at, uCenter));
          float sway = sin(uTime * 1.8 + at.x * 0.35 + at.y * 0.27) * 0.14 * transformed.y * transformed.y;
          p.xz = at + (p.xz - base) * grow + sway * grow;
          p.y *= grow;
          vec4 mvPosition = viewMatrix * p;
          gl_Position = projectionMatrix * mvPosition;`);
    };
    material.customProgramCacheKey = () => `patch${size}`;
    const mesh = new THREE.InstancedMesh(geo, material, count);
    const dummy = new THREE.Object3D(), tint = new THREE.Color();
    const centres = Array.from({ length: clumps }, () => [rnd() * size, rnd() * size]);
    for (let i = 0; i < count; i++) {
      const c = clumps && centres[i % clumps];
      dummy.position.set(c ? c[0] + (rnd() - 0.5) * 6 : rnd() * size, 0, c ? c[1] + (rnd() - 0.5) * 6 : rnd() * size);
      dummy.rotation.y = rnd() * 7; dummy.scale.setScalar(0.7 + rnd() * 0.6); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, tint.set(colors[Math.floor(rnd() * colors.length)]));
    }
    mesh.frustumCulled = false; scene.add(mesh);
  };
  const light = matchMedia('(pointer: coarse)').matches ? 0.5 : 1;     // fewer plants on phones
  patch(tuft(), Math.round(16000 * light), 90, 0, ['#ffffff', '#d8f0c8', '#fff2c4', '#b9d9a8']);
  patch(flower(0.62, '#f2c230', '#fbfbf4', 0.11), Math.round(700 * light), 90, 34, ['#ffffff']);
  patch(flower(0.85, '#6c5bb0', '#a59ade', 0.07, true), Math.round(260 * light), 90, 14, ['#ffffff', '#e8dcff']);

  return (position, time) => { shared.uCenter.value.set(position.x, position.z); shared.uTime.value = time; };
}

export function grassMask(roadList, scale, toWorld, blocks, circles, polygons) {
  const canvas = document.createElement('canvas'); canvas.width = HALF_X * 4; canvas.height = HALF_Z * 4;
  const g = canvas.getContext('2d');
  g.setTransform(2, 0, 0, 2, HALF_X * 2, HALF_Z * 2);
  g.fillStyle = '#fff'; g.fillRect(-HALF_X, -HALF_Z, HALF_X * 2, HALF_Z * 2);
  g.fillStyle = g.strokeStyle = '#000'; g.lineCap = g.lineJoin = 'round';
  const trace = pts => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x, p.z)); };
  roadList.forEach(r => { trace(r.pts.map(p => toWorld(...p))); g.lineWidth = r.w * scale + 2.4; g.stroke(); });
  blocks.forEach(b => { g.save(); g.translate(b.x, b.z); g.rotate(b.a); g.fillRect(-b.w / 2 - 0.5, -b.d / 2 - 0.5, b.w + 1, b.d + 1); g.restore(); });
  circles.forEach(c => { g.beginPath(); g.arc(c.x, c.z, c.r + 0.5, 0, 7); g.fill(); });
  polygons.forEach(p => { trace(p); g.fill(); });
  return { canvas };
}
