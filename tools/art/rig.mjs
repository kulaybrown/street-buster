// A jointed pixel-art puppet. Every limb is a rounded, light-shaded tube, so all fighters move the same way
// while their build, faces and clothes are their own. Flat tones and clean outlines, no dithering.
import { mix, Pix } from "./pix.mjs";
import { CELL_H, CELL_W } from "../../src/game/data/frames.js";

export const INK = "#0b0910";
const LIGHT = [-0.42, -0.62, 0.66];
const TONES = [0.93, 0.6, 0.18, -0.2];

/** Pose space: x to the right of the feet, y up from the floor. */
export const sx = (x) => CELL_W / 2 + x;
export const sy = (y) => CELL_H - 2 - y;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const mid = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Elbow or knee between a and b. side 1 bends clockwise, 0 lets it hang low and back. Also pulls b back if it is out of reach. */
function joint(a, b, l1, l2, side) {
  const d = sub(b, a);
  const len = Math.hypot(...d) || 0.01;
  const reach = Math.min(len, (l1 + l2) * 0.995);
  const u = [d[0] / len, d[1] / len];
  const along = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const at = (k) => [a[0] + u[0] * along + u[1] * out * k, a[1] + u[1] * along - u[0] * out * k];
  const [p, q] = [at(1), at(-1)];
  const low = p[1] + p[0] * 0.35 <= q[1] + q[0] * 0.35 ? p : q;
  return { mid: side ? at(side) : low, end: add(a, u, reach) };
}

/** Poses are written for a taller figure; this fits them to the fighters' lean build. */
const FIT = [0.93, 0.86];
const fit = (pose) => Object.fromEntries(Object.entries(pose).map(([k, v]) => [k, Array.isArray(v) ? [v[0] * FIT[0], v[1] * FIT[1]] : v]));

/** Find every joint of a build in a pose (see poses.mjs). */
export function skeleton(pose, size) {
  const q = fit(pose);
  const spine = sub(q.chest, q.hip);
  const len = Math.hypot(...spine);
  const up = [spine[0] / len, spine[1] / len];
  const fwd = [up[1], -up[0]];
  const at = (u, v) => add(add(q.hip, spine, u), fwd, v);
  const w = size.shoulder;
  const [ua, fa] = size.arms.map((v) => v * q.reach);
  const near = size.legs.map((v) => v * q.kick);
  const [th, sh] = size.legs;
  // Turning the body carries one shoulder forward and the other back.
  const lerp = (a, b, t) => a + (b - a) * t;
  const sN = at(0.94, w * (q.turn > 0 ? lerp(-0.75, 0.75, q.turn) : lerp(-0.75, -1.05, -q.turn)));
  const sF = at(0.94, w * (q.turn > 0 ? lerp(0.8, -0.6, q.turn) : lerp(0.8, 1.1, -q.turn)));
  const armN = joint(sN, q.hN, ua, fa, q.eN);
  const armF = joint(sF, q.hF, ua, fa, q.eF);
  const pN = add(q.hip, fwd, -1.3);
  const pF = add(q.hip, fwd, 1.5);
  const legN = joint(pN, add(q.fN, [0, 2.2]), near[0], near[1], -1);
  const legF = joint(pF, add(q.fF, [0, 2.2]), th, sh, -1);
  const toe = (deg = 0) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  // Bent knees never sink into the floor.
  for (const l of [legN, legF]) l.mid[1] = Math.max(l.mid[1], 2.8);
  return {
    q, at, up, fwd, hip: q.hip, chest: q.chest, head: q.head, tilt: q.tilt,
    N: { shoulder: sN, elbow: armN.mid, hand: armN.end, pelvis: pN, knee: legN.mid, ankle: legN.end, toe: toe(q.tN) },
    F: { shoulder: sF, elbow: armF.mid, hand: armF.end, pelvis: pF, knee: legF.mid, ankle: legF.end, toe: toe(q.tF) },
  };
}

/** Darken a five-tone ramp by a step and a half, for the limbs on the far side. */
export const far = (r) => [r[2], mix(r[2], r[3], 0.45), r[3], mix(r[3], r[4], 0.6), r[4]];

export class Rig {
  constructor() {
    this.p = new Pix(CELL_W, CELL_H);
    this.glows = [];
  }

  /**
   * Draw joined tubes as one shape. Each tube: { a, b, ra, rb, bulge, flat, ramp, look }. flat cuts the b end off square.
   * look(t, side) can swap the ramp along the tube: t runs from a to b, side from -1 to 1 across it.
   */
  tubes(list) {
    const { p } = this;
    const { w, h } = p;
    const tone = new Int8Array(w * h).fill(-1);
    const ramps = new Array(w * h);
    const rim = [];
    const shapes = list.map((s) => ({ ...s, a: [sx(s.a[0]), sy(s.a[1])], b: [sx(s.b[0]), sy(s.b[1])] }));
    const reach = (axis, dir) => Math.max(...shapes.flatMap((s) => [s.a, s.b].map((q) => q[axis] * dir + Math.max(s.ra, s.rb) + (s.bulge || 0) + 2)));
    const [x0, x1, y0, y1] = [Math.max(0, Math.floor(-reach(0, -1))), Math.min(w - 1, Math.ceil(reach(0, 1))), Math.max(0, Math.floor(-reach(1, -1))), Math.min(h - 1, Math.ceil(reach(1, 1)))];
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        let best = null;
        for (const s of shapes) {
          const d = sub(s.b, s.a);
          const l2 = d[0] * d[0] + d[1] * d[1] || 1e-6;
          const px = x + 0.5 - s.a[0];
          const py = y + 0.5 - s.a[1];
          const t = Math.max(0, Math.min(1, (px * d[0] + py * d[1]) / l2));
          const ox = px - d[0] * t;
          const oy = py - d[1] * t;
          const r = s.ra + (s.rb - s.ra) * t + (s.bulge || 0) * Math.sin(Math.PI * t);
          const dist = Math.hypot(ox, oy);
          const over = s.flat ? ((px - d[0]) * d[0] + (py - d[1]) * d[1]) / Math.sqrt(l2) : 0;
          const gap = over > 0.5 ? 0.5 - over : r - dist;
          if (!best || gap > best.gap) best = { gap, s, t, ox, oy, r, side: ((px * d[1] - py * d[0]) / Math.sqrt(l2)) / r };
        }
        const o = y * w + x;
        if (best.gap < 0) {
          if (best.gap > -1.05 && p.alpha(x, y)) rim.push(o);
          continue;
        }
        const nx = best.ox / best.r;
        const ny = best.oy / best.r;
        const light = nx * LIGHT[0] + ny * LIGHT[1] + Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) * LIGHT[2];
        const k = TONES.findIndex((v) => light >= v);
        tone[o] = k < 0 ? 4 : k;
        ramps[o] = best.s.look?.(best.t, best.side) || best.s.ramp;
      }
    }
    // Tidy lonely pixels so tones form clean patches, and trim one-pixel nubs off round ends.
    const was = tone.slice();
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const o = y * w + x;
        if (was[o] < 0) continue;
        const near = [o - 1, o + 1, o - w, o + w].map((i) => was[i]).filter((v) => v >= 0);
        if (near.length === 1) tone[o] = -1;
        else if (near.length > 2 && !near.includes(was[o])) tone[o] = near.sort()[near.length >> 1];
      }
    }
    for (const o of rim) p.set(o % w, Math.floor(o / w), INK);
    for (let o = 0; o < w * h; o += 1) if (tone[o] >= 0) p.set(o % w, Math.floor(o / w), ramps[o][tone[o]]);
    return this;
  }

  dot(at, color) {
    this.p.set(Math.floor(sx(at[0])), Math.floor(sy(at[1])), color);
    return this;
  }

  line(a, b, color, thick = 1) {
    this.p.line(Math.floor(sx(a[0])), Math.floor(sy(a[1])), Math.floor(sx(b[0])), Math.floor(sy(b[1])), color, thick);
    return this;
  }

  /** Paint a line only where the body already is. */
  mark(a, b, color) {
    const [ax, ay, bx, by] = [Math.floor(sx(a[0])), Math.floor(sy(a[1])), Math.floor(sx(b[0])), Math.floor(sy(b[1]))];
    const n = Math.max(1, Math.abs(bx - ax), Math.abs(by - ay));
    for (let k = 0; k <= n; k += 1) {
      const x = Math.round(ax + ((bx - ax) * k) / n);
      const y = Math.round(ay + ((by - ay) * k) / n);
      if (this.p.alpha(x, y)) this.p.set(x, y, color);
    }
    return this;
  }

  /** Fire and light: drawn last and without an outline. */
  glow(art, x, y, deg = 0) {
    const layer = new Pix(CELL_W, CELL_H).blit(art, x, y);
    this.glows.push(deg ? layer.rotate(deg, x + art.w / 2, y + art.h) : layer);
    return this;
  }

  /** The finished drawing with its dark outline. */
  finish() {
    return this.glows.reduce((p, g) => p.blit(g, 0, 0), this.p.outline(INK));
  }

  /** Lay a small picture on top with a dark edge wherever it crosses the body. */
  lay(art, x, y, deg = 0) {
    let layer = new Pix(CELL_W, CELL_H).blit(art, x, y);
    if (deg) layer = layer.rotate(deg, x + art.w / 2, y + art.h * 0.7);
    const { p } = this;
    for (let j = 0; j < CELL_H; j += 1) {
      for (let i = 0; i < CELL_W; i += 1) {
        if (layer.alpha(i, j) || !p.alpha(i, j)) continue;
        if (layer.alpha(i + 1, j) || layer.alpha(i - 1, j) || layer.alpha(i, j + 1) || layer.alpha(i, j - 1)) p.set(i, j, INK);
      }
    }
    p.blit(layer, 0, 0);
    return this;
  }
}

/** ASCII picture to pixels. '.' is empty. */
export function picture(rows, colors) {
  const p = new Pix(Math.max(...rows.map((r) => r.length)), rows.length);
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === "." || c === " ") return;
    if (!colors[c]) throw new Error(`no colour for "${c}"`);
    p.set(x, y, colors[c]);
  }));
  return p;
}
export { add, mid, sub };
