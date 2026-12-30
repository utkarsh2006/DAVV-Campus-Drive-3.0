// On-screen buttons for phones and tablets.
export function touchControls(game, onMap) {
  if (!matchMedia('(pointer: coarse)').matches && !navigator.maxTouchPoints) return;
  document.body.classList.add('touch');
  const pad = document.createElement('div'); pad.className = 'touch-pad';
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICONS = {
    left: icon('<path d="M15 4 7 12l8 8"/>'), right: icon('<path d="m9 4 8 8-8 8"/>'),
    pedal: icon('<path d="m5 12 7-7 7 7M5 19l7-7 7 7"/>'), brake: icon('<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>'),
    boost: icon('<path d="M13 2 4 14h7l-1 8 10-13h-7z"/>'), bell: icon('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>'),
    cam: icon('<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/>'), reset: icon('<path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5"/>')
  };
  const btn = (kind, label, attr) => `<button type="button" class="t-${kind}" ${attr} aria-label="${label}">${ICONS[kind]}<span>${label}</span></button>`;
  pad.innerHTML = `<div class="steer">${btn('left', 'Left', 'data-key="KeyA"')}${btn('right', 'Right', 'data-key="KeyD"')}</div>
    <div class="drive">${btn('bell', 'Bell', 'data-tap="KeyB"')}${btn('boost', 'Boost', 'data-key="ShiftLeft"')}
    ${btn('brake', 'Brake', 'data-key="Space"')}${btn('pedal', 'Pedal', 'data-key="KeyW"')}</div>
    <div class="extra">${btn('cam', 'View', 'data-tap="KeyC"')}${btn('reset', 'Reset', 'data-tap="KeyR"')}</div>`;
  document.querySelector('.game-shell').appendChild(pad);
  const send = (type, code) => dispatchEvent(new KeyboardEvent(type, { code }));   // same path as a keyboard
  pad.querySelectorAll('button').forEach(b => {
    const { key, tap } = b.dataset;
    const up = () => { if (key) send('keyup', key); b.classList.remove('down'); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.setPointerCapture(e.pointerId); b.classList.add('down'); navigator.vibrate?.(12); send('keydown', key || tap); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => b.addEventListener(n, up));
    b.addEventListener('contextmenu', e => e.preventDefault());
  });
  // the ring around Boost shows how much stamina is left
  const boost = pad.querySelector('.t-boost'), meter = document.getElementById('staminaBar');
  setInterval(() => boost.style.setProperty('--fill', meter.style.width || '100%'), 150);
}
