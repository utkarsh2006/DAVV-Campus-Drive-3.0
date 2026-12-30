// Other cyclists: friends in your room and your own "ghost".
import * as THREE from 'three';

export const CYCLES = [['Classic Yellow', '#e0a63e', 0], ['Indore Red', '#c8432f', 200], ['Campus Blue', '#2f6fd0', 600], ['Neon Green', '#3ee07a', 1200], ['Royal Purple', '#8a4fd6', 2500], ['Gold', '#ffcf40', 5000]];
export const HELMETS = [['Sunny', '#e2b64e', 0], ['White', '#f2f2ee', 300], ['Black', '#1d1f22', 900], ['Hot Pink', '#ff4f9a', 1800], ['Cyan', '#2ee6ff', 3500]];
const PARTS = { e0a63e: 'frame', e2b64e: 'helmet' };

export function paint(group, cycle, helmet) {
  group.traverse(o => {
    if (!o.isMesh) return;
    o.userData.part ||= PARTS[o.material.color.getHexString()] || 'other';
    const colour = o.userData.part === 'frame' ? CYCLES[cycle]?.[1] : o.userData.part === 'helmet' ? HELMETS[helmet]?.[1] : null;
    if (colour) { o.material = o.material.clone(); o.material.color.set(colour); }
  });
}

function nameTag(text, colour) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 72;
  const g = c.getContext('2d'); g.fillStyle = 'rgba(5,18,29,.8)'; g.fillRect(0, 0, 384, 72);
  g.fillStyle = colour; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 192, 38, 360);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false }));
  s.scale.set(3.2, 0.6, 1); s.position.y = 3.8;
  return s;
}

export function makeRider(game, { name, cycle = 0, helmet = 0, ghost = false }) {
  const body = game.rider.clone(true); body.visible = true; body.position.set(0, 0, 0); body.rotation.set(0, 0, 0);
  paint(body, cycle, helmet);
  if (ghost) body.traverse(o => {
    if (!o.isMesh) return;
    o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.35; o.castShadow = false;
  });
  const root = new THREE.Group(); root.add(body, nameTag(name, ghost ? '#9fefff' : '#fff4d8'));
  const mark = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ff3b30' }));
  mark.position.y = 5; mark.visible = false; root.add(mark);
  root.userData = { name, mark }; game.scene.add(root);
  return root;
}
