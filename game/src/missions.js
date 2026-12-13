// The campaign: six fields where the Cinderbanner makes its stand against
// Vex's ash raiders. Maps are plain strings; terrain.js explains each glyph.
// Objectives vary on purpose: rout, seize, survive, and a boss at the end.

const SQUAD = ['bulwark', 'skirmisher', 'arbalest', 'embermage', 'tidepriest', 'thornwarden'];

function squadAt(spots) {
  return spots.map((spot, i) => ({ cls: SQUAD[i], x: spot[0], y: spot[1] }));
}

export const MISSIONS = [
  {
    id: 'salt-road', title: '1. Ambush on the Salt Road',
    objective: 'rout', objectiveText: 'Rout the raiders',
    brief: 'Raiders hit the salt caravan at dawn. Thornwood and the road decide this one: hold the trees, shoot down the lane.',
    map: [
      '....FF......',
      '..F....==.F.',
      '....F.==....',
      '.FF...==..F.',
      '......==....',
      '..F...==.FF.',
      '....F.==....',
      '.F....==..F.',
      '....FF......',
    ],
    players: squadAt([[1, 4], [2, 3], [1, 2], [0, 5], [1, 6], [2, 5]]),
    enemies: [
      { cls: 'raider', x: 9, y: 3 }, { cls: 'raider', x: 10, y: 5 },
      { cls: 'slinger', x: 11, y: 4 }, { cls: 'raider', x: 9, y: 6 },
      { cls: 'slinger', x: 10, y: 2 },
    ],
  },
  {
    id: 'banner-stone', title: '2. The Banner Stone',
    objective: 'seize', objectiveText: 'Seize the banner stone (S), or rout the foe',
    brief: 'Whoever plants a banner on the old stone owns the crossing. Race for it, then hold it against the counter-push.',
    map: [
      '....~~......',
      '..F.~~..FF..',
      '....~~......',
      '.H..==..H...',
      '....=S=.....',
      '.H..==..H...',
      '....~~......',
      '..F.~~..FF..',
      '....~~......',
    ],
    players: squadAt([[1, 4], [2, 3], [0, 2], [0, 6], [1, 6], [2, 5]]),
    enemies: [
      { cls: 'raider', x: 9, y: 4 }, { cls: 'raider', x: 10, y: 3 },
      { cls: 'slinger', x: 11, y: 2 }, { cls: 'slinger', x: 11, y: 6 },
      { cls: 'brute', x: 10, y: 5 }, { cls: 'raider', x: 9, y: 6 },
    ],
  },
  {
    id: 'cinder-ford', title: '3. Cinder Ford',
    objective: 'rout', objectiveText: 'Rout the raiders',
    brief: 'One ford, two banks, and cinder beds on the far shore. Push raiders into the brine; do not end your turn standing in ash.',
    map: [
      '....~~..XX..',
      '..F.~~......',
      '....~~.FF.X.',
      '....==......',
      '.H..==..H...',
      '....==......',
      '....~~.FF...',
      '..F.~~....X.',
      '....~~..XX..',
    ],
    players: squadAt([[2, 4], [3, 3], [1, 2], [1, 6], [2, 5], [3, 5]]),
    enemies: [
      { cls: 'raider', x: 8, y: 4 }, { cls: 'brute', x: 7, y: 3 },
      { cls: 'slinger', x: 10, y: 3 }, { cls: 'hexer', x: 10, y: 5 },
      { cls: 'raider', x: 8, y: 6 }, { cls: 'mendicant', x: 11, y: 4 },
    ],
  },
  {
    id: 'watch-fort', title: '4. Hold the Watch Fort',
    objective: 'survive', objectiveText: 'Survive 6 rounds (or rout the foe)',
    surviveRounds: 6,
    brief: 'Relief rides at round six. The fort heals whoever holds it. Raiders come in two waves; spend cooldowns like coin.',
    map: [
      '....F.......',
      '..#....F....',
      '....TT......',
      '.F..TT..F...',
      '....==......',
      '..H.==..H...',
      '....==......',
      '.F......F...',
      '....F.......',
    ],
    players: squadAt([[4, 3], [5, 4], [4, 2], [5, 2], [3, 4], [6, 4]]),
    enemies: [
      { cls: 'raider', x: 10, y: 2 }, { cls: 'raider', x: 10, y: 6 },
      { cls: 'slinger', x: 11, y: 4 }, { cls: 'brute', x: 9, y: 4 },
      { cls: 'raider', x: 1, y: 1 }, { cls: 'slinger', x: 0, y: 7 },
    ],
    reinforcements: [
      { round: 3, units: [{ cls: 'raider', x: 11, y: 1 }, { cls: 'hexer', x: 11, y: 7 }] },
      { round: 5, units: [{ cls: 'brute', x: 11, y: 4 }, { cls: 'mendicant', x: 10, y: 0 }] },
    ],
  },
  {
    id: 'ruin-gate', title: '5. The Ruin Gate',
    objective: 'seize', objectiveText: 'Seize the gate stone (S), or rout the foe',
    brief: 'Walls split the ruin into lanes. Overwatch owns a lane; a hexer owns a cluster. Pick your lane and keep moving.',
    map: [
      '...#....#...',
      '.F.#.FF.#.F.',
      '...#....#...',
      '....##......',
      '.H...S...H..',
      '......##....',
      '...#....#...',
      '.F.#.FF.#.F.',
      '...#....#...',
    ],
    players: squadAt([[1, 4], [2, 3], [0, 2], [0, 6], [1, 6], [2, 5]]),
    enemies: [
      { cls: 'brute', x: 7, y: 4 }, { cls: 'hexer', x: 9, y: 3 },
      { cls: 'slinger', x: 10, y: 2 }, { cls: 'slinger', x: 10, y: 6 },
      { cls: 'raider', x: 8, y: 6 }, { cls: 'mendicant', x: 11, y: 4 },
    ],
  },
  {
    id: 'ash-warlord', title: '6. Vex, the Ash Warlord',
    objective: 'boss', objectiveText: 'Defeat Vex, the Ash Warlord',
    brief: 'Vex burned three banners before yours. Mark him, snare him, shove him into the cinders — and mind his burst.',
    map: [
      '..XX....XX..',
      '.F..HHHH..F.',
      '....H..H....',
      '..F......F..',
      '....XXXX....',
      '..F......F..',
      '....H..H....',
      '.F..HHHH..F.',
      '..XX....XX..',
    ],
    players: squadAt([[1, 4], [2, 3], [0, 2], [0, 6], [1, 6], [2, 5]]),
    enemies: [
      { cls: 'warlord', x: 9, y: 4 }, { cls: 'brute', x: 8, y: 3 },
      { cls: 'hexer', x: 10, y: 2 }, { cls: 'mendicant', x: 11, y: 4 },
      { cls: 'slinger', x: 10, y: 6 }, { cls: 'raider', x: 8, y: 5 },
    ],
  },
];

// A skirmish field generated from a seed: same seed, same field, for anyone.
export function skirmishMission(seed) {
  let s = seed >>> 0 || 1;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const glyphs = ['.', '.', '.', '.', 'F', 'F', 'H', 'X', '=', '#'];
  const rows = [];
  for (let y = 0; y < 9; y++) {
    let row = '';
    for (let x = 0; x < 12; x++) {
      if (x <= 2 || x >= 9) row += (x === 1 || x === 10) && y % 3 === 1 ? 'F' : '.';
      else row += glyphs[Math.floor(rand() * glyphs.length)];
    }
    rows.push(row);
  }
  const kinds = ['raider', 'slinger', 'brute', 'hexer', 'mendicant', 'raider'];
  return {
    id: 'skirmish-' + seed, title: 'Skirmish field #' + seed,
    objective: 'rout', objectiveText: 'Rout the raiders',
    brief: 'A seeded field. Share the seed and a friend fights the same ground.',
    map: rows,
    players: squadAt([[1, 4], [2, 3], [1, 2], [0, 5], [1, 6], [2, 5]]),
    enemies: kinds.map((cls, i) => ({ cls, x: 9 + (i % 3), y: 1 + i })),
  };
}
