// Parked cars, modelled in code and drawn from the front corner. Flat colour bands and clean lines only:
// no dithering, no noise. Damage bends the model itself, so every dent is lit and drawn like the rest of the car.
import { Pix, mix } from "./pix.mjs";
import { Solid } from "./solid.mjs";
import { CARS } from "../../src/game/data/cars.js";
import { FRONT_BODIES as CAR_BODIES, FRONT_EYE as CAR_EYE, FRONT_H as CAR_H, FRONT_W as CAR_W, frontPoint as carPoint, frontTop as carTop } from "../../src/game/data/cars-front.js";

const INK = "#0b0910";
const HOLE = "#17111f";
const LAMP = "#e8fbff";
const AMBER = "#ff9a2e";
const CHROME = ["#ffffff", "#e4ebf4", "#b4c0d2", "#8f9db2", "#56617a", "#30384e"];
const RUBBER = ["#4a4658", "#3a3646", "#24212e", "#1c1924", "#16131c", "#0f0d16"];
const SEAT = ["#f0b080", "#e09a62", "#b8683c", "#a05a34", "#7c3e28", "#54281e"];
const WHITE = ["#ffffff", "#ffffff", "#f0f2f8", "#d8deea", "#aeb6cc", "#6c7590"];
const CREAM = ["#ffffff", "#fff8e4", "#fbeed2", "#ecdab8", "#c4a888", "#8a7058"];
const RED = ["#ffc0a8", "#ff7a5a", "#e04030", "#b82c2c", "#8a1f22", "#54141a"];
const GLASS = ["#a4dcea", "#6cb4d0", "#3f7fa8", "#285a84", "#1b3a5e"];
const GLARE = "#d8f6fb";
const TAU = Math.PI * 2;

/* ---------- small maths ---------- */

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
/** Straight lines through a list of [x, y] points. */
function graph(points, x) {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i += 1) {
    const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]];
    if (x <= x1) return lerp(y0, y1, (x - x0) / (x1 - x0));
  }
  return points[points.length - 1][1];
}
/** A pyramid-shaped hollow, 1 in the middle and 0 at the rim. Its flat sides read as crumpled metal. */
const pit = (a, b) => Math.max(0, 1 - Math.max(Math.abs(a) + Math.abs(b) * 0.45, Math.abs(b) + Math.abs(a) * 0.45));
const six = ([shine, light, base, dark, deep]) => [shine, light, base, mix(base, dark, 0.5), dark, deep];

/* ---------- bodywork ---------- */

/** Everything about the painted shell that the other parts need to sit on. */
function bodywork(b) {
  const r = b.corner;
  const arc = (r * Math.PI) / 2;
  const front = b.wide - r * 2;
  const total = front + arc * 2 + (b.long - r);
  // Walk around the car from the far front corner, across the nose and down the near side. s = 0 where the near corner starts.
  const wall = (s, z, out = 0) => {
    let p;
    let n;
    if (s < -front) {
      const a = (-front - s) / r;
      n = [-Math.cos(a), Math.sin(a)];
      p = [r + n[0] * r, b.wide - r + n[1] * r];
    } else if (s < 0) {
      n = [-1, 0];
      p = [0, r - s];
    } else if (s < arc) {
      const a = s / r;
      n = [-Math.cos(a), -Math.sin(a)];
      p = [r + n[0] * r, r + n[1] * r];
    } else {
      n = [0, -1];
      p = [r + s - arc, 0];
      const over = p[0] - (b.long - r * 0.7);
      if (over > 0) p[1] = (over * over) / r;
    }
    const nose = n[0] * n[0];
    const under = carTop(b, p[0]) - z;
    // Bumper sticks out, sills tuck in, shoulders roll over.
    const bumper = z < 0.44 ? 0.05 : z < 0.5 ? (0.5 - z) * 0.8 : 0;
    const side = -Math.max(0, 0.34 - z) * 0.22 - Math.max(0, 0.16 - under) * 0.45;
    const off = nose * (bumper - Math.max(0, 0.1 - under) * 0.4) + (1 - nose) * side + out;
    return [p[0] + n[0] * off + b.bow * ((p[1] * 2) / b.wide - 1) ** 2 * clamp(1 - p[0] / 0.9), p[1] + n[1] * off, z];
  };
  return {
    r, arc, front, total, wall,
    /** Point on the nose. y below the corner radius wraps round to the side. */
    F: (y, z, out) => wall(r - y, z, out),
    /** Point on the near side. */
    S: (x, z, out) => wall(arc + x - r, z, out),
    /** Point on the hood or boot lid. */
    D: (x, y, up = 0) => {
      const edge = 1 - clamp(Math.min(y, b.wide - y) / 0.16);
      return [x, y, carTop(b, x) + 0.035 * (1 - ((y * 2) / b.wide - 1) ** 2) - edge * edge * 0.05 + up];
    },
  };
}

/** Bends model space to match the damage. */
function damageWarp(b, door, roof, hood) {
  const mid = (b.roof[0] + b.roof[1]) / 2;
  const dx = (b.doors[0] + b.doors[1]) / 2;
  const belt = carTop(b, b.cowl) + 0.04;
  const ridge = [[0.1, 0], [0.24, -0.03], [b.cowl * 0.5, 0.17], [b.cowl * 0.66, -0.01], [b.cowl * 0.82, 0.08], [b.cowl - 0.02, 0]];
  const zig = [[0, 0.1], [0.4, -0.06], [0.8, 0.1], [1.2, -0.08], [1.8, 0.08]];
  return ([x, y, z]) => {
    let [nx, ny, nz] = [x, y, z];
    if (door === 1 && y < 0.4) ny += 0.2 * pit((x - dx) / 0.52, (z - 0.62) / 0.34);
    if (hood === 1 && x < b.cowl && z > 0.6) nz += graph(ridge, x + graph(zig, y)) * clamp(Math.min(y, b.wide - y) / 0.22);
    if (hood && x < 0.8 && z <= 0.5) nz -= (hood === 2 ? 0.12 : 0.045) * clamp((y - 0.3) / 1.2) * clamp(1 - x / 0.8);
    if (hood === 2 && x < 0.9 && z > 0.5) nx += (0.3 * pit((y - b.wide * 0.55) / 0.8, 0) + graph(zig, y * 1.3) * 0.5) * clamp(1 - x / 0.9);
    if (roof && z > belt) {
      const k = clamp((z - belt) / (b.roof[2] - belt));
      const sag = roof === 1 ? 0.22 * pit((x - mid) / 0.95, (y - b.wide * 0.45) / 0.85) : 0.13 + 0.2 * pit((x - mid + 0.1) / 1.2, (y - b.wide * 0.5) / 1.1);
      nz -= k * sag;
      if (roof === 2) nx += k * 0.07;
    }
    // A flat front tyre drops the nose.
    if (hood === 2) nz -= 0.05 * clamp(1 - x / b.long);
    return [nx, ny, nz];
  };
}

/* ---------- paint jobs: choose a colour from a point on the car ---------- */

const flame = (reach) => (reach < 0 ? null : reach < 0.1 ? "#d8301e" : reach < 0.3 ? "#ff7a1e" : reach < 0.55 ? "#ffb82e" : "#fff0a0");

const DECALS = {
  racer: {
    stripe: (b, y) => Math.abs(Math.abs(y - b.wide / 2) - 0.17) < 0.095,
    deck(q, b, { trim }) { return this.stripe(b, q.y) ? trim : null; },
    roof(q, b, { trim }) { return this.stripe(b, q.y) ? trim : null; },
    side(q, b, { trim }) {
      const d = Math.hypot(q.x - (b.doors[0] + b.doors[1]) / 2, q.z - 0.62);
      if (d < 0.23) return d > 0.19 ? INK : WHITE;
      return q.z < 0.27 ? trim : null;
    },
    nose(q, b, { trim }) { return q.z > 0.5 && this.stripe(b, q.y) ? trim : null; },
  },
  taxi: {
    side(q) {
      if (q.z < 0.58 || q.z > 0.76) return null;
      return (Math.floor(q.x / 0.15) + (q.z > 0.67 ? 1 : 0)) % 2 ? "#17141f" : "#fff8ea";
    },
  },
  police: {
    side: (q, b) => (q.x > b.doors[0] && q.x < b.doors[2] && q.z > 0.3 ? WHITE : null),
    roof: () => WHITE,
  },
  lowrider: {
    side: (q) => (q.z < 0.56 ? CREAM : q.z < 0.61 ? CHROME[0] : null),
    deck: (q, b, { accent }) => (Math.abs(Math.abs(q.y - b.wide / 2) - 0.42) < 0.03 ? accent : null),
    roof: () => CREAM,
  },
  flames: {
    side: (q) => flame(1.62 - q.x + Math.max(0.5 - Math.abs(q.z - 0.72) * 7, 0.3 - Math.abs(q.z - 0.5) * 6, -0.3 - Math.abs(q.z - 0.34) * 6) - 0.42),
    deck: (q, b) => {
      const t = Math.abs(q.y - b.wide / 2);
      return flame(0.62 - q.x + Math.max(0.62 - Math.abs(t - 0.62) * 4.4, 0.16 - Math.abs(t - 0.3) * 4, 0.3 - t * 3));
    },
    nose: (q) => (q.z > 0.5 ? "#fff0a0" : null),
  },
  stripes: {
    deck: (q, b, { accent }) => (Math.abs(Math.abs(q.y - b.wide / 2) - 0.36) < 0.13 ? accent : null),
    roof: (q, b, { accent }) => (Math.abs(Math.abs(q.y - b.wide / 2) - 0.36) < 0.13 ? accent : null),
    side: (q, b, { accent }) => (q.z < 0.42 && q.z > 0.27 && q.x > 1.15 && q.x < 2.6 ? ((q.x + q.z) % 0.36 < 0.18 ? accent : null) : null),
    nose: (q, b, { accent }) => (q.z > 0.5 && Math.abs(Math.abs(q.y - b.wide / 2) - 0.36) < 0.13 ? accent : null),
  },
};

/* ---------- one finished frame ---------- */

function drawCar(id, door, roof, hood) {
  const { body: name, decal, paint: raw, accent } = CARS[id];
  const b = CAR_BODIES[name];
  const paint = six(raw);
  const [shine, light, base, , dark, deep] = paint;
  const seam = mix(deep, INK, 0.3);
  const trim = accent === "#ffffff" ? WHITE : ["#fff6c0", "#ffe768", accent, mix(accent, "#c47a14", 0.35), "#c47a14", "#74420f"];
  const look = { trim, accent };
  const job = DECALS[decal];
  const body = bodywork(b);
  const { F, S, D } = body;
  const W = b.wide;
  const [d0, d1] = b.doors;
  const [r0, r1, rz] = b.roof;
  const s = new Solid(CAR_W, CAR_H, { project: (p) => carPoint(b, p), warp: damageWarp(b, door, roof, hood), light: [-0.5, -0.12, 0.86], eye: CAR_EYE });

  /* painted shell */
  const arch = (q) => b.wheels.some((x) => Math.hypot(q.x - x, q.z - b.radius) < b.radius + 0.06);
  const onSide = (q) => q.y < 0.12 && q.x > body.r * 0.8;
  const doorway = (q) => door === 2 && onSide(q) && q.x > d0 && q.x < d1 && q.z > 0.31;
  s.surface((u, v) => {
    const at = lerp(-body.front - body.arc, body.arc + b.long - body.r, u);
    const x = at < body.arc ? 0.05 : at - body.arc + body.r;
    return body.wall(at, lerp(0.19, carTop(b, x) - 0.015, v));
  }, 110, 18, { ramp: paint, cut: (q) => onSide(q) && (arch(q) || doorway(q)), skin: (q) => (onSide(q) ? job.side?.(q, b, look) : job.nose?.(q, b, look)) });
  const under = (q) => q.x > b.cowl + 0.2 && q.x < b.tail - 0.1 && q.y > 0.12 && q.y < W - 0.12;
  const bay = (q) => q.x > 0.16 && q.x < b.cowl - 0.06 && q.y > 0.13 && q.y < W - 0.13;
  s.surface((u, v) => {
    const y = lerp(0.012, W - 0.012, v);
    // Follow the rounded corners of the nose.
    const c = Math.min(y, W - y);
    const start = (c < body.r ? body.r - Math.sqrt(body.r ** 2 - (body.r - c) ** 2) : 0) + b.bow * ((y * 2) / W - 1) ** 2 + 0.02;
    return D(lerp(start, b.long - 0.03, u), y);
  }, 60, 26, { ramp: paint, cut: (q) => (hood === 2 && bay(q)) || under(q), skin: (q) => job.deck?.(q, b, look) });

  /* cabin */
  const tuck = 0.2;
  const belt = (x) => carTop(b, x);
  const screen = (u, v) => {
    const y = lerp(lerp(0.07, W - 0.07, u), lerp(tuck, W - tuck, u), v);
    const curve = 0.1 * (u * 2 - 1) ** 2;
    return [lerp(b.cowl + curve, r0 + curve * 0.6, v), y, lerp(belt(b.cowl) + 0.01, rz - 0.02, v)];
  };
  const flank = (u, v) => {
    const x = lerp(lerp(b.cowl + 0.1, b.tail, u), lerp(r0 + 0.06, r1, u), v);
    return [x, lerp(0.07, tuck, v), lerp(belt(x) - 0.02, rz - 0.02, v)];
  };
  const gone = "#231a2c";
  const pane = (state, wide) => (q) => {
    if (state === 2) return q.v > 0.8 ? INK : q.v < 0.24 ? gone : HOLE;
    const k = q.u * wide + q.v * 0.5;
    if ((k > 0.52 && k < 0.68) || (k > 0.76 && k < 0.82)) return GLARE;
    return GLASS[q.v > 0.78 ? 0 : q.v > 0.52 ? 1 : q.v > 0.26 ? 2 : 3];
  };
  const [sx0, sx1, sz0, sz1] = [0.055, 0.945, 0.07, 0.85];
  const screenGlass = pane(roof, 1.5);
  const seatAt = (q) => [0.28, 0.72].some((u) => Math.abs(q.u - u) < 0.085 && q.v > 0.1 && q.v < 0.62);
  s.surface(screen, 14, 10, {
    ramp: paint,
    skin: (q) => {
      if (q.u < sx0 || q.u > sx1 || q.v < sz0 || q.v > sz1) return null;
      const c = screenGlass(q);
      if (c !== GLARE && seatAt(q)) return roof === 2 ? SEAT[4] : GLASS[4];
      return c;
    },
  });
  const post = d1 - 0.03;
  const sideState = Math.max(door, roof === 2 ? 2 : 0);
  const [g0, g1] = [0.1, 0.86];
  const uAt = (x, v) => (x - lerp(b.cowl + 0.1, r0 + 0.06, v)) / (lerp(b.tail, r1, v) - lerp(b.cowl + 0.1, r0 + 0.06, v));
  const rear = name === "muscle" ? 0.8 : name === "hatch" ? 0.9 : 0.86;
  const [frontPane, backPane] = [pane(sideState, 1.2), pane(roof === 2 ? 2 : 0, 1.1)];
  const inFront = (q) => q.u > 0.06 && q.x < post - 0.05 && q.v > g0 && q.v < g1;
  const inBack = (q) => q.x > post + 0.05 && q.u < rear && q.v > g0 && q.v < g1;
  s.surface(flank, 26, 10, {
    ramp: paint,
    cut: (q) => door === 2 && q.x < post && q.x > d0 - 0.1 && q.u > 0.05 && q.v < g1,
    skin: (q) => {
      if (inFront(q)) return Math.abs(q.x - (post - 0.32)) < 0.11 && q.v > 0.1 && q.v < 0.56 && sideState < 2 ? GLASS[4] : frontPane(q);
      return inBack(q) ? backPane(q) : null;
    },
  });
  s.surface((u, v) => {
    const y = lerp(tuck - 0.02, W - tuck + 0.02, v);
    const x = lerp(r0 + 0.06 * (v * 2 - 1) ** 2 - 0.03, r1, u);
    const edge = 1 - clamp(Math.min(v, 1 - v) / 0.12);
    return [x, y, rz + 0.03 * (1 - (v * 2 - 1) ** 2) * Math.sin(clamp(u, 0.1, 0.9) * Math.PI) - edge * edge * 0.03];
  }, 18, 14, { ramp: paint, skin: (q) => job.roof?.(q, b, look) });

  /* what the holes show */
  const flat = (shape, color) => s.surface(shape, 6, 6, { ramp: paint, skin: () => color });
  for (const x of b.wheels) flat((u, v) => [x + (u - 0.5) * (b.radius * 2 + 0.2), 0.3, lerp(0.16, b.radius * 2 + 0.1, v)], INK);
  if (door === 2) interior(s, b, flat);
  if (hood === 2) engineBay(s, b, flat);

  /* wheels */
  const style = { hatch: "alloy", sedan: id === "taxi" ? "cap" : "steel", lowrider: "white", muscle: "alloy" }[name];
  const drop = hood === 2 ? 0.05 : 0;
  b.wheels.forEach((x, i) => wheel(s, b, x, 0.0, style, i === 0 ? drop : 0));
  wheel(s, b, b.wheels[0], W - 0.24, style, drop);
  extrasSolid(s, name, id, b, body, { door, roof, hood }, paint, look);

  const p = s.resolve();

  /* lines */
  const seams = (points, c = seam, o) => s.line(points, c, { onto: true, ...o });
  const run = (fn, a, z, n = 12) => Array.from({ length: n + 1 }, (_, i) => fn(lerp(a, z, i / n)));
  const loop = (fn, corners) => corners.flatMap((c, i) => run((t) => fn(lerp(c[0], corners[(i + 1) % corners.length][0], t), lerp(c[1], corners[(i + 1) % corners.length][1], t)), 0, 1, 6));
  // Glass edges.
  seams(loop(screen, [[sx0, sz0], [sx1, sz0], [sx1, sz1], [sx0, sz1]]), INK);
  const fpost = (v) => uAt(post - 0.05, v);
  const bpost = (v) => uAt(post + 0.05, v);
  if (door < 2) seams(loop(flank, [[0.06, g0], [fpost(g0), g0], [fpost(g1), g1], [0.06, g1]]), INK);
  seams(loop(flank, [[bpost(g0), g0], [rear, g0], [rear, g1], [bpost(g1), g1]]), INK);
  // Bright edges where the roof and shoulders roll over.
  seams(run((u) => flank(u, 1), 0.02, 0.96), shine);
  seams(run((v) => flank(0.01, v), 0.05, 1), light);
  seams(run((x) => S(x, belt(x) - 0.03), body.r + 0.02, hood === 2 ? b.cowl : b.long - 0.2, 24), light);
  // Doors.
  const top = (x) => belt(x) - 0.05;
  for (const x of b.doors) seams(run((z) => S(x, z), 0.3, top(x)), seam);
  seams(run((x) => S(x, 0.3), d0, b.doors[b.doors.length - 1]), seam);
  if (decal !== "lowrider" && decal !== "taxi" && decal !== "police") seams(run((x) => S(x, 0.48), b.wheels[0] + b.radius + 0.1, b.wheels[1] - b.radius - 0.1), dark);
  b.doors.slice(1).forEach((x, i) => {
    if (door === 2 && i === 0) return;
    s.poly([S(x - 0.24, 0.8), S(x - 0.08, 0.8), S(x - 0.08, 0.84), S(x - 0.24, 0.84)], INK).line([S(x - 0.24, 0.84), S(x - 0.08, 0.84)], CHROME[1]);
  });
  // Wheel arch lips.
  for (const x of b.wheels) seams(run((a) => S(x + Math.cos(a) * (b.radius + 0.075), b.radius + Math.sin(a) * (b.radius + 0.075)), 0.1, Math.PI - 0.1, 20), light);
  // Hood shut lines and bumper seam.
  if (hood < 2) {
    seams(run((x) => D(x, 0.13), 0.16, b.cowl - 0.06), seam);
    seams(run((x) => D(x, W - 0.13), 0.16, b.cowl - 0.06), seam);
    seams(run((y) => D(b.cowl - 0.05, y), 0.13, W - 0.13), seam);
  }
  seams(run((y) => F(y, 0.49), -0.36, W, 30), hood === 2 ? INK : seam);
  if (hood === 2) {
    // Rim of the open engine bay, and two loose hoses.
    s.line(run((x) => D(x, W - 0.04), 0.12, b.cowl), light, { bias: 0.2 }).line(run((x) => D(x, W - 0.1), 0.14, b.cowl), dark, { bias: 0.2 });
    seams(run((x) => D(x, 0.12), 0.18, b.cowl - 0.06), shine);
    s.line([[0.5, W / 2 - 0.5, 0.84], [0.3, 0.42, 0.72]], RUBBER[0], { bias: 0.3 }).line([[0.5, W / 2 + 0.5, 0.84], [0.3, W - 0.45, 0.74]], RUBBER[0], { bias: 0.3 });
  }
  if (door === 2) {
    const [wx, wz] = [d0 + 0.2, carTop(b, d0) - 0.06];
    s.line(ring((a) => [wx + Math.sin(a) * 0.06, 0.34 + Math.cos(a) * 0.15, wz + Math.sin(a) * 0.15], 16), CHROME[4], { close: true, bias: 0.02 });
  }

  nose(s, name, id, b, body, hood, paint, look);
  sideArt(s, p, id, b, body, door, roof);
  if (door === 1) {
    seams([S(d1 + 0.03, 0.62), S(d1 + 0.34, 0.72)], deep);
    seams([S(d1 + 0.03, 0.59), S(d1 + 0.34, 0.69)], light);
    if (sideState === 1) crack(s, flank, 0.32, 0.45, 0.3, 0.42);
  }
  if (roof === 1) crack(s, screen, 0.42, 0.5, 0.26, 0.4);
  if (hood === 2) {
    // Loose headlight hanging by its wire.
    s.line([F(W - 0.3, 0.6), F(W - 0.42, 0.44, 0.06)], INK).poly(ring((a) => F(W - 0.42 + Math.cos(a) * 0.1, 0.36 + Math.sin(a) * 0.1, 0.08)), CHROME[2]);
    s.poly(ring((a) => F(W - 0.42 + Math.cos(a) * 0.06, 0.36 + Math.sin(a) * 0.06, 0.09)), LAMP);
  }
  return p.outline(INK);
}

const ring = (at, n = 12) => Array.from({ length: n }, (_, i) => at((i / n) * TAU));

/** Star-shaped crack across a sheet of glass. */
function crack(s, sheet, u, v, ru, rv) {
  for (const [a, l] of [[0.3, 1], [1.5, 0.9], [2.6, 1], [3.7, 0.9], [4.7, 0.9], [5.6, 1]]) {
    s.line([sheet(u, v), sheet(clamp(u + Math.cos(a) * ru * l, 0.07, 0.93), clamp(v + Math.sin(a) * rv * l, 0.1, 0.85))], GLARE);
  }
}

function wheel(s, b, x, y, style, sink) {
  const r = b.radius;
  const z = r - sink * 0.6;
  s.surface((u, v) => [x + Math.cos(u * TAU) * r, y + v * 0.22, Math.max(0, z + Math.sin(u * TAU) * r)], 28, 2, { ramp: RUBBER, skin: () => RUBBER[4], fixed: true });
  s.surface((u, v) => [x + Math.cos(u * TAU) * r * v, y, Math.max(0, z + Math.sin(u * TAU) * r * v)], 28, 4, {
    ramp: CHROME,
    fixed: true,
    skin: ({ u, v }) => {
      const lit = Math.sin(u * TAU) - Math.cos(u * TAU) > 0;
      if (v > 0.93) return RUBBER[lit ? 0 : 4];
      if (style === "white" && v > 0.7 && v < 0.88) return "#f4eee0";
      if (v > 0.66) return RUBBER[2];
      if (v > 0.55) return CHROME[lit ? 0 : 3];
      if (v < 0.16) return CHROME[0];
      if (style === "cap" || style === "white") return v > 0.42 ? CHROME[4] : CHROME[lit ? 1 : 3];
      if (style === "steel") return v < 0.3 ? CHROME[lit ? 1 : 3] : v > 0.46 ? RUBBER[2] : CHROME[4];
      return Math.cos(u * TAU * 5 - Math.PI / 2) > -0.25 ? CHROME[lit ? 1 : 2] : RUBBER[2];
    },
  });
}

/** Cabin seen through the missing door. */
function interior(s, b, flat) {
  const [d0, d1] = b.doors;
  const [r0, r1, rz] = b.roof;
  const belt = carTop(b, d0);
  const x = d1 - 0.34;
  flat((u, v) => [lerp(d0, d1 + 0.95, u), 0.66, lerp(0.28, belt, v)], HOLE);
  flat((u, v) => [lerp(lerp(d0, r0 + 0.12, v), r1 - 0.02, u), 0.66, lerp(belt, rz - 0.08, v)], HOLE);
  flat((u, v) => [lerp(d0 - 0.06, d1, u), lerp(0.04, 0.66, v), 0.3], "#342a3e");
  s.box([d0 - 0.04, d0 + 0.1], [0.06, 0.66], [belt - 0.24, belt - 0.02], { ramp: ["#5a5468", "#4a4458", "#3a3448", "#2c2638", "#221c2c", "#17111f"] });
  s.box([x - 0.4, x + 0.06], [0.16, 0.54], [0.31, 0.44], { ramp: SEAT });
  s.surface((u, v) => [x + v * 0.12, lerp(0.16, 0.54, u), lerp(0.44, 0.96, v)], 4, 4, { ramp: SEAT, skin: (q) => (q.u > 0.2 && q.u < 0.8 && q.v > 0.12 && q.v < 0.86 ? SEAT[2] : SEAT[3]) });
  s.surface((u, v) => [lerp(x, x + 0.15, u) + v * 0.12, 0.16, lerp(0.44, 0.96, v)], 4, 4, { ramp: SEAT, skin: () => SEAT[4] });
  s.box([x + 0.12, x + 0.2], [0.24, 0.46], [0.99, 1.14], { ramp: SEAT });
}

function engineBay(s, b, flat) {
  const W = b.wide;
  const c = b.cowl;
  flat((u, v) => [lerp(0.1, c, u), lerp(0.1, W - 0.1, v), 0.5], HOLE);
  flat((u, v) => [c - 0.05, lerp(0.1, W - 0.1, u), lerp(0.5, carTop(b, c), v)], "#2c2434");
  flat((u, v) => [lerp(0.16, c, u), W - 0.13, lerp(0.5, carTop(b, 0.2), v)], "#231a2c");
  const k = c / 1.05;
  const at = (x0, x1) => [x0 * k, x1 * k];
  const m = W / 2;
  s.box(at(0.42, 0.92), [m - 0.42, m + 0.42], [0.5, 0.84], { ramp: CHROME });
  // Two valve covers with a round air filter between them.
  for (const y of [m - 0.42, m + 0.2]) s.box(at(0.44, 0.9), [y, y + 0.22], [0.84, 0.98], { ramp: RED, skin: (q) => (q.z > 0.975 && Math.abs(q.y - y - 0.11) < 0.03 ? RED[4] : null) });
  s.surface((u, v) => [0.66 * k + Math.cos(u * TAU) * 0.17, m + Math.sin(u * TAU) * 0.17, lerp(0.84, 1.04, v)], 20, 2, { ramp: CHROME });
  s.surface((u, v) => [0.66 * k + Math.cos(u * TAU) * 0.17 * v, m + Math.sin(u * TAU) * 0.17 * v, 1.04], 20, 3, { ramp: CHROME, skin: (q) => (q.v < 0.3 ? CHROME[4] : q.v < 0.75 ? CHROME[1] : CHROME[0]) });
  s.box(at(0.2, 0.28), [0.34, W - 0.34], [0.5, 0.78], { ramp: CHROME.slice(1).concat(CHROME[5]) });
  s.box(at(0.6, 0.86), [0.18, 0.36], [0.5, 0.88], { ramp: ["#7ab8ff", "#4c8ae0", "#2f5cb0", "#264a90", "#1c3468", "#121f44"] });
}

/** Solid add-ons that make each car itself. */
function extrasSolid(s, name, id, b, { D }, hit, paint, { accent }) {
  const W = b.wide;
  const [r0, r1, rz] = b.roof;
  const mid = (r0 + r1) / 2;
  // Door mirrors.
  const mz = carTop(b, b.cowl) + 0.06;
  if (hit.door < 2) s.box([b.cowl + 0.2, b.cowl + 0.34], [-0.12, 0.05], [mz, mz + 0.14], { ramp: paint });
  s.box([b.cowl + 0.16, b.cowl + 0.3], [W - 0.05, W + 0.12], [mz, mz + 0.14], { ramp: paint });
  if (name === "hatch") {
    // Rear wing. It goes flying with the roof.
    if (hit.roof < 2) {
      const lean = hit.roof ? 0.1 : 0;
      for (const y of [0.34, W - 0.4]) s.box([r1 - 0.04, r1 + 0.1], [y, y + 0.06], [rz - 0.06, rz + 0.12], { ramp: paint, skin: () => paint[5], fixed: true });
      s.surface((u, v) => [r1 - 0.1 + v * 0.34, lerp(0.16, W - 0.16, u), rz + 0.17 - u * lean + v * 0.03], 8, 3, { ramp: paint, fixed: true });
      s.surface((u, v) => [r1 - 0.1, lerp(0.16, W - 0.16, u), rz + 0.1 + v * 0.07 - u * lean], 8, 2, { ramp: paint, skin: () => paint[4], fixed: true });
    }
  }
  if (id === "taxi" && hit.roof < 2) s.box([mid - 0.16, mid + 0.06], [W / 2 - 0.3, W / 2 + 0.3], [rz + 0.02, rz + 0.22], { ramp: hit.roof ? ["#e8dcb0", "#d8c890", "#c8b888", "#b09c6c", "#94845c", "#6c5c3c"] : ["#fffbe0", "#fff6c0", "#fff6c0", "#f0d070", "#e0b850", "#94702c"] });
  if (id === "police" && hit.roof < 2) {
    const [x0, x1] = [mid - 0.18, mid + 0.02];
    s.box([x0, x1], [0.3, W / 2 - 0.04], [rz + 0.03, rz + 0.15], { ramp: ["#dcecff", "#8fc0ff", "#3a7aff", "#2c60d8", "#1c44a0", "#122c6c"] });
    s.box([x0, x1], [W / 2 - 0.04, W / 2 + 0.04], [rz + 0.03, rz + 0.13], { ramp: CHROME });
    s.box([x0, x1], [W / 2 + 0.04, W - 0.3], [rz + 0.03, rz + 0.15], { ramp: hit.roof ? ["#a04050", "#8a2c3c", "#7a1c2c", "#681828", "#501220", "#340c16"] : ["#ffd8d8", "#ff8a90", "#ff3040", "#d82434", "#a01828", "#641020"] });
  }
  if (name === "muscle" && hit.hood < 2) {
    // Blower through the hood.
    const x = 0.62;
    const z = D(x, W / 2)[2] + (hit.hood ? 0.06 : 0);
    s.box([x - 0.12, x + 0.42], [W / 2 - 0.2, W / 2 + 0.2], [z - 0.06, z + 0.16], { ramp: CHROME, fixed: true });
    s.box([x - 0.2, x + 0.34], [W / 2 - 0.27, W / 2 + 0.27], [z + 0.16, z + 0.3], { ramp: CHROME, fixed: true, skin: (q) => (q.x < x - 0.195 ? (q.z > z + 0.19 && q.z < z + 0.27 && Math.abs(q.y - W / 2) < 0.22 ? "#d8301e" : CHROME[4]) : null) });
  }
  if (name === "muscle") s.box([0.95, 2.6], [-0.04, 0.04], [0.16, 0.25], { ramp: CHROME, fixed: true });
}

/** Lights, grille, plate and bumper. */
function nose(s, name, id, b, { F }, hood, paint, { accent }) {
  const W = b.wide;
  const mid = W / 2;
  const quad = (y0, y1, z0, z1, c, out = 0) => s.poly([F(y0, z0, out), F((y0 + y1) / 2, z0, out), F(y1, z0, out), F(y1, z1, out), F((y0 + y1) / 2, z1, out), F(y0, z1, out)], c);
  const across = (y0, y1, z, c) => s.line(Array.from({ length: 13 }, (_, i) => F(lerp(y0, y1, i / 12), z)), c, { onto: true });
  const lamp = (y0, y1, z0, z1, far) => {
    const dead = hood === 2;
    quad(y0 - 0.03, y1 + 0.03, z0 - 0.03, z1 + 0.03, INK);
    quad(y0, y1, z0, z1, dead ? HOLE : LAMP);
    if (dead) return;
    const amber = far ? [y1 - 0.09, y1] : [y0, y0 + 0.1];
    quad(...amber, z0, z1, AMBER);
    across(y0 + (far ? 0.02 : 0.13), y1 - (far ? 0.12 : 0.02), z0 + 0.02, GLASS[0]);
    if (hood === 1 && !far) s.line([F(y0 + 0.12, z1), F(y0 + 0.22, z0 + 0.05), F(y0 + 0.3, z1 - 0.02), F(y1, z0)], CHROME[4]);
  };
  const eye = (y, z, r) => {
    const disc = (k, c) => s.poly(ring((a) => F(y + Math.cos(a) * k, z + Math.sin(a) * k * 0.92, 0.01)), c);
    disc(r + 0.035, INK);
    disc(r, CHROME[1]);
    disc(r * 0.72, hood === 2 ? HOLE : "#fff6c0");
    if (hood === 1 && y < mid) s.line([F(y - r * 0.6, z + r * 0.5), F(y + r * 0.5, z - r * 0.6)], CHROME[4]);
  };
  const plate = (z) => {
    quad(mid - 0.23, mid + 0.23, z - 0.075, z + 0.075, INK, 0.01);
    quad(mid - 0.2, mid + 0.2, z - 0.05, z + 0.05, "#fff8ea", 0.02);
  };

  if (name === "hatch") {
    lamp(-0.02, 0.4, 0.53, 0.66, false);
    lamp(W - 0.42, W - 0.08, 0.53, 0.66, true);
    quad(0.47, W - 0.49, 0.54, 0.64, INK);
    across(0.52, W - 0.54, 0.59, CHROME[4]);
    quad(mid - 0.08, mid + 0.08, 0.555, 0.63, CHROME[1]);
    quad(0.36, W - 0.36, 0.25, 0.36, INK);
    for (const [y0, y1] of [[0.1, 0.28], [W - 0.3, W - 0.14]]) {
      quad(y0, y1, 0.26, 0.36, INK);
      quad(y0 + 0.04, y1 - 0.04, 0.285, 0.34, hood === 2 ? CHROME[5] : "#fff6c0");
    }
    plate(0.42);
    across(-0.3, W, 0.205, accent);
  }
  if (name === "sedan") {
    lamp(0, 0.4, 0.56, 0.7, false);
    lamp(W - 0.42, W - 0.06, 0.56, 0.7, true);
    quad(0.46, W - 0.48, 0.55, 0.71, INK);
    for (const z of [0.585, 0.63, 0.675]) across(0.5, W - 0.52, z, id === "taxi" ? CHROME[2] : CHROME[4]);
    quad(0.4, W - 0.4, 0.23, 0.31, INK);
    if (id === "taxi") {
      quad(-0.28, W, 0.37, 0.45, "#2a2632");
      across(-0.28, W, 0.45, "#5a5468");
    }
    plate(0.4);
    if (id === "police" && hood < 2) {
      // Push bar.
      for (const y of [0.5, W - 0.5]) quad(y - 0.035, y + 0.035, 0.26, 0.76, INK, 0.12);
      for (const z of [0.3, 0.54, 0.74]) quad(0.5, W - 0.5, z - 0.025, z + 0.025, z > 0.7 ? CHROME[4] : INK, 0.12);
    }
  }
  if (name === "lowrider") {
    quad(0.06, W - 0.06, 0.52, 0.71, INK);
    quad(0.62, W - 0.62, 0.54, 0.69, CHROME[2]);
    for (let y = 0.68; y < W - 0.62; y += 0.1) s.line([F(y, 0.55), F(y, 0.68)], CHROME[5]);
    for (const y of [0.2, 0.44, W - 0.44, W - 0.2]) eye(y, 0.615, 0.095);
    // Big chrome bumper.
    quad(-0.4, W, 0.29, 0.45, CHROME[2], 0.02);
    across(-0.4, W, 0.45, CHROME[0]);
    across(-0.4, W, 0.42, CHROME[0]);
    across(-0.4, W, 0.31, CHROME[4]);
    plate(0.37);
  }
  if (name === "muscle") {
    quad(0.05, W - 0.05, 0.53, 0.71, INK);
    across(0.44, W - 0.44, 0.585, CHROME[5]);
    across(0.44, W - 0.44, 0.65, CHROME[5]);
    eye(0.24, 0.62, 0.12);
    eye(W - 0.24, 0.62, 0.12);
    quad(-0.3, W, 0.4, 0.475, CHROME[2], 0.02);
    across(-0.3, W, 0.475, CHROME[0]);
    quad(0.34, W - 0.34, 0.23, 0.34, INK);
    for (const y of [0.18, W - 0.2]) quad(y - 0.07, y + 0.07, 0.28, 0.345, hood === 2 ? HOLE : AMBER);
  }
}

const FONT = {
  T: "111010010010010", A: "010101111101101", X: "101101010101101", I: "111010010010111", P: "110101110100100", O: "111101101101111",
  L: "100100100100111", C: "111100100100111", E: "111100110100111", 7: "111001010010010",
};
/** Tiny lettering that climbs or drops one pixel at a time to follow the bodywork. */
function letters(s, p, str, from, to, color) {
  const a = s.at(from);
  const z = s.at(to);
  const slope = (z[1] - a[1]) / (z[0] - a[0]);
  [...str].forEach((ch, i) => {
    const x = Math.round(a[0]) + i * 4;
    const y = Math.round(a[1] + slope * i * 4);
    [...FONT[ch]].forEach((on, n) => on === "1" && p.set(x + (n % 3), y + Math.floor(n / 3), color));
  });
}

function sideArt(s, p, id, b, { S }, door, roof) {
  const [d0, d1] = b.doors;
  if (CARS[id].decal === "racer" && door < 1) {
    const x = (d0 + d1) / 2;
    s.line([S(x - 0.09, 0.73), S(x + 0.09, 0.73), S(x + 0.09, 0.71), S(x - 0.02, 0.5)], INK).line([S(x - 0.09, 0.7), S(x + 0.06, 0.7), S(x - 0.05, 0.5)], INK);
  }
  if (id === "police" && door < 1) letters(s, p, "POLICE", S(d0 + 0.2, 0.68), S(d0 + 1, 0.68), "#1c4fb0");
  const [r0, r1, rz] = b.roof;
  const x = (r0 + r1) / 2 - 0.16;
  if (id === "taxi" && roof < 2) letters(s, p, "TAXI", [x, b.wide / 2 + 0.26, rz + 0.2], [x, b.wide / 2 - 0.2, rz + 0.2], "#17141f");
}

/** Soft-edged patch under the car, drawn by the game so it stays on the floor when the car hops. */
export function frontShadow(body) {
  const b = CAR_BODIES[body];
  const p = new Pix(CAR_W, CAR_H);
  const at = (x, y) => carPoint(b, [x, y, 0]);
  const patch = (e) => [at(-e, -e * 0.6), at(b.long + e, -e * 0.6), at(b.long + e, b.wide + e), at(-e, b.wide + e)];
  return p.poly(patch(0.16), [8, 6, 14, 70]).poly(patch(0.02), [8, 6, 14, 140]);
}

export { drawCar as drawFront };
