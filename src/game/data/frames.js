// Fighter sheet layout and move timing. Shared by the art generator (tools/art) and the game,
// so every fighter PNG has exactly the same frames in the same order.
export const CELL_W = 96;
export const CELL_H = 80;
export const SHEET_COLS = 12;

/** Ticks (1/60 s) each drawn frame of a move is shown for. */
export const STEP = 2;

/**
 * Moves are lists of [tick, key pose]. The generator draws the in-between frames.
 * trail: the fist or foot that leaves a swoosh (N = near side, F = far side) between the two ticks in swing.
 */
export const MOVES = {
  jab: { trail: "hF", swing: [2, 6], keys: [[0, "guard"], [2, "jabCoil"], [4, "jabHit"], [8, "jabHold"], [14, "guard"]] },
  cross: { trail: "hN", swing: [2, 6], keys: [[0, "jabHold"], [2, "crossCoil"], [4, "crossHit"], [8, "crossHold"], [14, "guard"]] },
  haymaker: { trail: "hN", swing: [4, 12], keys: [[0, "guard"], [4, "hayCoil"], [6, "haySwing"], [8, "hayHit"], [13, "hayThrough"], [18, "hayLow"], [24, "guard"]] },
  lunge: { trail: "hN", swing: [0, 5], keys: [[0, "dash"], [3, "lungeHit"], [10, "lungeHold"], [14, "hayLow"], [20, "guard"]] },
  kick: { trail: "fN", swing: [4, 9], keys: [[0, "guard"], [3, "kickLoad"], [5, "kickKnee"], [7, "kickHit"], [11, "kickHold"], [15, "kickBack"], [20, "guard"]] },
  axe: { trail: "fN", swing: [2, 12], keys: [[0, "guard"], [2, "axeSwing"], [5, "axeTop"], [8, "axeHit"], [11, "axeLand"], [15, "axeLand"], [20, "guard"]] },
  hook: { trail: "hN", swing: [2, 6], keys: [[0, "crouch"], [2, "bodyCoil"], [4, "bodyHit"], [8, "bodyHold"], [14, "crouch"]] },
  hook2: { trail: "hF", swing: [2, 6], keys: [[0, "bodyHold"], [2, "lowCoil"], [4, "lowHit"], [8, "lowHold"], [14, "crouch"]] },
  uppercut: { trail: "hN", swing: [4, 11], keys: [[0, "crouch"], [4, "upperDip"], [6, "upperRise"], [8, "upperHit"], [14, "upperHold"], [19, "upperFall"], [24, "crouch"]] },
  sweep: { trail: "fN", swing: [3, 10], keys: [[0, "crouch"], [3, "sweepCoil"], [5, "sweepSpin"], [7, "sweepHit"], [11, "sweepThrough"], [15, "sweepBack"], [19, "crouch"]] },
  airPunch: { trail: "hN", swing: [2, 7], keys: [[0, "airTuck"], [2, "airCoil"], [4, "airSmash"], [9, "airSmashHold"], [14, "airFall"]] },
  airKick: { trail: "fN", swing: [2, 6], keys: [[0, "airTuck"], [2, "flyLoad"], [4, "flyHit"], [14, "flyHold"], [18, "airFall"]] },
  dive: { trail: "fN", swing: [2, 7], keys: [[0, "airTuck"], [2, "diveLoad"], [5, "diveHit"], [8, "diveHit"]] },
  duck: { keys: [[0, "guard"], [6, "crouch"]] },
  cheer: { keys: [[0, "win"], [8, "winPump"], [16, "winHigh"], [24, "win"]] },
};

/** Number of drawn frames in a move. */
const drawn = (name) => Math.round(MOVES[name].keys.at(-1)[0] / STEP);

/** Playback list for a move: [[frame name, ticks], ...] */
export const strip = (name) => Array.from({ length: drawn(name) }, (_, i) => [`${name}.${i}`, STEP]);

/** Loops drawn from a formula rather than key poses. */
export const LOOPS = { idle: 8, walk: 8, crouch: 4, air: 8 };
export const loop = (name) => Array.from({ length: LOOPS[name] }, (_, i) => `${name}${i}`);

export const FRAME_NAMES = [
  ...Object.keys(LOOPS).flatMap(loop),
  // Single poses used by skills and supers.
  "punch0", "punch1", "punch2", "kick2", "jump0", "jump2", "jumpKick", "cast0", "cast1", "rise0", "rise1", "win", "dash", "hurt",
  ...Object.keys(MOVES).flatMap((name) => strip(name).map(([frame]) => frame)),
];

export const FRAME_INDEX = Object.fromEntries(FRAME_NAMES.map((name, i) => [name, i]));
