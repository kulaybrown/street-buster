/**
 * Impact sounds, computed once while the game loads. A real hit is several things at once: a sharp crack, a body that
 * rings like whatever was struck, and a low push of air. Live oscillators can't stack enough of those, so these are drawn
 * sample by sample. Every sound has a few variations, so a fast combo never repeats itself.
 */
export const RATE = 32000;
const TAU = Math.PI * 2;

function rng(seed) {
  let s = seed * 48271 + 11;
  return (a = 0, b = 1) => {
    s = (s * 16807) % 2147483647;
    return a + (s / 2147483647) * (b - a);
  };
}

/** A strip of audio that layers can be painted onto. All times are in seconds. */
class Strip {
  constructor(seconds, seed) {
    this.data = new Float32Array(Math.ceil(seconds * RATE));
    this.r = rng(seed);
  }

  paint(at, seconds, fn) {
    const start = Math.round(at * RATE);
    const n = Math.min(this.data.length - start, Math.round(seconds * RATE));
    for (let i = 0; i < n; i += 1) this.data[start + i] += fn(i / RATE, i / n);
    return this;
  }

  /** The low push: a tone that falls from one pitch to another. */
  thump(from, to, seconds, gain, at = 0) {
    let phase = 0;
    return this.paint(at, seconds, (t, k) => {
      phase += (TAU * (to + (from - to) * Math.exp(-k * 7))) / RATE;
      return Math.sin(phase) * gain * Math.min(1, t * 900) * (1 - k) ** 1.6;
    });
  }

  /** Filtered noise: cracks, crunches, dust. The filter slides from one frequency to another. */
  noise(from, to, seconds, gain, { at = 0, q = 0.9, band = false, attack = 0.0006, fall = 5 } = {}) {
    let low = 0;
    let mid = 0;
    return this.paint(at, seconds, (t, k) => {
      const f = 2 * Math.sin((Math.PI * Math.min(from * (to / from) ** k, RATE * 0.16)) / RATE);
      const x = this.r(-1, 1);
      low += f * mid;
      mid += f * (x - low - q * mid);
      return (band ? mid : low) * gain * Math.min(1, t / attack) * Math.exp(-k * fall) * (1 - k);
    });
  }

  /** Struck material: a set of ringing modes [frequency, gain, seconds]. */
  ring(modes, { at = 0, detune = 0.03 } = {}) {
    for (const [f, gain, seconds] of modes) {
      const w = TAU * f * (1 + this.r(-detune, detune));
      const phase = this.r(0, TAU);
      this.paint(at, seconds, (t, k) => Math.sin(w * t + phase) * gain * Math.min(1, t * 2500) * Math.exp(-k * 5) * (1 - k));
    }
    return this;
  }

  /** Struck wood or rock: noise squeezed through resonances. Rings less purely than ring(), so it reads as a knock. */
  knock(modes, { at = 0, damp = 0.16 } = {}) {
    for (const [f, gain, seconds] of modes) this.noise(f * this.r(0.94, 1.06), f * 0.92, seconds * 1.6, gain * 1.5, { at, q: damp, band: true, fall: 6 });
    return this;
  }

  /** Lots of small pieces landing. */
  scatter(count, from, to, fn) {
    for (let i = 0; i < count; i += 1) fn(from + (to - from) * this.r() ** 1.5, this.r);
    return this;
  }

  /** Overdrive, then level. Clipping is what makes arcade hits sound big on small speakers. */
  finish(drive, peak = 0.95) {
    const { data } = this;
    let top = 1e-6;
    for (let i = 0; i < data.length; i += 1) {
      data[i] = Math.tanh(data[i] * drive);
      top = Math.max(top, Math.abs(data[i]));
    }
    const fade = Math.min(data.length, Math.round(RATE * 0.012));
    for (let i = 0; i < data.length; i += 1) data[i] *= (peak / top) * Math.min(1, (data.length - i) / fade);
    return data;
  }
}

const PANEL = [[212, 0.5, 0.2], [347, 0.55, 0.26], [571, 0.42, 0.22], [903, 0.34, 0.2], [1460, 0.26, 0.16], [2310, 0.2, 0.12], [3720, 0.12, 0.09]];
const PLANK = [[260, 1, 0.09], [470, 0.9, 0.07], [820, 0.6, 0.05], [1350, 0.4, 0.035]];
const ROCK = [[340, 0.8, 0.05], [610, 0.8, 0.045], [1050, 0.6, 0.035]];
const scale = (modes, k, gain = 1, long = 1) => modes.map(([f, g, s]) => [f * k, g * gain, s * long]);
const shard = (s, gain) => (at, r) => s.ring([[r(2600, 7600), gain * r(0.4, 1), r(0.05, 0.2)]], { at });

/** name: [seconds, how many variations, painter(strip, variation)] */
const RECIPES = {
  // Fist: a tight smack, high and dry.
  punch: [0.2, 4, (s) => s.noise(5200, 900, 0.05, 1.5, { fall: 4 }).noise(1500, 500, 0.09, 1.1, { band: true, at: 0.004 }).thump(240, 72, 0.15, 1.2).finish(2.2)],
  punchBig: [0.42, 3, (s) => s.noise(6000, 500, 0.1, 1.7, { fall: 4 }).noise(1100, 260, 0.2, 1.3, { at: 0.006 }).thump(210, 40, 0.36, 1.7).thump(420, 90, 0.08, 0.7).finish(2.8)],
  // Boot: lower, wider and longer, with a leathery slap in front.
  kick: [0.28, 4, (s) => s.noise(2500, 420, 0.09, 1.7, { fall: 4 }).noise(700, 240, 0.14, 1.2, { at: 0.008 }).thump(165, 48, 0.24, 1.6).finish(2.3)],
  kickBig: [0.55, 3, (s) => s.noise(3600, 260, 0.16, 1.9, { fall: 4 }).noise(520, 130, 0.32, 1.4, { at: 0.01 }).thump(150, 30, 0.5, 2).thump(300, 70, 0.1, 0.8).finish(3)],

  // What was hit.
  wood: [0.22, 4, (s, i) => s.knock(scale(PLANK, 0.9 + i * 0.08)).noise(3600, 1200, 0.018, 1.1, { band: true }).noise(1500, 500, 0.04, 0.7)
    .scatter(2, 0.03, 0.08, (at, r) => s.knock(scale(PLANK, r(1.2, 1.7), 0.3, 0.6), { at })).finish(1.8)],
  metal: [0.34, 4, (s, i) => s.ring(scale(PANEL, 0.9 + i * 0.1, 0.8)).noise(6200, 2400, 0.05, 1, { band: true }).noise(900, 260, 0.1, 0.8).finish(2.1)],
  glass: [0.3, 4, (s) => s.noise(7000, 4200, 0.07, 1.1, { band: true, q: 0.5 }).scatter(9, 0, 0.12, shard(s, 0.32)).thump(300, 120, 0.05, 0.4).finish(1.6)],
  stone: [0.3, 4, (s) => s.knock(ROCK).noise(2400, 420, 0.1, 1.5).thump(190, 80, 0.07, 0.6)
    .scatter(8, 0.03, 0.22, (at, r) => s.knock(scale(ROCK, r(1.1, 2.6), r(0.2, 0.5), 0.5), { at, damp: 0.4 })).finish(2)],
  rubber: [0.3, 3, (s) => s.ring([[132, 1, 0.26], [264, 0.45, 0.16], [410, 0.2, 0.09]]).thump(330, 150, 0.09, 0.9).noise(1500, 500, 0.03, 0.8, { band: true }).finish(1.5)],

  // What came apart.
  woodBreak: [0.65, 3, (s) => s.noise(3800, 700, 0.09, 1.6, { fall: 3 }).thump(180, 60, 0.13, 0.8).knock(scale(PLANK, 0.8, 1.2, 1.4))
    .scatter(12, 0.01, 0.42, (at, r) => {
      const k = r(0.5, 1.2);
      s.noise(r(2600, 5200), 1500, 0.01, 1.6 * k, { at, band: true }).knock(scale(PLANK, r(1, 2.2), 0.7 * k, 0.8), { at });
    }).finish(1.9)],
  metalBreak: [0.85, 3, (s) => s.noise(5200, 300, 0.24, 1.7, { fall: 3 }).thump(150, 32, 0.42, 1.7).ring(scale(PANEL, 0.72, 0.9, 2.2)).noise(1500, 420, 0.3, 1, { band: true, at: 0.03 })
    .scatter(9, 0.05, 0.6, (at, r) => s.ring(scale(PANEL, r(1.1, 3), r(0.08, 0.3), 0.9), { at })).finish(2.4)],
  glassBreak: [0.75, 3, (s) => s.noise(6800, 2600, 0.16, 1.5, { band: true, q: 0.5, fall: 3 }).noise(1800, 500, 0.06, 0.9).scatter(34, 0, 0.55, shard(s, 0.36)).finish(1.7)],
  stoneBreak: [0.9, 3, (s) => s.noise(2200, 240, 0.32, 1.8, { fall: 3 }).thump(120, 38, 0.24, 0.9).knock(ROCK)
    .scatter(30, 0.02, 0.72, (at, r) => s.knock(scale(ROCK, r(0.6, 2.4), r(0.3, 1), 0.9), { at, damp: 0.5 }).noise(r(500, 1800), 300, r(0.02, 0.05), r(0.2, 0.6), { at })).finish(1.9)],
};

export const IMPACT_NAMES = Object.keys(RECIPES);

/** All variations of one sound, as raw samples at RATE. */
export function renderImpact(name) {
  const [seconds, count, paint] = RECIPES[name];
  return Array.from({ length: count }, (_, i) => paint(new Strip(seconds, IMPACT_NAMES.indexOf(name) * 31 + i * 7 + 3), i));
}
