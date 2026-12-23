// render.js — close follow camera, circuit, karts, ghost, effects.
// The camera stays tight so the player kart and cyan ghost read at thumbnail size.
import { SAMPLES, SCENERY, RIFT_RINGS, CRATE_ROWS, ROAD_HALF, pointAt } from './track.js';

export const VIEW = { w: 1280, h: 720 };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawWorld(ctx, race, cam, t) {
  // Grass base with mowing stripes.
  ctx.fillStyle = '#2e7d46';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.save();
  ctx.translate(VIEW.w / 2, VIEW.h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  const viewR = 950 / cam.zoom;
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = Math.floor((cam.x - viewR) / 240) * 240; x < cam.x + viewR; x += 480) {
    ctx.fillRect(x, cam.y - viewR, 240, viewR * 2);
  }
  // Sandy infield patch + lake for landmark colour.
  ctx.fillStyle = '#e8cf8f';
  ctx.beginPath(); ctx.ellipse(1650, 1180, 430, 300, 0.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#3aa7c9';
  ctx.beginPath(); ctx.ellipse(3050, 420, 330, 210, -0.3, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(2980, 380, 180, 70, -0.3, 0, 7); ctx.fill();

  drawRoad(ctx, cam, viewR);
  drawScenery(ctx, cam, viewR, false);
  drawRingsAndCrates(ctx, t);
  for (const oil of race.oils) drawOil(ctx, oil, t);
  if (race.ghostPose) drawKart(ctx, race.ghostPose, t, true);
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, t, false);
  // Labels last, on top of every kart: nothing may cover the hook.
  drawKartLabel(ctx, race.karts[0], false);
  if (race.ghostPose) drawKartLabel(ctx, race.ghostPose, true);
  for (const r of race.rockets) drawRocket(ctx, r, t);
  drawParticles(ctx, race);
  drawScenery(ctx, cam, viewR, true);
  ctx.restore();

  if (race.karts[0].boost > 0 && race.state === 'race') drawSpeedLines(ctx, t);
}

function drawRoad(ctx, cam, viewR) {
  const n = SAMPLES.length;
  const visible = (p) => Math.abs(p.x - cam.x) < viewR + 260 && Math.abs(p.y - cam.y) < viewR + 260;
  const stroke = (width, style) => {
    ctx.strokeStyle = style; ctx.lineWidth = width;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    let pen = false;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const p = SAMPLES[i % n];
      if (!visible(p)) { pen = false; continue; }
      if (!pen) { ctx.moveTo(p.x, p.y); pen = true; } else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  };
  stroke(ROAD_HALF * 2 + 34, '#d8d3c3');            // gravel shoulder
  // Red/white curbs as alternating dashes along both edges.
  for (const sideSign of [-1, 1]) {
    for (let i = 0; i < n; i += 4) {
      const p = SAMPLES[i];
      if (!visible(p)) continue;
      const q = SAMPLES[(i + 4) % n];
      ctx.strokeStyle = (i / 4) % 2 ? '#e63946' : '#f8f7ff';
      ctx.lineWidth = 17; ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(p.x + p.nx * sideSign * (ROAD_HALF + 6), p.y + p.ny * sideSign * (ROAD_HALF + 6));
      ctx.lineTo(q.x + q.nx * sideSign * (ROAD_HALF + 6), q.y + q.ny * sideSign * (ROAD_HALF + 6));
      ctx.stroke();
    }
  }
  stroke(ROAD_HALF * 2, '#3d4451');                 // asphalt
  stroke(ROAD_HALF * 2 - 26, '#454e5e');
  // Centre dashes.
  ctx.strokeStyle = 'rgba(248,247,255,0.75)'; ctx.lineWidth = 7;
  ctx.setLineDash([46, 54]);
  ctx.beginPath();
  let pen = false;
  for (let i = 0; i <= n; i++) {
    const p = SAMPLES[i % n];
    if (!visible(p)) { pen = false; continue; }
    if (!pen) { ctx.moveTo(p.x, p.y); pen = true; } else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke(); ctx.setLineDash([]);
  drawStartLine(ctx);
  drawGridSlots(ctx);
}

function drawStartLine(ctx) {
  const p = pointAt(0, 0);
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(p.angle);
  const sq = 26;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 9; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#14161c' : '#f8f7ff';
    ctx.fillRect(-sq + r * sq, -ROAD_HALF + c * sq, sq, sq);
  }
  ctx.restore();
}

function drawGridSlots(ctx) {
  ctx.strokeStyle = 'rgba(248,247,255,0.8)'; ctx.lineWidth = 5;
  for (let row = 0; row < 4; row++) for (const side of [-52, 52]) {
    const p = pointAt(-70 - row * 86, side);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.strokeRect(-34, -24, 68, 48);
    ctx.restore();
  }
}

function drawScenery(ctx, cam, viewR, foreground) {
  for (const s of SCENERY) {
    if (Math.abs(s.x - cam.x) > viewR + 120 || Math.abs(s.y - cam.y) > viewR + 120) continue;
    const isTree = s.kind === 'tree';
    if (foreground !== (isTree && s.y > cam.y + 260)) continue;
    if (isTree) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath(); ctx.ellipse(s.x + 8, s.y + 12, s.r, s.r * 0.55, 0, 0, 7); ctx.fill();
      ctx.fillStyle = s.hue > 0.5 ? '#1f6b3a' : '#27824a';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
      ctx.fillStyle = s.hue > 0.5 ? '#2f9e57' : '#35b264';
      ctx.beginPath(); ctx.arc(s.x - s.r * 0.3, s.y - s.r * 0.3, s.r * 0.62, 0, 7); ctx.fill();
    } else if (s.kind === 'tyres') {
      // Side-view tyre wall: stacked blocks, never concentric circles.
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = '#23262e';
        rr(ctx, s.x - 22, s.y - 12 - i * 13, 44, 12, 5); ctx.fill();
        ctx.fillStyle = i % 2 ? '#e63946' : '#f8f7ff';
        ctx.fillRect(s.x - 22, s.y - 8 - i * 13, 44, 4);
      }
    } else {
      ctx.fillStyle = '#9aa3ad';
      ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * 0.8, s.r * 0.55, s.hue * 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#c3cad2';
      ctx.beginPath(); ctx.ellipse(s.x - 6, s.y - 6, s.r * 0.45, s.r * 0.3, s.hue * 3, 0, 7); ctx.fill();
    }
  }
}

function drawRingsAndCrates(ctx, t) {
  for (const ring of RIFT_RINGS) {
    const pulse = 1 + Math.sin(t * 4 + ring.s) * 0.08;
    ctx.save(); ctx.translate(ring.x, ring.y);
    ctx.globalAlpha = ring.cool > 0 ? 0.25 : 0.95;
    ctx.strokeStyle = '#22e6ee'; ctx.lineWidth = 9;
    ctx.shadowColor = '#22e6ee'; ctx.shadowBlur = 22;
    ctx.beginPath(); ctx.arc(0, 0, 40 * pulse, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#d9fbff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 30 * pulse, t * 2, t * 2 + 4.2); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#aef7ff';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RIFT', 0, 6);
    ctx.restore();
  }
  for (const crate of CRATE_ROWS) {
    if (crate.taken > 0) continue;
    const bob = Math.sin(t * 3.2 + crate.x * 0.01) * 4;
    ctx.save(); ctx.translate(crate.x, crate.y + bob); ctx.rotate(Math.sin(t * 2 + crate.y) * 0.12);
    ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffb703';
    rr(ctx, -24, -24, 48, 48, 10); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe08a'; rr(ctx, -24, -24, 48, 16, 8); ctx.fill();
    ctx.fillStyle = '#7a4d00';
    ctx.font = '900 30px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('?', 0, 11);
    ctx.restore();
  }
}

function drawOil(ctx, oil, t) {
  ctx.save(); ctx.translate(oil.x, oil.y);
  ctx.fillStyle = 'rgba(20,16,40,0.88)';
  ctx.beginPath(); ctx.ellipse(0, 0, 34, 24, Math.sin(t + oil.x) * 0.4, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(150,110,255,0.5)';
  ctx.beginPath(); ctx.ellipse(-9, -6, 15, 8, 0.4, 0, 7); ctx.fill();
  ctx.restore();
}

export function drawKart(ctx, k, t, ghost) {
  // Ghost trail: six fading dashed echoes behind the kart, so the
  // previous lap reads as a trajectory, not a solid rival.
  if (ghost) {
    for (let i = 6; i >= 1; i--) {
      const bx = k.x - Math.cos(k.angle) * i * 24;
      const by = k.y - Math.sin(k.angle) * i * 24;
      ctx.save();
      ctx.translate(bx, by); ctx.rotate(k.angle);
      ctx.globalAlpha = 0.30 - i * 0.038;
      ctx.strokeStyle = '#aef7ff'; ctx.lineWidth = 3;
      ctx.setLineDash([10, 7]);
      rr(ctx, -34, -21, 68, 42, 15); ctx.stroke();
      ctx.restore();
    }
  }
  // Player ring: gold, always. Cyan belongs to the ghost and RIFT rings.
  if (!ghost && !k.ai) {
    ctx.save(); ctx.translate(k.x, k.y);
    ctx.strokeStyle = '#FFD54A'; ctx.lineWidth = 6;
    ctx.shadowColor = '#FFD54A'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(0, 0, 52 + Math.sin(t * 5) * 3, 0, 7); ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(k.x, k.y);
  if (ghost) ctx.globalAlpha = 0.42;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(4, 12, 36, 17, 0, 0, 7); ctx.fill();
  ctx.rotate(k.angle);

  if (k.boost > 0 && !ghost) { // boost flames
    const fl = 34 + Math.sin(t * 46 + k.i) * 12;
    const grad = ctx.createLinearGradient(-30, 0, -30 - fl, 0);
    grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.45, '#ff9f45'); grad.addColorStop(1, 'rgba(255,84,112,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-30, -11); ctx.lineTo(-30 - fl, 0); ctx.lineTo(-30, 11); ctx.closePath(); ctx.fill();
  }
  // Wheels
  ctx.fillStyle = '#171a21';
  for (const [wx, wy] of [[22, -26], [22, 26], [-22, -27], [-22, 27]]) {
    ctx.save(); ctx.translate(wx, wy);
    if (wx > 0) ctx.rotate((k.steerVis || 0) * 0.45);
    rr(ctx, -11, -7, 22, 14, 5); ctx.fill();
    ctx.fillStyle = '#3d4451'; rr(ctx, -5, -3, 10, 6, 3); ctx.fill();
    ctx.fillStyle = '#171a21';
    ctx.restore();
  }
  // Body
  const body = ghost ? '#22e6ee' : k.color;
  const dark = ghost ? '#0e7c86' : k.dark;
  ctx.fillStyle = dark; rr(ctx, -36, -23, 72, 46, 16); ctx.fill();
  ctx.fillStyle = body; rr(ctx, -34, -21, 68, 42, 15); ctx.fill();
  if (ghost) { // white dashed outline: the only dashed object on track
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.setLineDash([9, 6]);
    rr(ctx, -34, -21, 68, 42, 15); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.42;
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; rr(ctx, 10, -17, 24, 12, 6); ctx.fill(); // nose shine
  ctx.fillStyle = dark; rr(ctx, -42, -27, 12, 54, 5); ctx.fill();                 // spoiler
  ctx.fillStyle = '#2e3340'; rr(ctx, -17, -12, 28, 24, 8); ctx.fill();           // seat
  if (!ghost) {
    // Small helmet in body colour, visor as a band across its front
    // edge (kart forward is +x): a driver, never a white eyeball.
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(-7, 0, 8, 0, 7); ctx.fill();
    ctx.strokeStyle = '#14161c'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#14161c'; rr(ctx, -2, -6, 5, 12, 2); ctx.fill();            // visor band
    // Rectangular number plate on the nose, not a second disc.
    ctx.fillStyle = '#14161c'; rr(ctx, 13, -10, 17, 20, 4); ctx.fill();
    ctx.fillStyle = '#f8f7ff';
    ctx.font = '900 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String((k.i ?? 0) + 1), 21.5, 5);
  }
  ctx.restore();

  if (k.shield > 0 && !ghost) {
    ctx.save(); ctx.translate(k.x, k.y);
    ctx.strokeStyle = 'rgba(255,213,74,0.95)'; ctx.lineWidth = 5;
    ctx.shadowColor = '#FFD54A'; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(0, 0, 50 + Math.sin(t * 6) * 3, 0, 7); ctx.stroke();
    ctx.restore();
  }
}

// Name tag (player + ghost always labelled: the hook must read).
// Drawn after all karts so no kart can cover the text.
export function drawKartLabel(ctx, k, ghost) {
  ctx.save();
  const label = ghost ? (k.label || 'GHOST = LAST LAP') : 'YOU';
  const scale = k.labelScale || 1;
  ctx.font = `900 ${(ghost ? 28 : 19) * scale}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const w = ctx.measureText(label).width + 30 * scale;
  const h = (ghost ? 42 : 28) * scale;
  const top = k.y - (ghost ? 92 : 78) * scale - (ghost ? 6 : 0);
  ctx.fillStyle = ghost ? 'rgba(4,60,72,0.94)' : 'rgba(20,22,28,0.85)';
  rr(ctx, k.x - w / 2, top, w, h, 14 * scale); ctx.fill();
  if (ghost) { ctx.strokeStyle = '#22e6ee'; ctx.lineWidth = 3; ctx.stroke(); }
  ctx.fillStyle = ghost ? '#aef7ff' : '#ffd23f';
  ctx.fillText(label, k.x, top + h - 12 * scale);
  ctx.beginPath();
  ctx.moveTo(k.x - 9 * scale, top + h);
  ctx.lineTo(k.x + 9 * scale, top + h);
  ctx.lineTo(k.x, top + h + 12 * scale);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawRocket(ctx, r, t) {
  ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.angle); ctx.scale(1.55, 1.55);
  ctx.shadowColor = '#ff5470'; ctx.shadowBlur = 16;
  ctx.fillStyle = '#f8f7ff'; rr(ctx, -18, -8, 36, 16, 8); ctx.fill();
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.moveTo(18, -8); ctx.lineTo(30, 0); ctx.lineTo(18, 8); ctx.closePath(); ctx.fill();
  ctx.fillRect(-22, -14, 9, 8); ctx.fillRect(-22, 6, 9, 8);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ff9f45';
  ctx.beginPath(); ctx.moveTo(-18, -5); ctx.lineTo(-34 - Math.sin(t * 40) * 7, 0); ctx.lineTo(-18, 5); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, race) {
  for (const p of race.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.85;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSpeedLines(ctx, t) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + Math.sin(t * 9 + i) * 0.1;
    const r0 = 270 + ((i * 67 + Math.floor(t * 900)) % 150);
    ctx.beginPath();
    ctx.moveTo(VIEW.w / 2 + Math.cos(a) * r0, VIEW.h / 2 + Math.sin(a) * r0 * 0.62);
    ctx.lineTo(VIEW.w / 2 + Math.cos(a) * (r0 + 90), VIEW.h / 2 + Math.sin(a) * (r0 + 90) * 0.62);
    ctx.stroke();
  }
  ctx.restore();
}
