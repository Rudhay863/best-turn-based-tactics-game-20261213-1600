// Input: mouse tile picking on the canvas plus the keyboard map. The
// controller supplies callbacks; this module only translates events.

import { TILE } from './board-render.js';

export function tileFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = Math.floor(((event.clientX - rect.left) * scaleX) / TILE);
  const y = Math.floor(((event.clientY - rect.top) * scaleY) / TILE);
  return { x, y };
}

export function bindBoardInput(canvas, handlers) {
  canvas.addEventListener('mousemove', (event) => handlers.onHover(tileFromEvent(canvas, event)));
  canvas.addEventListener('mouseleave', () => handlers.onHover(null));
  canvas.addEventListener('click', (event) => handlers.onTile(tileFromEvent(canvas, event), event));
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    handlers.onCancel();
  });
}

export function bindKeys(handlers) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'escape') handlers.onCancel();
    else if (key === ' ' || key === 'enter') { event.preventDefault(); handlers.onEndActivation(); }
    else if (key === 'u' || key === 'z') handlers.onUndo();
    else if (key === 'a') handlers.onAttackMode();
    else if (key === 'q') handlers.onAbility(0);
    else if (key === 'w') handlers.onAbility(1);
    else if (key === 't') handlers.onThreatToggle();
    else if (key === 'm') handlers.onMuteToggle();
    else if (key === 'tab') { event.preventDefault(); handlers.onInspectNext(); }
    else if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      event.preventDefault();
      handlers.onCursorMove(key);
    }
  });
}

export const CONTROLS_TEXT = [
  ['Click blue tile', 'move there'],
  ['Click foe in red', 'forecast, click again to strike'],
  ['A', 'attack targeting'],
  ['Q / W', 'abilities'],
  ['U', 'undo move'],
  ['Space', 'end activation'],
  ['T', 'enemy threat overlay'],
  ['Arrows + Enter', 'keyboard cursor'],
  ['Esc / right-click', 'cancel'],
  ['M', 'mute'],
];
