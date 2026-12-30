// Boost rings on the roads. Ride through one for 3 seconds of extra speed and some stamina.
// Every player has their own rings, so nobody can take them away from others.
import * as THREE from 'three';
import { toWorld, roads } from '../data/campusMap.js';

// spots on the campus drawing (pixels)
const SPOTS = [[500,1155], [245,1098], [583,1015], [600,908], [848,908], [800,1122], [752,780], [850,648], [950,800], [1250,479]];
const SECONDS = 3, RETURN_AFTER = 8;

// which way does the road run here, and does it have a divider down the middle?
function roadAt([px, py]) {
  let best = { d: Infinity };
  roads.forEach(r => r.pts.slice(1).forEach(([bx, by], i) => {
    const [ax, ay] = r.pts[i], vx = bx - ax, vy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
    const d = Math.hypot(px - ax - vx * t, py - ay - vy * t);
    if (d < best.d) best = { d, angle: Math.atan2(vx, vy), median: r.median };
  }));
  return best;
}

export function boostRings(game) {
  const geo = new THREE.TorusGeometry(2, 0.16, 10, 40);
  const mat = new THREE.MeshBasicMaterial({ color: '#ffb02e', toneMapped: false });
  const arrowMat = new THREE.MeshBasicMaterial({ color: '#2ee6ff', toneMapped: false, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const chevron = new THREE.Shape([[-1.2,-0.5], [0,0.5], [1.2,-0.5], [1.2,0.1], [0,1.1], [-1.2,0.1]].map(p => new THREE.Vector2(...p)));
  const flatArrow = new THREE.ShapeGeometry(chevron).rotateX(-Math.PI / 2);
  const rings = SPOTS.map(spot => {
    const road = roadAt(spot), p = toWorld(...spot);
    if (road.median) { p.x += Math.cos(road.angle) * 2.3; p.z -= Math.sin(road.angle) * 2.3; }   // beside the divider
    const group = new THREE.Group(); group.position.set(p.x, 0, p.z); group.rotation.y = road.angle;
    const ring = new THREE.Mesh(geo, mat); ring.position.y = 2.3;
    const arrow = new THREE.Mesh(flatArrow, arrowMat); arrow.position.y = 0.11;
    group.add(ring, arrow); game.scene.add(group);
    return { x: p.x, z: p.z, group, ring, back: 0 };
  });
  return function tick(now) {
    const me = game.rider.position;
    rings.forEach(r => {
      r.group.visible = now >= r.back;
      if (!r.group.visible) return;
      r.ring.scale.setScalar(1 + Math.sin(now / 180) * 0.05);
      if (!game.frozen && Math.hypot(me.x - r.x, me.z - r.z) < 2.4) {
        r.back = now + RETURN_AFTER * 1000; r.group.visible = false;
        game.boost(SECONDS);
        dispatchEvent(new CustomEvent('davv:boost'));
      }
    });
    return game.boostTime > 0 ? `⚡ BOOST ${game.boostTime.toFixed(1)}s` : undefined;
  };
}
