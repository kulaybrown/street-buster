// Tiny software rasteriser for pixel art. No anti-aliasing anywhere, on purpose.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { PNG } from "pngjs";

/** A PNG with a colour table: the same picture in a much smaller file. Returns null when there are more than 256 colours. */
function palettePng({ w, h, d }) {
  const table = new Map();
  const rows = Buffer.alloc((w + 1) * h); // every row starts with a 0: no filter
  for (let i = 0; i < w * h; i += 1) {
    const [r, g, b, a] = d.subarray(i * 4, i * 4 + 4);
    const color = a ? ((r << 24) | (g << 16) | (b << 8) | a) >>> 0 : 0; // see-through pixels are all alike
    if (!table.has(color)) table.set(color, table.size);
    if (table.size > 256) return null;
    rows[Math.floor(i / w) * (w + 1) + 1 + (i % w)] = table.get(color);
  }
  const colors = [...table.keys()];
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(zlib.crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w, 0);
  header.writeUInt32BE(h, 4);
  header.set([8, 3], 8); // 8 bits per pixel, colour table
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    chunk("PLTE", Buffer.from(colors.flatMap((c) => [c >>> 24, (c >>> 16) & 255, (c >>> 8) & 255]))),
    chunk("tRNS", Buffer.from(colors.map((c) => c & 255))),
    chunk("IDAT", zlib.deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

export function rgb(color) {
  if (Array.isArray(color)) return color.length === 4 ? color : [color[0], color[1], color[2], 255];
  const h = color.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
    h.length === 8 ? parseInt(h.slice(6, 8), 16) : 255,
  ];
}

export const mix = (a, b, t) => {
  const x = rgb(a);
  const y = rgb(b);
  return [0, 1, 2, 3].map((i) => Math.round(x[i] + (y[i] - x[i]) * t));
};
export const shade = (c, amount) => (amount < 0 ? mix(c, "#05040a", -amount) : mix(c, "#fff6e0", amount));

/** Deterministic RNG so re-running the generator never produces noisy diffs. */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (a, b) => a + next() * (b - a);
  next.int = (a, b) => Math.floor(next.range(a, b + 1));
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.chance = (p) => next() < p;
  return next;
}

export class Pix {
  constructor(w, h, data) {
    this.w = w;
    this.h = h;
    this.d = data || new Uint8ClampedArray(w * h * 4);
  }

  clone() {
    return new Pix(this.w, this.h, new Uint8ClampedArray(this.d));
  }

  in(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x, y) {
    if (!this.in(x, y)) return [0, 0, 0, 0];
    const i = (y * this.w + x) * 4;
    return [this.d[i], this.d[i + 1], this.d[i + 2], this.d[i + 3]];
  }

  alpha(x, y) {
    return this.in(x, y) ? this.d[(y * this.w + x) * 4 + 3] : 0;
  }

  set(x, y, color) {
    x = Math.round(x);
    y = Math.round(y);
    if (!this.in(x, y)) return this;
    const c = color ? rgb(color) : [0, 0, 0, 0];
    const i = (y * this.w + x) * 4;
    this.d[i] = c[0];
    this.d[i + 1] = c[1];
    this.d[i + 2] = c[2];
    this.d[i + 3] = c[3];
    return this;
  }

  /** Alpha-composite a colour over the existing pixel. */
  over(x, y, color, a = 1) {
    x = Math.round(x);
    y = Math.round(y);
    if (!this.in(x, y)) return this;
    const c = rgb(color);
    const sa = (c[3] / 255) * a;
    if (sa <= 0) return this;
    const i = (y * this.w + x) * 4;
    const da = this.d[i + 3] / 255;
    const oa = sa + da * (1 - sa);
    for (let k = 0; k < 3; k += 1) this.d[i + k] = (c[k] * sa + this.d[i + k] * da * (1 - sa)) / oa;
    this.d[i + 3] = oa * 255;
    return this;
  }

  /** Recolour only where something is already drawn. */
  tint(x, y, color, a = 1) {
    return this.alpha(x, y) ? this.over(x, y, color, a) : this;
  }

  rect(x, y, w, h, color) {
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) this.set(x + i, y + j, color);
    return this;
  }

  tintRect(x, y, w, h, color, a = 1) {
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) this.tint(x + i, y + j, color, a);
    return this;
  }

  overRect(x, y, w, h, color, a = 1) {
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) this.over(x + i, y + j, color, a);
    return this;
  }

  frame(x, y, w, h, color) {
    this.rect(x, y, w, 1, color).rect(x, y + h - 1, w, 1, color);
    return this.rect(x, y, 1, h, color).rect(x + w - 1, y, 1, h, color);
  }

  /** Raised panel: light on top/left, dark on bottom/right. */
  bevel(x, y, w, h, base, hi = shade(base, 0.25), lo = shade(base, -0.35)) {
    this.rect(x, y, w, h, base);
    this.rect(x, y, w, 1, hi).rect(x, y, 1, h, hi);
    return this.rect(x, y + h - 1, w, 1, lo).rect(x + w - 1, y, 1, h, lo);
  }

  line(x0, y0, x1, y1, color, thick = 1) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    const o = Math.floor(thick / 2);
    for (;;) {
      if (thick === 1) this.set(x0, y0, color);
      else this.rect(x0 - o, y0 - o, thick, thick, color);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
    return this;
  }

  /** Filled ellipse; `color` may be a function (nx, ny, x, y) => colour with nx/ny in -1..1. */
  ellipse(cx, cy, rx, ry, color) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y += 1) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x += 1) {
        const nx = (x - cx) / (rx + 0.35);
        const ny = (y - cy) / (ry + 0.35);
        if (nx * nx + ny * ny > 1) continue;
        const c = typeof color === "function" ? color(nx, ny, x, y) : color;
        if (c) this.over(x, y, c);
      }
    }
    return this;
  }

  poly(points, color) {
    const ys = points.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y += 1) {
      const xs = [];
      for (let i = 0; i < points.length; i += 1) {
        const [ax, ay] = points[i];
        const [bx, by] = points[(i + 1) % points.length];
        if (ay <= y + 0.5 !== by <= y + 0.5) xs.push(ax + ((y + 0.5 - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x += 1) {
          this.set(x, y, typeof color === "function" ? color(x, y) : color);
        }
      }
    }
    return this;
  }

  /** Vertical multi-stop gradient painted as `steps` clean bands. */
  gradientV(x, y, w, h, stops, steps = 10) {
    for (let i = 0; i < steps; i += 1) {
      const t = (i / Math.max(1, steps - 1)) * (stops.length - 1);
      const k = Math.min(stops.length - 2, Math.floor(t));
      const y0 = Math.round((i / steps) * h);
      this.rect(x, y + y0, w, Math.round(((i + 1) / steps) * h) - y0, mix(stops[k], stops[k + 1], t - k));
    }
    return this;
  }

  /** Light laid over whatever is there: clean rings, brightest in the middle. */
  glow(cx, cy, r, color, strength = 0.8, levels = 5) {
    for (let y = Math.floor(cy - r); y <= cy + r; y += 1) {
      for (let x = Math.floor(cx - r); x <= cx + r; x += 1) {
        const v = 1 - Math.hypot(x - cx, y - cy) / r;
        const k = v <= 0 ? 0 : Math.ceil(v * v * levels - 0.2) / levels;
        if (k > 0) this.over(x, y, color, k * strength);
      }
    }
    return this;
  }

  blit(src, x, y, { flip = false, alpha = 1 } = {}) {
    for (let j = 0; j < src.h; j += 1) {
      for (let i = 0; i < src.w; i += 1) {
        const c = src.get(flip ? src.w - 1 - i : i, j);
        if (c[3]) this.over(x + i, y + j, c, alpha);
      }
    }
    return this;
  }

  crop(x, y, w, h) {
    const out = new Pix(w, h);
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) out.set(i, j, this.get(x + i, y + j));
    return out;
  }

  flip() {
    return new Pix(this.w, this.h).blit(this, 0, 0, { flip: true });
  }

  map(fn) {
    const out = this.clone();
    for (let y = 0; y < this.h; y += 1) {
      for (let x = 0; x < this.w; x += 1) {
        const c = this.get(x, y);
        if (c[3]) out.set(x, y, fn(c, x, y) || c);
      }
    }
    return out;
  }

  /** Draw a 1px outline just outside the current silhouette. */
  outline(color = "#0b0910") {
    const src = this.clone();
    for (let y = 0; y < this.h; y += 1) {
      for (let x = 0; x < this.w; x += 1) {
        if (src.alpha(x, y) > 100) continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => src.alpha(x + a, y + b) > 100);
        if (near) this.set(x, y, color);
      }
    }
    return this;
  }

  /** Nearest-neighbour rotation around a pivot. */
  rotate(deg, px = this.w / 2, py = this.h / 2) {
    const a = (-deg * Math.PI) / 180;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const out = new Pix(this.w, this.h);
    for (let y = 0; y < this.h; y += 1) {
      for (let x = 0; x < this.w; x += 1) {
        const dx = x + 0.5 - px;
        const dy = y + 0.5 - py;
        const c = this.get(Math.floor(px + dx * cos - dy * sin), Math.floor(py + dx * sin + dy * cos));
        if (c[3]) out.set(x, y, c);
      }
    }
    return out;
  }

  scale(k) {
    const out = new Pix(this.w * k, this.h * k);
    for (let y = 0; y < out.h; y += 1) for (let x = 0; x < out.w; x += 1) out.set(x, y, this.get((x / k) | 0, (y / k) | 0));
    return out;
  }

  save(file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const png = new PNG({ width: this.w, height: this.h });
    png.data = Buffer.from(this.d.buffer, this.d.byteOffset, this.d.length);
    fs.writeFileSync(file, palettePng(this) || PNG.sync.write(png, { deflateLevel: 9 }));
    return this;
  }

  static load(file) {
    const p = PNG.sync.read(fs.readFileSync(file));
    return new Pix(p.width, p.height, new Uint8ClampedArray(p.data));
  }

  static strip(frames, cols = frames.length) {
    const { w, h } = frames[0];
    const out = new Pix(w * cols, h * Math.ceil(frames.length / cols));
    frames.forEach((f, i) => out.blit(f, (i % cols) * w, Math.floor(i / cols) * h));
    return out;
  }
}
