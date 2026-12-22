// audio.js — tiny WebAudio synth: engine hum, beeps, boosts, hits. No files.
let ctx = null, engineOsc = null, engineGain = null;

export function initAudio() {
  if (ctx) { ctx.resume && ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
  } catch { ctx = null; }
}

export function engineSound(speedRatio, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(70 + speedRatio * 240, t, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.028 + speedRatio * 0.03 : 0, t, 0.1);
}

function blip(freqA, freqB, dur, type = 'square', vol = 0.06) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqA, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqB), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  count: () => blip(440, 440, 0.16),
  go: () => blip(880, 1320, 0.4, 'square', 0.08),
  pickup: () => { blip(660, 990, 0.12); setTimeout(() => blip(990, 1320, 0.14), 70); },
  boost: () => blip(300, 1200, 0.45, 'sawtooth', 0.05),
  rift: () => { blip(1200, 2400, 0.3, 'sine', 0.08); blip(600, 1800, 0.35, 'triangle', 0.05); },
  rocket: () => blip(900, 300, 0.35, 'sawtooth', 0.05),
  spin: () => blip(700, 140, 0.5, 'triangle', 0.08),
  shield: () => blip(520, 780, 0.25, 'sine', 0.06),
  lap: () => { blip(784, 784, 0.14); setTimeout(() => blip(1046, 1046, 0.22), 130); },
  finish: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, f, 0.3), i * 150)),
};
