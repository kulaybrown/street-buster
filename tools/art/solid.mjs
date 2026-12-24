// A very small 3D renderer for pixel art: point sampled, flat colour steps, no anti-aliasing and no dithering.
// Surfaces are drawn into a depth buffer first, then `resolve` turns light into a few clean colour bands.
import { Pix } from "./pix.mjs";

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Light level -> step on a six-colour ramp (0 = brightest). */
const STEPS = [0.985, 0.7, 0.4, 0.08, -0.25];

export class Solid {
  /** project(point) -> [screenX, screenY, depth]; warp(point) bends the model before it is drawn. */
  constructor(w, h, { project, warp = (p) => p, light, eye }) {
    Object.assign(this, { w, h, project, warp, light: unit(light), eye: unit(eye), mats: [] });
    this.depth = new Float32Array(w * h).fill(Infinity);
    this.mat = new Int16Array(w * h).fill(-1);
    this.info = new Array(w * h);
  }

  at(point) {
    return this.project(this.warp(point));
  }

  /** Visit every pixel of a projected triangle with its depth and corner weights. */
  tri(a, b, c, visit) {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-9) return;
    const x1 = Math.min(this.w - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const y1 = Math.min(this.h - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= y1; y += 1) {
      for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= x1; x += 1) {
        const px = x + 0.5;
        const py = y + 0.5;
        const wb = ((px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1])) / area;
        const wc = ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1])) / area;
        const wa = 1 - wb - wc;
        if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) continue;
        visit(x, y, wa * a[2] + wb * b[2] + wc * c[2], wa, wb, wc);
      }
    }
  }

  /**
   * Draw a curved sheet. shape(u, v) -> point, with u and v from 0 to 1.
   * skin(q) may return a colour, another ramp, or nothing to use `ramp`; cut(q) true leaves a hole.
   */
  surface(shape, nu, nv, { ramp, skin, cut, fixed = false }) {
    const id = this.mats.push({ ramp, skin }) - 1;
    const bend = fixed ? (p) => p : this.warp;
    const grid = [];
    for (let i = 0; i <= nu; i += 1) {
      for (let j = 0; j <= nv; j += 1) {
        const u = i / nu;
        const v = j / nv;
        const rest = shape(u, v);
        const e = 0.004;
        const du = sub(bend(shape(Math.min(1, u + e), v)), bend(shape(Math.max(0, u - e), v)));
        const dv = sub(bend(shape(u, Math.min(1, v + e))), bend(shape(u, Math.max(0, v - e))));
        let n = unit(cross(du, dv));
        if (dot(n, this.eye) < 0) n = n.map((k) => -k);
        grid.push({ s: this.project(bend(rest)), q: [...rest, u, v, dot(n, this.light)] });
      }
    }
    const put = (a, b, c) => this.tri(a.s, b.s, c.s, (x, y, d, wa, wb, wc) => {
      const o = y * this.w + x;
      if (d >= this.depth[o]) return;
      const k = a.q.map((value, i) => value * wa + b.q[i] * wb + c.q[i] * wc);
      const q = { x: k[0], y: k[1], z: k[2], u: k[3], v: k[4], light: k[5], sx: x, sy: y };
      if (cut?.(q)) return;
      this.depth[o] = d;
      this.mat[o] = id;
      this.info[o] = q;
    });
    for (let i = 0; i < nu; i += 1) {
      for (let j = 0; j < nv; j += 1) {
        const k = i * (nv + 1) + j;
        put(grid[k], grid[k + 1], grid[k + nv + 2]);
        put(grid[k], grid[k + nv + 2], grid[k + nv + 1]);
      }
    }
    return id;
  }

  /** The three faces of a box that the camera can see. */
  box([x0, x1], [y0, y1], [z0, z1], look) {
    this.surface((u, v) => [x0, y0 + (y1 - y0) * u, z0 + (z1 - z0) * v], 4, 2, look);
    this.surface((u, v) => [x0 + (x1 - x0) * u, y0, z0 + (z1 - z0) * v], 4, 2, look);
    this.surface((u, v) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, z1], 4, 4, look);
  }

  /** Turn the depth buffer into colours. Lonely pixels take the shade of their neighbours, so bands stay clean. */
  resolve() {
    const { w, h } = this;
    const p = new Pix(w, h);
    const step = new Int8Array(w * h).fill(-1);
    const ramps = new Array(w * h);
    for (let o = 0; o < w * h; o += 1) {
      if (this.mat[o] < 0) continue;
      const { ramp, skin } = this.mats[this.mat[o]];
      const look = skin?.(this.info[o]) ?? ramp;
      if (typeof look === "string") {
        p.set(o % w, Math.floor(o / w), look);
        continue;
      }
      ramps[o] = look;
      const k = STEPS.findIndex((limit) => this.info[o].light >= limit);
      step[o] = k < 0 ? 5 : k;
    }
    for (let round = 0; round < 3; round += 1) {
      const was = step.slice();
      for (let y = 1; y < h - 1; y += 1) {
        for (let x = 1; x < w - 1; x += 1) {
          const o = y * w + x;
          if (was[o] < 0) continue;
          const count = [0, 0, 0, 0, 0, 0];
          for (const d of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) if (was[o + d] >= 0 && this.mat[o + d] === this.mat[o]) count[was[o + d]] += 1;
          const best = count.indexOf(Math.max(...count));
          if (count[was[o]] <= 2 && count[best] >= 4) step[o] = best;
        }
      }
    }
    for (let o = 0; o < w * h; o += 1) if (step[o] >= 0) p.set(o % w, Math.floor(o / w), ramps[o][step[o]]);
    this.p = p;
    return p;
  }

  /** Fill a flat shape on top of the finished picture, hidden by anything in front of it. */
  poly(points, color, bias = 0.09) {
    const s = points.map((q) => this.at(q));
    const mid = [0, 1, 2].map((i) => s.reduce((t, q) => t + q[i], 0) / s.length);
    s.forEach((a, i) => this.tri(mid, a, s[(i + 1) % s.length], (x, y, d) => {
      if (d <= this.depth[y * this.w + x] + bias) this.p.set(x, y, typeof color === "function" ? color(x, y) : color);
    }));
    return this;
  }

  /** One-pixel line through 3D points, hidden the same way. */
  line(points, color, { close = false, bias = 0.09, onto = false } = {}) {
    const s = points.map((q) => this.at(q));
    if (close) s.push(s[0]);
    for (let i = 0; i + 1 < s.length; i += 1) {
      const [a, b] = [s[i], s[i + 1]];
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))));
      for (let k = 0; k <= n; k += 1) {
        const x = Math.floor(a[0] + ((b[0] - a[0]) * k) / n);
        const y = Math.floor(a[1] + ((b[1] - a[1]) * k) / n);
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue;
        if (onto && !this.p.alpha(x, y)) continue;
        if (a[2] + ((b[2] - a[2]) * k) / n <= this.depth[y * this.w + x] + bias) this.p.set(x, y, color);
      }
    }
    return this;
  }
}
