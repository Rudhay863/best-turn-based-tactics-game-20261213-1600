# Cinderbanner Tactics

SPDX-License-Identifier: MIT

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Rudhay863/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Rudhay863/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Turn-based tactics on the salt flats. Six bannerfolk — a Bulwark, a Skirmisher,
an Arbalest, an Embermage, a Tidepriest and a Thornwarden — make their stand
against Vex, the Ash Warlord, across six campaign fields: rout, seize the
banner stone, hold the watch fort, and a boss fight in the cinders.

Units act one at a time in initiative order, banner and raiders interleaved,
and the turn-order strip at the top always shows who moves next. Before any
attack lands you read a damage forecast — damage, hit chance, crit,
counterattack, and exactly which terrain, mark or shieldwall bent the
numbers — so a miss is never a mystery.

## How to play

Serve the `game/` folder with any static server and open it in desktop Chrome:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

- Click a blue tile to move; click a foe in red to see the forecast, click
  again to strike. Right-click or Esc cancels; U undoes a move.
- `A` attack targeting, `Q` / `W` abilities, `Space` end activation,
  `T` enemy threat overlay, `M` mute, arrow keys + Enter for keyboard play.
- Terrain is a weapon: thornwood gives cover, high ground boosts hit and
  damage, forts heal, cinder beds burn, and brine channels swallow anyone
  shoved in. Mark a brute, snare it, shove it into the cinders, then burst
  the cluster.
- Three difficulties, campaign progress saved locally, and a seeded skirmish
  mode (same seed, same field) with a daily-seed default.

## What's inside

Static files only — no build step, no network, no external assets. The game
source is split by job under `game/src/`: `missions.js`, `unit-classes.js`,
`terrain.js`, `pathfinding.js`, `combat-forecast.js`, `enemy-ai.js`,
`turn-order.js`, `board-render.js`, `hud-panels.js`, `input-controls.js`,
`sound-synth.js` (WebAudio-synthesized effects), `campaign-state.js`, and
`battle-controller.js` orchestrating activations. `main.ts` hands the game
in: it copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the kit's `buildDossier`.

Entered on make.fun for the "Make the best turn-based tactics game" bounty.
New to make.fun? Join with this referral: https://make.fun/r/xk7vph3j
