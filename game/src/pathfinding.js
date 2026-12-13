// Movement: Dijkstra over terrain costs. Enemies block the way through,
// allies can be passed but not stopped on. Roads give one free tile.

import { terrainAt, tileChar } from './terrain.js';
import { classOf } from './unit-classes.js';

function key(x, y) { return x + ',' + y; }

export function unitAt(units, x, y) {
  return units.find((u) => !u.dead && u.x === x && u.y === y) || null;
}

// Returns a Map of "x,y" -> {x, y, cost, parent} for every tile the unit can
// reach with `budget` movement, including its own tile at cost 0.
export function reachableTiles(map, units, unit, budget) {
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, parent: null, roadUsed: false };
  best.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const terrain = terrainAt(map, nx, ny);
      if (!terrain || terrain.cost === Infinity) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      let step = terrain.cost;
      let roadUsed = cur.roadUsed;
      if (tileChar(map, nx, ny) === '=' && !roadUsed) { step = 0; roadUsed = true; }
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const k = key(nx, ny);
      const seen = best.get(k);
      if (seen && seen.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, parent: cur, roadUsed };
      best.set(k, node);
      frontier.push(node);
    }
  }
  // Cannot stop on an occupied tile (other than your own).
  for (const [k, node] of best) {
    const occupant = unitAt(units, node.x, node.y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

export function pathTo(reachable, x, y) {
  let node = reachable.get(key(x, y));
  if (!node) return null;
  const path = [];
  while (node) { path.unshift({ x: node.x, y: node.y }); node = node.parent; }
  return path;
}

// Every tile a unit could attack from where it stands (for range overlays).
export function attackTilesFrom(map, x, y, rangeMin, rangeMax) {
  const tiles = [];
  for (let ty = 0; ty < map.length; ty++) {
    for (let tx = 0; tx < map[0].length; tx++) {
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d >= rangeMin && d <= rangeMax) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

// Threatened tiles if the unit first moves anywhere it can reach: the union
// the player needs to respect when the enemy phase looms.
export function threatTiles(map, units, unit) {
  const cls = classOf(unit);
  const reach = reachableTiles(map, units, unit, unit.moveLeft);
  const seen = new Set();
  const out = [];
  for (const node of reach.values()) {
    for (const t of attackTilesFrom(map, node.x, node.y, cls.rangeMin, cls.rangeMax)) {
      const k = key(t.x, t.y);
      if (!seen.has(k)) { seen.add(k); out.push(t); }
    }
  }
  return out;
}
