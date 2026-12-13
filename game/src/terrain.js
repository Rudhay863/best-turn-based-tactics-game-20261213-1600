// Terrain: every tile type, what it costs to cross, and how it bends a fight.
// The legend in the HUD and the forecast panel both read from this table, so
// what the player is told is exactly what the combat maths uses.

export const TERRAIN = {
  '.': { id: 'plain', name: 'Salt flat', cost: 1, cover: 0, def: 0, hit: 0,
         note: 'Open ground. No cover either way.' },
  '=': { id: 'road', name: 'Banner road', cost: 1, cover: 0, def: 0, hit: 0,
         note: 'Firm footing: crossing the first road tile each move is free.' },
  'F': { id: 'forest', name: 'Thornwood', cost: 2, cover: 20, def: 1, hit: 0,
         note: 'Cover: attackers suffer -20% hit, defender +1 defence.' },
  'H': { id: 'hill', name: 'High ground', cost: 2, cover: 0, def: 1, hit: 12,
         note: 'Attacking downhill: +12% hit, +2 damage, +1 defence.' },
  'T': { id: 'fort', name: 'Watch fort', cost: 1, cover: 15, def: 2, hit: 0,
         note: 'Cover -15% hit, +2 defence, heals 5 HP when your activation starts.' },
  '~': { id: 'water', name: 'Brine channel', cost: Infinity, cover: 0, def: 0, hit: 0,
         note: 'Impassable. Shoved in: 6 damage and washed to the nearest bank.' },
  'X': { id: 'cinders', name: 'Cinder bed', cost: 1, cover: 0, def: 0, hit: 0,
         note: 'Hot ash: ending an activation here burns for 4 damage.' },
  '#': { id: 'wall', name: 'Ruin wall', cost: Infinity, cover: 0, def: 0, hit: 0,
         note: 'Impassable and blocks ranged line of sight.' },
  'S': { id: 'seize', name: 'Banner stone', cost: 1, cover: 10, def: 1, hit: 0,
         note: 'Seize point. Stand here to claim the field.' },
};

export function terrainAt(map, x, y) {
  if (y < 0 || y >= map.length || x < 0 || x >= map[0].length) return null;
  return TERRAIN[map[y][x]] || TERRAIN['.'];
}

export function tileChar(map, x, y) {
  if (y < 0 || y >= map.length || x < 0 || x >= map[0].length) return '#';
  return map[y][x];
}

export function isPassable(map, x, y) {
  const t = terrainAt(map, x, y);
  return t !== null && t.cost !== Infinity;
}

// Line of sight for ranged attacks: ruin walls block, thornwood does not
// (it gives cover instead). Bresenham walk between tile centres.
export function hasLineOfSight(map, x0, y0, x1, y1) {
  let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  let sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy, x = x0, y = y0;
  for (let guard = 0; guard < 64; guard++) {
    if (x === x1 && y === y1) return true;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (!(x === x1 && y === y1) && tileChar(map, x, y) === '#') return false;
  }
  return true;
}

export function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}
