// Board rendering: the whole field on one canvas. Terrain is drawn tile by
// tile with its own texture, units are little silhouettes per class (never
// emoji), and overlays are translucent washes plus outlines so the board
// underneath always stays readable.

import { classOf } from './unit-classes.js';
import { tileChar } from './terrain.js';

export const TILE = 64;

const PALETTE = {
  plainA: '#d9c69c', plainB: '#d2bd90', road: '#e8dcc0', forest: '#7d9b5e',
  forestDark: '#4c6b38', hill: '#c2a06b', hillDark: '#9a7a48', water: '#3d7f96',
  waterLight: '#6fb3c9', fort: '#b8ab90', fortDark: '#8a7c5f', cinder: '#4a3a34',
  cinderGlow: '#e0682f', wall: '#8d8578', wallDark: '#655d50', seize: '#e4c65b',
  grid: 'rgba(74,58,36,0.28)', move: 'rgba(46,134,171,0.42)',
  moveEdge: 'rgba(23,90,120,0.85)', attack: 'rgba(192,57,43,0.38)',
  attackEdge: 'rgba(150,30,16,0.98)', ability: 'rgba(224,150,47,0.42)',
  abilityEdge: 'rgba(166,104,18,0.95)', hover: 'rgba(255,250,230,0.55)',
  path: '#fff3cf', playerRing: '#1f7a6d', enemyRing: '#b03a2e',
  activeRing: '#f2c14e', ink: '#2b2118',
};

function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return (h % 1000) / 1000;
}

function drawTerrainTile(ctx, ch, px, py, x, y) {
  const s = TILE;
  ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.plainA : PALETTE.plainB;
  ctx.fillRect(px, py, s, s);
  const r = hash(x, y);
  if (ch === 'F') {
    ctx.fillStyle = PALETTE.forest; ctx.fillRect(px, py, s, s);
    for (let i = 0; i < 3; i++) {
      const tx = px + 12 + ((r * 37 + i * 19) % 40);
      const ty = py + 14 + ((r * 53 + i * 13) % 30);
      ctx.fillStyle = PALETTE.forestDark;
      ctx.beginPath();
      ctx.moveTo(tx, ty - 13); ctx.lineTo(tx - 9, ty + 8); ctx.lineTo(tx + 9, ty + 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5d4630'; ctx.fillRect(tx - 2, ty + 8, 4, 6);
    }
  } else if (ch === 'H') {
    ctx.fillStyle = PALETTE.hill; ctx.fillRect(px, py, s, s);
    ctx.strokeStyle = PALETTE.hillDark; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px + s / 2, py + s * 0.72, s * 0.34, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(px + s / 2, py + s * 0.72, s * 0.2, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = PALETTE.hillDark;
    ctx.beginPath(); ctx.moveTo(px + s / 2, py + 10); ctx.lineTo(px + s / 2 - 6, py + 22);
    ctx.lineTo(px + s / 2 + 6, py + 22); ctx.closePath(); ctx.fill();
  } else if (ch === '~') {
    ctx.fillStyle = PALETTE.water; ctx.fillRect(px, py, s, s);
    ctx.strokeStyle = PALETTE.waterLight; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const wy = py + 20 + i * 22 + r * 6;
      ctx.beginPath();
      ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + 22, wy - 7, px + 34, wy);
      ctx.quadraticCurveTo(px + 46, wy + 7, px + 56, wy);
      ctx.stroke();
    }
  } else if (ch === '=') {
    ctx.fillStyle = PALETTE.road; ctx.fillRect(px, py, s, s);
    ctx.fillStyle = 'rgba(150,124,80,0.5)';
    ctx.fillRect(px + 6 + r * 10, py + 12, 7, 4);
    ctx.fillRect(px + 36 + r * 8, py + 42, 7, 4);
  } else if (ch === 'T') {
    ctx.fillStyle = PALETTE.fort; ctx.fillRect(px, py, s, s);
    ctx.strokeStyle = PALETTE.fortDark; ctx.lineWidth = 3;
    ctx.strokeRect(px + 5, py + 5, s - 10, s - 10);
    ctx.fillStyle = PALETTE.fortDark;
    for (const [cx, cy] of [[5, 5], [s - 13, 5], [5, s - 13], [s - 13, s - 13]]) {
      ctx.fillRect(px + cx, py + cy, 8, 8);
    }
    ctx.fillStyle = '#a63d2a';
    ctx.beginPath(); ctx.moveTo(px + s / 2, py + 8); ctx.lineTo(px + s / 2 + 13, py + 13);
    ctx.lineTo(px + s / 2, py + 18); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + s / 2, py + 7); ctx.lineTo(px + s / 2, py + 24); ctx.stroke();
  } else if (ch === 'X') {
    ctx.fillStyle = PALETTE.cinder; ctx.fillRect(px, py, s, s);
    for (let i = 0; i < 5; i++) {
      const cx = px + 10 + ((r * 71 + i * 17) % 44);
      const cy = py + 12 + ((r * 43 + i * 23) % 40);
      ctx.fillStyle = i % 2 ? PALETTE.cinderGlow : '#f0934a';
      ctx.beginPath(); ctx.arc(cx, cy, 3.4 - (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
    }
  } else if (ch === '#') {
    ctx.fillStyle = PALETTE.wall; ctx.fillRect(px, py, s, s);
    ctx.strokeStyle = PALETTE.wallDark; ctx.lineWidth = 2.5;
    ctx.strokeRect(px + 3, py + 3, s - 6, s - 6);
    ctx.beginPath();
    ctx.moveTo(px + 3, py + s / 2); ctx.lineTo(px + s - 3, py + s / 2);
    ctx.moveTo(px + s / 2, py + 3); ctx.lineTo(px + s / 2, py + s / 2);
    ctx.moveTo(px + s / 4, py + s / 2); ctx.lineTo(px + s / 4, py + s - 3);
    ctx.moveTo(px + (3 * s) / 4, py + s / 2); ctx.lineTo(px + (3 * s) / 4, py + s - 3);
    ctx.stroke();
  } else if (ch === 'S') {
    ctx.fillStyle = PALETTE.seize; ctx.fillRect(px, py, s, s);
    ctx.strokeStyle = '#9a7a1c'; ctx.lineWidth = 3;
    ctx.strokeRect(px + 6, py + 6, s - 12, s - 12);
    ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px + s / 2, py + 10); ctx.lineTo(px + s / 2, py + s - 10); ctx.stroke();
    ctx.fillStyle = '#1f7a6d';
    ctx.beginPath(); ctx.moveTo(px + s / 2, py + 11); ctx.lineTo(px + s / 2 + 17, py + 17);
    ctx.lineTo(px + s / 2, py + 23); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(140,112,66,0.35)';
    ctx.fillRect(px + 10 + r * 34, py + 14 + r * 30, 5, 3);
    ctx.fillRect(px + 30 + r * 18, py + 40 + r * 12, 5, 3);
  }
  ctx.strokeStyle = PALETTE.grid; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
}

function drawOverlay(ctx, tiles, fill, edge) {
  for (const t of tiles) {
    const px = t.x * TILE, py = t.y * TILE;
    ctx.fillStyle = fill; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = edge; ctx.lineWidth = 2;
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
  }
}

// One silhouette per class: shield, hood, crossbow, pointed hat, wave robe,
// thorn crown for the banner; horns, bulk and hoods for the raiders.
function drawUnitFigure(ctx, unit, cx, cy) {
  const cls = classOf(unit);
  const s = TILE;
  const big = unit.cls === 'brute' || unit.cls === 'warlord';
  const scale = big ? 1.22 : 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  // shadow + team ring
  ctx.fillStyle = 'rgba(40,28,16,0.35)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.34, s * 0.3, s * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? PALETTE.playerRing : PALETTE.enemyRing;
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.ellipse(0, s * 0.33, s * 0.32, s * 0.12, 0, 0, Math.PI * 2); ctx.stroke();
  // body cloak
  ctx.fillStyle = cls.color;
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, s * 0.34);
  ctx.quadraticCurveTo(-s * 0.24, -s * 0.05, -s * 0.11, -s * 0.16);
  ctx.lineTo(s * 0.11, -s * 0.16);
  ctx.quadraticCurveTo(s * 0.24, -s * 0.05, s * 0.2, s * 0.34);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = cls.trim; ctx.lineWidth = 2.5; ctx.stroke();
  // diagonal sash in trim colour, so each cloak reads as a uniform
  ctx.strokeStyle = cls.trim; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-s * 0.13, -s * 0.1); ctx.lineTo(s * 0.14, s * 0.2); ctx.stroke();
  ctx.fillStyle = '#f2d492';
  ctx.beginPath(); ctx.arc(0, s * 0.05, 3.2, 0, Math.PI * 2); ctx.fill();
  // head
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath(); ctx.arc(0, -s * 0.24, s * 0.115, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = cls.trim; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath(); ctx.arc(-s * 0.04, -s * 0.24, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 0.04, -s * 0.24, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = cls.trim;
  const k = unit.cls;
  if (k === 'bulwark') {
    ctx.fillRect(-s * 0.34, -s * 0.2, s * 0.3, s * 0.48); // tower shield
    ctx.fillStyle = '#f2d492'; ctx.fillRect(-s * 0.24, -s * 0.08, s * 0.1, s * 0.24);
    ctx.fillStyle = cls.trim; ctx.fillRect(-s * 0.13, -s * 0.38, s * 0.26, s * 0.1); // helm brim
    ctx.strokeStyle = '#d8d2c4'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(s * 0.2, s * 0.3); ctx.lineTo(s * 0.3, -s * 0.34); ctx.stroke();
  } else if (k === 'skirmisher' || k === 'raider') {
    ctx.beginPath(); ctx.moveTo(-s * 0.15, -s * 0.18); ctx.lineTo(0, -s * 0.44);
    ctx.lineTo(s * 0.15, -s * 0.18); ctx.closePath(); ctx.fill(); // hood
    ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s * 0.16, s * 0.05); ctx.lineTo(s * 0.34, -s * 0.12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.16, s * 0.12); ctx.lineTo(-s * 0.32, s * 0.26); ctx.stroke();
  } else if (k === 'arbalest' || k === 'slinger') {
    ctx.beginPath(); ctx.arc(0, -s * 0.3, s * 0.13, Math.PI, 0); ctx.fill(); // cap
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-s * 0.36, -s * 0.02); ctx.lineTo(s * 0.36, -s * 0.02); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.02); ctx.lineTo(0, s * 0.22); ctx.stroke();
    ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-s * 0.36, -s * 0.02); ctx.lineTo(0, s * 0.1);
    ctx.lineTo(s * 0.36, -s * 0.02); ctx.stroke();
  } else if (k === 'embermage' || k === 'hexer') {
    ctx.beginPath(); ctx.moveTo(-s * 0.19, -s * 0.3); ctx.lineTo(s * 0.06, -s * 0.58);
    ctx.lineTo(s * 0.19, -s * 0.3); ctx.closePath(); ctx.fill(); // pointed hat
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(s * 0.24, s * 0.32); ctx.lineTo(s * 0.3, -s * 0.3); ctx.stroke();
    ctx.fillStyle = k === 'embermage' ? '#f0934a' : '#c9a8e0';
    ctx.beginPath(); ctx.arc(s * 0.31, -s * 0.36, s * 0.09, 0, Math.PI * 2); ctx.fill();
  } else if (k === 'tidepriest' || k === 'mendicant') {
    ctx.strokeStyle = cls.trim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -s * 0.27, s * 0.16, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(s * 0.24, s * 0.32); ctx.lineTo(s * 0.26, -s * 0.34); ctx.stroke();
    ctx.strokeStyle = k === 'tidepriest' ? '#6fb3c9' : '#a8b89a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(s * 0.26, -s * 0.4, s * 0.09, Math.PI * 0.2, Math.PI * 1.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,250,235,0.8)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-s * 0.16, s * 0.2);
    ctx.quadraticCurveTo(-s * 0.05, s * 0.12, s * 0.05, s * 0.2);
    ctx.quadraticCurveTo(s * 0.13, s * 0.26, s * 0.18, s * 0.2); ctx.stroke();
  } else if (k === 'thornwarden') {
    ctx.strokeStyle = cls.trim; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(dir * s * 0.08, -s * 0.34);
      ctx.lineTo(dir * s * 0.22, -s * 0.52); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(dir * s * 0.15, -s * 0.43);
      ctx.lineTo(dir * s * 0.26, -s * 0.4); ctx.stroke();
    }
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(s * 0.22, s * 0.34); ctx.lineTo(s * 0.3, -s * 0.42); ctx.stroke();
    ctx.fillStyle = '#e8e2d2';
    ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.54); ctx.lineTo(s * 0.24, -s * 0.4);
    ctx.lineTo(s * 0.37, -s * 0.4); ctx.closePath(); ctx.fill();
  } else if (k === 'brute' || k === 'warlord') {
    ctx.strokeStyle = cls.trim; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(dir * s * 0.1, -s * 0.32);
      ctx.quadraticCurveTo(dir * s * 0.3, -s * 0.4, dir * s * 0.34, -s * 0.2); ctx.stroke();
    }
    ctx.fillStyle = cls.trim;
    ctx.fillRect(-s * 0.3, -s * 0.14, s * 0.16, s * 0.14);
    ctx.fillRect(s * 0.14, -s * 0.14, s * 0.16, s * 0.14);
    ctx.strokeStyle = '#4a3428'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(s * 0.26, s * 0.3); ctx.lineTo(s * 0.38, -s * 0.2); ctx.stroke();
    if (k === 'warlord') {
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath(); ctx.arc(0, s * 0.02, s * 0.07, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawUnit(ctx, unit, view) {
  const cx = (unit.drawX + 0.5) * TILE + (unit.lungeX || 0);
  const cy = (unit.drawY + 0.5) * TILE + (unit.lungeY || 0);
  const dimmed = unit.acted && view.phase === 'battle';
  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.55;
  drawUnitFigure(ctx, unit, cx, cy);
  ctx.restore();
  if (unit.flash > 0) {
    ctx.fillStyle = 'rgba(255,80,50,' + (unit.flash * 0.45) + ')';
    ctx.beginPath(); ctx.arc(cx, cy, TILE * 0.36, 0, Math.PI * 2); ctx.fill();
  }
  if (view.activeUid === unit.uid) {
    ctx.strokeStyle = PALETTE.activeRing; ctx.lineWidth = 4;
    const px = unit.x * TILE, py = unit.y * TILE;
    ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
  }
  // HP bar + numbers: readable at screenshot size.
  const bw = TILE - 14, bx = cx - bw / 2, by = cy - TILE * 0.52;
  ctx.fillStyle = 'rgba(30,20,12,0.78)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, 9);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = unit.side === 'player' ? '#3fae7d' : '#d9534a';
  if (frac <= 0.3) ctx.fillStyle = '#e0682f';
  ctx.fillRect(bx, by, bw * frac, 7);
  ctx.fillStyle = '#fff8e8';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(unit.hp + '/' + unit.maxHp, cx, by + 7);
  // Status pips: letters, not icons, so the legend can explain them.
  const pips = [];
  if (unit.statuses.marked) pips.push(['M', '#b03a2e']);
  if (unit.statuses.burning) pips.push(['B', '#e0682f']);
  if (unit.statuses.rooted) pips.push(['R', '#4c6b38']);
  if (unit.guarding) pips.push(['G', '#d9a441']);
  if (unit.overwatch) pips.push(['O', '#2e86ab']);
  pips.forEach(([letter, color], i) => {
    const px = cx - TILE * 0.36 + i * 15, py = cy + TILE * 0.3;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(px, py, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff8e8'; ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText(letter, px, py + 3.5);
  });
}

export function drawBoard(ctx, state, view) {
  const { map } = state;
  for (let y = 0; y < map.length; y++) {
    for (let x = 0; x < map[0].length; x++) {
      drawTerrainTile(ctx, tileChar(map, x, y), x * TILE, y * TILE, x, y);
    }
  }
  if (view.threatTiles && view.threatTiles.length) {
    drawOverlay(ctx, view.threatTiles, 'rgba(176,58,46,0.13)', 'rgba(176,58,46,0.25)');
  }
  if (view.moveTiles && view.moveTiles.length) {
    drawOverlay(ctx, view.moveTiles, PALETTE.move, PALETTE.moveEdge);
  }
  if (view.attackTiles && view.attackTiles.length) {
    drawOverlay(ctx, view.attackTiles, PALETTE.attack, PALETTE.attackEdge);
  }
  if (view.abilityTiles && view.abilityTiles.length) {
    drawOverlay(ctx, view.abilityTiles, PALETTE.ability, PALETTE.abilityEdge);
  }
  if (view.path && view.path.length > 1) {
    ctx.fillStyle = PALETTE.path;
    ctx.strokeStyle = 'rgba(90,64,20,0.9)';
    for (const step of view.path.slice(1)) {
      ctx.beginPath();
      ctx.arc((step.x + 0.5) * TILE, (step.y + 0.5) * TILE, 6, 0, Math.PI * 2);
      ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
    }
  }
  if (view.hover) {
    ctx.strokeStyle = PALETTE.hover; ctx.lineWidth = 3;
    ctx.strokeRect(view.hover.x * TILE + 2, view.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  const sorted = state.units.filter((u) => !u.dead)
    .slice().sort((a, b) => a.drawY - b.drawY);
  for (const unit of sorted) drawUnit(ctx, unit, view);
  // Floating combat text.
  ctx.textAlign = 'center';
  for (const floater of view.floaters || []) {
    ctx.globalAlpha = Math.max(0, Math.min(1, floater.life));
    ctx.font = 'bold ' + (floater.big ? 26 : 20) + 'px system-ui, sans-serif';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,20,12,0.85)';
    const fx = (floater.x + 0.5) * TILE, fy = floater.y * TILE - (1 - floater.life) * 34;
    ctx.strokeText(floater.text, fx, fy);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, fx, fy);
    ctx.globalAlpha = 1;
  }
}
