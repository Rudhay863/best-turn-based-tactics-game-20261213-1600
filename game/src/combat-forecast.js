// Combat maths and the forecast the player reads before committing.
// Every modifier is named in plain words, so a miss never feels arbitrary:
// the forecast says which trees, hills, marks and guards bent the shot.

import { classOf } from './unit-classes.js';
import { terrainAt, tileChar, manhattan } from './terrain.js';

export function isFlanked(units, attacker, defender) {
  // A foe is flanked when another of the attacker's allies stands opposite.
  const dx = Math.sign(defender.x - attacker.x);
  const dy = Math.sign(defender.y - attacker.y);
  if (dx !== 0 && dy !== 0) return false;
  return units.some((u) => !u.dead && u.side === attacker.side && u !== attacker &&
    u.x === defender.x + dx && u.y === defender.y + dy);
}

export function guardBonus(units, defender) {
  // A guarding Bulwark shields itself and adjacent allies for 4.
  const shielded = units.some((u) => !u.dead && u.side === defender.side &&
    u.guarding && manhattan(u, defender) <= 1);
  return shielded ? 4 : 0;
}

// options: { piercing: ignore cover, bonusDamage: flat extra }
export function forecastAttack(state, attacker, defender, options) {
  const opts = options || {};
  const aCls = classOf(attacker);
  const dCls = classOf(defender);
  const aTile = terrainAt(state.map, attacker.x, attacker.y);
  const dTile = terrainAt(state.map, defender.x, defender.y);
  const reasons = [];

  let hit = aCls.hit;
  if (aTile && aTile.hit) { hit += aTile.hit; reasons.push('high ground +' + aTile.hit + '% hit'); }
  if (dTile && dTile.cover && !opts.piercing) {
    hit -= dTile.cover;
    reasons.push(dTile.name.toLowerCase() + ' cover -' + dTile.cover + '% hit');
  }
  if (opts.piercing && dTile && dTile.cover) reasons.push('piercing bolt ignores cover');
  if (defender.statuses.marked) { hit += 15; reasons.push('hunter mark +15% hit'); }
  hit = Math.max(5, Math.min(100, hit));

  let damage = aCls.atk + (attacker.atkBonus || 0) - dCls.def - (dTile ? dTile.def : 0);
  if (dTile && dTile.def) reasons.push(dTile.name.toLowerCase() + ' +' + dTile.def + ' defence');
  if (tileChar(state.map, attacker.x, attacker.y) === 'H') {
    damage += 2; reasons.push('downhill strike +2 damage');
  }
  if (defender.statuses.marked) { damage += 3; reasons.push('marked prey +3 damage'); }
  const flanked = isFlanked(state.units, attacker, defender);
  if (flanked) {
    const bonus = attacker.cls === 'skirmisher' ? 4 : 2;
    damage += bonus;
    reasons.push('flanked +' + bonus + ' damage');
  }
  const guard = guardBonus(state.units, defender);
  if (guard) { damage -= guard; reasons.push('shieldwall -' + guard + ' damage'); }
  if (opts.bonusDamage) damage += opts.bonusDamage;
  damage = Math.max(1, damage);

  const crit = aCls.crit + (flanked ? 10 : 0);
  const critDamage = Math.round(damage * 1.6);

  // Counterattack: defender strikes back if the attacker is in its reach.
  let counter = null;
  const dist = manhattan(attacker, defender);
  if (!opts.noCounter && dist >= dCls.rangeMin && dist <= dCls.rangeMax) {
    const back = forecastAttack(state, defender, attacker, { noCounter: true });
    counter = { damage: back.damage, hit: back.hit, crit: back.crit };
  }

  return {
    hit, damage, crit, critDamage, reasons, counter, flanked,
    lethal: damage >= defender.hp,
    expected: Math.round((hit / 100) * damage * 10) / 10,
  };
}

// Roll one attack. rng is injected so screenshot scenes stay deterministic.
export function resolveAttack(state, attacker, defender, forecast, rng) {
  const roll = Math.floor(rng() * 100) + 1;
  if (roll > forecast.hit) {
    return { hit: false, roll, damage: 0, crit: false,
             why: 'rolled ' + roll + ' vs ' + forecast.hit + '% to hit' };
  }
  const crit = Math.floor(rng() * 100) + 1 <= forecast.crit;
  const damage = crit ? forecast.critDamage : forecast.damage;
  defender.hp -= damage;
  defender.flash = 1;
  if (defender.hp <= 0) { defender.hp = 0; defender.dead = true; }
  return { hit: true, roll, damage, crit,
           why: 'rolled ' + roll + ' vs ' + forecast.hit + '% to hit' };
}
