// track.js — the Rift Coast circuit: a closed spline, sampled once.
// Everything (AI lines, lap progress, off-road tests) reads these samples.

export const ROAD_HALF = 118;          // half road width, world px
export const WORLD = { w: 3400, h: 2400 };

// Control points of the circuit, clockwise from the start straight.
const CONTROL = [
  [700, 1750], [1250, 1850], [1850, 1820], [2350, 1650],
  [2650, 1250], [2500, 850], [2050, 700], [1750, 950],
  [1400, 800], [1050, 550], [650, 650], [480, 1050],
  [520, 1450],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export const SAMPLES = [];
(function buildSamples() {
  const n = CONTROL.length, per = 60;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / per);
      SAMPLES.push({ x, y, s: 0, angle: 0, nx: 0, ny: 0 });
    }
  }
  let total = 0;
  for (let i = 0; i < SAMPLES.length; i++) {
    const a = SAMPLES[i], b = SAMPLES[(i + 1) % SAMPLES.length];
    a.s = total;
    total += Math.hypot(b.x - a.x, b.y - a.y);
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    a.nx = -Math.sin(a.angle); a.ny = Math.cos(a.angle);
  }
  SAMPLES.total = total;
})();

export const TRACK_LEN = SAMPLES.total;
export const START_INDEX = 8; // sample nearest the start/finish line

export function sampleAt(index) {
  const n = SAMPLES.length;
  return SAMPLES[((index % n) + n) % n];
}

// Point at arc-distance s (wrapped), offset sideways by `side` px.
export function pointAt(s, side = 0) {
  const wrapped = ((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN;
  let lo = 0, hi = SAMPLES.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (SAMPLES[mid].s <= wrapped) lo = mid; else hi = mid - 1;
  }
  const a = SAMPLES[lo], b = sampleAt(lo + 1);
  const seg = Math.max(1, ((b.s - a.s + TRACK_LEN) % TRACK_LEN));
  const t = Math.min(1, (wrapped - a.s) / seg);
  return {
    x: a.x + (b.x - a.x) * t + a.nx * side,
    y: a.y + (b.y - a.y) * t + a.ny * side,
    angle: a.angle, index: lo,
  };
}

// Nearest sample to (x,y), searching a window around a hint index.
export function nearest(x, y, hint = 0) {
  const n = SAMPLES.length;
  let best = hint, bestD = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = (((hint + k) % n) + n) % n;
    const dx = SAMPLES[i].x - x, dy = SAMPLES[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const a = SAMPLES[best];
  const side = (x - a.x) * a.nx + (y - a.y) * a.ny;
  return { index: best, s: a.s, side, dist: Math.sqrt(bestD), angle: a.angle };
}

// Deterministic scenery: trees, tyre stacks, rocks (seeded, same every run).
export const SCENERY = [];
(function scatter() {
  let seed = 20261223;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 420; i++) {
    const x = rnd() * WORLD.w, y = rnd() * WORLD.h;
    let near = Infinity;
    for (let j = 0; j < SAMPLES.length; j += 6) {
      const d = Math.hypot(SAMPLES[j].x - x, SAMPLES[j].y - y);
      if (d < near) near = d;
    }
    if (near < ROAD_HALF + 55) continue;
    const kind = rnd();
    SCENERY.push({ x, y, r: 16 + rnd() * 30, kind: kind < 0.62 ? 'tree' : kind < 0.85 ? 'tyres' : 'rock', hue: rnd() });
  }
})();

// Rift rings: boost gates placed off the safe line, risk for speed.
export const RIFT_RINGS = [0.10, 0.24, 0.38, 0.52, 0.66, 0.80, 0.93].map((f, i) => {
  const side = (i % 2 === 0 ? 1 : -1) * (ROAD_HALF - 34);
  const p = pointAt(f * TRACK_LEN, side);
  return { x: p.x, y: p.y, s: f * TRACK_LEN, side, cool: 0 };
});

// Item crate rows across the road.
export const CRATE_ROWS = [0.16, 0.34, 0.50, 0.71, 0.87].map((f) =>
  [-62, 0, 62].map((side) => {
    const p = pointAt(f * TRACK_LEN, side);
    return { x: p.x, y: p.y, taken: 0 };
  })).flat();
