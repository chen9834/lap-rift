# LAP RIFT — design spec (written after contest opening, 2026-12-23 00:09 CST)

One-line pitch: a top-down kart racer where you race your own previous lap.
A cyan ghost kart replays your last lap beside you; cyan RIFT rings on the
racing line charge a boost, and beating your ghost across the line fires a
RIFT BOOST. First glance reads: karts, track, ghost, boost.

## Complete kart racer checklist (judge criterion 1)
- Track: closed circuit "Rift Coast", red/white curbs, start/finish checker line.
- Grid: 8 karts on a staggered starting grid, 3-2-1-GO countdown.
- Pickups: glowing item crates give ROCKET / SHIELD / BOOST / OIL; Space fires.
- Lap counter: LAP 1/3 big in HUD, position POS n/8, race timer, minimap.
- Finish: 3 laps, chequered banner, results table, restart.

## Core loop and depth
- Drift (Shift) builds spark charge; release for a mini-turbo.
- Rift rings sit off the safe line: risk for boost.
- Ghost of your previous lap is a pace rival you can literally see.
- Items create comebacks: rocket spins the kart ahead once, shield blocks one
  hit, oil drops a slick, boost is raw speed. Rubber-banding is mild.
- Shortcut: a dirt cut across the infield hairpin (slow off-road, shorter line).

## Feel
Close follow camera (player + ghost readable at thumbnail size), speed lines
and FOV-less zoom pulse on boost, drift smoke/sparks, spin-out exactly once
per hit, screen shake on impact, synth engine/item sounds (WebAudio, no files).

## Tutorial (first 10 seconds)
Bottom bar: "WASD / Arrows drive · SHIFT drift · SPACE item · chase the cyan
ghost, hit RIFT rings for boost". Title screen repeats it with big type.

## Structure
game/src/track.js (circuit spline), kart.js (physics+AI), items.js,
render.js (world+karts), hud.js, input.js, audio.js, main.js (loop+states),
shots.js (screenshot staging). No libraries, no network, canvas 2D.
