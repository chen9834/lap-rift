// items.js — pickup crates, rockets, shields, oil slicks, rift rings.
// Items are comeback tools: what you get depends on your position.
import { CRATE_ROWS, RIFT_RINGS } from './track.js';

export const ITEM_INFO = {
  rocket: { label: 'ROCKET', icon: '🚀', color: '#ff5470' },
  shield: { label: 'SHIELD', icon: '🛡', color: '#4cc9f0' },
  boost: { label: 'BOOST', icon: '⚡', color: '#ffd23f' },
  oil: { label: 'OIL', icon: '🛢', color: '#b388ff' },
};

export function rollItem(position, total) {
  const r = Math.random();
  if (position <= 2) return r < 0.4 ? 'oil' : r < 0.75 ? 'shield' : 'boost';
  if (position >= total - 1) return r < 0.45 ? 'rocket' : r < 0.8 ? 'boost' : 'shield';
  return r < 0.34 ? 'rocket' : r < 0.58 ? 'boost' : r < 0.8 ? 'shield' : 'oil';
}

export function stepPickups(race, dt) {
  for (const crate of CRATE_ROWS) {
    if (crate.taken > 0) { crate.taken -= dt; continue; }
    for (const k of race.karts) {
      if (k.item || k.itemRoll > 0 || k.finished) continue;
      if (Math.hypot(k.x - crate.x, k.y - crate.y) < 44) {
        crate.taken = 6;
        k.itemRoll = 0.7;
        k.pendingItem = rollItem(k.position || 4, race.karts.length);
        if (k.ai) k.nextItemAt = race.time + 1.5 + Math.random() * 3;
        race.events.push({ type: 'pickup', kart: k });
        break;
      }
    }
  }
  for (const k of race.karts) {
    if (k.itemRoll <= 0 && k.pendingItem) { k.item = k.pendingItem; k.pendingItem = null; }
  }
  for (const ring of RIFT_RINGS) {
    if (ring.cool > 0) ring.cool -= dt;
    for (const k of race.karts) {
      if (ring.cool > 0) break;
      if (Math.hypot(k.x - ring.x, k.y - ring.y) < 52 && k.speed > 120) {
        ring.cool = 4;
        k.boost = Math.max(k.boost, 1.15);
        race.events.push({ type: 'rift', kart: k, x: ring.x, y: ring.y });
      }
    }
  }
}

export function useItem(k, race) {
  if (!k.item || k.spin > 0 || k.finished) return;
  const item = k.item; k.item = null;
  if (item === 'boost') {
    k.boost = Math.max(k.boost, 1.7);
    race.events.push({ type: 'boost', kart: k });
  } else if (item === 'shield') {
    k.shield = 9;
    race.events.push({ type: 'shield', kart: k });
  } else if (item === 'oil') {
    race.oils.push({
      x: k.x - Math.cos(k.angle) * 46, y: k.y - Math.sin(k.angle) * 46,
      life: 22, owner: k, grace: 1.2,
    });
    race.events.push({ type: 'oil', kart: k });
  } else if (item === 'rocket') {
    race.rockets.push({
      x: k.x + Math.cos(k.angle) * 44, y: k.y + Math.sin(k.angle) * 44,
      angle: k.angle, speed: 640, owner: k, life: 4.5,
    });
    race.events.push({ type: 'rocket', kart: k });
  }
}

function hitKart(k, race, cause) {
  if (k.shield > 0) {
    k.shield = 0;
    race.events.push({ type: 'blocked', kart: k });
    return;
  }
  if (k.spin <= 0) {
    k.spin = 1.15;
    race.events.push({ type: 'spin', kart: k, cause });
  }
}

export function stepProjectiles(race, dt) {
  for (const r of race.rockets) {
    r.life -= dt;
    // Home gently on the nearest kart ahead of the owner.
    let target = null, best = 900;
    for (const k of race.karts) {
      if (k === r.owner || k.finished) continue;
      const d = Math.hypot(k.x - r.x, k.y - r.y);
      if (d < best && k.progress > r.owner.progress - 60) { best = d; target = k; }
    }
    if (target) {
      const want = Math.atan2(target.y - r.y, target.x - r.x);
      let diff = (want - r.angle) % (Math.PI * 2);
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      r.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
    }
    r.x += Math.cos(r.angle) * r.speed * dt;
    r.y += Math.sin(r.angle) * r.speed * dt;
    if (target && best < 42) { hitKart(target, race, 'rocket'); r.life = 0; }
  }
  race.rockets = race.rockets.filter((r) => r.life > 0);

  for (const oil of race.oils) {
    oil.life -= dt;
    if (oil.grace > 0) oil.grace -= dt;
    for (const k of race.karts) {
      if (k === oil.owner && oil.grace > 0) continue;
      if (Math.hypot(k.x - oil.x, k.y - oil.y) < 36 && k.speed > 90) {
        hitKart(k, race, 'oil');
        oil.life = 0;
      }
    }
  }
  race.oils = race.oils.filter((o) => o.life > 0);
}
