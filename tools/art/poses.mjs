// Key poses for every fighter. x runs forward from the feet, y up from the floor.
// hip and chest are the ends of the spine. hN/hF are hands, fN/fF feet (N = near side, F = far side); elbows and
// knees are worked out. turn: -1 near shoulder pulled right back, 1 driven right through. tN/tF: foot angle.
// reach stretches the arms and kick the legs for a snappier hit. eN/eF: force the elbow to one side (normally it hangs low and back). raised puts the near arm behind the head.
import { LOOPS, MOVES } from "../../src/game/data/frames.js";

const KEYS = {
  guard: { hip: [-2, 19.4], chest: [-1, 33.8], head: [2, 43.8], hN: [3.4, 28.4], hF: [15, 35.4], fN: [-10.5, 0], fF: [7, 0] },

  // Jab: a quick snap from the front hand.
  jabCoil: { hip: [-3, 19.8], chest: [-2, 33.6], head: [1, 42.4], hN: [6, 35], hF: [8, 32], fN: [-9, 0], fF: [7, 1], turn: 0.3 },
  jabHit: { hip: [3, 19], chest: [6.5, 32.6], head: [8, 41.4], hN: [7, 35], hF: [32, 34], fN: [-10, 1], fF: [12, 0], tN: -25, turn: -0.7, reach: 1.1 },
  jabHold: { hip: [3, 19], chest: [6, 32.6], head: [7.6, 41.4], hN: [6, 34], hF: [29, 34], fN: [-10, 1], fF: [12, 0], tN: -25, turn: -0.6 },

  // Cross: the back hip and shoulder drive all the way through.
  crossCoil: { hip: [0, 18.6], chest: [0, 32], head: [3, 40.6], hN: [-5, 31], hF: [16, 34], fN: [-10, 0], fF: [12, 0], turn: -0.9 },
  crossHit: { hip: [6, 17.8], chest: [13, 30.6], head: [13, 39.4], hN: [36, 33], hF: [7, 31], fN: [-10, 2], fF: [15, 0], tN: -45, turn: 1, reach: 1.1 },
  crossHold: { hip: [6, 18], chest: [12, 30.8], head: [12.4, 39.6], hN: [32, 32.6], hF: [6, 31], fN: [-10, 2], fF: [15, 0], tN: -45, turn: 0.9 },

  // Haymaker: whole body winds up, front foot leaves the floor, then everything swings over the top.
  hayCoil: { hip: [-5, 19], chest: [-9, 32], head: [-6, 40.6], hN: [-24, 36], hF: [10, 38], fN: [-9, 0], fF: [5, 5], tF: 20, turn: -1, tilt: -6 },
  haySwing: { hip: [2, 18], chest: [2, 32], head: [5, 40.6], hN: [-2, 50], hF: [12, 30], fN: [-10, 0], fF: [14, 2], tF: 10, turn: 0.1, raised: true },
  hayHit: { hip: [8, 15.6], chest: [17, 27], head: [19, 35.6], hN: [38, 29], hF: [3, 26], fN: [-12, 3], fF: [18, 0], tN: -50, turn: 1, reach: 1.12, tilt: 8 },
  hayThrough: { hip: [9, 15], chest: [18, 25.6], head: [21, 33.6], hN: [34, 17], hF: [2, 28], fN: [-12, 3], fF: [18, 0], tN: -50, turn: 1, tilt: 12 },
  hayLow: { hip: [7, 16], chest: [13, 28.4], head: [16, 37], hN: [16, 14], hF: [12, 30], fN: [-10, 1], fF: [16, 0], tN: -30, turn: 0.8, tilt: 6 },

  // Lunge: a flying superman punch out of a dash.
  lungeHit: { hip: [4, 21], chest: [15, 29.6], head: [18, 37.6], hN: [40, 32], hF: [-1, 32], fN: [-16, 14], fF: [8, 4], tN: -75, tF: -20, turn: 1, reach: 1.12, tilt: 8 },
  lungeHold: { hip: [6, 18], chest: [15.6, 28], head: [18, 36.4], hN: [37, 30], hF: [0, 29], fN: [-14, 6], fF: [15, 0], tN: -60, turn: 1, tilt: 8 },

  // Roundhouse: load, high knee, whip.
  kickLoad: { hip: [2, 19.6], chest: [3, 33.4], head: [6, 42], hN: [3, 34], hF: [15, 38], fN: [-7, 5], fF: [3, 0], tN: -50, turn: 0.4 },
  kickKnee: { hip: [3, 21], chest: [-1, 34.4], head: [0, 43.4], hN: [-6, 31], hF: [12, 37], fN: [8, 21], fF: [1, 0], tN: -10, turn: -0.2 },
  kickHit: { hip: [5, 21], chest: [-6, 31.6], head: [-8, 40.2], hN: [-20, 24], hF: [8, 35], fN: [30, 38], fF: [0, 0], tN: 60, turn: -0.9, kick: 1.28, tilt: -14 },
  kickHold: { hip: [5, 21], chest: [-5, 32], head: [-7, 40.6], hN: [-18, 24], hF: [8, 35], fN: [28, 34], fF: [0, 0], tN: 55, turn: -0.9, kick: 1.2, tilt: -12 },
  kickBack: { hip: [2, 20.6], chest: [-2, 34], head: [-1, 43], hN: [1, 31], hF: [12, 35], fN: [11, 15], fF: [1, 0], tN: -15 },

  // Axe kick: the leg goes past the head, then comes down like a hammer.
  axeSwing: { hip: [1, 20.6], chest: [-2, 34.4], head: [-1, 43.4], hN: [-6, 28], hF: [11, 32], fN: [13, 17], fF: [0, 0], tN: 30, turn: -0.3 },
  axeTop: { hip: [2, 21.6], chest: [-5, 34], head: [-6, 42.8], hN: [-20, 30], hF: [-1, 38], fN: [14, 60], fF: [0, 1], tN: 105, tF: -10, turn: -0.8, kick: 1.28, tilt: -10 },
  axeHit: { hip: [5, 20], chest: [3, 33.6], head: [6, 42], hN: [-13, 36], hF: [-3, 44], fN: [30, 20], fF: [0, 0], tN: 20, turn: -0.6, kick: 1.25, tilt: 4 },
  axeLand: { hip: [9, 16], chest: [14, 28.6], head: [18, 36.4], hN: [2, 21], hF: [22, 24], fN: [22, 0], fF: [-3, 1], tF: -30, turn: 0.2, tilt: 10 },

  crouch: { hip: [-8.6, 13], chest: [-4.6, 25.4], head: [1, 34.8], hN: [3, 24.6], hF: [11, 28.4], fN: [-7, 0], fF: [5.4, 0] },

  // Low combo, first hit: sinks back, then drives a straight punch from the floor up through the hips.
  bodyCoil: { hip: [-9, 11], chest: [-10, 24], head: [-5, 32.6], hN: [-22, 19], hF: [7, 27], fN: [-9, 0], fF: [8, 0], turn: -1, tilt: -4 },
  bodyHit: { hip: [3, 12], chest: [12, 22.6], head: [15, 31.4], hN: [38, 23.6], hF: [2, 24], fN: [-13, 2], fF: [15, 0], tN: -50, turn: 1, reach: 1.12, tilt: 8 },
  bodyHold: { hip: [3, 12.2], chest: [11.4, 23], head: [14.4, 31.8], hN: [34, 23.4], hF: [2, 25], fN: [-13, 2], fF: [15, 0], tN: -50, turn: 1, tilt: 6 },
  // Second hit: the other shoulder whips round into a hook.
  lowCoil: { hip: [0, 12], chest: [5, 24], head: [9, 32.6], hN: [16, 26], hF: [0, 19], fN: [-11, 0], fF: [14, 0], turn: 0.9, tilt: 6 },
  lowHit: { hip: [3, 13], chest: [10, 25], head: [11.4, 34], hN: [1, 25], hF: [35, 29], fN: [-12, 1], fF: [15, 0], tN: -35, turn: -1, reach: 1.1, tilt: -4 },
  lowHold: { hip: [3, 13], chest: [9, 25.2], head: [10.4, 34.2], hN: [1, 26], hF: [30, 31], fN: [-12, 1], fF: [15, 0], tN: -35, turn: -0.9 },
  // Finisher: drops almost to the floor and explodes upwards.
  upperDip: { hip: [-8, 9.6], chest: [-1, 20], head: [5, 28], hN: [-9, 7], hF: [13, 25], fN: [-7, 0], fF: [9, 0], turn: -0.8, tilt: 10 },
  upperRise: { hip: [3, 15], chest: [10, 26.6], head: [12, 35], hN: [24, 19], hF: [8, 26], fN: [-9, 0], fF: [12, 0], tN: -25, turn: 0.4 },
  upperHit: { hip: [5, 24.6], chest: [9, 38.6], head: [5, 46.6], hN: [22, 68], hF: [-5, 27], fN: [-6, 4], fF: [8, 1], tN: -70, tF: -35, turn: 1, reach: 1.1, tilt: -16, eN: -1, raised: true },
  upperHold: { hip: [5, 24], chest: [8.4, 38], head: [5, 46], hN: [19, 66], hF: [-5, 28], fN: [-6, 4], fF: [8, 0], tN: -70, tF: -20, turn: 1, tilt: -14, eN: -1, raised: true },
  upperFall: { hip: [1, 17], chest: [4, 31], head: [6, 40], hN: [15, 41], hF: [10, 28], fN: [-9, 0], fF: [9, 0], turn: 0.4 },

  // Sweep: spins low on one hand and scythes the leg round.
  sweepCoil: { hip: [-1, 9.6], chest: [3, 21], head: [7, 29], hN: [3, 17], hF: [15, 15], fN: [-17, 3], fF: [5, 0], tN: -40, turn: 0.8, tilt: 10 },
  sweepSpin: { hip: [-2, 9], chest: [-2, 21.6], head: [1, 30.4], hN: [-6, 13], hF: [11, 20], fN: [2, 1], fF: [3, 0], tN: -5, turn: 0 },
  sweepHit: { hip: [0, 8.4], chest: [-10, 17], head: [-10, 25.6], hN: [-19, 1], hF: [3, 27], fN: [32, 6], fF: [3, 0], tN: 40, turn: -0.9, kick: 1.28, tilt: -14 },
  sweepThrough: { hip: [0, 8.4], chest: [-10, 17.4], head: [-10, 26], hN: [-19, 1], hF: [2, 28], fN: [27, 11], fF: [3, 0], tN: 65, turn: -1, tilt: -14 },
  sweepBack: { hip: [-2, 9.4], chest: [-5, 21.4], head: [-3, 30.2], hN: [-6, 14], hF: [10, 24], fN: [10, 3], fF: [3, 0], tN: 10, turn: -0.4 },

  // In the air.
  airTuck: { hip: [0, 24], chest: [2, 37.4], head: [4, 46.2], hN: [-3, 29], hF: [13, 31], fN: [-5, 10], fF: [8, 12], tN: -40, tF: -10 },
  airFall: { hip: [0, 23], chest: [0, 37], head: [2, 46], hN: [-13, 40], hF: [14, 41], fN: [-6, 4], fF: [8, 6], tN: -25, tF: -10, eN: -1 },
  airCoil: { hip: [-1, 25], chest: [-5, 38], head: [-2, 46.6], hN: [-17, 50], hF: [11, 38], fN: [-9, 14], fF: [6, 13], tN: -60, tF: -20, turn: -1, eN: -1 },
  airSmash: { hip: [1, 24], chest: [11, 32.6], head: [14, 40], hN: [32, 18], hF: [-4, 36], fN: [-13, 17], fF: [1, 9], tN: -80, tF: -40, turn: 1, reach: 1.12, tilt: 14 },
  airSmashHold: { hip: [1, 23.6], chest: [10, 32.6], head: [13, 40.2], hN: [28, 16], hF: [-3, 34], fN: [-12, 15], fF: [2, 8], tN: -75, tF: -35, turn: 1, tilt: 12 },
  flyLoad: { hip: [0, 24], chest: [-2, 37.4], head: [0, 46], hN: [2, 32], hF: [11, 36], fN: [8, 20], fF: [2, 13], tN: -10, tF: -40 },
  flyHit: { hip: [3, 23], chest: [-9, 30.6], head: [-11, 39], hN: [-22, 24], hF: [5, 36], fN: [34, 18], fF: [6, 16], tN: 55, tF: -35, turn: -0.9, kick: 1.28, tilt: -16 },
  flyHold: { hip: [3, 23], chest: [-8, 31], head: [-10, 39.6], hN: [-21, 26], hF: [5, 35], fN: [31, 15], fF: [5, 15], tN: 50, tF: -35, turn: -0.9, kick: 1.2, tilt: -14 },
  diveLoad: { hip: [0, 26], chest: [1, 39.4], head: [3, 48], hN: [-11, 47], hF: [14, 46], fN: [5, 18], fF: [-2, 16], tN: 0, tF: -30, eN: -1 },
  diveHit: { hip: [1, 24], chest: [-6, 36.4], head: [-5, 45.2], hN: [-20, 45], hF: [3, 52], fN: [15, 4], fF: [4, 17], tN: -15, tF: -20, turn: -0.5, eN: -1, tilt: -8, kick: 1.14 },

  dash: { hip: [-1, 17], chest: [9, 27.6], head: [14, 34.6], hN: [-7, 23], hF: [22, 29], fN: [-17, 4], fF: [9, 0], tN: -50, turn: -0.5, tilt: 10 },
  hurt: { hip: [2, 18], chest: [-5, 30], head: [-9, 37.6], hN: [5, 22], hF: [10, 36], fN: [-6, 0], fF: [10, 1], tF: 15, tilt: -18 },
  win: { hip: [0, 19.6], chest: [0, 34], head: [1, 43.6], hN: [-14, 49], hF: [15, 49], fN: [-10, 0], fF: [9, 0], eN: -1 },
  winPump: { hip: [0, 18.4], chest: [1, 32], head: [2, 40.8], hN: [-11, 41], hF: [13, 41], fN: [-9, 0], fF: [9, 0], eN: -1 },
  winHigh: { hip: [0, 21], chest: [0, 35], head: [0, 43.6], hN: [-9, 53], hF: [11, 53], fN: [-9, 0], fF: [9, 0], eN: -1, tilt: -6 },

  cast0: { hip: [-4, 17], chest: [-5, 30.6], head: [0, 39.4], hN: [-12, 22], hF: [-5, 21], fN: [-11, 0], fF: [9, 0], turn: -0.5, front: true },
  cast1: { hip: [5, 16], chest: [12, 28.4], head: [13, 37.4], hN: [30, 32], hF: [31, 29], fN: [-12, 1], fF: [15, 0], tN: -35, turn: 0.5 },
  rise0: { hip: [-8, 10], chest: [-1, 21], head: [5, 29.6], hN: [-8, 8], hF: [14, 27], fN: [-7, 0], fF: [9, 0], turn: -0.6, tilt: 8 },
};
KEYS.rise1 = { ...KEYS.upperHit, fF: [8, 13], fN: [-5, 4] };
KEYS.punch0 = KEYS.crossCoil;
KEYS.punch1 = KEYS.crossHit;
KEYS.punch2 = KEYS.jabHit;
KEYS.kick2 = KEYS.kickHit;
KEYS.jump0 = KEYS.airTuck;
KEYS.jump2 = KEYS.airFall;
KEYS.jumpKick = KEYS.flyHit;

const BLANK = { tN: 0, tF: 0, turn: 0, tilt: 0, reach: 1, kick: 1, eN: 0, eF: 0 };
const full = (pose) => ({ ...BLANK, ...pose });
const lerp = (a, b, t) => a + (b - a) * t;

/** In-between of two poses. */
function blend(a, b, t) {
  const out = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const [x, y] = [a[key], b[key]];
    if (Array.isArray(x)) out[key] = [lerp(x[0], y[0], t), lerp(x[1], y[1], t)];
    else if (typeof x === "number" && typeof y === "number" && key !== "eN" && key !== "eF") out[key] = lerp(x, y, t);
    else out[key] = t < 0.5 ? x : y;
  }
  return out;
}

/** Pose of a move at a moment in time. */
export function movePose(name, tick) {
  const { keys } = MOVES[name];
  const t = Math.max(0, tick);
  const i = keys.findIndex(([at]) => at >= t);
  if (i <= 0) return full(KEYS[keys[i < 0 ? keys.length - 1 : 0][1]]);
  const [[t0, a], [t1, b]] = [keys[i - 1], keys[i]];
  const u = (t - t0) / (t1 - t0);
  return blend(full(KEYS[a]), full(KEYS[b]), u * u * (3 - 2 * u));
}

const LOOP_POSE = {
  /** Bouncing on the toes, hands circling. */
  idle(u) {
    const a = u * Math.PI * 2;
    const dip = (1 - Math.cos(a)) * 0.9;
    const g = KEYS.guard;
    return { ...g, hip: [g.hip[0], g.hip[1] - dip], chest: [g.chest[0] + dip * 0.2, g.chest[1] - dip * 1.15], head: [g.head[0] + dip * 0.2, g.head[1] - dip * 1.15], hN: [g.hN[0] + Math.sin(a), g.hN[1] - dip + Math.cos(a) * 0.8], hF: [g.hF[0] - Math.sin(a + 0.8) * 1.2, g.hF[1] - dip - Math.cos(a + 0.8) * 0.9] };
  },
  /** Proper heel-to-toe stride, guard up. */
  walk(u) {
    const foot = (p) => {
      const q = ((p % 1) + 1) % 1;
      if (q < 0.5) return { at: [lerp(12, -12, q * 2), 0], toe: q < 0.08 ? 12 : q > 0.4 ? -18 : 0 };
      const s = (q - 0.5) * 2;
      return { at: [lerp(-12, 12, s * s * (3 - 2 * s)), Math.sin(s * Math.PI) * 5.5], toe: lerp(-45, 14, s) };
    };
    const [n, f] = [foot(u), foot(u + 0.5)];
    const bob = Math.cos(u * Math.PI * 4) * 0.9;
    const swing = Math.cos(u * Math.PI * 2);
    return { hip: [0, 19.8 - bob], chest: [3, 33.6 - bob], head: [5.4, 42.4 - bob], hN: [9 - swing * 3, 31.6 - bob], hF: [16 + swing * 2.6, 32.6 - bob], fN: n.at, fF: f.at, tN: n.toe, tF: f.toe, turn: -swing * 0.35 };
  },
  crouch(u) {
    const a = u * Math.PI * 2;
    const dip = (1 - Math.cos(a)) * 0.5;
    const c = KEYS.crouch;
    return { ...c, chest: [c.chest[0], c.chest[1] - dip], head: [c.head[0], c.head[1] - dip], hN: [c.hN[0] + Math.sin(a) * 0.8, c.hN[1] - dip], hF: [c.hF[0] - Math.sin(a) * 0.8, c.hF[1] - dip] };
  },
  /** Whole jump, from springing up (0) to reaching for the floor (1). */
  air(u) {
    const up = { ...full(KEYS.airTuck), hip: [1, 25], chest: [4, 38.6], head: [6, 47], hN: [-9, 27], hF: [15, 47], fN: [-7, 2], fF: [2, 8], tN: -65, tF: -45 };
    const down = { ...full(KEYS.airFall), hip: [0, 22.6], chest: [1, 36.4], head: [3, 45], hN: [-15, 35], hF: [16, 37], fN: [-7, 1], fF: [8, 2], tN: -10, tF: 5 };
    const keys = [[0, up], [0.4, full(KEYS.airTuck)], [0.7, full(KEYS.airFall)], [1, down]];
    const i = Math.max(1, keys.findIndex(([at]) => at >= u));
    return blend(keys[i - 1][1], keys[i][1], (u - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
  },
};

/** Pose for any frame name, plus the move and tick it belongs to if there is a swoosh to draw. */
export function framePose(frame) {
  const [move, index] = frame.split(".");
  if (index !== undefined) {
    // Sample the middle of the time this frame is on screen.
    const tick = Number(index) * 2 + 1;
    return { pose: movePose(move, tick), move, tick };
  }
  if (KEYS[frame]) return { pose: full(KEYS[frame]) };
  const [, name, i] = frame.match(/^([a-z]+)(\d+)$/i);
  const n = LOOPS[name];
  return { pose: full(LOOP_POSE[name](name === "air" ? i / (n - 1) : i / n)) };
}
