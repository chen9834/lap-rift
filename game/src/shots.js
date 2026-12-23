// shots.js — screenshot staging: poses the REAL game state for captures.
// ?shot=cover|race|items|finish — same renderer, same karts, frozen frame.
import { TRACK_LEN, CRATE_ROWS } from './track.js';

export function stageShot(name, race, cam, helpers) {
  const { resetRace, banner, updatePositions, pointAt } = helpers;
  resetRace();
  const p = race.karts[0];
  const place = (k, s, side, speed = 330) => {
    const pt = pointAt(s, side);
    k.x = pt.x; k.y = pt.y; k.angle = pt.angle;
    k.speed = speed; k.s = ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
    k.lastS = k.s; k.progress = s; k.hint = pt.index;
  };
  const ghostAt = (s, side) => {
    const pt = pointAt(s, side);
    race.ghostPose = {
      x: pt.x, y: pt.y, angle: pt.angle, i: 0, ai: true,
      color: '#22e6ee', dark: '#0e7c86', boost: 1, shield: 0, steerVis: 0.2,
    };
  };
  const sparks = (s, side, n = 16) => {
    const pt = pointAt(s, side);
    for (let i = 0; i < n; i++) {
      race.particles.push({
        x: pt.x - Math.cos(pt.angle) * (30 + i * 7) + (i % 5 - 2) * 7,
        y: pt.y - Math.sin(pt.angle) * (30 + i * 7) + (i % 3 - 1) * 9,
        r: 3 + (i % 4), life: 0.5, maxLife: 0.55,
        color: i % 3 ? '#ffd23f' : '#ffffff',
      });
    }
  };

  if (name === 'cover') {
    // Hero frame: player and ghost side by side at the line, the full
    // 4x2 grid behind them, a ? crate ahead. Camera tight and low.
    race.state = 'title';
    // Lap 2 at the line: the ghost replays lap 1, so the cover state
    // itself is lap 2 (progress one full lap in), never lap 1 + ghost.
    race.karts.slice(1).forEach((k, i) => {
      const row = Math.floor(i / 2), col = i % 2;
      place(k, TRACK_LEN - 158 - row * 80, col === 0 ? -52 : 52, 0);
      k.boost = 0; k.lap = 2;
    });
    place(p, TRACK_LEN - 72, -52, 0); p.boost = 1; p.lap = 2;
    ghostAt(TRACK_LEN - 72, 52);
    race.ghostPose.label = 'GHOST = YOUR LAST LAP';
    race.ghostPose.labelScale = 0.62;
    const crate = CRATE_ROWS[0];
    const cp = pointAt(64, -74);
    crate.x = cp.x; crate.y = cp.y; crate.taken = 0;
    const c = pointAt(TRACK_LEN - 96, 0);
    cam.x = c.x; cam.y = c.y; cam.zoom = 1.62;
  } else if (name === 'race') {
    // Lap 2 chase: ghost alone ahead-right, RIFT ring clear of the
    // player, banner high, drift sparks behind the player kart.
    race.state = 'race'; race.time = 74.3;
    const base = TRACK_LEN + TRACK_LEN * 0.205;
    place(p, base, -30, 405);
    p.lap = 2; p.boost = 1.2; p.drift = 1; p.driftCharge = 0.9; p.item = 'rocket';
    const sides = [-78, 38, 84, -8, 66, -96, 12];
    race.karts.slice(1).forEach((k, i) => {
      place(k, base + [150, 95, 40, -70, -130, -190, 230][i], sides[i], 380);
      k.lap = 2;
    });
    ghostAt(base + 178, 68);
    race.ghostDelta = 0.8;
    banner('RIFT BOOST!', '#22e6ee', 999);
    sparks(base, -30);
    cam.x = p.x + Math.cos(p.angle) * 130;
    cam.y = p.y + Math.sin(p.angle) * 130;
    cam.zoom = 1.08;
  } else if (name === 'items') {
    // Final lap: rocket in open air ahead, shield up, ghost clear left.
    race.state = 'race'; race.time = 121.6;
    const base = TRACK_LEN * 2 + TRACK_LEN * 0.485;
    place(p, base, 18, 360);
    p.lap = 3; p.shield = 6; p.item = 'boost';
    const sides = [-70, 76, -20, 44, -92, 8, 92];
    race.karts.slice(1).forEach((k, i) => {
      place(k, base + [120, 60, -55, -115, -175, 185, -235][i], sides[i], 350);
      k.lap = 3;
    });
    const rp = pointAt(base + 74, -44);
    race.rockets.push({ x: rp.x, y: rp.y, angle: rp.angle, speed: 640, owner: p, life: 3 });
    const op = pointAt(base - 96, 52);
    race.oils.push({ x: op.x, y: op.y, life: 20, owner: race.karts[3], grace: 0 });
    ghostAt(base + 40, -96);
    race.ghostDelta = -0.5;
    banner('FINAL LAP!', '#ffd23f', 999);
    sparks(base, 18, 10);
    cam.x = p.x + Math.cos(p.angle) * 120;
    cam.y = p.y + Math.sin(p.angle) * 120;
    cam.zoom = 1.08;
  } else if (name === 'finish') {
    // Results over the chequered line: all eight times in, ghost beaten.
    race.state = 'results'; race.time = 168.4; race.finishTime = 168.4;
    const base = TRACK_LEN * 3 + 60;
    place(p, base, -20, 300);
    p.lap = 4; p.bestLap = 52.7; p.finished = 168.4; p.boost = 1;
    race.karts.slice(1).forEach((k, i) => {
      place(k, base - 90 - i * 85, [-64, 58, -10, 84, -88, 30, -40][i], 320);
      k.lap = 3; k.finished = 170.1 + i * 1.8;
    });
    ghostAt(base - 150, 66);
    race.ghostDelta = -1.2;
    race.results = updatePositions();
    cam.x = p.x + 60; cam.y = p.y - 40; cam.zoom = 1.05;
  }
  updatePositions();
  if (name === 'finish') race.results = updatePositions();
}
