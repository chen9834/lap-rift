// shots.js — screenshot staging: poses the REAL game state for captures.
// ?shot=cover|race|items|finish — same renderer, same karts, frozen frame.
import { TRACK_LEN } from './track.js';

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

  if (name === 'cover') {
    // Title over the grid: all 8 karts, ghost beside the player, ring ahead.
    race.state = 'title';
    const pt = pointAt(-16, -54);
    p.x = pt.x; p.y = pt.y; p.angle = pt.angle; p.boost = 1;
    ghostAt(58, 60);
    cam.x = pt.x + 230; cam.y = pt.y + 170; cam.zoom = 0.95;
  } else if (name === 'race') {
    // Mid-pack drift battle on lap 2, ghost just ahead, rift ring in frame.
    race.state = 'race'; race.time = 74.3;
    const base = TRACK_LEN + TRACK_LEN * 0.235;
    place(p, base, -30, 405);
    p.lap = 2; p.boost = 1.2; p.drift = 1; p.driftCharge = 0.9; p.item = 'rocket';
    const sides = [-78, 38, 84, -8, 66, -96, 12];
    race.karts.slice(1).forEach((k, i) => {
      place(k, base + [150, 95, 40, -70, -130, -190, 210][i], sides[i], 380);
      k.lap = 2;
    });
    ghostAt(base + 118, -64);
    race.ghostDelta = 0.8;
    banner('RIFT BOOST!', '#22e6ee', 999);
    cam.x = p.x + Math.cos(p.angle) * 130;
    cam.y = p.y + Math.sin(p.angle) * 130;
    cam.zoom = 1.08;
  } else if (name === 'items') {
    // Item chaos: rocket in flight, shield up, oil slick, crates ahead.
    race.state = 'race'; race.time = 121.6;
    const base = TRACK_LEN * 2 + TRACK_LEN * 0.485;
    place(p, base, 18, 360);
    p.lap = 3; p.shield = 6; p.item = 'boost';
    const sides = [-70, 76, -20, 44, -92, 8, 92];
    race.karts.slice(1).forEach((k, i) => {
      place(k, base + [120, 60, -55, -115, -175, 185, -235][i], sides[i], 350);
      k.lap = 3;
    });
    const rp = pointAt(base + 88, -34);
    race.rockets.push({ x: rp.x, y: rp.y, angle: rp.angle, speed: 640, owner: p, life: 3 });
    const op = pointAt(base - 96, 52);
    race.oils.push({ x: op.x, y: op.y, life: 20, owner: race.karts[3], grace: 0 });
    ghostAt(base - 40, -78);
    race.ghostDelta = -0.5;
    banner('FINAL LAP!', '#ffd23f', 999);
    cam.x = p.x + Math.cos(p.angle) * 120;
    cam.y = p.y + Math.sin(p.angle) * 120;
    cam.zoom = 1.08;
  } else if (name === 'finish') {
    // Results over the chequered line: player wins, ghost beaten.
    race.state = 'results'; race.time = 168.4; race.finishTime = 168.4;
    const base = TRACK_LEN * 3 + 60;
    place(p, base, -20, 300);
    p.lap = 4; p.bestLap = 52.7; p.finished = 168.4; p.boost = 1;
    race.karts.slice(1).forEach((k, i) => {
      place(k, base - 90 - i * 85, [-64, 58, -10, 84, -88, 30, -40][i], 320);
      k.lap = 3; k.finished = i < 3 ? 170.1 + i * 1.8 : 0;
    });
    ghostAt(base - 150, 66);
    race.ghostDelta = -1.2;
    race.results = updatePositions();
    cam.x = p.x + 60; cam.y = p.y - 40; cam.zoom = 1.05;
  }
  updatePositions();
  if (name === 'finish') race.results = updatePositions();
}
