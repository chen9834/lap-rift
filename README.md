# lap-rift

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/chen9834/lap-rift/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/chen9834/lap-rift/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**LAP RIFT — race your own ghost.** An 8-kart, 3-lap top-down racer where a
cyan ghost kart replays your previous lap right beside you. Chase it, hit the
glowing RIFT rings off the safe line for boost, drift for mini-turbos, and use
item crates (rocket, shield, boost, oil) to steal positions. Beat your ghost
across the line and steal a RIFT BOOST.

- Complete kart racer: circuit with curbs and a chequered start/finish, an
  8-kart starting grid with countdown, item pickups, a big LAP/POS HUD with
  minimap, and a finish with results.
- Controls: WASD / arrows drive, SHIFT drift, SPACE use item. The tutorial bar
  teaches it in the first lap.
- Pure canvas 2D, no libraries, no network: every file is under `game/`.
  Synth engine and item sounds via WebAudio.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand-in check: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
