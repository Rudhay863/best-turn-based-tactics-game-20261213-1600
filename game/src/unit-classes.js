// Unit classes: the six banner companies you command, and the ash-raider
// kinds arrayed against them. Each class has a distinct silhouette (drawn in
// board-render.js), a weapon reach, and abilities that combine with allies.

export const PLAYER_CLASSES = {
  bulwark: {
    id: 'bulwark', name: 'Bulwark', hero: 'Maren', role: 'Shield wall',
    hp: 34, move: 4, speed: 4, atk: 9, def: 5, hit: 88, crit: 5,
    rangeMin: 1, rangeMax: 1, color: '#d9a441', trim: '#7a5210',
    blurb: 'Holds the line. Guards neighbours, shoves raiders off good ground.',
    abilities: ['shieldwall', 'shove'],
  },
  skirmisher: {
    id: 'skirmisher', name: 'Skirmisher', hero: 'Pell', role: 'Flanker',
    hp: 24, move: 6, speed: 9, atk: 10, def: 2, hit: 92, crit: 18,
    rangeMin: 1, rangeMax: 1, color: '#4fae7d', trim: '#1d5c3d',
    blurb: 'Fast knives. Dashes after striking; flanked foes take +4 damage.',
    abilities: ['dash'],
  },
  arbalest: {
    id: 'arbalest', name: 'Arbalest', hero: 'Odile', role: 'Marksman',
    hp: 22, move: 4, speed: 6, atk: 11, def: 1, hit: 90, crit: 14,
    rangeMin: 2, rangeMax: 4, color: '#c96f4a', trim: '#6e3319',
    blurb: 'Heavy bolts at range 2-4. Pierces cover; sets overwatch lanes.',
    abilities: ['piercing', 'overwatch'],
  },
  embermage: {
    id: 'embermage', name: 'Embermage', hero: 'Sef', role: 'Area fire',
    hp: 20, move: 4, speed: 5, atk: 12, def: 1, hit: 86, crit: 8,
    rangeMin: 1, rangeMax: 3, color: '#e0533d', trim: '#7c2113',
    blurb: 'Cinderburst scorches a cross of tiles and leaves foes burning.',
    abilities: ['cinderburst'],
  },
  tidepriest: {
    id: 'tidepriest', name: 'Tidepriest', hero: 'Iona', role: 'Healer',
    hp: 23, move: 5, speed: 7, atk: 7, def: 2, hit: 90, crit: 4,
    rangeMin: 1, rangeMax: 2, color: '#3f8fae', trim: '#174a5e',
    blurb: 'Mends wounds; her riptide pushes raiders into hazards and water.',
    abilities: ['mend', 'riptide'],
  },
  thornwarden: {
    id: 'thornwarden', name: 'Thornwarden', hero: 'Bram', role: 'Controller',
    hp: 26, move: 5, speed: 8, atk: 8, def: 3, hit: 91, crit: 10,
    rangeMin: 1, rangeMax: 3, color: '#8a9a3b', trim: '#455112',
    blurb: 'Marks prey for the whole banner; roots raiders where they stand.',
    abilities: ['mark', 'thornsnare'],
  },
};

export const ENEMY_CLASSES = {
  raider: {
    id: 'raider', name: 'Ash Raider', role: 'Blade',
    hp: 24, move: 5, speed: 6, atk: 9, def: 2, hit: 84, crit: 8,
    rangeMin: 1, rangeMax: 1, color: '#8d6e63', trim: '#4a3428',
    blurb: 'Quick ash-blade, hunts the wounded.', abilities: [],
  },
  slinger: {
    id: 'slinger', name: 'Cinder Slinger', role: 'Ranged',
    hp: 19, move: 4, speed: 7, atk: 9, def: 1, hit: 85, crit: 10,
    rangeMin: 2, rangeMax: 3, color: '#a1887f', trim: '#54423a',
    blurb: 'Lobs cinder stones from behind the line.', abilities: [],
  },
  brute: {
    id: 'brute', name: 'Slag Brute', role: 'Heavy',
    hp: 40, move: 3, speed: 3, atk: 13, def: 4, hit: 80, crit: 6,
    rangeMin: 1, rangeMax: 1, color: '#6d4c41', trim: '#38251d',
    blurb: 'Slow wall of slag and muscle. Shove it, snare it, burn it.',
    abilities: ['shove'],
  },
  hexer: {
    id: 'hexer', name: 'Ash Hexer', role: 'Area fire',
    hp: 20, move: 4, speed: 5, atk: 11, def: 1, hit: 84, crit: 8,
    rangeMin: 1, rangeMax: 3, color: '#9575a8', trim: '#4c3358',
    blurb: 'Bursts ash over clustered bannerfolk. Spread out.',
    abilities: ['cinderburst'],
  },
  mendicant: {
    id: 'mendicant', name: 'Grave Mendicant', role: 'Healer',
    hp: 21, move: 5, speed: 7, atk: 6, def: 2, hit: 86, crit: 4,
    rangeMin: 1, rangeMax: 2, color: '#7d8b74', trim: '#3e4a38',
    blurb: 'Knits raiders back together. Kill it first.', abilities: ['mend'],
  },
  warlord: {
    id: 'warlord', name: 'Vex, Ash Warlord', role: 'Boss',
    hp: 64, move: 4, speed: 6, atk: 15, def: 5, hit: 88, crit: 14,
    rangeMin: 1, rangeMax: 2, color: '#b03a2e', trim: '#571a12',
    blurb: 'The banner-burner himself. Mark him, snare him, bring him down.',
    abilities: ['cinderburst', 'shove'],
  },
};

export const ABILITIES = {
  shieldwall: {
    id: 'shieldwall', name: 'Shieldwall', key: 'Q', target: 'self', cooldown: 2,
    text: 'Until your next activation: you and adjacent allies take 4 less damage.',
  },
  shove: {
    id: 'shove', name: 'Shove', key: 'Q', target: 'enemy', range: 1, cooldown: 0,
    text: 'Push an adjacent foe 1 tile. Into water or cinders hurts; into a wall, +3 damage.',
  },
  dash: {
    id: 'dash', name: 'Dash', key: 'Q', target: 'self', cooldown: 2,
    text: 'Gain +3 movement this activation, even after attacking.',
  },
  piercing: {
    id: 'piercing', name: 'Piercing Bolt', key: 'Q', target: 'enemy', cooldown: 2,
    text: 'A shot that ignores forest and fort cover.',
  },
  overwatch: {
    id: 'overwatch', name: 'Overwatch', key: 'W', target: 'self', cooldown: 2,
    text: 'End activation watching your range: shoot the first foe who moves in it.',
  },
  cinderburst: {
    id: 'cinderburst', name: 'Cinderburst', key: 'Q', target: 'tile', range: 3, cooldown: 2,
    text: 'Blast a cross of 5 tiles for 8 fire damage and Burning (3/round).',
  },
  mend: {
    id: 'mend', name: 'Mend', key: 'Q', target: 'ally', range: 3, cooldown: 1,
    text: 'Restore 12 HP to an ally in range 3 (not yourself).',
  },
  riptide: {
    id: 'riptide', name: 'Riptide', key: 'W', target: 'enemy', range: 3, cooldown: 2,
    text: '4 damage and push the foe 2 tiles away from you.',
  },
  mark: {
    id: 'mark', name: 'Hunter Mark', key: 'Q', target: 'enemy', range: 4, cooldown: 2,
    text: 'Marked foes: +15% to be hit, +3 damage taken, for 2 rounds.',
  },
  thornsnare: {
    id: 'thornsnare', name: 'Thornsnare', key: 'W', target: 'enemy', range: 3, cooldown: 3,
    text: 'Root a foe: it cannot move on its next activation (3 damage).',
  },
};

export function classOf(unit) {
  return PLAYER_CLASSES[unit.cls] || ENEMY_CLASSES[unit.cls];
}

export function makeUnit(cls, side, x, y, serial, difficulty) {
  const base = side === 'player' ? PLAYER_CLASSES[cls] : ENEMY_CLASSES[cls];
  const hpScale = side === 'enemy' ? difficulty.hp : 1;
  const atkBonus = side === 'enemy' ? difficulty.atk : 0;
  return {
    uid: side + '-' + serial,
    cls, side, x, y,
    name: base.hero || base.name,
    maxHp: Math.round(base.hp * hpScale),
    hp: Math.round(base.hp * hpScale),
    atkBonus,
    acted: false, moved: false, moveLeft: base.move,
    cooldowns: {}, statuses: {}, guarding: false, overwatch: false,
    drawX: x, drawY: y, lungeX: 0, lungeY: 0, flash: 0, dead: false,
  };
}
