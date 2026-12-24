import { clamp, rand } from "./util";
import { SONGS } from "../data/songs.js";
import { Track } from "./band.js";
import { IMPACT_NAMES, RATE, renderImpact } from "./impacts.js";

/** How loud each impact is. Material sounds sit under the punch or kick that caused them. */
const FULL = { sfx: 0.9, music: 0.5 }; // gain with a slider at 100%
const LEVEL = { punch: 0.7, punchBig: 0.95, kick: 0.8, kickBig: 1, wood: 0.6, metal: 0.5, glass: 0.5, stone: 0.6, rubber: 0.6, woodBreak: 0.85, metalBreak: 0.8, glassBreak: 0.6, stoneBreak: 0.85 };
const DIP = 0.35; // how far the music drops under a pause menu or the announcer
/** Volume slider -> gain. Ears are not linear: with this curve 10% sounds about a tenth as loud as 100%. */
const loudness = (slider) => slider ** (5 / 3);

/** Last stop before the speakers: rounds off peaks up to twice full volume, so stacked hits get dense instead of crackling. */
function softClip(ctx) {
  const half = ctx.createGain();
  const shaper = ctx.createWaveShaper();
  half.gain.value = 0.5; // a shaper only sees -1..1
  shaper.curve = Float32Array.from({ length: 2049 }, (_, i) => {
    const x = (i / 1024 - 1) * 2;
    const over = Math.abs(x) - 0.6;
    return over <= 0 ? x : Math.sign(x) * (0.6 + 0.37 * Math.tanh(over / 0.37));
  });
  half.connect(shaper).connect(ctx.destination);
  return half;
}

/**
 * Effects and music are synthesised (hits in impacts.js, songs in band.js and data/songs.js); only the voices are recordings, in public/voice.
 * `sfx(name)` fires one-shots, `music(name)` puts the band on, `say(name)` plays a voice line.
 */
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.volume = { music: 0.6, sfx: 0.8 };
    this.song = null;
    this.wanted = null;
    this.last = new Map();
    this.voices = new Map();
    this.voiceLoads = new Map();
    this.speaking = null;
    this.dip = 1;
    this.impacts = new Map();
    this.muted = false; // the title demo plays without a sound
    this.asleep = false;
  }

  /** Browsers only allow audio after a gesture; call this from click/key handlers. */
  unlock() {
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      const speakers = softClip(this.ctx);
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 5;
      this.sfxBus = this.ctx.createGain();
      this.musicBus = this.ctx.createGain();
      // The sliders come last. A compressor after them would turn quiet settings back up.
      this.sfxOut = this.ctx.createGain();
      this.musicOut = this.ctx.createGain();
      this.sfxOut.gain.value = 0;
      this.musicOut.gain.value = 0;
      this.sfxBus.connect(comp).connect(this.sfxOut).connect(speakers);
      this.musicBus.connect(this.musicOut).connect(speakers);
      const len = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, len, len);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      this.applyVolume();
    }
    if (this.ctx.state === "suspended" && !this.asleep) this.ctx.resume();
    if (this.wanted && !this.song) this.music(this.wanted);
  }

  /** Everything stops while the game is out of sight, and goes on from the same spot after. */
  sleep(on) {
    this.asleep = on;
    if (on) this.ctx?.suspend();
    else this.ctx?.resume();
  }

  setVolume(volume) {
    Object.assign(this.volume, volume);
    this.applyVolume();
  }

  applyVolume() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.sfxOut.gain.setTargetAtTime(loudness(this.volume.sfx) * FULL.sfx, now, 0.01);
    this.musicOut.gain.setTargetAtTime(loudness(this.volume.music) * FULL.music, now, 0.02);
    this.musicBus.gain.setTargetAtTime(Math.min(this.ducked ? DIP : 1, this.dip), now, 0.08);
  }

  duck(on) {
    this.ducked = on;
    this.applyVolume();
  }

  /* ---------- building blocks ---------- */

  tone({ type = "square", from = 440, to = from, t = 0.1, at = 0, gain = 0.2, attack = 0.002, bus = this.sfxBus }) {
    const start = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, from), start);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + t);
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, start + t);
    osc.connect(g).connect(bus);
    osc.start(start);
    osc.stop(start + t + 0.02);
  }

  noise({ filter = "lowpass", from = 1200, to = from, q = 0.8, t = 0.12, at = 0, gain = 0.3, attack = 0.001, bus = this.sfxBus }) {
    const start = this.ctx.currentTime + at;
    const src = this.ctx.createBufferSource();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    f.type = filter;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, start);
    if (to !== from) f.frequency.exponentialRampToValueAtTime(Math.max(30, to), start + t);
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(gain, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, start + t);
    src.connect(f).connect(g).connect(bus);
    src.start(start, Math.random() * 0.8);
    src.stop(start + t + 0.02);
  }

  sfx(name, options) {
    const impact = this.impacts.get(name);
    if (!this.ctx || this.muted || this.volume.sfx <= 0 || !(impact || SFX[name])) return;
    // Many targets can break on one tick; stop identical sounds from stacking into a click.
    const now = this.ctx.currentTime;
    if (now - (this.last.get(name) ?? -1) < 0.03) return;
    this.last.set(name, now);
    if (impact) this.playImpact(name, impact, options);
    else SFX[name](this, options || {});
  }

  /** Draws the impact sounds, a few at a time so the loading bar keeps moving. */
  async prepareImpacts() {
    for (const name of IMPACT_NAMES) {
      this.impacts.set(name, renderImpact(name));
      await new Promise((resolve) => {
        setTimeout(resolve);
      });
    }
  }

  playImpact(name, takes, { gain = 1, pitch = 1 } = {}) {
    const i = Math.floor(Math.random() * takes.length);
    if (!(takes[i] instanceof AudioBuffer)) {
      const buffer = this.ctx.createBuffer(1, takes[i].length, RATE);
      buffer.getChannelData(0).set(takes[i]);
      takes[i] = buffer;
    }
    const src = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    src.buffer = takes[i];
    src.playbackRate.value = pitch * rand(0.93, 1.07);
    g.gain.value = LEVEL[name] * gain * rand(0.9, 1);
    src.connect(g).connect(this.sfxBus);
    src.start();
  }

  /* ---------- voices ---------- */

  /** Decoded while the game loads, so the line can start on the very press that unlocks audio. */
  loadVoice(name, url) {
    const load = this.fetchVoice(name, url);
    this.voiceLoads.set(name, load);
    return load;
  }

  /** Settles once a voice line has loaded, or failed to. */
  voiceReady(name) {
    return Promise.resolve(this.voiceLoads.get(name)).catch(() => {});
  }

  async fetchVoice(name, url) {
    if (!window.OfflineAudioContext) return;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Missing voice: ${name}`);
    this.decoder ||= new OfflineAudioContext(1, 1, 44100);
    this.voices.set(name, await this.decoder.decodeAudioData(await response.arrayBuffer()));
  }

  /** Plays a line after `delay` seconds, cutting off the one before it. The music drops to `dip` of its volume until it is over. */
  say(name, { delay = 0, dip = DIP } = {}) {
    const buffer = this.voices.get(name);
    if (!this.ctx || this.muted || !buffer || this.volume.sfx <= 0) return;
    this.speaking?.stop();
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.sfxBus);
    src.onended = () => {
      if (this.speaking !== src) return;
      this.speaking = null;
      this.dip = 1;
      this.applyVolume();
    };
    src.start(this.ctx.currentTime + delay);
    this.speaking = src;
    this.dip = dip;
    this.applyVolume();
  }

  /* ---------- music ---------- */

  music(name) {
    this.wanted = name;
    if (!this.ctx || this.song?.name === name) return;
    this.stopMusic(true);
    if (!name || !SONGS[name]) return;
    this.song = new Track(this.ctx, this.musicBus, name, () => this.hurry);
  }

  stopMusic(keepWanted = false) {
    if (!keepWanted) this.wanted = null;
    this.song?.stop();
    this.song = null;
  }
}

const SFX = {
  swing: (a) => a.noise({ filter: "bandpass", from: rand(700, 900), to: 2600, q: 1.4, t: 0.09, gain: 0.16 }),
  swingKick: (a) => a.noise({ filter: "bandpass", from: rand(380, 480), to: 1500, q: 1.2, t: 0.13, gain: 0.24 }),
  swingBig: (a) => a.noise({ filter: "bandpass", from: 420, to: 2100, q: 1.2, t: 0.16, gain: 0.26 }),
  jump: (a) => a.tone({ type: "square", from: 240, to: 520, t: 0.1, gain: 0.07 }),
  land: (a) => a.noise({ from: 420, to: 120, t: 0.07, gain: 0.2 }),
  dash: (a) => a.noise({ filter: "bandpass", from: 2400, to: 500, q: 0.9, t: 0.16, gain: 0.22 }),
  shield(a) {
    a.tone({ type: "sine", from: 880, to: 1320, t: 0.18, gain: 0.16 });
    a.tone({ type: "triangle", from: 440, to: 660, t: 0.18, gain: 0.14 });
  },
  explode(a) {
    a.noise({ from: 3800, to: 70, t: 0.8, gain: 1 });
    a.noise({ from: 700, to: 50, t: 1.1, at: 0.04, gain: 0.7 });
    a.tone({ type: "sine", from: 105, to: 24, t: 0.7, gain: 1 });
  },
  fuse: (a) => a.noise({ filter: "highpass", from: 5200, t: 0.6, gain: 0.1 }),
  coin(a) {
    a.tone({ type: "square", from: 988, t: 0.06, gain: 0.08 });
    a.tone({ type: "square", from: 1319, t: 0.2, at: 0.055, gain: 0.08 });
  },
  clock(a) {
    [660, 880, 1320].forEach((f, i) => a.tone({ type: "triangle", from: f, t: 0.14, at: i * 0.06, gain: 0.2 }));
  },
  hurt(a) {
    a.tone({ type: "sawtooth", from: 300, to: 85, t: 0.24, gain: 0.24 });
    a.noise({ from: 1500, to: 300, t: 0.12, gain: 0.36 });
  },
  combo: (a, { n = 0 } = {}) => a.tone({ type: "square", from: 440 * 2 ** (clamp(n, 0, 24) / 12), t: 0.07, gain: 0.05 }),
  praise(a) {
    [523, 659, 784, 1047].forEach((f, i) => a.tone({ type: "square", from: f, t: 0.12, at: i * 0.045, gain: 0.08 }));
  },
  skill(a) {
    a.tone({ type: "sawtooth", from: 200, to: 900, t: 0.18, gain: 0.13 });
    a.noise({ filter: "bandpass", from: 600, to: 3400, q: 1, t: 0.2, gain: 0.2 });
  },
  buff(a) {
    [330, 440, 554, 659].forEach((f, i) => a.tone({ type: "sawtooth", from: f, to: f * 1.5, t: 0.24, at: i * 0.05, gain: 0.08 }));
  },
  super(a) {
    a.tone({ type: "sawtooth", from: 80, to: 640, t: 0.55, gain: 0.26 });
    a.noise({ filter: "bandpass", from: 300, to: 6200, q: 0.7, t: 0.6, gain: 0.34 });
    [262, 392, 523, 784].forEach((f, i) => a.tone({ type: "square", from: f, t: 0.5, at: 0.36 + i * 0.03, gain: 0.08 }));
  },
  thunder(a) {
    a.noise({ from: 9200, to: 240, t: 0.38, gain: 0.8 });
    a.tone({ type: "sawtooth", from: 1300, to: 50, t: 0.18, gain: 0.26 });
  },
  zap(a) {
    a.tone({ type: "sawtooth", from: rand(900, 1600), to: 170, t: 0.09, gain: 0.14 });
    a.noise({ filter: "highpass", from: 4200, t: 0.05, gain: 0.2 });
  },
  fire(a) {
    a.noise({ filter: "bandpass", from: 420, to: 1500, q: 0.7, t: 0.42, gain: 0.5, attack: 0.03 });
  },
  slash(a) {
    a.noise({ filter: "bandpass", from: 6400, to: 1500, q: 1.8, t: 0.12, gain: 0.4 });
    a.tone({ type: "triangle", from: 2300, to: 760, t: 0.1, gain: 0.1 });
  },
  poof: (a) => a.noise({ from: 1900, to: 200, t: 0.2, gain: 0.36 }),
  laser(a) {
    a.tone({ type: "sawtooth", from: 620, to: 560, t: 0.16, gain: 0.12 });
    a.tone({ type: "square", from: 311, to: 280, t: 0.16, gain: 0.09 });
  },
  missile(a) {
    a.noise({ filter: "bandpass", from: 900, to: 2600, q: 0.8, t: 0.3, gain: 0.3 });
  },
  drill(a) {
    a.tone({ type: "sawtooth", from: 150, to: 320, t: 0.22, gain: 0.13 });
    a.tone({ type: "square", from: 74, to: 96, t: 0.22, gain: 0.1 });
    a.noise({ filter: "bandpass", from: 2400, to: 3800, q: 2.2, t: 0.22, gain: 0.2 });
  },
  roar(a) {
    a.tone({ type: "sawtooth", from: 95, to: 52, t: 0.9, gain: 0.4, attack: 0.06 });
    a.tone({ type: "square", from: 63, to: 38, t: 1, gain: 0.22, attack: 0.08 });
    a.noise({ from: 700, to: 180, t: 0.8, gain: 0.3, attack: 0.05 });
  },
  warn(a) {
    a.tone({ type: "square", from: 740, t: 0.08, gain: 0.08 });
    a.tone({ type: "square", from: 740, t: 0.08, at: 0.13, gain: 0.08 });
  },
  tick: (a) => a.tone({ type: "square", from: 1046, t: 0.05, gain: 0.1 }),
  ready: (a) => a.tone({ type: "square", from: 392, t: 0.2, gain: 0.14 }),
  go(a) {
    a.tone({ type: "square", from: 784, t: 0.4, gain: 0.15 });
    a.tone({ type: "square", from: 1175, t: 0.4, gain: 0.09 });
    a.sfx("punchBig");
  },
  clear(a) {
    [523, 523, 523, 698, 880, 1047].forEach((f, i) => {
      const at = [0, 0.11, 0.22, 0.34, 0.5, 0.66][i];
      a.tone({ type: "square", from: f, t: i === 5 ? 0.7 : 0.15, at, gain: 0.13 });
      a.tone({ type: "triangle", from: f / 2, t: i === 5 ? 0.7 : 0.15, at, gain: 0.2 });
    });
  },
  timeup(a) {
    [440, 415, 392, 330].forEach((f, i) => a.tone({ type: "square", from: f, t: 0.32, at: i * 0.23, gain: 0.12 }));
  },
  stamp(a) {
    a.sfx("punchBig");
    a.tone({ type: "square", from: 660, t: 0.12, gain: 0.08 });
  },
  count: (a) => a.tone({ type: "square", from: 1400, t: 0.025, gain: 0.05 }),
  move: (a) => a.tone({ type: "square", from: 520, t: 0.04, gain: 0.07 }),
  select(a) {
    a.tone({ type: "square", from: 660, t: 0.05, gain: 0.09 });
    a.tone({ type: "square", from: 990, t: 0.11, at: 0.045, gain: 0.09 });
  },
  back: (a) => a.tone({ type: "square", from: 440, to: 260, t: 0.1, gain: 0.09 }),
  denied(a) {
    a.tone({ type: "square", from: 160, t: 0.09, gain: 0.12 });
    a.tone({ type: "square", from: 140, t: 0.14, at: 0.1, gain: 0.12 });
  },
  buy(a) {
    [784, 988, 1175, 1568].forEach((f, i) => a.tone({ type: "square", from: f, t: 0.14, at: i * 0.055, gain: 0.09 }));
  },
};

export const audio = new AudioEngine();
if (import.meta.env?.DEV) window.__audio = audio;
