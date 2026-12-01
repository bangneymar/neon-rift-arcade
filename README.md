# neon-rift-arcade

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/bangneymar/neon-rift-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/bangneymar/neon-rift-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**NEON RIFT** is a gravity-flip neon arcade game: pilot a lone star-skiff through an endless rift, flip gravity with Space or a click to dodge and slingshot, chain exploding shards into each other for multiplied scores, and grab shields, slow-time, magnets and overdrive while the waves keep getting faster. One rule learned in ten seconds, a hundred waves to master. Pure canvas and WebAudio, zero network requests, runs offline from static files.

## Run it

```sh
cd game && python3 -m http.server 8080
```

Then open http://localhost:8080 in a desktop browser.

## How to play

- **Move** — WASD, arrow keys, or the mouse (the ship steers toward your pointer)
- **Flip gravity** — Space or click (the twist: the floor becomes the ceiling)
- **Shoot** — automatic, always at the nearest shard
- **Pause** — P · **Mute** — M · **Instant restart** — R

Score by popping shards; kills near each other chain-detonate for up to 5x. Near misses pay a GRAZE bonus. Collect gold cores, keep the combo alive, and watch for the white flash — a charging shard is about to dash at you.

## Layout

- `game/index.html` + `game/css/style.css` — page shell and styling
- `game/js/main.js` — game shell, state machine, loop, scoring, screenshot staging
- `game/js/player.js` — the star-skiff: thrust, gravity flip, auto-fire
- `game/js/enemies.js` — drifters, weavers, chargers
- `game/js/waves.js` — wave director and RIFT SURGE events
- `game/js/powerups.js` — shield, slow-time, magnet, overdrive
- `game/js/collisions.js` — bolts, chains, grazes, pickups
- `game/js/particles.js` — sparks, shockwaves, floating text, screen shake
- `game/js/render.js` — nebula backdrop, HUD, title and game-over screens
- `game/js/audio.js` — synthesized WebAudio effects and bass sequencer
- `game/js/input.js` — keyboard and mouse
- `game/js/util.js` — seeded random and math helpers
- `game/js/storage.js` — high-score persistence (localStorage)
- `main.ts` — copies `game/` and `screenshots/` to the output and writes `dossier.json`

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
