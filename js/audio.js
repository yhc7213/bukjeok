// 북적 — small synthesized sounds. No audio files; everything is made with oscillators.
let ctx = null;
let muted = false;
let lastCoin = 0;

export function setMuted(on) { muted = on; }
export const isMuted = () => muted;

// Browsers only allow sound after a tap, so this is called from the first one.
export function unlock() {
  if (ctx || muted) return;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
}

function tone(freq, dur, { type = 'sine', gain = 0.08, at = 0, slide = 0 } = {}) {
  if (muted || !ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

export const sfx = {
  coin(big) {
    const now = performance.now();
    if (now - lastCoin < (big ? 60 : 170)) return;
    lastCoin = now;
    tone(big ? 1320 : 990 + Math.random() * 120, 0.09, { type: 'triangle', gain: big ? 0.07 : 0.035 });
    if (big) tone(1760, 0.14, { type: 'triangle', gain: 0.06, at: 0.06 });
  },
  tap() { tone(520, 0.05, { type: 'square', gain: 0.025, slide: 1.5 }); },
  buy() { tone(660, 0.07, { type: 'triangle', gain: 0.06 }); tone(880, 0.09, { type: 'triangle', gain: 0.06, at: 0.05 }); },
  deny() { tone(180, 0.12, { type: 'sawtooth', gain: 0.03, slide: 0.7 }); },
  mile() { [523, 659, 784, 1047].forEach((f, n) => tone(f, 0.16, { type: 'triangle', gain: 0.07, at: n * 0.07 })); },
  open() { [392, 523, 659, 784, 1047].forEach((f, n) => tone(f, 0.22, { type: 'triangle', gain: 0.075, at: n * 0.09 })); },
  goal() { tone(784, 0.1, { type: 'triangle', gain: 0.07 }); tone(1175, 0.2, { type: 'triangle', gain: 0.07, at: 0.09 }); },
  bus() { tone(330, 0.16, { type: 'square', gain: 0.04 }); tone(330, 0.2, { type: 'square', gain: 0.04, at: 0.2 }); },
  find() { [659, 880, 1109, 1319].forEach((f, n) => tone(f, 0.18, { type: 'triangle', gain: 0.07, at: n * 0.08 })); },
  meow() { tone(780, 0.3, { type: 'sine', gain: 0.06, slide: 0.6 }); tone(1170, 0.22, { type: 'triangle', gain: 0.02, slide: 0.66 }); },
  boost() { tone(600, 0.25, { type: 'sawtooth', gain: 0.035, slide: 2 }); },
  move() { [262, 330, 392, 523, 659, 784].forEach((f, n) => tone(f, 0.3, { type: 'sine', gain: 0.08, at: n * 0.1 })); },
};
