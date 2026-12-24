/**
 * Front-facing cars: small 3D models seen from the front corner, nose towards the player, doors running back.
 * Model space is in metres: x runs from the nose to the tail, y from the near side to the far side, z up.
 */
export const FRONT_W = 146;
export const FRONT_H = 92;
export const FRONT_GROUND = 83; // sprite row level with the player's feet

const TURN = (54 * Math.PI) / 180;
const TILT = (12 * Math.PI) / 180;
const FAR = 13;
const [CT, ST, CL, SL] = [Math.cos(TURN), Math.sin(TURN), Math.cos(TILT), Math.sin(TILT)];

/** Direction from the car to the camera. */
export const FRONT_EYE = [-ST * CL, -CT * CL, SL];

/**
 * top: height of the bodywork along the car; roof: [front x, rear x, height];
 * cowl and tail: where the windscreen and rear glass meet the body; doors: gaps between side panels.
 */
export const FRONT_BODIES = {
  hatch: { long: 3.4, wide: 1.68, size: 45, left: 65, top: [[0, 0.68], [0.2, 0.77], [1, 0.92], [3.4, 1]], cowl: 0.98, roof: [1.62, 2.98, 1.44], tail: 3.36, wheels: [0.68, 2.72], radius: 0.32, doors: [1.14, 2.18], bow: 0.14, corner: 0.26 },
  sedan: { long: 4, wide: 1.7, size: 42.5, left: 62, top: [[0, 0.74], [0.16, 0.82], [1.1, 0.93], [3.2, 0.98], [4, 0.95]], cowl: 1.1, roof: [1.68, 2.7, 1.46], tail: 3.3, wheels: [0.74, 3.16], radius: 0.33, doors: [1.24, 2.16, 2.92], bow: 0.1, corner: 0.2 },
  lowrider: { long: 4.2, wide: 1.74, size: 41.5, left: 62, top: [[0, 0.72], [0.14, 0.78], [1.3, 0.86], [3.2, 0.9], [4.2, 0.92]], cowl: 1.3, roof: [1.86, 2.76, 1.32], tail: 3.3, wheels: [0.78, 3.3], radius: 0.32, doors: [1.42, 2.4], bow: 0.05, corner: 0.14 },
  muscle: { long: 3.9, wide: 1.8, size: 42.5, left: 64, top: [[0, 0.72], [0.14, 0.8], [1.45, 0.92], [3, 0.98], [3.9, 0.96]], cowl: 1.42, roof: [2, 2.66, 1.36], tail: 3.5, wheels: [0.72, 3.02], radius: 0.35, doors: [1.54, 2.46], bow: 0.12, corner: 0.18 },
};

/** Model space -> [sprite x, sprite y, distance]. */
export function frontPoint(b, [x, y, z]) {
  const across = x * CT - y * ST;
  const away = x * ST + y * CT;
  const depth = away * CL - z * SL;
  const k = (b.size * FAR) / (FAR + depth);
  return [b.left + across * k, FRONT_H - 3 - (z * CL + away * SL) * k, depth];
}

/** Height of the bodywork at x. */
export function frontTop(b, x) {
  const at = Math.max(0, Math.min(b.long, x));
  const i = Math.max(1, b.top.findIndex(([end]) => end >= at));
  const [[x0, z0], [x1, z1]] = [b.top[i - 1], b.top[i]];
  return z0 + ((z1 - z0) * (at - x0)) / (x1 - x0);
}

const rows = new Map();

/** Works out the hit boxes and standing heights from the model itself. */
export function frontView(body) {
  if (rows.has(body)) return rows.get(body);
  const b = FRONT_BODIES[body];
  const at = (x, y, z) => frontPoint(b, [x, y, z]).map(Math.round);
  const [r0, r1, rz] = b.roof;
  const mid = b.wide / 2;
  const left = at(0, b.wide, 0.3)[0];
  const right = at(b.long, 0, 0.6)[0];
  const step = at(b.cowl * 0.55, mid, frontTop(b, b.cowl * 0.55))[1];
  const roof = at((r0 + r1) / 2, mid, rz)[1];
  const split = at(b.doors[0], 0, 0.6)[0];
  const view = {
    w: FRONT_W, h: FRONT_H, ground: FRONT_GROUND, base: [left + 2, right - 2], step,
    roof, cabin: [at(r0, b.wide - 0.2, rz)[0], at(r1, 0.2, rz)[0]], sink: [0, 4, 9],
    vent: at(b.cowl * 0.6, mid, frontTop(b, b.cowl)), wheels: b.wheels.map((x) => at(x, 0, 0)[0]),
    boxes: {
      hood: [left, step - 14, split, FRONT_GROUND + 6],
      door: [split, at(b.doors[0], 0, 1)[1] - 4, right, FRONT_GROUND],
      roof: [at(b.cowl, b.wide, 1)[0], roof - 14, right - 4, roof + 14],
    },
  };
  rows.set(body, view);
  return view;
}
