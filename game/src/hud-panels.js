// HUD panels: turn-order strip, unit card, damage forecast, terrain legend
// and the battle log. Plain DOM built with textContent, so names from the
// data modules can never inject markup.

import { classOf, ABILITIES } from './unit-classes.js';
import { terrainAt } from './terrain.js';
import { initiativeOrder } from './turn-order.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function renderTurnOrder(container, state, activeUid) {
  container.textContent = '';
  const label = el('span', 'strip-label', 'Turn order');
  container.appendChild(label);
  for (const unit of initiativeOrder(state.units)) {
    const cls = classOf(unit);
    const chip = el('span', 'turn-chip ' + unit.side +
      (unit.uid === activeUid ? ' active' : '') + (unit.acted ? ' spent' : ''));
    const dot = el('span', 'chip-dot');
    dot.style.background = cls.color;
    chip.appendChild(dot);
    const shortNames = {
      raider: 'Raider', slinger: 'Slinger', brute: 'Brute', hexer: 'Hexer',
      mendicant: 'Mendicant', warlord: 'Vex',
    };
    chip.appendChild(el('span', '', shortNames[unit.cls] || unit.name));
    chip.title = cls.name + ' - speed ' + cls.speed + ' - HP ' + unit.hp + '/' + unit.maxHp;
    container.appendChild(chip);
  }
  const round = el('span', 'strip-round', 'Round ' + state.round);
  container.appendChild(round);
}

export function renderUnitCard(container, state, unit, heading) {
  container.textContent = '';
  if (!unit) {
    container.appendChild(el('p', 'card-empty', 'Hover a unit to inspect it.'));
    return;
  }
  const cls = classOf(unit);
  const title = el('div', 'card-title');
  const swatch = el('span', 'card-swatch');
  swatch.style.background = cls.color;
  title.appendChild(swatch);
  title.appendChild(el('strong', '', unit.name));
  title.appendChild(el('span', 'card-role', cls.name + ' - ' + cls.role));
  container.appendChild(title);
  if (heading) container.appendChild(el('p', 'card-heading', heading));

  const hpRow = el('div', 'hp-row');
  const bar = el('div', 'hp-bar');
  const fill = el('div', 'hp-fill ' + unit.side);
  fill.style.width = Math.max(0, (unit.hp / unit.maxHp) * 100) + '%';
  bar.appendChild(fill);
  hpRow.appendChild(bar);
  hpRow.appendChild(el('span', 'hp-text', unit.hp + ' / ' + unit.maxHp + ' HP'));
  container.appendChild(hpRow);

  const stats = el('div', 'stat-grid');
  const rows = [
    ['Attack', String(cls.atk + (unit.atkBonus || 0))],
    ['Defence', String(cls.def)],
    ['Move', String(cls.move)],
    ['Range', cls.rangeMin === cls.rangeMax ? String(cls.rangeMax) : cls.rangeMin + '-' + cls.rangeMax],
    ['Speed', String(cls.speed)],
    ['Crit', cls.crit + '%'],
  ];
  for (const [name, value] of rows) {
    const cell = el('div', 'stat-cell');
    cell.appendChild(el('span', 'stat-name', name));
    cell.appendChild(el('span', 'stat-value', value));
    stats.appendChild(cell);
  }
  container.appendChild(stats);

  const terrain = terrainAt(state.map, unit.x, unit.y);
  if (terrain) {
    container.appendChild(el('p', 'card-terrain',
      'On ' + terrain.name.toLowerCase() + ': ' + terrain.note));
  }
  const statusNames = [];
  if (unit.statuses.marked) statusNames.push('Marked (+15% hit, +3 dmg taken)');
  if (unit.statuses.burning) statusNames.push('Burning (3 dmg/round)');
  if (unit.statuses.rooted) statusNames.push('Rooted (cannot move)');
  if (unit.guarding) statusNames.push('Shieldwall (-4 dmg to self + neighbours)');
  if (unit.overwatch) statusNames.push('Overwatch (shoots movers in range)');
  if (statusNames.length) {
    container.appendChild(el('p', 'card-status', statusNames.join('  ·  ')));
  }
  container.appendChild(el('p', 'card-blurb', cls.blurb));
  for (const abilityId of cls.abilities) {
    const ability = ABILITIES[abilityId];
    const cd = unit.cooldowns[abilityId] || 0;
    container.appendChild(el('p', 'card-ability',
      ability.name + (cd > 0 ? ' (ready in ' + cd + ')' : '') + ': ' + ability.text));
  }
}

export function renderForecast(container, attacker, defender, forecast) {
  container.textContent = '';
  container.classList.add('visible');
  const aCls = classOf(attacker), dCls = classOf(defender);
  container.appendChild(el('h3', '', 'Forecast: ' + attacker.name + ' → ' + defender.name));
  const main = el('div', 'forecast-main');
  const dmg = el('div', 'forecast-box');
  dmg.appendChild(el('span', 'forecast-big', String(forecast.damage)));
  dmg.appendChild(el('span', 'forecast-cap',
    'damage' + (forecast.lethal ? ' - lethal' : ' (leaves ' + (defender.hp - forecast.damage) + ' HP)')));
  const hit = el('div', 'forecast-box');
  hit.appendChild(el('span', 'forecast-big', forecast.hit + '%'));
  hit.appendChild(el('span', 'forecast-cap', 'to hit'));
  const crit = el('div', 'forecast-box');
  crit.appendChild(el('span', 'forecast-big', forecast.crit + '%'));
  crit.appendChild(el('span', 'forecast-cap', 'crit for ' + forecast.critDamage));
  main.append(dmg, hit, crit);
  container.appendChild(main);
  if (forecast.reasons.length) {
    container.appendChild(el('p', 'forecast-why', 'Why: ' + forecast.reasons.join('; ') + '.'));
  } else {
    container.appendChild(el('p', 'forecast-why', 'Why: open ground, no modifiers.'));
  }
  if (forecast.counter) {
    container.appendChild(el('p', 'forecast-counter',
      'Counterattack: ' + defender.name + ' (' + dCls.name + ') strikes back for ' +
      forecast.counter.damage + ' at ' + forecast.counter.hit + '% if still standing.'));
  } else {
    container.appendChild(el('p', 'forecast-counter',
      'No counterattack: ' + defender.name + ' cannot reach ' + attacker.name + ' (' + aCls.name + ') from there.'));
  }
  container.appendChild(el('p', 'forecast-hint', 'Click target again to strike. Esc cancels.'));
}

export function hideForecast(container) {
  container.textContent = '';
  container.classList.remove('visible');
}

export function renderLegend(container) {
  container.textContent = '';
  const items = [
    ['#7d9b5e', 'Thornwood: move 2, cover -20% hit'],
    ['#c2a06b', 'High ground: +12% hit, +2 dmg'],
    ['#3d7f96', 'Brine: impassable, shove-in hurts'],
    ['#b8ab90', 'Fort: cover, +2 def, heals 5'],
    ['#4a3a34', 'Cinders: 4 dmg if you end there'],
    ['#8d8578', 'Ruin wall: blocks shots'],
    ['#e4c65b', 'Banner stone: seize point'],
    ['#e8dcc0', 'Road: first tile free'],
  ];
  for (const [color, text] of items) {
    const row = el('div', 'legend-row');
    const swatch = el('span', 'legend-swatch');
    swatch.style.background = color;
    row.appendChild(swatch);
    row.appendChild(el('span', '', text));
    container.appendChild(row);
  }
}

export function appendLog(container, text, kind) {
  const line = el('div', 'log-line ' + (kind || ''), text);
  container.prepend(line);
  while (container.children.length > 40) container.lastChild.remove();
}
