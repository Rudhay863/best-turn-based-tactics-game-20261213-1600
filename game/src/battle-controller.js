// Battle controller: owns the state, runs activations in initiative order,
// resolves moves, attacks and abilities, drives the enemy AI, and renders
// through board-render.js + hud-panels.js. Screenshot scenes (?shot=...) set
// up deterministic mid-battle states through the same code paths.

import { MISSIONS, skirmishMission } from './missions.js';
import { PLAYER_CLASSES, ABILITIES, classOf, makeUnit } from './unit-classes.js';
import { terrainAt, tileChar, hasLineOfSight, manhattan } from './terrain.js';
import { reachableTiles, pathTo, attackTilesFrom, threatTiles, unitAt } from './pathfinding.js';
import { forecastAttack, resolveAttack } from './combat-forecast.js';
import { planEnemyActivation } from './enemy-ai.js';
import { nextToAct, startRound } from './turn-order.js';
import { drawBoard, TILE } from './board-render.js';
import {
  renderTurnOrder, renderUnitCard, renderForecast, hideForecast,
  renderLegend, appendLog,
} from './hud-panels.js';
import { bindBoardInput, bindKeys, CONTROLS_TEXT } from './input-controls.js';
import { playSound, setMuted, isMuted } from './sound-synth.js';
import { DIFFICULTIES, loadProgress, saveProgress, seededRng, dailySeed } from './campaign-state.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const els = {
  strip: document.getElementById('turn-strip'),
  card: document.getElementById('unit-card'),
  forecast: document.getElementById('forecast'),
  actions: document.getElementById('action-bar'),
  log: document.getElementById('battle-log'),
  banner: document.getElementById('active-banner'),
  phase: document.getElementById('phase-banner'),
  overlay: document.getElementById('screen-overlay'),
  objective: document.getElementById('objective-text'),
  objectiveSub: document.getElementById('objective-sub'),
  missionLine: document.getElementById('mission-line'),
  threatBtn: document.getElementById('btn-threat'),
  soundBtn: document.getElementById('btn-sound'),
};
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  map: MISSIONS[0].map, units: [], round: 1, mission: MISSIONS[0],
  missionIndex: 0, phase: 'title', activeUid: null, mode: 'move',
  abilityId: null, pending: null, hover: null, cursor: { x: 1, y: 4 },
  floaters: [], animating: false, showThreat: false, undo: null,
  progress: loadProgress(), rng: Math.random, inspectedUid: null,
  stats: { dealt: 0, taken: 0, kills: 0 },
};
state.difficulty = DIFFICULTIES[state.progress.difficulty] || DIFFICULTIES.banner;
setMuted(Boolean(state.progress.muted));

function activeUnit() {
  return state.units.find((u) => u.uid === state.activeUid && !u.dead) || null;
}
function log(text, kind) { appendLog(els.log, text, kind); }
function floater(x, y, text, color, big) {
  state.floaters.push({ x, y, text, color, big: Boolean(big), life: 1 });
}
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, reducedMotion ? 0 : ms));
}
function showPhase(text) {
  els.phase.textContent = text;
  els.phase.hidden = false;
  els.phase.style.opacity = '1';
  setTimeout(() => { els.phase.style.opacity = '0'; }, reducedMotion ? 60 : 750);
  setTimeout(() => { els.phase.hidden = true; }, reducedMotion ? 120 : 1050);
}

// ---------- mission setup ----------

function buildUnits(mission) {
  const units = [];
  mission.players.forEach((spot, i) => {
    units.push(makeUnit(spot.cls, 'player', spot.x, spot.y, i + 1, state.difficulty));
  });
  mission.enemies.forEach((spot, i) => {
    units.push(makeUnit(spot.cls, 'enemy', spot.x, spot.y, i + 1, state.difficulty));
  });
  return units;
}

function startMission(mission, missionIndex) {
  state.mission = mission;
  state.missionIndex = missionIndex;
  state.map = mission.map;
  state.units = buildUnits(mission);
  state.round = 1;
  state.phase = 'battle';
  state.mode = 'move';
  state.pending = null;
  state.floaters = [];
  state.stats = { dealt: 0, taken: 0, kills: 0 };
  els.overlay.hidden = true;
  els.log.textContent = '';
  els.missionLine.textContent = mission.title + ' - ' + state.difficulty.name + ' difficulty';
  els.objective.textContent = mission.objectiveText;
  log(mission.title + ': ' + mission.brief, 'big');
  showPhase(mission.title.replace(/^\d+\.\s*/, ''));
  nextActivation();
}

function objectiveSubText() {
  const foes = state.units.filter((u) => !u.dead && u.side === 'enemy').length;
  const banner = state.units.filter((u) => !u.dead && u.side === 'player').length;
  let text = 'Banner ' + banner + ' standing - raiders ' + foes + ' standing';
  if (state.mission.objective === 'survive') {
    text += ' - hold to round ' + (state.mission.surviveRounds + 1) +
      ' (now round ' + state.round + ')';
  }
  if (state.mission.objective === 'seize') text += ' - end an activation on the gold stone';
  return text;
}

// ---------- activation flow ----------

function checkBattleEnd() {
  if (state.phase !== 'battle') return true;
  const players = state.units.filter((u) => !u.dead && u.side === 'player');
  const enemies = state.units.filter((u) => !u.dead && u.side === 'enemy');
  if (players.length === 0) { endBattle(false, 'The banner has fallen.'); return true; }
  if (state.mission.objective === 'boss') {
    const boss = state.units.find((u) => u.cls === 'warlord');
    if (boss && boss.dead) { endBattle(true, 'Vex is down. The salt flats are yours.'); return true; }
  }
  if (enemies.length === 0) { endBattle(true, 'Every raider routed.'); return true; }
  return false;
}

function endBattle(won, reason) {
  state.phase = 'over';
  state.activeUid = null;
  playSound(won ? 'victory' : 'defeat');
  showPhase(won ? 'Victory' : 'Defeat');
  log((won ? 'Victory. ' : 'Defeat. ') + reason, 'big');
  if (won && state.missionIndex >= 0) {
    state.progress.cleared[state.mission.id] = true;
    state.progress.unlocked = Math.max(state.progress.unlocked,
      Math.min(MISSIONS.length, state.missionIndex + 2));
    saveProgress(state.progress);
  }
  refreshHud();
  setTimeout(() => showEndScreen(won, reason), reducedMotion ? 50 : 1100);
}

async function nextActivation() {
  if (checkBattleEnd()) return;
  let unit = nextToAct(state.units);
  if (!unit) {
    // Round end: burning ticks, reinforcements, survive check.
    for (const u of state.units) {
      if (!u.dead && u.statuses.burning) {
        hurt(u, 3, 'burning');
        log(u.name + ' burns for 3.', u.side === 'player' ? 'bad' : 'good');
      }
    }
    if (checkBattleEnd()) return;
    state.round += 1;
    if (state.mission.objective === 'survive' &&
        state.round > state.mission.surviveRounds) {
      endBattle(true, 'Relief has arrived. The fort still flies your banner.');
      return;
    }
    for (const wave of state.mission.reinforcements || []) {
      if (wave.round === state.round) {
        wave.units.forEach((spot, i) => {
          const fresh = makeUnit(spot.cls, 'enemy', spot.x, spot.y,
            50 + state.round * 10 + i, state.difficulty);
          state.units.push(fresh);
        });
        log('More raiders crest the ridge!', 'bad');
        showPhase('Reinforcements');
      }
    }
    startRound(state.units);
    log('Round ' + state.round + ' begins.', 'big');
    unit = nextToAct(state.units);
    if (!unit) return;
  }
  beginActivation(unit);
}

function beginActivation(unit) {
  state.activeUid = unit.uid;
  state.mode = 'move';
  state.abilityId = null;
  state.pending = null;
  state.inspectedUid = unit.uid;
  unit.hasActed = false;
  unit.guarding = false;
  unit.overwatch = false;
  unit.moveLeft = unit.statuses.rooted ? 0 : classOf(unit).move;
  if (unit.statuses.rooted) log(unit.name + ' is rooted in thorns and cannot move.',
    unit.side === 'player' ? 'bad' : 'good');
  if (tileChar(state.map, unit.x, unit.y) === 'T' && unit.hp < unit.maxHp) {
    unit.hp = Math.min(unit.maxHp, unit.hp + 5);
    floater(unit.x, unit.y, '+5 fort', '#7dd8a8');
    log(unit.name + ' rests in the fort: +5 HP.', 'good');
  }
  state.undo = { x: unit.x, y: unit.y, moveLeft: unit.moveLeft };
  playSound('turn');
  refreshHud();
  if (unit.side === 'enemy') {
    state.animating = true;
    refreshHud();
    setTimeout(() => runEnemyActivation(unit), reducedMotion ? 30 : 420);
  }
}

async function endActivation() {
  const unit = activeUnit();
  if (!unit || state.animating) return;
  finishActivation(unit);
}

function finishActivation(unit) {
  if (tileChar(state.map, unit.x, unit.y) === 'X' && !unit.dead) {
    hurt(unit, 4, 'cinders');
    log(unit.name + ' ends in the cinder bed: 4 burn damage.',
      unit.side === 'player' ? 'bad' : 'good');
  }
  unit.acted = true;
  state.pending = null;
  hideForecast(els.forecast);
  if (unit.side === 'player' && state.mission.objective === 'seize' &&
      tileChar(state.map, unit.x, unit.y) === 'S' && !unit.dead) {
    endBattle(true, unit.name + ' plants the banner on the stone.');
    return;
  }
  if (checkBattleEnd()) return;
  nextActivation();
}

function hurt(unit, amount, source) {
  unit.hp -= amount;
  unit.flash = 1;
  floater(unit.x, unit.y, '-' + amount + (source ? ' ' + source : ''), '#ff9a7a');
  if (unit.side === 'player') state.stats.taken += amount;
  if (unit.hp <= 0 && !unit.dead) {
    unit.hp = 0;
    unit.dead = true;
    playSound('death');
    log(unit.name + ' (' + classOf(unit).name + ') falls.',
      unit.side === 'player' ? 'bad' : 'good');
    if (unit.side === 'enemy') state.stats.kills += 1;
  }
}

// ---------- movement ----------

async function animateMove(unit, path) {
  state.animating = true;
  for (const step of path.slice(1)) {
    unit.x = step.x; unit.y = step.y;
    playSound('step');
    const startX = unit.drawX, startY = unit.drawY;
    const frames = reducedMotion ? 1 : 7;
    for (let f = 1; f <= frames; f++) {
      unit.drawX = startX + (step.x - startX) * (f / frames);
      unit.drawY = startY + (step.y - startY) * (f / frames);
      await wait(16);
    }
    unit.drawX = step.x; unit.drawY = step.y;
    await maybeOverwatchShot(unit);
    if (unit.dead) break;
  }
  state.animating = false;
  refreshHud();
}

async function maybeOverwatchShot(mover) {
  for (const watcher of state.units) {
    if (watcher.dead || !watcher.overwatch || watcher.side === mover.side) continue;
    const cls = classOf(watcher);
    const dist = manhattan(watcher, mover);
    if (dist < cls.rangeMin || dist > cls.rangeMax) continue;
    if (!hasLineOfSight(state.map, watcher.x, watcher.y, mover.x, mover.y)) continue;
    watcher.overwatch = false;
    log(watcher.name + ' fires on overwatch at ' + mover.name + '!',
      watcher.side === 'player' ? 'good' : 'bad');
    await strike(watcher, mover, {});
    return;
  }
}

async function moveActiveTo(x, y) {
  const unit = activeUnit();
  if (!unit || unit.side !== 'player' || state.animating) return;
  const reach = reachableTiles(state.map, state.units, unit, unit.moveLeft);
  const node = reach.get(x + ',' + y);
  if (!node || (x === unit.x && y === unit.y)) return;
  const path = pathTo(reach, x, y);
  unit.moveLeft -= node.cost;
  unit.moved = true;
  state.pending = null;
  hideForecast(els.forecast);
  await animateMove(unit, path);
  if (!unit.dead && checkBattleEnd()) return;
  refreshHud();
}

function undoMove() {
  const unit = activeUnit();
  if (!unit || unit.side !== 'player' || state.animating || unit.hasActed) return;
  if (!state.undo || (unit.x === state.undo.x && unit.y === state.undo.y)) return;
  unit.x = state.undo.x; unit.y = state.undo.y;
  unit.drawX = unit.x; unit.drawY = unit.y;
  unit.moveLeft = state.undo.moveLeft;
  unit.moved = false;
  state.pending = null;
  hideForecast(els.forecast);
  log(unit.name + ' retraces their steps (undo).');
  playSound('select');
  refreshHud();
}

// ---------- combat resolution ----------

async function strike(attacker, defender, options) {
  const forecast = forecastAttack(state, attacker, defender, options);
  attacker.lungeX = Math.sign(defender.x - attacker.x) * 14;
  attacker.lungeY = Math.sign(defender.y - attacker.y) * 14;
  playSound('swing');
  await wait(140);
  attacker.lungeX = 0; attacker.lungeY = 0;
  const result = resolveAttack(state, attacker, defender, forecast, state.rng);
  if (result.hit) {
    playSound(result.crit ? 'crit' : 'hit');
    floater(defender.x, defender.y,
      (result.crit ? 'CRIT ' : '') + '-' + result.damage,
      result.crit ? '#ffd24a' : '#ffffff', result.crit);
    if (attacker.side === 'player') state.stats.dealt += result.damage;
    log(attacker.name + ' hits ' + defender.name + ' for ' + result.damage +
      (result.crit ? ' (critical)' : '') + ' - ' + result.why + '.',
      attacker.side === 'player' ? 'good' : 'bad');
    if (defender.dead) {
      playSound('death');
      log(defender.name + ' (' + classOf(defender).name + ') falls.',
        defender.side === 'player' ? 'bad' : 'good');
      if (defender.side === 'enemy') state.stats.kills += 1;
    }
  } else {
    playSound('miss');
    floater(defender.x, defender.y, 'MISS', '#c9b896');
    log(attacker.name + ' misses ' + defender.name + ' - ' + result.why +
      (forecast.reasons.length ? ' (' + forecast.reasons.join('; ') + ')' : '') + '.',
      attacker.side === 'player' ? 'bad' : 'good');
  }
  refreshHud();
  await wait(260);
  // Counterattack, if the defender stands and can reach.
  if (!defender.dead && !attacker.dead && forecast.counter && !options.noCounter) {
    const back = forecastAttack(state, defender, attacker, { noCounter: true });
    defender.lungeX = Math.sign(attacker.x - defender.x) * 12;
    defender.lungeY = Math.sign(attacker.y - defender.y) * 12;
    await wait(120);
    defender.lungeX = 0; defender.lungeY = 0;
    const counterResult = resolveAttack(state, defender, attacker, back, state.rng);
    if (counterResult.hit) {
      playSound('hit');
      floater(attacker.x, attacker.y, '-' + counterResult.damage + ' counter', '#ffb08a');
      log(defender.name + ' counterattacks ' + attacker.name + ' for ' +
        counterResult.damage + '.', defender.side === 'player' ? 'good' : 'bad');
      if (attacker.dead) {
        playSound('death');
        log(attacker.name + ' falls to the counterattack.',
          attacker.side === 'player' ? 'bad' : 'good');
        if (attacker.side === 'enemy') state.stats.kills += 1;
      }
    } else {
      floater(attacker.x, attacker.y, 'counter misses', '#c9b896');
      log(defender.name + ' counterattacks and misses (' + counterResult.why + ').');
    }
    refreshHud();
    await wait(220);
  }
  return result;
}

function pushUnit(unit, dx, dy, distance, sourceName) {
  for (let step = 0; step < distance; step++) {
    const nx = unit.x + dx, ny = unit.y + dy;
    const ch = tileChar(state.map, nx, ny);
    const occupant = unitAt(state.units, nx, ny);
    if (ch === '~') {
      hurt(unit, 6, 'brine');
      log(sourceName + ' shoves ' + unit.name + ' into the brine: 6 damage, washed ashore.',
        unit.side === 'enemy' ? 'good' : 'bad');
      // Wash to the nearest free bank tile.
      let best = null;
      for (let y = 0; y < state.map.length; y++) {
        for (let x = 0; x < state.map[0].length; x++) {
          const t = terrainAt(state.map, x, y);
          if (!t || t.cost === Infinity || unitAt(state.units, x, y)) continue;
          const d = Math.abs(x - nx) + Math.abs(y - ny);
          if (!best || d < best.d) best = { x, y, d };
        }
      }
      if (best && !unit.dead) {
        unit.x = best.x; unit.y = best.y; unit.drawX = best.x; unit.drawY = best.y;
      }
      return;
    }
    if (ch === '#' || occupant || nx < 0 || ny < 0 ||
        ny >= state.map.length || nx >= state.map[0].length) {
      hurt(unit, 3, 'slam');
      log(unit.name + ' slams into ' + (occupant ? occupant.name : 'the ruin wall') +
        ': +3 damage.', unit.side === 'enemy' ? 'good' : 'bad');
      return;
    }
    unit.x = nx; unit.y = ny; unit.drawX = nx; unit.drawY = ny;
    if (ch === 'X') log(unit.name + ' is shoved onto the cinders.', 'big');
  }
}

async function useAbility(unit, abilityId, target, tile) {
  const ability = ABILITIES[abilityId];
  unit.cooldowns[abilityId] = ability.cooldown + 1;
  state.pending = null;
  hideForecast(els.forecast);
  if (abilityId === 'shieldwall') {
    unit.guarding = true;
    unit.hasActed = true;
    floater(unit.x, unit.y, 'SHIELDWALL', '#f2d492');
    log(unit.name + ' raises the shieldwall: neighbours take 4 less damage.', 'good');
    playSound('select');
  } else if (abilityId === 'dash') {
    unit.moveLeft += 3;
    floater(unit.x, unit.y, 'DASH +3', '#9fd8b8');
    log(unit.name + ' dashes: +3 movement, action still ready.', 'good');
    playSound('step');
    state.mode = 'move';
    refreshHud();
    return; // dash does not spend the action
  } else if (abilityId === 'overwatch') {
    unit.overwatch = true;
    unit.hasActed = true;
    floater(unit.x, unit.y, 'OVERWATCH', '#8fd0e8');
    log(unit.name + ' sets overwatch over range ' + classOf(unit).rangeMax + '.', 'good');
    playSound('select');
    finishActivation(unit);
    return;
  } else if (abilityId === 'mend') {
    const healed = Math.min(12, target.maxHp - target.hp);
    target.hp += healed;
    unit.hasActed = true;
    floater(target.x, target.y, '+' + healed + ' mend', '#7dd8a8', true);
    log(unit.name + ' mends ' + target.name + ' for ' + healed + ' HP.',
      unit.side === 'player' ? 'good' : 'bad');
    playSound('mend');
  } else if (abilityId === 'mark') {
    target.statuses.marked = 2;
    unit.hasActed = true;
    floater(target.x, target.y, 'MARKED', '#ff8a7a', true);
    log(unit.name + ' marks ' + target.name + ': +15% hit, +3 damage taken for 2 rounds.', 'good');
    playSound('select');
  } else if (abilityId === 'thornsnare') {
    target.statuses.rooted = 1;
    unit.hasActed = true;
    hurt(target, 3, 'thorns');
    floater(target.x, target.y, 'ROOTED', '#bcd8a8', true);
    log(unit.name + ' snares ' + target.name + ' in thorns: rooted next activation.', 'good');
    playSound('hit');
  } else if (abilityId === 'shove') {
    unit.hasActed = true;
    playSound('swing');
    pushUnit(target, Math.sign(target.x - unit.x), Math.sign(target.y - unit.y), 1, unit.name);
    log(unit.name + ' shoves ' + target.name + '.', 'good');
  } else if (abilityId === 'riptide') {
    unit.hasActed = true;
    playSound('burst');
    hurt(target, 4, 'riptide');
    if (!target.dead) {
      pushUnit(target, Math.sign(target.x - unit.x), Math.sign(target.y - unit.y), 2, unit.name);
    }
    log(unit.name + ' calls a riptide on ' + target.name + ': 4 damage, pushed 2.', 'good');
  } else if (abilityId === 'cinderburst') {
    unit.hasActed = true;
    playSound('burst');
    const tiles = [tile, { x: tile.x + 1, y: tile.y }, { x: tile.x - 1, y: tile.y },
      { x: tile.x, y: tile.y + 1 }, { x: tile.x, y: tile.y - 1 }];
    floater(tile.x, tile.y, 'CINDERBURST', '#f0934a', true);
    for (const t of tiles) {
      const victim = unitAt(state.units, t.x, t.y);
      if (victim) {
        victim.statuses.burning = 2;
        hurt(victim, 8, 'burst');
        log('Cinderburst catches ' + victim.name + ' for 8 and sets them burning.',
          victim.side === 'enemy' ? 'good' : 'bad');
      }
    }
    await wait(300);
  } else if (abilityId === 'piercing') {
    unit.hasActed = true;
    await strike(unit, target, { piercing: true });
  }
  state.mode = 'move';
  state.abilityId = null;
  if (checkBattleEnd()) return;
  refreshHud();
  maybeAutoEnd(unit);
}

function maybeAutoEnd(unit) {
  if (unit.side === 'player' && unit.hasActed && unit.moveLeft <= 0 && !state.animating) {
    finishActivation(unit);
  }
}

// ---------- enemy activation ----------

async function runEnemyActivation(unit) {
  if (unit.dead || state.phase !== 'battle') { state.animating = false; return; }
  const plan = planEnemyActivation(state, unit);
  if (plan.path && plan.path.length > 1) {
    const reach = reachableTiles(state.map, state.units, unit,
      unit.statuses.rooted ? 0 : unit.moveLeft);
    const dest = plan.path[plan.path.length - 1];
    const node = reach.get(dest.x + ',' + dest.y);
    if (node) unit.moveLeft -= node.cost;
    await animateMove(unit, plan.path);
  }
  state.animating = true;
  if (!unit.dead && state.phase === 'battle') {
    const action = plan.action;
    if (action.type === 'attack' && !action.target.dead) {
      unit.hasActed = true;
      await strike(unit, action.target, {});
    } else if (action.type === 'mend') {
      await useAbility(unit, 'mend', action.target, null);
    } else if (action.type === 'cinderburst') {
      await useAbility(unit, 'cinderburst', null, action.tile);
    } else {
      log(unit.name + ' holds position.');
    }
  }
  state.animating = false;
  if (state.phase !== 'battle') return;
  if (unit.dead) { unit.acted = true; nextActivation(); return; }
  finishActivation(unit);
}

// ---------- view + HUD ----------

function abilityTargetTiles(unit, abilityId) {
  const ability = ABILITIES[abilityId];
  const tiles = [];
  if (ability.target === 'tile') {
    for (let y = 0; y < state.map.length; y++) {
      for (let x = 0; x < state.map[0].length; x++) {
        if (Math.abs(x - unit.x) + Math.abs(y - unit.y) <= ability.range) tiles.push({ x, y });
      }
    }
    return tiles;
  }
  for (const other of state.units) {
    if (other.dead || other === unit) continue;
    if (ability.target === 'enemy' && other.side === unit.side) continue;
    if (ability.target === 'ally' && other.side !== unit.side) continue;
    const range = ability.range || classOf(unit).rangeMax;
    if (manhattan(unit, other) <= range &&
        (abilityId !== 'piercing' || manhattan(unit, other) >= classOf(unit).rangeMin)) {
      tiles.push({ x: other.x, y: other.y });
    }
  }
  return tiles;
}

function currentView() {
  const view = {
    phase: state.phase, activeUid: state.activeUid, hover: state.hover || state.cursor,
    moveTiles: [], attackTiles: [], abilityTiles: [], threatTiles: [],
    path: null, floaters: state.floaters,
  };
  const unit = activeUnit();
  if (state.showThreat && state.phase === 'battle') {
    const seen = new Set();
    for (const foe of state.units) {
      if (foe.dead || foe.side !== 'enemy' || foe.acted) continue;
      for (const t of threatTiles(state.map, state.units,
        { ...foe, moveLeft: classOf(foe).move })) {
        const k = t.x + ',' + t.y;
        if (!seen.has(k)) { seen.add(k); view.threatTiles.push(t); }
      }
    }
  }
  if (!unit || unit.side !== 'player' || state.phase !== 'battle') return view;
  const cls = classOf(unit);
  if (state.mode === 'move' && unit.moveLeft > 0) {
    const reach = reachableTiles(state.map, state.units, unit, unit.moveLeft);
    view.moveTiles = [...reach.values()]
      .filter((n) => !(n.x === unit.x && n.y === unit.y))
      .map((n) => ({ x: n.x, y: n.y }));
    if (state.hover) view.path = pathTo(reach, state.hover.x, state.hover.y);
  }
  if (!unit.hasActed && (state.mode === 'move' || state.mode === 'attack')) {
    view.attackTiles = attackTilesFrom(state.map, unit.x, unit.y, cls.rangeMin, cls.rangeMax)
      .filter((t) => {
        const foe = unitAt(state.units, t.x, t.y);
        return foe && foe.side === 'enemy' &&
          (cls.rangeMax === 1 || hasLineOfSight(state.map, unit.x, unit.y, t.x, t.y));
      });
    if (state.mode === 'attack') {
      view.attackTiles = attackTilesFrom(state.map, unit.x, unit.y, cls.rangeMin, cls.rangeMax);
    }
  }
  if (state.mode === 'ability' && state.abilityId) {
    view.abilityTiles = abilityTargetTiles(unit, state.abilityId);
    if (state.abilityId === 'cinderburst' && state.hover) {
      const h = state.hover;
      view.attackTiles = [h, { x: h.x + 1, y: h.y }, { x: h.x - 1, y: h.y },
        { x: h.x, y: h.y + 1 }, { x: h.x, y: h.y - 1 }];
    }
  }
  return view;
}

function refreshHud() {
  renderTurnOrder(els.strip, state, state.activeUid);
  els.objectiveSub.textContent = state.phase === 'battle' ? objectiveSubText() : '';
  const unit = activeUnit();
  const inspected = state.units.find((u) => u.uid === state.inspectedUid && !u.dead) || unit;
  renderUnitCard(els.card, state, inspected,
    inspected && unit && inspected.uid === unit.uid ? 'Now acting' : '');
  if (state.phase === 'battle' && unit) {
    const cls = classOf(unit);
    els.banner.className = unit.side === 'enemy' ? 'enemy-turn' : '';
    els.banner.id = 'active-banner';
    els.banner.textContent = unit.side === 'player'
      ? unit.name + ' the ' + cls.name + ' acts - move ' + unit.moveLeft +
        (unit.hasActed ? ', action spent' : ', action ready')
      : unit.name + ' (' + cls.name + ') is moving...';
  } else {
    els.banner.textContent = state.phase === 'over' ? 'Battle over' : 'Choose a mission';
  }
  renderActions(unit);
}

function actionButton(label, hint, onClick, options) {
  const opts = options || {};
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = label;
  if (hint) {
    const span = document.createElement('span');
    span.className = 'key-hint';
    span.textContent = hint;
    btn.appendChild(span);
  }
  btn.disabled = Boolean(opts.disabled);
  if (opts.className) btn.className = opts.className;
  btn.addEventListener('click', onClick);
  return btn;
}

function renderActions(unit) {
  els.actions.textContent = '';
  const mine = unit && unit.side === 'player' && state.phase === 'battle' && !state.animating;
  els.actions.appendChild(actionButton('Attack', 'A',
    () => setMode('attack'),
    { disabled: !mine || unit.hasActed, className: state.mode === 'attack' ? 'armed' : 'danger' }));
  if (unit && unit.side === 'player') {
    classOf(unit).abilities.forEach((abilityId, index) => {
      const ability = ABILITIES[abilityId];
      const cd = unit.cooldowns[abilityId] || 0;
      els.actions.appendChild(actionButton(
        ability.name + (cd > 0 ? ' (' + cd + ')' : ''),
        index === 0 ? 'Q' : 'W',
        () => triggerAbility(index),
        { disabled: !mine || cd > 0 || (unit.hasActed && abilityId !== 'dash'),
          className: state.mode === 'ability' && state.abilityId === abilityId ? 'armed' : '' }));
    });
  }
  els.actions.appendChild(actionButton('Undo move', 'U',
    undoMove, { disabled: !mine || unit.hasActed || !unit.moved }));
  els.actions.appendChild(actionButton('End activation', 'Space',
    () => { if (mine) finishActivation(unit); },
    { disabled: !mine, className: 'primary' }));
}

function setMode(mode) {
  const unit = activeUnit();
  if (!unit || unit.side !== 'player' || unit.hasActed) return;
  state.mode = mode;
  state.abilityId = null;
  state.pending = null;
  hideForecast(els.forecast);
  playSound('select');
  refreshHud();
}

function triggerAbility(index) {
  const unit = activeUnit();
  if (!unit || unit.side !== 'player' || state.animating) return;
  const abilityId = classOf(unit).abilities[index];
  if (!abilityId || (unit.cooldowns[abilityId] || 0) > 0) return;
  const ability = ABILITIES[abilityId];
  if (ability.target === 'self') { useAbility(unit, abilityId, null, null); return; }
  state.mode = 'ability';
  state.abilityId = abilityId;
  state.pending = null;
  hideForecast(els.forecast);
  log(unit.name + ': choose a target for ' + ability.name + '. ' + ability.text);
  playSound('select');
  refreshHud();
}

function cancelMode() {
  state.mode = 'move';
  state.abilityId = null;
  state.pending = null;
  hideForecast(els.forecast);
  refreshHud();
}

// ---------- player input ----------

async function onTile(tile) {
  if (state.phase !== 'battle' || state.animating) return;
  const unit = activeUnit();
  if (!unit || unit.side !== 'player') return;
  state.cursor = tile;
  const occupant = unitAt(state.units, tile.x, tile.y);
  if (occupant) state.inspectedUid = occupant.uid;

  // Confirm a pending forecast by clicking the same foe again.
  if (state.pending && occupant && occupant.uid === state.pending.targetUid) {
    const target = occupant;
    const options = state.pending.options;
    state.pending = null;
    hideForecast(els.forecast);
    unit.hasActed = true;
    state.animating = true;
    await strike(unit, target, options);
    state.animating = false;
    state.mode = 'move';
    if (checkBattleEnd()) return;
    refreshHud();
    maybeAutoEnd(unit);
    return;
  }

  if (state.mode === 'ability' && state.abilityId) {
    const ability = ABILITIES[state.abilityId];
    const valid = abilityTargetTiles(unit, state.abilityId)
      .some((t) => t.x === tile.x && t.y === tile.y);
    if (!valid) { log('Out of reach for ' + ability.name + '.'); return; }
    if (state.abilityId === 'piercing' && occupant) {
      const forecast = forecastAttack(state, unit, occupant, { piercing: true });
      state.pending = { targetUid: occupant.uid, options: { piercing: true } };
      renderForecast(els.forecast, unit, occupant, forecast);
      refreshHud();
      return;
    }
    state.animating = true;
    await useAbility(unit, state.abilityId, occupant, tile);
    state.animating = false;
    refreshHud();
    return;
  }

  // Attack: click a foe in weapon reach to see the forecast first.
  if (occupant && occupant.side === 'enemy' && !unit.hasActed) {
    const cls = classOf(unit);
    const dist = manhattan(unit, occupant);
    if (dist >= cls.rangeMin && dist <= cls.rangeMax &&
        (cls.rangeMax === 1 || hasLineOfSight(state.map, unit.x, unit.y, tile.x, tile.y))) {
      const forecast = forecastAttack(state, unit, occupant, {});
      state.pending = { targetUid: occupant.uid, options: {} };
      renderForecast(els.forecast, unit, occupant, forecast);
      playSound('select');
      refreshHud();
      return;
    }
    log(occupant.name + ' is out of ' + unit.name + "'s reach (range " +
      cls.rangeMin + '-' + cls.rangeMax + ', distance ' + dist + '). Move closer first.');
    refreshHud();
    return;
  }
  if (occupant) { refreshHud(); return; }
  if (state.mode === 'move') await moveActiveTo(tile.x, tile.y);
}

function onHover(tile) {
  state.hover = tile;
  if (tile && state.phase === 'battle') {
    const occupant = unitAt(state.units, tile.x, tile.y);
    if (occupant && occupant.uid !== state.inspectedUid && !state.pending) {
      state.inspectedUid = occupant.uid;
      refreshHud();
    }
  }
}

// ---------- screens ----------

function screenEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function showMissionScreen() {
  state.phase = 'title';
  els.overlay.hidden = false;
  els.overlay.textContent = '';
  els.overlay.appendChild(screenEl('h2', '', 'Cinderbanner Tactics'));
  els.overlay.appendChild(screenEl('p', 'lede',
    'Units act one at a time in initiative order, banner and raiders interleaved. ' +
    'Read the damage forecast, fight from thornwood and high ground, and combine ' +
    'marks, snares, shoves and cinderbursts to bring down Vex, the Ash Warlord.'));
  const roster = screenEl('div', 'class-roster');
  for (const cls of Object.values(PLAYER_CLASSES)) {
    const card = screenEl('div', 'roster-card');
    const title = screenEl('strong', '', cls.hero + ' - ' + cls.name);
    title.style.color = cls.color;
    card.appendChild(title);
    card.appendChild(screenEl('span', '', cls.role + ' - ' +
      cls.abilities.map((id) => ABILITIES[id].name).join(' + ')));
    roster.appendChild(card);
  }
  els.overlay.appendChild(roster);
  const grid = screenEl('div', 'mission-grid');
  MISSIONS.forEach((mission, index) => {
    const unlocked = index < state.progress.unlocked;
    const btn = screenEl('button', 'mission-card');
    btn.type = 'button';
    btn.disabled = !unlocked;
    btn.appendChild(screenEl('span', 'm-title', mission.title));
    btn.appendChild(screenEl('span', 'm-obj', mission.objectiveText));
    btn.appendChild(screenEl('span', 'm-brief', mission.brief.split('. ')[0] + '.'));
    btn.appendChild(screenEl('span', 'm-state',
      state.progress.cleared[mission.id] ? 'Cleared - replay any time' :
      unlocked ? 'Ready' : 'Locked - clear the mission before it'));
    btn.addEventListener('click', () => startMission(mission, index));
    grid.appendChild(btn);
  });
  els.overlay.appendChild(grid);

  const actions = screenEl('div', 'screen-actions');
  const diffLabel = screenEl('label', '', 'Difficulty ');
  const diffSelect = document.createElement('select');
  for (const diff of Object.values(DIFFICULTIES)) {
    const option = document.createElement('option');
    option.value = diff.id;
    option.textContent = diff.name + ' - ' + diff.note;
    if (diff.id === state.difficulty.id) option.selected = true;
    diffSelect.appendChild(option);
  }
  diffSelect.addEventListener('change', () => {
    state.difficulty = DIFFICULTIES[diffSelect.value];
    state.progress.difficulty = diffSelect.value;
    saveProgress(state.progress);
  });
  diffLabel.appendChild(diffSelect);
  actions.appendChild(diffLabel);

  const seedLabel = screenEl('label', '', 'Skirmish seed ');
  const seedInput = document.createElement('input');
  seedInput.type = 'number';
  seedInput.value = String(dailySeed());
  seedInput.style.width = '110px';
  seedLabel.appendChild(seedInput);
  actions.appendChild(seedLabel);
  const skirmishBtn = screenEl('button', '', 'Play skirmish (daily seed)');
  skirmishBtn.type = 'button';
  skirmishBtn.addEventListener('click', () => {
    const seed = Math.abs(parseInt(seedInput.value, 10) || dailySeed());
    startMission(skirmishMission(seed), -1);
  });
  actions.appendChild(skirmishBtn);
  els.overlay.appendChild(actions);
  refreshHud();
}

function showEndScreen(won, reason) {
  els.overlay.hidden = false;
  els.overlay.textContent = '';
  els.overlay.appendChild(screenEl('h2', '', won ? 'Victory' : 'Defeat'));
  els.overlay.appendChild(screenEl('p', 'lede', reason));
  els.overlay.appendChild(screenEl('p', 'lede',
    'Rounds fought: ' + state.round + '. Damage dealt: ' + state.stats.dealt +
    '. Damage taken: ' + state.stats.taken + '. Raiders felled: ' + state.stats.kills + '.'));
  const actions = screenEl('div', 'screen-actions');
  if (won && state.missionIndex >= 0 && state.missionIndex + 1 < MISSIONS.length) {
    const next = screenEl('button', 'primary',
      'Next: ' + MISSIONS[state.missionIndex + 1].title);
    next.type = 'button';
    next.addEventListener('click', () =>
      startMission(MISSIONS[state.missionIndex + 1], state.missionIndex + 1));
    actions.appendChild(next);
  }
  const retry = screenEl('button', '', won ? 'Replay this field' : 'Try again');
  retry.type = 'button';
  retry.addEventListener('click', () => startMission(state.mission, state.missionIndex));
  actions.appendChild(retry);
  const missions = screenEl('button', '', 'Mission select');
  missions.type = 'button';
  missions.addEventListener('click', showMissionScreen);
  actions.appendChild(missions);
  els.overlay.appendChild(actions);
}

function showHelp() {
  els.overlay.hidden = false;
  els.overlay.textContent = '';
  els.overlay.appendChild(screenEl('h2', '', 'How to play'));
  const lines = [
    'Units act one at a time in the turn order at the top - fastest first, your banner and the raiders interleaved. When your unit glows gold, it is their activation: move, then act (or act, then move with what is left).',
    'Blue tiles are where you can move; red outlines are foes in weapon reach. Click a foe to read the damage forecast - damage, hit chance, crit, counterattack, and exactly which terrain or status bent the numbers - then click again to strike.',
    'Terrain is a weapon: thornwood gives cover, high ground boosts hit and damage, forts heal, cinder beds burn, brine channels swallow the shoved. Shove and riptide push foes into all of it.',
    'Abilities combine: mark a brute, snare it in place, shove it into cinders, then burst the cluster. Shieldwall protects neighbours; overwatch punishes movers; dash repositions after a kill.',
    'Undo (U) retraces a move before you act. Threat (T) paints every tile raiders can reach and strike next. Space ends an activation; arrows plus Enter play by keyboard alone.',
  ];
  for (const line of lines) els.overlay.appendChild(screenEl('p', 'lede', line));
  const actions = screenEl('div', 'screen-actions');
  const back = screenEl('button', 'primary', state.phase === 'battle' ? 'Back to battle' : 'Mission select');
  back.type = 'button';
  back.addEventListener('click', () => {
    if (state.phase === 'battle') { els.overlay.hidden = true; refreshHud(); }
    else showMissionScreen();
  });
  actions.appendChild(back);
  els.overlay.appendChild(actions);
}

// ---------- deterministic screenshot scenes ----------

function place(unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.drawX = x; unit.drawY = y;
  if (hp !== undefined) unit.hp = hp;
}
function byCls(cls) { return state.units.find((u) => u.cls === cls); }

function setupShotScene(name) {
  state.rng = seededRng(20261213);
  if (name === 'missions') {
    state.progress.unlocked = 5;
    state.progress.cleared = { 'salt-road': true, 'banner-stone': true, 'cinder-ford': true };
    showMissionScreen();
    return;
  }
  if (name === 'ability') {
    startMission(MISSIONS[2], 2);
    state.animating = false;
    const sef = byCls('embermage');
    place(sef, 5, 4);
    place(byCls('bulwark'), 5, 3);
    place(byCls('skirmisher'), 6, 5, 17);
    place(byCls('arbalest'), 3, 4);
    place(byCls('tidepriest'), 4, 6);
    place(byCls('thornwarden'), 4, 2);
    const raider = state.units.find((u) => u.cls === 'raider');
    place(raider, 8, 4, 15);
    place(byCls('brute'), 7, 3, 31);
    place(byCls('hexer'), 9, 5);
    for (const u of state.units) u.acted = u.uid !== sef.uid && u.side === 'player';
    state.activeUid = sef.uid;
    state.inspectedUid = sef.uid;
    sef.moveLeft = classOf(sef).move;
    state.mode = 'ability';
    state.abilityId = 'cinderburst';
    state.hover = { x: 8, y: 4 };
    state.round = 3;
    log('Sef lines up a cinderburst on the ford crossing.', 'big');
    log('Bram marked the brute: +15% hit, +3 damage taken.', 'good');
    byCls('brute').statuses.marked = 2;
    refreshHud();
    return;
  }
  if (name === 'boss') {
    startMission(MISSIONS[5], 5);
    state.animating = false;
    const odile = byCls('arbalest');
    place(byCls('bulwark'), 6, 4, 26);
    place(byCls('skirmisher'), 7, 5, 15);
    place(odile, 5, 3);
    place(byCls('embermage'), 4, 6, 14);
    place(byCls('tidepriest'), 5, 6);
    place(byCls('thornwarden'), 6, 2);
    const vex = byCls('warlord');
    place(vex, 8, 4, 38);
    vex.statuses.burning = 1;
    place(byCls('brute'), 8, 3, 22);
    place(byCls('hexer'), 10, 2);
    place(byCls('mendicant'), 10, 5);
    for (const u of state.units) u.acted = u.uid !== odile.uid && u.side === 'player';
    state.activeUid = odile.uid;
    state.inspectedUid = vex.uid;
    odile.moveLeft = classOf(odile).move;
    state.round = 5;
    const forecast = forecastAttack(state, odile, vex, {});
    state.pending = { targetUid: vex.uid, options: {} };
    renderForecast(els.forecast, odile, vex, forecast);
    log('Vex is burning from the last burst. Odile takes aim across the cinders.', 'big');
    log('Maren holds the shieldwall over Pell.', 'good');
    byCls('bulwark').guarding = true;
    refreshHud();
    return;
  }
  // Default battle cover: mission 3 mid-fight, forecast open, ranges shown.
  startMission(MISSIONS[2], 2);
  state.animating = false;
  const odile = byCls('arbalest');
  place(byCls('bulwark'), 5, 4, 29);
  place(byCls('skirmisher'), 6, 3, 19);
  place(odile, 4, 3);
  place(byCls('embermage'), 3, 5);
  place(byCls('tidepriest'), 4, 6);
  place(byCls('thornwarden'), 3, 2);
  const brute = byCls('brute');
  place(brute, 7, 2, 33);
  brute.statuses.marked = 2;
  const raider = state.units.find((u) => u.cls === 'raider');
  place(raider, 7, 5, 16);
  place(byCls('hexer'), 9, 5);
  place(byCls('slinger'), 9, 3);
  for (const u of state.units) u.acted = u.uid !== odile.uid && u.side === 'player';
  byCls('skirmisher').acted = true;
  state.activeUid = odile.uid;
  state.inspectedUid = brute.uid;
  odile.moveLeft = classOf(odile).move;
  state.round = 3;
  state.hover = { x: 7, y: 2 };
  const forecast = forecastAttack(state, odile, brute, {});
  state.pending = { targetUid: brute.uid, options: {} };
  renderForecast(els.forecast, odile, brute, forecast);
  log('Odile draws a bead on the marked brute across the ford.', 'big');
  log('Pell flanked the raider for +4 damage.', 'good');
  log('Maren holds the ford mouth under shieldwall.', 'good');
  byCls('bulwark').guarding = true;
  refreshHud();
}

// ---------- wiring + render loop ----------

function frame() {
  for (const unit of state.units) {
    if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - 0.04);
  }
  for (const floater of state.floaters) floater.life -= 0.014;
  state.floaters = state.floaters.filter((f) => f.life > 0);
  drawBoard(ctx, state, currentView());
  requestAnimationFrame(frame);
}

function init() {
  renderLegend(document.getElementById('legend'));
  const controls = document.getElementById('controls-line');
  for (const [key, text] of CONTROLS_TEXT) {
    const span = document.createElement('span');
    const bold = document.createElement('b');
    bold.textContent = key;
    span.appendChild(bold);
    span.appendChild(document.createTextNode(' ' + text));
    controls.appendChild(span);
  }
  els.soundBtn.textContent = isMuted() ? 'Muted (M)' : 'Sound (M)';
  els.soundBtn.setAttribute('aria-pressed', String(!isMuted()));
  document.getElementById('btn-missions').addEventListener('click', showMissionScreen);
  document.getElementById('btn-help').addEventListener('click', showHelp);
  els.threatBtn.addEventListener('click', toggleThreat);
  els.soundBtn.addEventListener('click', toggleMute);
  bindBoardInput(canvas, {
    onHover, onTile, onCancel: cancelMode,
  });
  bindKeys({
    onCancel: cancelMode,
    onEndActivation: () => {
      const unit = activeUnit();
      if (unit && unit.side === 'player' && !state.animating && state.phase === 'battle') {
        if (state.cursor && unitAt(state.units, state.cursor.x, state.cursor.y) &&
            state.pending) { onTile(state.cursor); return; }
        finishActivation(unit);
      }
    },
    onUndo: undoMove,
    onAttackMode: () => setMode('attack'),
    onAbility: triggerAbility,
    onThreatToggle: toggleThreat,
    onMuteToggle: toggleMute,
    onInspectNext: () => {
      const alive = state.units.filter((u) => !u.dead);
      const idx = alive.findIndex((u) => u.uid === state.inspectedUid);
      const next = alive[(idx + 1) % alive.length];
      if (next) { state.inspectedUid = next.uid; state.cursor = { x: next.x, y: next.y }; refreshHud(); }
    },
    onCursorMove: (key) => {
      const delta = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] }[key];
      state.cursor = {
        x: Math.max(0, Math.min(state.map[0].length - 1, state.cursor.x + delta[0])),
        y: Math.max(0, Math.min(state.map.length - 1, state.cursor.y + delta[1])),
      };
      state.hover = state.cursor;
      onHover(state.cursor);
    },
  });
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && state.cursor) onTile(state.cursor);
  });

  const shot = new URLSearchParams(window.location.search).get('shot');
  if (shot) setupShotScene(shot);
  else showMissionScreen();
  requestAnimationFrame(frame);
}

function toggleThreat() {
  state.showThreat = !state.showThreat;
  els.threatBtn.setAttribute('aria-pressed', String(state.showThreat));
  els.threatBtn.className = state.showThreat ? 'armed' : '';
  refreshHud();
}

function toggleMute() {
  setMuted(!isMuted());
  state.progress.muted = isMuted();
  saveProgress(state.progress);
  els.soundBtn.textContent = isMuted() ? 'Muted (M)' : 'Sound (M)';
  els.soundBtn.setAttribute('aria-pressed', String(!isMuted()));
}

init();
