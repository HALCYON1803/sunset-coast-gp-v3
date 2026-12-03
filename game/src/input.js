// input.js — keyboard state + car-select keys. Arrow keys / WASD / Space.
export const keys = {};

export function initInput(onKey) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) {
      keys[e.key.toLowerCase()] = true;
      keys[e.key] = true;
      if (onKey) onKey(e.key.toLowerCase());
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
    keys[e.key] = false;
  });
  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
  });
}

export function playerInput() {
  const up = keys['w'] || keys['arrowup'];
  const down = keys['s'] || keys['arrowdown'];
  const left = keys['a'] || keys['arrowleft'];
  const right = keys['d'] || keys['arrowright'];
  const drift = !!keys[' '];
  return {
    throttle: up ? 1 : 0,
    brake: (down ? 1 : 0) + (drift ? 0.6 : 0),
    steer: (left ? -1 : 0) + (right ? 1 : 0) + (drift ? ((left ? -1 : 0) + (right ? 1 : 0)) * 0.5 : 0),
  };
}

export function anyKey() {
  return Object.values(keys).some(Boolean);
}
