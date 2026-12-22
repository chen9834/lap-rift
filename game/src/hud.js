// hud.js — race HUD, title, countdown, results. Big type, readable shrunk.
import { SAMPLES, WORLD } from './track.js';
import { ITEM_INFO } from './items.js';
import { VIEW } from './render.js';

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function panel(ctx, x, y, w, h, fill = 'rgba(11,16,32,0.82)') {
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.stroke();
}
export function fmtTime(sec) {
  if (!sec || sec < 0) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function drawHud(ctx, race, t) {
  const p = race.karts[0];
  ctx.textAlign = 'left';
  // LAP + POS, top-left, huge.
  panel(ctx, 22, 20, 300, 104);
  ctx.fillStyle = '#8be9fd'; ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText('LAP', 44, 52);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(`${Math.min(p.lap, race.laps)}/${race.laps}`, 112, 66);
  ctx.fillStyle = '#ffd23f'; ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(`POS ${p.position || 8}/8`, 44, 112);

  // Timer + ghost delta, top-centre.
  panel(ctx, VIEW.w / 2 - 170, 20, 340, 78);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff'; ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(fmtTime(race.time), VIEW.w / 2, 62);
  ctx.font = '800 19px system-ui, sans-serif';
  if (race.ghostDelta !== null && race.ghostDelta !== undefined) {
    ctx.fillStyle = race.ghostDelta <= 0 ? '#80ed99' : '#ff8fa3';
    const sign = race.ghostDelta <= 0 ? '−' : '+';
    ctx.fillText(`GHOST ${sign}${Math.abs(race.ghostDelta).toFixed(1)}s`, VIEW.w / 2, 90);
  } else {
    ctx.fillStyle = '#aef7ff';
    ctx.fillText('LAP 1 SETS YOUR GHOST', VIEW.w / 2, 90);
  }

  drawMinimap(ctx, race);
  drawItemSlot(ctx, race, t);
  drawSpeed(ctx, race);

  // Tutorial bar — always on during lap 1, then shrinks to controls.
  const showTutorial = p.lap === 1 && race.state === 'race';
  ctx.textAlign = 'center';
  if (showTutorial) {
    panel(ctx, VIEW.w / 2 - 470, VIEW.h - 74, 940, 54, 'rgba(8,60,70,0.88)');
    ctx.fillStyle = '#d9fbff'; ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('WASD drive · SHIFT drift · SPACE item · chase the cyan GHOST, hit RIFT rings = BOOST', VIEW.w / 2, VIEW.h - 39);
  } else if (race.state === 'race') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText('WASD drive · SHIFT drift · SPACE item', VIEW.w / 2, VIEW.h - 18);
  }
  if (race.banner && race.banner.until > t) drawBanner(ctx, race.banner.text, race.banner.color);
}

function drawMinimap(ctx, race) {
  const x = VIEW.w - 252, y = 20, w = 230, h = 162;
  panel(ctx, x, y, w, h);
  const sx = (wx) => x + 14 + (wx / WORLD.w) * (w - 28);
  const sy = (wy) => y + 12 + (wy / WORLD.h) * (h - 24);
  ctx.strokeStyle = '#f8f7ff'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  SAMPLES.forEach((p, i) => i === 0 ? ctx.moveTo(sx(p.x), sy(p.y)) : ctx.lineTo(sx(p.x), sy(p.y)));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#3d4451'; ctx.lineWidth = 3.5; ctx.stroke();
  for (const k of race.karts) {
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.ai ? 5 : 8, 0, 7); ctx.fill();
    if (!k.ai) { ctx.strokeStyle = '#14161c'; ctx.lineWidth = 2.5; ctx.stroke(); }
  }
  if (race.ghostPose) {
    ctx.fillStyle = '#22e6ee';
    ctx.beginPath(); ctx.arc(sx(race.ghostPose.x), sy(race.ghostPose.y), 6, 0, 7); ctx.fill();
  }
}

function drawItemSlot(ctx, race, t) {
  const p = race.karts[0];
  const x = 22, y = VIEW.h - 168;
  panel(ctx, x, y, 148, 148);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8be9fd'; ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('ITEM · SPACE', x + 74, y + 28);
  if (p.itemRoll > 0) {
    const icons = ['🚀', '🛡', '⚡', '🛢'];
    ctx.font = '58px system-ui, sans-serif';
    ctx.fillText(icons[Math.floor(t * 14) % 4], x + 74, y + 102);
  } else if (p.item) {
    const info = ITEM_INFO[p.item];
    ctx.font = '58px system-ui, sans-serif';
    ctx.fillText(info.icon, x + 74, y + 96);
    ctx.fillStyle = info.color; ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText(info.label, x + 74, y + 132);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText('?', x + 74, y + 98);
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText('hit a ? crate', x + 74, y + 130);
  }
}

function drawSpeed(ctx, race) {
  const p = race.karts[0];
  const x = VIEW.w - 252, y = VIEW.h - 128;
  panel(ctx, x, y, 230, 108);
  ctx.textAlign = 'center';
  const kmh = Math.round(Math.abs(p.speed) * 0.42);
  ctx.fillStyle = p.boost > 0 ? '#ffd23f' : '#ffffff';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText(String(kmh), x + 96, y + 68);
  ctx.fillStyle = '#8be9fd'; ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('km/h', x + 178, y + 68);
  // Drift charge meter.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  rr(ctx, x + 20, y + 82, 190, 12, 6); ctx.fill();
  if (p.driftCharge > 0) {
    ctx.fillStyle = p.driftCharge > 0.55 ? '#22e6ee' : '#ff9f45';
    rr(ctx, x + 20, y + 82, 190 * Math.min(1, p.driftCharge / 1.2), 12, 6); ctx.fill();
  }
}

function drawBanner(ctx, text, color = '#ffd23f') {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 64px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 70;
  panel(ctx, VIEW.w / 2 - w / 2, 150, w, 92, 'rgba(11,16,32,0.85)');
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW.w / 2, 215);
  ctx.restore();
}

export function drawTitle(ctx, race, t) {
  // Top banner, never covering the grid below it.
  const grad = ctx.createLinearGradient(0, 0, 0, 300);
  grad.addColorStop(0, 'rgba(5,10,26,0.92)');
  grad.addColorStop(1, 'rgba(5,10,26,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.w, 300);
  ctx.textAlign = 'center';
  ctx.font = '900 104px system-ui, sans-serif';
  ctx.fillStyle = '#22e6ee';
  ctx.fillText('LAP RIFT', VIEW.w / 2 + 4, 122);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('LAP RIFT', VIEW.w / 2, 116);
  ctx.font = '800 31px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('Race your own ghost. Beat last lap, steal the boost.', VIEW.w / 2, 168);
  ctx.font = '700 23px system-ui, sans-serif';
  ctx.fillStyle = '#d9fbff';
  ctx.fillText('8 karts · 3 laps · items · drift · RIFT rings', VIEW.w / 2, 206);

  panel(ctx, VIEW.w / 2 - 430, VIEW.h - 168, 860, 140);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText('WASD / Arrows — drive      SHIFT — drift      SPACE — use item', VIEW.w / 2, VIEW.h - 112);
  ctx.fillStyle = '#aef7ff'; ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('Cyan GHOST replays your previous lap · RIFT rings give BOOST', VIEW.w / 2, VIEW.h - 74);
  if (Math.sin(t * 3.4) > -0.25) {
    ctx.fillStyle = '#ffd23f'; ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText('▶  CLICK or press ENTER to race', VIEW.w / 2, VIEW.h - 38);
  }
}

export function drawCountdown(ctx, race) {
  const n = Math.ceil(race.countdown);
  ctx.textAlign = 'center';
  ctx.font = '900 190px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(11,16,32,0.55)';
  ctx.beginPath(); ctx.arc(VIEW.w / 2, 300, 128, 0, 7); ctx.fill();
  ctx.fillStyle = n > 0 ? '#ffd23f' : '#80ed99';
  ctx.fillText(n > 0 ? String(n) : 'GO!', VIEW.w / 2, 368);
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Hold W to launch · chase the cyan GHOST', VIEW.w / 2, 486);
}

export function drawResults(ctx, race) {
  ctx.fillStyle = 'rgba(5,10,26,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 330, 92, 660, 520, 'rgba(11,16,32,0.94)');
  ctx.textAlign = 'center';
  const p = race.karts[0];
  ctx.fillStyle = '#ffd23f'; ctx.font = '900 62px system-ui, sans-serif';
  ctx.fillText(p.position === 1 ? '🏆 YOU WIN!' : `FINISHED P${p.position}`, VIEW.w / 2, 172);
  ctx.fillStyle = '#aef7ff'; ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(`Time ${fmtTime(race.finishTime)} · Best lap ${fmtTime(p.bestLap)}`, VIEW.w / 2, 212);
  ctx.textAlign = 'left';
  race.results.forEach((k, i) => {
    const y = 262 + i * 40;
    if (!k.ai) { ctx.fillStyle = 'rgba(255,210,63,0.18)'; rr(ctx, VIEW.w / 2 - 290, y - 29, 580, 38, 10); ctx.fill(); }
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.arc(VIEW.w / 2 - 248, y - 10, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText(`${i + 1}.  ${k.name}`, VIEW.w / 2 - 218, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8be9fd'; ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(k.finished ? fmtTime(k.finished) : 'racing…', VIEW.w / 2 + 278, y);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f'; ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText('ENTER — race again', VIEW.w / 2, 592);
}
