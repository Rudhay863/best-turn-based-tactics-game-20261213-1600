// Enemy brain: each raider weighs every tile it can reach against every
// bannerfolk it could strike from there, using the same forecast maths the
// player sees. It favours kills, wounded targets, cover, and high ground,
// and it keeps healers behind the line and hexers off their own friends.

import { classOf } from './unit-classes.js';
import { terrainAt, tileChar, hasLineOfSight, manhattan } from './terrain.js';
import { reachableTiles, pathTo } from './pathfinding.js';
import { forecastAttack } from './combat-forecast.js';

function crossTiles(x, y) {
  return [{ x, y }, { x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }];
}

function groundValue(state, unit, x, y) {
  const terrain = terrainAt(state.map, x, y);
  let value = 0;
  if (terrain) value += terrain.cover * 0.06 + terrain.def * 1.2;
  if (tileChar(state.map, x, y) === 'H') value += 1.5;
  if (tileChar(state.map, x, y) === 'X') value -= 5;
  if (tileChar(state.map, x, y) === 'T') value += 2;
  // Standing in a cluster invites a cinderburst; spread out a little.
  for (const ally of state.units) {
    if (!ally.dead && ally.side === unit.side && ally !== unit &&
        Math.abs(ally.x - x) + Math.abs(ally.y - y) <= 1) value -= 0.7;
  }
  return value;
}

function tryBurst(state, unit, from) {
  if (!classOf(unit).abilities.includes('cinderburst')) return null;
  if ((unit.cooldowns.cinderburst || 0) > 0) return null;
  let best = null;
  for (let ty = 0; ty < state.map.length; ty++) {
    for (let tx = 0; tx < state.map[0].length; tx++) {
      if (Math.abs(tx - from.x) + Math.abs(ty - from.y) > 3) continue;
      let score = 0, hits = 0;
      for (const tile of crossTiles(tx, ty)) {
        const victim = state.units.find((u) => !u.dead && u.x === tile.x && u.y === tile.y);
        if (!victim) continue;
        if (victim.side !== unit.side) { score += Math.min(8, victim.hp) + (victim.hp <= 8 ? 9 : 0); hits++; }
        else score -= 10;
      }
      if (hits >= 2 && (!best || score > best.score)) {
        best = { type: 'cinderburst', tile: { x: tx, y: ty }, score };
      }
    }
  }
  return best;
}

function tryMend(state, unit, from) {
  if (!classOf(unit).abilities.includes('mend')) return null;
  if ((unit.cooldowns.mend || 0) > 0) return null;
  let best = null;
  for (const ally of state.units) {
    if (ally.dead || ally.side !== unit.side || ally === unit) continue;
    const missing = ally.maxHp - ally.hp;
    if (missing < 6) continue;
    if (Math.abs(ally.x - from.x) + Math.abs(ally.y - from.y) > 3) continue;
    const score = Math.min(12, missing) + (ally.hp <= 10 ? 6 : 0);
    if (!best || score > best.score) best = { type: 'mend', target: ally, score };
  }
  return best;
}

// Plan one activation: where to walk, then what to do. Pure: the controller
// animates and resolves the plan, so the AI never touches the real board.
export function planEnemyActivation(state, unit) {
  const cls = classOf(unit);
  const budget = unit.statuses.rooted ? 0 : unit.moveLeft;
  const reach = reachableTiles(state.map, state.units, unit, budget);
  const foes = state.units.filter((u) => !u.dead && u.side !== unit.side);
  let best = null;

  for (const node of reach.values()) {
    const ghost = { ...unit, x: node.x, y: node.y };
    const ground = groundValue(state, unit, node.x, node.y);
    const nearestFoe = Math.min(...foes.map((f) => manhattan(ghost, f)));
    // Approach pressure: ranged units keep their distance, blades close in.
    const approach = cls.rangeMax > 1
      ? -Math.abs(nearestFoe - cls.rangeMax) * 0.8
      : -nearestFoe * 1.1;
    let candidate = { node, action: { type: 'wait' }, score: ground + approach };

    const mend = tryMend(state, unit, node);
    if (mend && ground + mend.score > candidate.score) {
      candidate = { node, action: mend, score: ground + mend.score };
    }
    const burst = tryBurst(state, unit, node);
    if (burst && ground + burst.score > candidate.score) {
      candidate = { node, action: burst, score: ground + burst.score };
    }
    for (const foe of foes) {
      const dist = manhattan(ghost, foe);
      if (dist < cls.rangeMin || dist > cls.rangeMax) continue;
      if (cls.rangeMax > 1 && !hasLineOfSight(state.map, node.x, node.y, foe.x, foe.y)) continue;
      const forecast = forecastAttack(state, ghost, foe, {});
      let score = ground + forecast.expected * 1.6;
      if (forecast.lethal && forecast.hit >= 60) score += 14;
      score += (1 - foe.hp / foe.maxHp) * 5; // focus the wounded
      if (foe.cls === 'tidepriest') score += 2.5; // kill the healer
      if (score > candidate.score) {
        candidate = { node, action: { type: 'attack', target: foe }, score };
      }
    }
    if (!best || candidate.score > best.score) best = candidate;
  }

  return { path: pathTo(reach, best.node.x, best.node.y), action: best.action };
}
