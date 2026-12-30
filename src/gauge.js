// Dial speedometer with compass read-out.
const MAX = 60, START = -135, SWEEP = 270;
const point = (deg, r) => {
  const a = deg * Math.PI / 180;
  return [(100 + Math.sin(a) * r).toFixed(1), (100 - Math.cos(a) * r).toFixed(1)];
};
const arc = r => `M ${point(START, r)} A ${r} ${r} 0 1 1 ${point(START + SWEEP, r)}`;

export function gaugeSvg() {
  let marks = '';
  for (let v = 0; v <= MAX; v += 2) {
    const d = START + v / MAX * SWEEP, major = v % 10 === 0;
    const [x1, y1] = point(d, 82), [x2, y2] = point(d, major ? 72 : 77);
    marks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${major ? 'major' : ''} ${v >= 45 ? 'hot' : ''}"/>`;
    if (major) { const [x, y] = point(d, 61); marks += `<text x="${x}" y="${y}">${v}</text>`; }
  }
  return `<svg viewBox="0 0 200 200" aria-hidden="true">
    <circle cx="100" cy="100" r="97" class="face"/><circle cx="100" cy="100" r="92" class="rim"/>
    <path d="${arc(87)}" class="track"/><path d="${arc(87)}" class="fill" id="speedArc" pathLength="100"/>
    ${marks}
    <g id="needle" style="transform:rotate(${START}deg)"><polygon points="97.6,62 100,18 102.4,62"/></g>
  </svg>`;
}

const $ = id => document.getElementById(id);
export function updateGauge(speed, heading, sprinting) {
  const share = Math.min(1, speed / MAX);
  $('speed').textContent = speed;
  $('speedArc').style.strokeDashoffset = 100 - share * 100;
  $('needle').style.transform = `rotate(${START + share * SWEEP}deg)`;
  const deg = Math.round(((180 - heading * 180 / Math.PI) % 360 + 360) % 360) % 360;
  $('compass').textContent = `${['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8]} ${String(deg).padStart(3, '0')}°`;
  document.querySelector('.dash').classList.toggle('boost', sprinting);
}
