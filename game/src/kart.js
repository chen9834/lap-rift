// kart.js — kart physics, drift, AI drivers and race progress.
import { pointAt, nearest, ROAD_HALF, TRACK_LEN } from './track.js';

export const RACERS = [
  { name: 'YOU', color: '#ffd23f', dark: '#c9930a', ai: false },
  { name: 'NOVA', color: '#ff5470', dark: '#b81f3d', ai: true },
  { name: 'ORBIT', color: '#4cc9f0', dark: '#1d7ea6', ai: true },
  { name: 'PICO', color: '#80ed99', dark: '#2f9e57', ai: true },
  { name: 'VELA', color: '#b388ff', dark: '#6d3fd4', ai: true },
  { name: 'JUNO', color: '#ff9f45', dark: '#c4640f', ai: true },
  { name: 'MISO', color: '#f8f7ff', dark: '#8d99ae', ai: true },
  { name: 'KESTREL', color: '#06d6a0', dark: '#04805f', ai: true },
];

export function makeKart(i) {
  // Staggered grid behind the start line: two columns, player in P4 slot.
  const order = [3, 0, 1, 2, 4, 5, 6, 7][i];
  const row = Math.floor(order / 2), col = order % 2;
  const p = pointAt(-70 - row * 86, col === 0 ? -52 : 52);
  return {
    i, name: RACERS[i].name, color: RACERS[i].color, dark: RACERS[i].dark,
    ai: RACERS[i].ai, x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0,
    speed: 0, steerVis: 0, drift: 0, driftCharge: 0, boost: 0,
    spin: 0, shield: 0, item: null, itemRoll: 0, lap: 1, s: 0, side: 0,
    hint: 0, progress: -70 - row * 86, finished: 0, offroad: false,
    aiSide: (i % 3 - 1) * 44, aiSkill: 0.90 + (i % 5) * 0.022,
    aiWobble: i * 1.7, lastS: 0, lapStart: 0, bestLap: 0,
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export function stepKart(k, input, dt, race) {
  const near = nearest(k.x, k.y, k.hint);
  k.hint = near.index; k.s = near.s; k.side = near.side;
  k.offroad = Math.abs(near.side) > ROAD_HALF - 6;

  // Lap / progress bookkeeping from arc distance.
  let ds = near.s - k.lastS;
  if (ds < -TRACK_LEN / 2) ds += TRACK_LEN;
  if (ds > TRACK_LEN / 2) ds -= TRACK_LEN;
  if (race.state === 'race' && Math.abs(ds) < 400) k.progress += ds;
  k.lastS = near.s;

  if (k.spin > 0) {
    k.spin -= dt;
    k.angle += dt * 11;
    k.speed *= Math.pow(0.12, dt);
  } else {
    const top = (k.offroad ? 215 : 392) + (k.boost > 0 ? 165 : 0);
    if (input.gas) k.speed += (k.boost > 0 ? 460 : 300) * dt;
    if (input.brake) k.speed -= (k.speed > 8 ? 520 : 190) * dt;
    k.speed -= k.speed * (k.offroad ? 1.15 : 0.42) * dt;
    if (!input.gas && !input.brake) k.speed -= k.speed * 0.55 * dt;
    k.speed = clamp(k.speed, -95, top);

    const steer = clamp(input.steer, -1, 1);
    k.steerVis = angleLerp(k.steerVis, steer, Math.min(1, dt * 10));
    const grip = clamp(Math.abs(k.speed) / 210, 0, 1);
    const wantDrift = input.drift && Math.abs(steer) > 0.25 && k.speed > 235;
    if (wantDrift && k.drift === 0) k.drift = Math.sign(steer);
    if (!input.drift || k.speed < 150) {
      if (k.drift !== 0 && k.driftCharge > 0.55) {
        k.boost = Math.max(k.boost, 0.55 + k.driftCharge * 0.45);
        race.events.push({ type: 'driftboost', kart: k });
      }
      k.drift = 0; k.driftCharge = 0;
    }
    if (k.drift !== 0) {
      k.driftCharge = Math.min(1.6, k.driftCharge + dt);
      k.angle += k.drift * 2.55 * grip * dt * Math.sign(k.speed || 1);
      k.speed -= k.speed * 0.24 * dt;
    } else {
      k.angle += steer * 2.35 * grip * dt * Math.sign(k.speed || 1);
    }
  }
  if (k.boost > 0) k.boost -= dt;
  if (k.shield > 0) k.shield -= dt;
  if (k.itemRoll > 0) k.itemRoll -= dt;

  const driftSlip = k.drift !== 0 ? k.drift * 0.42 : 0;
  const moveAngle = k.angle - driftSlip * clamp(k.speed / 392, 0, 1);
  k.vx = Math.cos(moveAngle) * k.speed;
  k.vy = Math.sin(moveAngle) * k.speed;
  k.x += k.vx * dt;
  k.y += k.vy * dt;
}

// AI: chase a point ahead on the spline, brake for curvature, dodge oil.
export function aiInput(k, race, dt) {
  const look = 190 + Math.abs(k.speed) * 0.55;
  k.aiWobble += dt * 0.35;
  const side = k.aiSide + Math.sin(k.aiWobble) * 26;
  const target = pointAt(k.s + look, side);
  const want = Math.atan2(target.y - k.y, target.x - k.x);
  let diff = (want - k.angle) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;

  const ahead = pointAt(k.s + 340, 0);
  let curve = Math.abs(((ahead.angle - k.angle) % (Math.PI * 2)));
  if (curve > Math.PI) curve = Math.PI * 2 - curve;
  const player = race.karts[0];
  const gap = player.progress - k.progress;
  const rubber = clamp(1 + gap / 9000, 0.94, 1.07); // mild comeback help
  const cruise = 392 * k.aiSkill * rubber;
  const cornerSpeed = curve > 0.85 ? 235 : curve > 0.5 ? 300 : cruise;

  return {
    gas: k.speed < Math.min(cruise, cornerSpeed + 40),
    brake: k.speed > cornerSpeed + 55,
    steer: clamp(diff * 2.4, -1, 1),
    drift: Math.abs(diff) > 0.62 && k.speed > 280,
    useItem: k.item && race.time > k.nextItemAt,
  };
}

export function sortPositions(karts) {
  return [...karts].sort((a, b) =>
    (b.finished ? 1e9 - b.finished : b.progress) -
    (a.finished ? 1e9 - a.finished : a.progress));
}
