/**
 * A synthesised metal band. Strings are plucked-string models pushed through a virtual amp and speaker cabinet,
 * drums are built sample by sample, and each four-bar part is rendered once, off to the side, then replayed.
 * That keeps the running game free of audio work, even on phones.
 */
import { BEATS, SONGS, parseBar, stepsOf, thirdAbove } from "../data/songs.js";

const RATE = 44100;
const TAIL = 1.4; // seconds that cymbals and echoes ring on after a part ends
const HURRY = 1.1;
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function noiseFrom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) / 2147483648) - 1;
  };
}

function normalise(data) {
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < data.length; i += 1) data[i] /= peak;
  return data;
}

/* ---------- strings ---------- */

/** Karplus-Strong string added into `out`. ring = seconds to fade, tone = 0 dark .. 1 bright. */
function pluck(out, freq, ring, tone, level, seed) {
  const noise = noiseFrom(seed);
  const period = RATE / freq;
  const n = Math.floor(period - 0.5);
  const frac = period - 0.5 - n;
  const line = new Float32Array(n + 1);
  let low = 0;
  for (let i = 0; i <= n; i += 1) {
    low += (noise() - low) * (0.25 + tone * 0.6);
    line[i] = low;
  }
  // Picking near the bridge leaves a notch in the harmonics.
  const pick = Math.max(1, Math.round(n * 0.13));
  for (let i = n; i >= pick; i -= 1) line[i] -= line[i - pick] * 0.8;
  const loss = 10 ** (-3 / (freq * ring));
  const damp = 0.5 - tone * 0.32;
  let at = 0;
  let prev = 0;
  for (let i = 0; i < out.length; i += 1) {
    const a = line[at];
    const next = at === n ? 0 : at + 1;
    const x = a + (line[next] - a) * frac;
    const y = loss * (x * (1 - damp) + prev * damp);
    prev = x;
    out[i] += a * level;
    line[at] = y;
    at = next;
  }
}

const strings = new Map();
/** Raw guitar or bass note, before the amp. Cached, because riffs repeat the same few notes. */
function stringNote(kind, midi, take) {
  const key = `${kind}:${midi}:${take}`;
  let data = strings.get(key);
  if (data) return data;
  const cents = [0, 5, -6][take] / 100;
  const seed = midi * 131 + take * 7919 + kind.length * 17;
  const f = hz(midi + cents);
  const len = { mute: 0.24, chord: 1.6, note: 1, sixth: 0.5, seventh: 0.5, bass: 0.9 }[kind];
  data = new Float32Array(Math.round(len * RATE));
  if (kind === "mute") {
    pluck(data, f, 0.17, 0.42, 1, seed);
    pluck(data, f * 1.4983, 0.13, 0.4, 0.5, seed + 1);
  } else if (kind === "chord") {
    pluck(data, f, 3.4, 0.62, 0.8, seed);
    pluck(data, f * 1.4983, 3, 0.62, 0.62, seed + 1);
    pluck(data, f * 2.001, 2.6, 0.62, 0.45, seed + 2);
  } else if (kind === "note") pluck(data, f, 2.6, 0.62, 1, seed);
  else if (kind === "sixth" || kind === "seventh") {
    pluck(data, f, 2, 0.55, 0.9, seed);
    pluck(data, f * 2 ** ((kind === "sixth" ? 9 : 10) / 12), 2, 0.55, 0.6, seed + 1);
  }
  else pluck(data, f, 1.5, 0.5, 1, seed);
  normalise(data);
  // The picking hand chokes a muted string, which is what makes fast chugs punch.
  if (kind === "mute") for (let i = Math.round(0.05 * RATE); i < data.length; i += 1) data[i] *= Math.exp((0.05 - i / RATE) / 0.014);
  strings.set(key, data);
  return data;
}

/* ---------- drums ---------- */

const drumKit = new Map();
function drum(name, seconds, sample) {
  if (!drumKit.has(name)) {
    const data = new Float32Array(Math.round(seconds * RATE));
    const noise = noiseFrom(name.length * 977 + name.charCodeAt(0));
    const state = { low: 0, low2: 0, phase: 0, phase2: 0 };
    for (let i = 0; i < data.length; i += 1) data[i] = sample(i / RATE, noise(), state) * Math.min(1, (data.length - i) / 400);
    drumKit.set(name, normalise(data));
  }
  return drumKit.get(name);
}
const METAL = [2113, 2761, 3347, 4273, 5381, 6229];
const metal = (t) => METAL.reduce((s, f, i) => s + (Math.sin(t * f * 6.2832 + i + 2.2 * Math.sin(t * f * 1.483 * 6.2832)) > 0 ? 1 : -1), 0) / 6;
/** Noise and ringing metal with the lows taken out: every cymbal. */
const cymbal = (t, n, s, cut, ring) => {
  const x = n * 0.75 + metal(t) * ring;
  s.low += (x - s.low) * cut;
  const h = x - s.low;
  s.low2 += (h - s.low2) * cut;
  return h - s.low2;
};
/** Struck metal: one decaying sine per [frequency, level, decay]. */
const struck = (partials, click) => (t, n) => partials.reduce((s, [f, level, decay]) => s + Math.sin(t * f * 6.2832) * level * Math.exp(-t * decay), 0) + n * Math.exp(-t * 260) * click;
const tom = (f) => (t, n, s) => {
  s.phase += ((f + f * 0.9 * Math.exp(-t * 32)) / RATE) * 6.2832;
  return Math.sin(s.phase) * Math.exp(-t * 11) + n * Math.exp(-t * 130) * 0.35;
};
const KIT = {
  kick: [0.16, (t, n, s) => {
    s.phase += ((48 + 170 * Math.exp(-t * 70)) / RATE) * 6.2832;
    const click = (Math.sin(t * 3600 * 6.2832) * 0.5 + n * 0.5) * Math.exp(-t * 330);
    return Math.sin(s.phase) * Math.exp(-t * 21) + click * 1.1;
  }],
  snare: [0.26, (t, n, s) => {
    s.phase += ((188 + 120 * Math.exp(-t * 90)) / RATE) * 6.2832;
    s.phase2 += (331 / RATE) * 6.2832;
    s.low += (n - s.low) * 0.16;
    return Math.sin(s.phase) * Math.exp(-t * 26) * 0.8 + Math.sin(s.phase2) * Math.exp(-t * 34) * 0.35 + (n - s.low) * (Math.exp(-t * 17) * 1.1 + Math.exp(-t * 210) * 0.8);
  }],
  hat: [0.07, (t, n, s) => cymbal(t, n, s, 0.62, 0.5) * Math.exp(-t * 62)],
  open: [0.34, (t, n, s) => cymbal(t, n, s, 0.55, 0.5) * Math.exp(-t * 10)],
  ride: [0.3, (t, n, s) => cymbal(t, n * 0.35, s, 0.4, 0.8) * (Math.exp(-t * 13) * 0.6 + Math.exp(-t * 90) * 0.7)],
  crash: [TAIL, (t, n, s) => cymbal(t, n, s, 0.36, 0.42) * (Math.exp(-t * 3.1) * 0.8 + Math.exp(-t * 26) * 0.5)],
  china: [0.7, (t, n, s) => cymbal(t, n, s, 0.24, 0.7) * Math.exp(-t * 7)],
  tom1: [0.3, tom(172)],
  tom2: [0.34, tom(128)],
  tom3: [0.4, tom(88)],
  anvil: [0.5, struck([[1180, 1, 11], [1873, 0.8, 9], [2790, 0.7, 13], [3920, 0.5, 18], [5330, 0.4, 26]], 0.8)],
  cowbell: [0.22, (t, n, s) => {
    const x = Math.tanh(2.6 * Math.sin(t * 562 * 6.2832)) + Math.tanh(2.6 * Math.sin(t * 845 * 6.2832));
    s.low += (x - s.low) * 0.09;
    return (x - s.low) * (Math.exp(-t * 60) + Math.exp(-t * 15) * 0.45);
  }],
  bell: [TAIL, struck([[82, 0.5, 1.6], [164, 1, 2], [196, 0.8, 2.4], [247, 0.6, 2.6], [329, 0.7, 3], [494, 0.4, 4.4], [667, 0.3, 6]], 0.25)],
};
const CYMBALS = { h: ["hat", 0.62], o: ["open", 0.55], r: ["ride", 0.6], n: ["china", 0.7] };
const EXTRAS = { a: ["anvil", 0.34, 0.3], b: ["cowbell", 0.42, -0.25], g: ["bell", 0.6, 0] };
const SKINS = { x: ["snare", 0.95, 0], 1: ["tom1", 0.8, -0.35], 2: ["tom2", 0.85, 0.05], 3: ["tom3", 0.95, 0.4] };

/* ---------- studio ---------- */

/** Guitar sounds: how hard the amp is driven, then bass, middle and scoop of the speaker, and where the top is cut. */
const TONES = {
  modern: { drive: 11, bias: 0.18, bass: 7, mid: -3, scoop: -9, cut: 4100, level: 1 },
  crunch: { drive: 5, bias: 0.24, bass: 5, mid: 1, scoop: -5, cut: 4600, level: 1 },
  fuzz: { drive: 24, bias: 0.4, bass: 8, mid: 2, scoop: -7, cut: 3100, level: 0.82 },
  cold: { drive: 15, bias: 0.08, bass: 8, mid: -6, scoop: -11, cut: 5000, level: 1 },
};
/** Vowel "ah" for the choir: [frequency, narrowness, level]. */
const FORMANTS = [[640, 5, 1], [1080, 7, 0.6], [2650, 9, 0.22]];

const curves = new Map();
function curve(drive, bias = 0) {
  const key = `${drive}:${bias}`;
  if (!curves.has(key)) {
    const c = new Float32Array(2049);
    const rest = Math.tanh(bias);
    for (let i = 0; i < c.length; i += 1) c[i] = Math.tanh((i / 1024 - 1) * drive + bias) - rest;
    curves.set(key, c);
  }
  return curves.get(key);
}

function studio(ctx) {
  const filter = (type, frequency, q = 0.7, gain = 0) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = q;
    f.gain.value = gain;
    return f;
  };
  const gain = (v) => {
    const g = ctx.createGain();
    g.gain.value = v;
    return g;
  };
  const shaper = (drive, bias) => {
    const s = ctx.createWaveShaper();
    s.curve = curve(drive, bias);
    s.oversample = "2x";
    return s;
  };
  const pan = (v) => {
    const p = ctx.createStereoPanner();
    p.pan.value = v;
    return p;
  };
  const chain = (...nodes) => {
    nodes.reduce((a, b) => (a.connect(b), b));
    return nodes[0];
  };

  const master = gain(1);
  const glue = ctx.createDynamicsCompressor();
  glue.threshold.value = -12;
  glue.ratio.value = 3;
  glue.attack.value = 0.008;
  glue.release.value = 0.12;
  chain(master, glue, gain(0.8), shaper(1.15), ctx.destination);

  // A small, bright room for the snare, toms and lead.
  const room = ctx.createConvolver();
  const ir = ctx.createBuffer(2, Math.round(RATE * 0.55), RATE);
  for (let c = 0; c < 2; c += 1) {
    const d = ir.getChannelData(c);
    const n = noiseFrom(501 + c);
    let low = 0;
    for (let i = 0; i < d.length; i += 1) {
      low += (n() - low) * 0.5;
      d[i] = low * Math.exp((-i / RATE) * 9) * (i < 260 ? 0 : 1);
    }
  }
  room.buffer = ir;
  chain(room, filter("highpass", 260), gain(0.5), master);

  return {
    master, room, gain, pan, chain, filter,
    /** High-gain amp into a closed 4x12 cabinet. */
    amp: (side, level, tone) => chain(
      gain(0.9), filter("highpass", 90), filter("peaking", 760, 0.7, 5), shaper(tone.drive, tone.bias), filter("highpass", 40), filter("lowpass", 5200), shaper(1.7),
      filter("highpass", 66), filter("peaking", 118, 0.8, tone.bass), filter("peaking", 520, 0.8, tone.mid), filter("peaking", 1400, 0.6, tone.scoop), filter("lowpass", tone.cut, 0.8), filter("lowpass", 4800, 0.6),
      gain(level * tone.level), pan(side), master,
    ),
    bassAmp: (level) => chain(gain(0.9), filter("lowpass", 2600), shaper(3.2, 0.1), filter("highpass", 38), filter("peaking", 90, 1, 4), filter("lowpass", 900), gain(level), master),
    /** Where the lead comes out. A fiddle and a synth skip the guitar amp and get a body or a filter instead. */
    leadAmp: (side, level, voice) => {
      const out = gain(level);
      const echo = ctx.createDelay(1);
      const feed = gain(0.3);
      const wet = gain(0.3);
      const place = pan(side);
      const other = pan(-side);
      place.connect(master);
      other.connect(master);
      out.connect(place);
      out.connect(gain(0.35)).connect(room);
      out.connect(echo);
      echo.connect(feed).connect(echo);
      echo.connect(wet).connect(other);
      const input = {
        guitar: () => chain(gain(0.55), filter("highpass", 180), filter("peaking", 1100, 0.8, 5), shaper(7, 0.12), filter("highpass", 220), filter("peaking", 2000, 0.9, 1), filter("lowpass", 3800, 0.8), out),
        fiddle: () => chain(gain(0.8), filter("highpass", 260), filter("peaking", 480, 2, 5), filter("peaking", 1250, 1.6, 6), filter("peaking", 2900, 1.4, 6), shaper(1.6, 0.1), filter("lowpass", 5600, 0.6), out),
        synth: () => chain(gain(0.7), filter("highpass", 220), shaper(2.2, 0), filter("lowpass", 3400, 3), out),
      }[voice]();
      return { input, echo };
    },
  };
}

/* ---------- playing a part ---------- */

/** How each lead instrument speaks: how loud, seconds to start and let go of a note, and how wide its vibrato is. */
const LEADS = {
  guitar: { level: 1, attack: 0.003, sustain: 0.72, release: 0.005, vibrato: 24, oscs: [["sawtooth", -4, 0.55], ["square", 5, 0.3]] },
  fiddle: { level: 1.6, attack: 0.012, sustain: 0.85, release: 0.012, vibrato: 30, oscs: [["sawtooth", -3, 0.5], ["sawtooth", 4, 0.4]] },
  synth: { level: 1.55, attack: 0.003, sustain: 0.6, release: 0.01, vibrato: 12, oscs: [["square", -7, 0.4], ["sawtooth", 7, 0.5]] },
};

/** Four bars of four beats, however many steps a bar is cut into. */
export const partLength = (song) => (60 / song.bpm) * 16;

/** Chords under the riff, one per bar: a choir, a squeezebox pumping between the beats, or the foundry's siren. */
function playPad(ctx, mix, song, pad) {
  const bar = 240 / song.bpm;
  const beat = bar / 4;
  const voice = (type, pitch, detune, t, end, to) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = hz(pitch);
    o.detune.value = detune;
    o.connect(to);
    o.start(t);
    o.stop(end);
    return o;
  };
  pad.forEach((notes, i) => {
    const t = i * bar;
    const end = t + bar;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    if (song.keys === "choir") {
      env.gain.linearRampToValueAtTime(1, t + 0.12);
      env.gain.setValueAtTime(1, end - 0.08);
      env.gain.linearRampToValueAtTime(0, end + 0.1);
      const out = mix.gain(0.29);
      out.connect(mix.master);
      out.connect(mix.gain(0.5)).connect(mix.room);
      for (const [f, q, level] of FORMANTS) mix.chain(env, mix.filter("bandpass", f, q), mix.gain(level), out);
      for (const n of notes) for (const [detune, octave] of [[-9, 0], [8, 0], [3, 12]]) voice("sawtooth", song.low + n + octave, detune, t, end + 0.12, env);
    } else if (song.keys === "squeezebox") {
      // Pumped on the last third of every beat, like a dancer's foot.
      for (let b = 0; b < 4; b += 1) {
        const on = t + (b + 2 / 3) * beat;
        env.gain.setValueAtTime(0, on - 0.004);
        env.gain.linearRampToValueAtTime(1, on + 0.012);
        env.gain.setValueAtTime(0.8, on + beat * 0.26);
        env.gain.linearRampToValueAtTime(0, on + beat * 0.32);
      }
      mix.chain(env, mix.filter("highpass", 240), mix.filter("lowpass", 2700), mix.gain(0.085), mix.pan(-0.25), mix.master);
      for (const n of notes) for (const [type, detune] of [["square", -6], ["sawtooth", 7]]) voice(type, song.low + 12 + n, detune, t, end, env);
    } else {
      // Siren: slides up a tritone and back once a bar.
      env.gain.linearRampToValueAtTime(1, t + 0.05);
      env.gain.setValueAtTime(1, end - 0.04);
      env.gain.linearRampToValueAtTime(0, end);
      mix.chain(env, mix.filter("bandpass", 1100, 0.9), mix.gain(0.15), mix.pan(0.35), mix.master);
      const low = hz(song.low + 24 + notes[0]);
      const o = voice("square", 0, 0, t, end, env);
      o.frequency.setValueAtTime(low, t);
      o.frequency.linearRampToValueAtTime(low * Math.SQRT2, t + bar / 2);
      o.frequency.linearRampToValueAtTime(low, end);
    }
  });
}

/** Await the returned function between small bits of work: every few milliseconds it lets the game draw a frame and read its buttons. */
function inSlices(ms = 5) {
  let since = performance.now();
  return () => performance.now() - since > ms && new Promise((resolve) => {
    setTimeout(() => {
      since = performance.now();
      resolve();
    });
  });
}

export async function renderPart(song, part, Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext) {
  const rest = inSlices();
  const steps = stepsOf(song);
  const len = 240 / song.bpm / steps;
  const total = partLength(song);
  const ctx = new Offline(2, Math.ceil((total + TAIL) * RATE), RATE);
  const mix = studio(ctx);
  const buffers = new Map();
  const wrap = (data) => {
    if (!buffers.has(data)) {
      const b = ctx.createBuffer(1, data.length, RATE);
      b.getChannelData(0).set(data);
      buffers.set(data, b);
    }
    return buffers.get(data);
  };
  /** Play raw samples from t, fading out quickly at `end` if one is given. */
  const play = (data, t, to, level, end) => {
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    src.buffer = wrap(data);
    g.gain.setValueAtTime(level, t);
    src.connect(g).connect(to);
    src.start(t);
    if (end) {
      g.gain.setValueAtTime(level, Math.max(t, end - 0.006));
      g.gain.linearRampToValueAtTime(0, end + 0.004);
      src.stop(end + 0.01);
    }
  };

  const bars = part.riff.map((line) => parseBar(line));
  // Two rhythm guitars, recorded separately and panned wide, with the bass underneath.
  const tone = TONES[song.tone || "modern"];
  const amps = [mix.amp(-0.85, part.lead ? 0.5 : 0.58, tone), mix.amp(0.85, part.lead ? 0.5 : 0.58, tone)];
  const bass = mix.bassAmp(0.62);
  const under = song.low < 38 ? 0 : 12; // most speakers can't play an octave below the lowest tunings
  const loose = noiseFrom(song.bpm);
  for (const [bar, notes] of bars.entries()) for (const n of notes) {
    const t = (bar * steps + n.step) * len;
    const end = t + n.len * len;
    for (const [i, amp] of amps.entries()) {
      const late = t === 0 ? 0 : Math.max(0, 0.003 + loose() * 0.003);
      play(stringNote(n.kind, song.low + n.fret, i + 1), t + late, amp, n.kind === "mute" ? 0.8 + loose() * 0.08 : 0.62, end);
      await rest();
    }
    play(stringNote("bass", song.low + n.fret - under, 0), t, bass, 0.9, n.kind === "mute" ? Math.min(end, t + 0.11) : end);
    await rest();
  }

  // The lead, in two-part harmony: sung-out long notes get vibrato, fast runs are picked. Solos are always for one guitar.
  if (part.lead) {
    const voice = part.solo ? "guitar" : song.voice || "guitar";
    const style = LEADS[voice];
    const parts = part.solo ? [[0, 0.15, 0.2]] : [[0, -0.3, 0.16], [1, 0.3, 0.13]];
    for (const [harmony, side, level] of parts) {
      const { input, echo } = mix.leadAmp(side, level * style.level, voice);
      echo.delayTime.value = (60 / song.bpm) * 0.75;
      const env = ctx.createGain();
      env.gain.value = 0;
      env.connect(input);
      const wobble = ctx.createGain();
      wobble.gain.value = 0;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.7 + harmony * 0.4;
      lfo.connect(wobble);
      const oscs = style.oscs.map(([type, detune, g]) => {
        const o = ctx.createOscillator();
        o.type = type;
        o.detune.value = detune;
        wobble.connect(o.detune);
        o.connect(mix.gain(g)).connect(env);
        return o;
      });
      part.lead.forEach((line, bar) => parseBar(line, true).forEach((n) => {
        const t = (bar * steps + n.step) * len;
        const end = t + n.len * len;
        const pitch = song.low + 24 + (harmony ? thirdAbove(n.fret, song.scale) : n.fret);
        for (const o of oscs) o.frequency.setTargetAtTime(hz(pitch), t, 0.004);
        env.gain.setTargetAtTime(1, t, style.attack);
        env.gain.setTargetAtTime(style.sustain, t + 0.02, 0.09);
        env.gain.setTargetAtTime(0.12, end - 0.012, style.release);
        wobble.gain.setValueAtTime(0, t);
        if (n.len > 2) wobble.gain.linearRampToValueAtTime(style.vibrato, Math.min(end, t + 0.28));
      }));
      env.gain.setTargetAtTime(0, total - 0.01, 0.008);
      for (const o of [...oscs, lfo]) {
        o.start(0);
        o.stop(total + 0.1);
      }
    }
  }

  if (part.pad) playPad(ctx, mix, song, part.pad);
  if (part.synth) {
    const env = ctx.createGain();
    env.gain.value = 0;
    mix.chain(env, mix.filter("lowpass", 3800), mix.gain(0.075), mix.pan(0.2), mix.master);
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.connect(env);
    for (let i = 0; i < steps * 4; i += 1) {
      const notes = part.synth[Math.floor(i / steps)];
      const t = i * len;
      osc.frequency.setValueAtTime(hz(song.low + 36 + notes[i % notes.length]), t);
      env.gain.setValueAtTime(1, t);
      env.gain.linearRampToValueAtTime(0.1, t + len * 0.9);
    }
    env.gain.linearRampToValueAtTime(0, total);
    osc.start(0);
    osc.stop(total);
  }

  // Drums.
  const kit = mix.gain(1.6);
  kit.connect(mix.master);
  const skins = mix.gain(1);
  skins.connect(kit);
  skins.connect(mix.gain(0.4)).connect(mix.room);
  const place = new Map();
  const at = (side, to) => {
    const key = `${side}:${to === kit}`;
    if (!place.has(key)) {
      const p = mix.pan(side);
      p.connect(to);
      place.set(key, p);
    }
    return place.get(key);
  };
  const hit = (name, t, level, side = 0, to = kit) => play(drum(name, ...KIT[name]), t, at(side, to), level);
  hit("crash", 0, 0.8, -0.4);
  for (const [bar, name] of part.drums.entries()) {
    const beat = BEATS[name];
    const picked = new Set(bars[bar].map((n) => n.step));
    for (let s = 0; s < steps; s += 1) {
      const t = (bar * steps + s) * len;
      const offbeat = s % (steps / 4);
      if (beat.k === "r" ? picked.has(s) : beat.k[s] === "x") hit("kick", t, offbeat ? 0.95 : 1.1);
      const skin = SKINS[beat.s[s]];
      if (skin) hit(skin[0], t, skin[1], skin[2], skins);
      const cym = CYMBALS[beat.c[s]];
      if (cym && !(bar === 0 && s === 0)) hit(cym[0], t, cym[1] * (offbeat ? 0.8 : 1), 0.4);
      const extra = beat.p && EXTRAS[beat.p[s]];
      if (extra) hit(extra[0], t, extra[1], extra[2], skins);
      await rest();
    }
  }
  return ctx.startRendering();
}

/* ---------- the player ---------- */

const records = new Map(); // "song:part" -> promise of a rendered buffer

function record(name, part) {
  const key = `${name}:${part}`;
  if (!records.has(key)) {
    records.set(key, renderPart(SONGS[name], SONGS[name].parts[part]).catch((error) => {
      records.delete(key);
      throw error;
    }));
  }
  return records.get(key);
}

/** Plays one song forever: parts are queued back to back, and rendered just ahead of when they are needed. */
export class Track {
  constructor(ctx, bus, name, isHurried) {
    Object.assign(this, { ctx, name, isHurried, song: SONGS[name], index: 0, live: [], stopped: false, rate: 1 });
    this.out = ctx.createGain();
    this.out.connect(bus);
    this.length = partLength(this.song);
    // Keep this song and the menu song in memory, and let the others go.
    for (const key of [...records.keys()]) if (!key.startsWith(`${name}:`) && !key.startsWith("title:")) records.delete(key);
    this.prepare();
  }

  async prepare() {
    try {
      const { order } = this.song;
      let started = false;
      for (const part of new Set(order)) {
        const buffer = await record(this.name, part);
        if (this.stopped) return;
        (this.ready ||= {})[part] = buffer;
        if (!started) {
          started = true;
          this.end = this.ctx.currentTime + 0.06;
          this.timer = window.setInterval(() => this.tick(), 60);
          this.tick();
        }
      }
    } catch (error) {
      console.warn("Music could not be prepared", error);
    }
  }

  tick() {
    const now = this.ctx.currentTime;
    const rate = this.isHurried() ? HURRY : 1;
    if (rate !== this.rate && this.end - now > 0.4) {
      // Speed up what is playing and move the join to match.
      this.end = now + ((this.end - now) * this.rate) / rate;
      this.rate = rate;
      for (const src of this.live) src.playbackRate.setValueAtTime(rate, now);
    }
    if (this.end - now > 0.25) return;
    if (this.end < now) this.end = now + 0.05; // woke up from a background tab
    const { order } = this.song;
    // If a slow device has not finished the next part yet, repeat the last one instead of falling silent.
    const part = this.ready[order[this.index % order.length]] ? order[this.index % order.length] : this.playing;
    const src = this.ctx.createBufferSource();
    src.buffer = this.ready[part];
    src.playbackRate.value = this.rate;
    src.connect(this.out);
    src.start(this.end);
    src.onended = () => {
      this.live = this.live.filter((s) => s !== src);
    };
    this.live.push(src);
    this.playing = part;
    this.index += 1;
    this.end += this.length / this.rate;
  }

  stop() {
    this.stopped = true;
    window.clearInterval(this.timer);
    const now = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(0, now, 0.05);
    for (const src of this.live) src.stop(now + 0.4);
    window.setTimeout(() => this.out.disconnect(), 600);
  }
}
