// audio.js — synthesised WebAudio only: engine hum, skid hiss, countdown
// beeps, chequered-flag fanfare. No audio files, no network.
let ctx = null;
let engineOsc = null;
let engineGain = null;
let noiseSrc = null;
let noiseGain = null;
let enabled = false;

export function initAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    engineOsc.connect(lp);
    lp.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    // Skid noise: looped white-noise buffer through a band-pass.
    const len = ctx.sampleRate * 1;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buf;
    noiseSrc.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 0.8;
    noiseGain = ctx.createGain();
    noiseGain.gain.value = 0;
    noiseSrc.connect(bp);
    bp.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noiseSrc.start();
    enabled = true;
  } catch {
    enabled = false;
  }
}

export function resumeAudio() {
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function engineSound(kmh, drifting, racing) {
  if (!enabled || !ctx) return;
  const t = ctx.currentTime;
  const target = racing ? 0.05 + Math.min(0.12, kmh / 2200) : 0;
  engineGain.gain.setTargetAtTime(target, t, 0.08);
  engineOsc.frequency.setTargetAtTime(52 + kmh * 0.85 + (drifting ? 30 : 0), t, 0.05);
  noiseGain.gain.setTargetAtTime(drifting ? 0.09 : 0, t, 0.05);
}

export function beep(freq, dur, when = 0) {
  if (!enabled || !ctx) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'square';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function countdownBeeps(n) {
  beep(n === 0 ? 880 : 440, 0.18);
}

export function fanfare() {
  beep(523, 0.16, 0);
  beep(659, 0.16, 0.16);
  beep(784, 0.3, 0.32);
}
