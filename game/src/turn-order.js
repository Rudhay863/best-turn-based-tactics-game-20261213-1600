// Initiative: units activate one at a time, fastest first, banner and
// raiders interleaved. The strip at the top of the screen is this list,
// so the player always knows who moves next and can plan around it.

import { classOf } from './unit-classes.js';

export function initiativeOrder(units) {
  return units
    .filter((u) => !u.dead)
    .slice()
    .sort((a, b) => {
      const speedDiff = classOf(b).speed - classOf(a).speed;
      if (speedDiff !== 0) return speedDiff;
      if (a.side !== b.side) return a.side === 'player' ? -1 : 1;
      return a.uid < b.uid ? -1 : 1;
    });
}

// The next unit still to act this round, or null when the round is spent.
export function nextToAct(units) {
  return initiativeOrder(units).find((u) => !u.acted) || null;
}

export function startRound(units) {
  for (const unit of units) {
    unit.acted = false;
    unit.moved = false;
    unit.moveLeft = classOf(unit).move;
    for (const key of Object.keys(unit.cooldowns)) {
      if (unit.cooldowns[key] > 0) unit.cooldowns[key] -= 1;
    }
    for (const key of Object.keys(unit.statuses)) {
      unit.statuses[key] -= 1;
      if (unit.statuses[key] <= 0) delete unit.statuses[key];
    }
  }
}
