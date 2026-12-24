let ctx, muted = false;
export const isMuted = () => muted;
export const toggleMute = () => (muted = !muted);
export function wake() { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); } catch { /* no audio here */ } }

function note(from, to, len, type = 'triangle', vol = 0.12, delay = 0) {
  if (muted || !ctx) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
}
let gale;
export function wind(k) {
  if (!ctx) return;
  if (!gale) {
    if (k < 0.02) return;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(); gale = ctx.createGain();
    src.buffer = buf; src.loop = true; low.type = 'bandpass'; low.frequency.value = 420; low.Q.value = 0.8; gale.gain.value = 0;
    src.connect(low).connect(gale).connect(ctx.destination); src.start();
  }
  gale.gain.setTargetAtTime(muted ? 0 : k * (0.09 + Math.sin(ctx.currentTime * 1.3) * 0.03), ctx.currentTime, 0.2);
}
const SCALE = [0, 2, 4, 7, 9];
const pitch = n => 262 * 2 ** ((SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12);
export const play = {
  // Every clean week in a row plays the next note up.
  bounce: (combo, level) => { const f = pitch(Math.min(combo, 14)); note(f, f * (level === 4 ? 2 : 1.02), level === 4 ? 0.3 : 0.16); },
  squash: () => note(500, 120, 0.15, 'square', 0.06),
  steal: () => { note(500, 900, 0.1, 'square', 0.05); note(660, 660, 0.12, 'triangle', 0.12, 0.07); note(990, 990, 0.28, 'triangle', 0.12, 0.17); },
  rise: () => { note(48, 130, 3.4, 'triangle', 0.16); [0, 2, 4, 5, 7].forEach((n, i) => note(pitch(n), pitch(n), 0.5, 'triangle', 0.06, 0.5 + i * 0.5)); },
  thud: () => note(110, 38, 0.3, 'triangle', 0.22),
  miss: () => note(420, 130, 0.45, 'triangle', 0.09),
  save: () => note(180, 900, 0.45, 'square', 0.05),
  fell: () => note(300, 60, 0.7, 'sawtooth', 0.06),
  thunder: () => { note(70, 28, 1.6, 'sawtooth', 0.09, 0.35); note(48, 24, 2.2, 'triangle', 0.16, 0.5); },
  flag: () => { note(140, 60, 0.12, 'square', 0.12); [0, 2, 4, 5].forEach((n, i) => note(pitch(n + 3), pitch(n + 3), 0.3, 'triangle', 0.1, 0.12 + i * 0.09)); },
};
