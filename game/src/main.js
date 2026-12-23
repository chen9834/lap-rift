// main.js — LAP RIFT race loop: title, countdown, race, ghost, results.
// The hook: a cyan ghost replays your previous lap; beat it, steal the boost.
import { TRACK_LEN, pointAt } from './track.js';
import { makeKart, stepKart, aiInput, sortPositions, angleLerp } from './kart.js';
import { stepPickups, stepProjectiles, useItem } from './items.js';
import { drawWorld, VIEW } from './render.js';
import { drawHud, drawTitle, drawCountdown, drawResults } from './hud.js';
import { initInput, playerInput, endFrame, wasPressed } from './input.js';
import { initAudio, engineSound, sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

export const race = {
  state: 'title', time: 0, countdown: 3.6, laps: 3,
  karts: [], rockets: [], oils: [], particles: [], events: [],
  ghostPose: null, ghostDelta: null, banner: null, results: [],
  finishTime: 0, shake: 0,
};
const cam = { x: 900, y: 1750, zoom: 1.12 };
let ghostRecord = [];      // this lap, sampled poses
let ghostReplay = null;    // previous lap poses
let ghostClock = 0;
let lastCount = 4;

function resetRace() {
  race.karts = Array.from({ length: 8 }, (_, i) => makeKart(i));
  race.rockets = []; race.oils = []; race.particles = []; race.events = [];
  race.time = 0; race.countdown = 3.6; race.banner = null;
  race.ghostPose = null; race.ghostDelta = null; race.results = [];
  ghostRecord = []; ghostReplay = null; ghostClock = 0; lastCount = 4;
  for (const k of race.karts) { k.position = 8; k.nextItemAt = 4; }
  updatePositions();
  const p = race.karts[0];
  cam.x = p.x; cam.y = p.y;
}

function banner(text, color = '#ffd23f', secs = 2.2) {
  race.banner = { text, color, until: performance.now() / 1000 + secs };
}

function updatePositions() {
  const order = sortPositions(race.karts);
  order.forEach((k, i) => { k.position = i + 1; });
  return order;
}

function spawnParticles(x, y, color, n, speed = 130, r = 5) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random());
    race.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.5, maxLife: 1, color, r: r * (0.6 + Math.random()),
    });
  }
}

function handleEvents() {
  for (const e of race.events) {
    const k = e.kart;
    if (e.type === 'pickup' && !k.ai) sfx.pickup();
    if (e.type === 'rift') {
      spawnParticles(e.x, e.y, '#22e6ee', 26, 220, 6);
      if (!k.ai) { sfx.rift(); banner('RIFT BOOST!', '#22e6ee', 1.2); }
    }
    if (e.type === 'boost' && !k.ai) sfx.boost();
    if (e.type === 'driftboost') {
      spawnParticles(k.x, k.y, '#22e6ee', 16, 160, 5);
      if (!k.ai) sfx.boost();
    }
    if (e.type === 'rocket' && !k.ai) sfx.rocket();
    if (e.type === 'shield' && !k.ai) sfx.shield();
    if (e.type === 'spin') {
      spawnParticles(k.x, k.y, '#ffd23f', 20, 180, 6);
      if (!k.ai) { sfx.spin(); race.shake = 9; banner('SPUN OUT!', '#ff8fa3', 1.3); }
    }
    if (e.type === 'blocked' && !k.ai) banner('SHIELD BLOCKED IT!', '#4cc9f0', 1.3);
  }
  race.events = [];
}

function kartCollisions() {
  const ks = race.karts;
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = ks[i], b = ks[j];
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d < 56) {
      const push = (56 - d) / 2, nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const slower = a.speed < b.speed ? a : b;
      slower.speed *= 0.94;
    }
  }
}

function recordGhost(dt) {
  const p = race.karts[0];
  ghostRecord.push({ t: ghostClock, x: p.x, y: p.y, angle: p.angle, s: p.s, progress: p.progress });
  ghostClock += dt;
  if (ghostReplay && ghostReplay.length) {
    // Find ghost pose at the same lap-clock; delta from progress gap.
    let lo = 0, hi = ghostReplay.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ghostReplay[mid].t <= ghostClock) lo = mid; else hi = mid - 1;
    }
    const g = ghostReplay[lo];
    race.ghostPose = { x: g.x, y: g.y, angle: g.angle, i: 0, ai: true, color: '#22e6ee', dark: '#0e7c86', boost: 0, shield: 0, steerVis: 0 };
    const lapBase = (p.lap - 1) * TRACK_LEN;
    const gapPx = (p.progress - lapBase) - (g.progress - (p.lap - 2) * TRACK_LEN);
    race.ghostDelta = -gapPx / Math.max(160, Math.abs(p.speed));
  }
}

function lapLogic(k) {
  const lapNow = Math.floor(k.progress / TRACK_LEN) + 1;
  if (lapNow > k.lap && race.state === 'race') {
    const lapTime = race.time - k.lapStart;
    if (k.lapStart > 0 && lapTime > 5) k.bestLap = k.bestLap ? Math.min(k.bestLap, lapTime) : lapTime;
    k.lapStart = race.time;
    k.lap = lapNow;
    if (!k.ai) {
      // The finished lap becomes the ghost you now chase.
      const beatGhost = race.ghostDelta !== null && race.ghostDelta <= 0;
      ghostReplay = ghostRecord;
      ghostRecord = []; ghostClock = 0;
      if (k.lap <= race.laps) {
        sfx.lap();
        if (beatGhost) {
          k.boost = Math.max(k.boost, 1.6);
          banner(`LAP ${k.lap}/${race.laps} — YOU BEAT THE GHOST!`, '#80ed99', 2.4);
        } else {
          banner(k.lap === race.laps ? 'FINAL LAP!' : `LAP ${k.lap}/${race.laps}`, '#ffd23f', 2.2);
        }
      }
    }
    if (k.lap > race.laps && !k.finished) {
      k.finished = race.time;
      if (!k.ai) {
        race.finishTime = race.time;
        race.results = updatePositions();
        race.state = 'results';
        sfx.finish();
      }
    }
  }
}

function step(dt) {
  const p = race.karts[0];
  if (race.state === 'countdown') {
    race.countdown -= dt;
    const n = Math.ceil(race.countdown);
    if (n !== lastCount && n >= 0) { lastCount = n; n > 0 ? sfx.count() : sfx.go(); }
    if (race.countdown <= -0.55) {
      race.state = 'race';
      for (const k of race.karts) k.lapStart = 0;
      banner('GO!', '#80ed99', 0.9);
    }
  }
  if (race.state === 'race' || race.state === 'results') {
    if (race.state === 'race') race.time += dt;
    const input = playerInput();
    if (input.useItem && race.state === 'race') useItem(p, race);
    stepKart(p, race.state === 'race' ? input : { gas: true, steer: 0 }, dt, race);
    for (const k of race.karts) {
      if (!k.ai) continue;
      const ai = aiInput(k, race, dt);
      if (ai.useItem) useItem(k, race);
      stepKart(k, ai, dt, race);
    }
    kartCollisions();
    stepPickups(race, dt);
    stepProjectiles(race, dt);
    for (const k of race.karts) lapLogic(k);
    updatePositions();
    if (race.state === 'race') recordGhost(dt);
    // Drift smoke + boost trail.
    for (const k of race.karts) {
      if (k.drift !== 0 && Math.random() < 0.7) {
        spawnParticles(k.x - Math.cos(k.angle) * 26, k.y - Math.sin(k.angle) * 26,
          k.driftCharge > 0.55 ? '#22e6ee' : '#e8e8e8', 1, 40, 7);
      }
      if (k.boost > 0 && Math.random() < 0.8) {
        spawnParticles(k.x - Math.cos(k.angle) * 36, k.y - Math.sin(k.angle) * 36, '#ff9f45', 1, 60, 6);
      }
    }
  }
  for (const pt of race.particles) {
    pt.life -= dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vx *= 0.92; pt.vy *= 0.92;
  }
  race.particles = race.particles.filter((pt) => pt.life > 0);
  handleEvents();

  // Close follow camera: player low-centre, look ahead along velocity.
  const lookX = p.x + Math.cos(p.angle) * 90 + p.vx * 0.16;
  const lookY = p.y + Math.sin(p.angle) * 90 + p.vy * 0.16;
  const follow = race.state === 'title' ? 0.02 : Math.min(1, dt * 4.2);
  cam.x += (lookX - cam.x) * follow;
  cam.y += (lookY - cam.y) * follow;
  const targetZoom = p.boost > 0 ? 1.02 : 1.14;
  cam.zoom += (targetZoom - cam.zoom) * Math.min(1, dt * 2.4);
  engineSound(Math.min(1, Math.abs(p.speed) / 520), race.state === 'race');
}

function startRace() {
  initAudio();
  resetRace();
  race.state = 'countdown';
}

initInput();
canvas.addEventListener('pointerdown', () => {
  initAudio();
  if (race.state === 'title') startRace();
  else if (race.state === 'results') startRace();
});
resetRace();

if (shot) {
  stageShot(shot, race, cam, { resetRace, banner, updatePositions, pointAt });
  race.shotFrozen = true;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (!race.shotFrozen) {
    if (race.state === 'title' && (wasPressed('Enter') || wasPressed('Space'))) startRace();
    else if (race.state === 'results' && wasPressed('Enter')) startRace();
    if (race.state === 'title') {
      // Slow title pan across the grid.
      const p = pointAt(-160 + Math.sin(t * 0.24) * 130, 0);
      cam.x = p.x; cam.y = p.y - 60; cam.zoom = 1.05;
    }
    step(dt);
    endFrame();
  }
  ctx.save();
  if (race.shake > 0) {
    ctx.translate((Math.random() - 0.5) * race.shake, (Math.random() - 0.5) * race.shake);
    race.shake *= 0.86;
    if (race.shake < 0.4) race.shake = 0;
  }
  drawWorld(ctx, race, cam, t);
  ctx.restore();
  if (race.state === 'title') drawTitle(ctx, race, t);
  else if (race.state === 'results') drawResults(ctx, race);
  else {
    drawHud(ctx, race, t);
    if (race.state === 'countdown') drawCountdown(ctx, race);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hook: lets the playtest script drive/inspect the real game state.
window.__lapRift = { race, cam, startRace, resetRace, step };
