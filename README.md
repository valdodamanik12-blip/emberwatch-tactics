# emberwatch-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/valdodamanik12-blip/emberwatch-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/valdodamanik12-blip/emberwatch-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Emberwatch Tactics** — five heroes, three maps, one bridge that must not fall. A complete turn-based tactics game in the browser: an initiative turn order that mixes both sides, terrain that changes the plan (forest cover, high ground, a river funnelled through one stone bridge, a walled gatehouse), and honest damage forecasts that name every modifier before you commit — including why a shot missed.

Lead Bram the knight (Shieldwall, stunning slam), Wren the archer (arrow volley), Sera the embermage (burning nova), Mira the cleric (mend) and Finn the scout (backstab, smoke veil) against raider brutes, skirmishers, crossbowmen, a hexer and Warlord Karg himself, across a three-map campaign — The Last Bridge, Ambush in the Pines, The Gatehouse — on Story, Normal or Hard. Mouse and keyboard, synthesized sound, no assets and no network: every tile, sprite and sound is drawn or synthesized by the game's own code.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` through any static file server. Node 22+ for `serve.ts` and `main.ts` (the dossier hand-in program).

## How it is built

- `game/src/config.js` — class, terrain and balance tables
- `game/src/maps.js` — the three campaign maps
- `game/src/state.js` — units, initiative turn order, rounds, status effects
- `game/src/pathing.js` — Dijkstra movement ranges, attack rings, line of sight
- `game/src/combat.js` — forecasts, resolution, counterattacks, abilities
- `game/src/ai.js` — raider AI that scores destinations by expected damage, kills and exposure
- `game/src/render.js` — painted board, ten unit silhouettes, range overlays, effects
- `game/src/ui.js` — turn-order bar, unit cards, forecast card, screens
- `game/src/audio.js` — WebAudio-synthesized effects and dusk pad
- `game/src/shots.js` — staged screenshot scenes played forward through the real rules
- `game/src/main.js` — input, activation flow, AI turn animation

Balance was tuned with AI-vs-AI playtest simulations across all maps and difficulties (hundreds of battles, every one terminating).

---

<sub>Entered on [make.fun](https://make.fun/?ref=f1z3jcpa&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
