import { chance, clamp, makeCanvas, pick, rand, randInt, TAU } from "./util";

/**
 * A sprite that can actually be damaged. Hits dent, crack and chip real pixels, and breaking it
 * splits whatever is left into chunks. This is why no target needs hand-drawn damage frames.
 */
export class PixelBody {
  constructor(source, sx = 0, sy = 0, w = source.width, h = source.height) {
    const { canvas, ctx } = makeCanvas(w, h, true);
    this.canvas = canvas;
    this.ctx = ctx;
    this.w = w;
    this.h = h;
    ctx.drawImage(source, sx, sy, w, h, 0, 0, w, h);
  }

  /** Punish the sprite around a local point. Returns colours of the pixels knocked off. */
  damage(cx, cy, power = 1, { dir = 0, scorch = false, chips = true } = {}) {
    const { w, h, ctx } = this;
    power *= this.resist ?? 1; // tougher targets chip away more slowly
    cx = clamp(Math.round(cx), 2, w - 3);
    cy = clamp(Math.round(cy), 2, h - 3);
    const image = ctx.getImageData(0, 0, w, h);
    const d = image.data;
    const src = new Uint8ClampedArray(d);
    const at = (x, y) => (y * w + x) * 4;
    const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[at(x, y) + 3] > 160;

    // Slide to the nearest solid pixel so hits on the edge still leave a mark.
    if (!solid(cx, cy)) {
      let best = null;
      let bestD = 400;
      for (let y = Math.max(0, cy - 16); y < Math.min(h, cy + 16); y += 1) {
        for (let x = Math.max(0, cx - 16); x < Math.min(w, cx + 16); x += 1) {
          const dist = (x - cx) ** 2 + (y - cy) ** 2;
          if (dist < bestD && solid(x, y)) {
            bestD = dist;
            best = [x, y];
          }
        }
      }
      if (!best) return [];
      [cx, cy] = best;
    }

    // Dent: pull pixels toward the centre and shade the rim.
    const radius = 3 + power * 2.2;
    const r = Math.ceil(radius);
    for (let y = -r; y <= r; y += 1) {
      for (let x = -r; x <= r; x += 1) {
        const px = cx + x;
        const py = cy + y;
        const dist = Math.hypot(x, y) / radius;
        if (dist > 1 || !solid(px, py)) continue;
        const pull = 1 - dist;
        const ox = clamp(px + Math.round(x * pull * 0.6 - dir * pull * 1.5), 0, w - 1);
        const oy = clamp(py + Math.round(y * pull * 0.6), 0, h - 1);
        const s = at(ox, oy);
        const o = at(px, py);
        const light = x + y > radius * 0.55 ? 1.16 : 1 - pull * (scorch ? 0.72 : 0.36);
        const k = src[s + 3] > 160 ? s : o;
        d[o] = src[k] * light;
        d[o + 1] = src[k + 1] * light * (scorch ? 0.9 : 1);
        d[o + 2] = src[k + 2] * light * (scorch ? 0.85 : 1);
      }
    }

    // Cracks.
    const cracks = Math.round(1 + power * 1.4);
    for (let i = 0; i < cracks; i += 1) {
      let x = cx;
      let y = cy;
      let a = rand(TAU);
      const len = rand(5, 9) + power * 5;
      for (let k = 0; k < len; k += 1) {
        a += rand(-0.6, 0.6);
        x += Math.cos(a);
        y += Math.sin(a);
        const px = Math.round(x);
        const py = Math.round(y);
        if (!solid(px, py)) break;
        const o = at(px, py);
        d[o] *= 0.25;
        d[o + 1] *= 0.22;
        d[o + 2] *= 0.3;
        if (solid(px + 1, py + 1) && chance(0.6)) {
          const l = at(px + 1, py + 1);
          d[l] = Math.min(255, d[l] * 1.25 + 14);
          d[l + 1] = Math.min(255, d[l + 1] * 1.25 + 14);
          d[l + 2] = Math.min(255, d[l + 2] * 1.25 + 14);
        }
      }
    }

    // Chips: whole clusters of pixels come off.
    const colors = [];
    if (chips) {
      const n = Math.round(power * 2.2);
      for (let i = 0; i < n; i += 1) {
        const a = rand(TAU);
        const q = Math.sqrt(Math.random()) * radius * 1.35;
        const bx = Math.round(cx + Math.cos(a) * q);
        const by = Math.round(cy + Math.sin(a) * q);
        const size = randInt(1, power > 1.6 ? 3 : 2);
        for (let y = 0; y < size; y += 1) {
          for (let x = 0; x < size; x += 1) {
            if (!solid(bx + x, by + y) || (size > 1 && chance(0.2))) continue;
            const o = at(bx + x, by + y);
            colors.push(`rgb(${src[o]},${src[o + 1]},${src[o + 2]})`);
            // Shallow damage exposes a dark interior, deep damage goes right through.
            if (power > 1.8 && chance(0.6)) d[o + 3] = 0;
            else {
              d[o] = 20;
              d[o + 1] = 15;
              d[o + 2] = 24;
            }
          }
        }
      }
    }
    ctx.putImageData(image, 0, 0);
    return colors;
  }

  /** Tear a ragged region out completely (a door, a bumper...). */
  carve(cx, cy, rx, ry) {
    const { ctx } = this;
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    for (let y = -ry; y <= ry; y += 1) {
      const k = Math.sqrt(1 - (y / (ry + 0.5)) ** 2) * rx;
      const x0 = Math.round(cx - k + rand(-2, 2));
      const x1 = Math.round(cx + k + rand(-2, 2));
      ctx.fillRect(x0, Math.round(cy + y), Math.max(0, x1 - x0), 1);
    }
    ctx.restore();
  }

  /** Darken / char the whole thing. */
  burn(amount = 0.4) {
    const { ctx } = this;
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = `rgba(16,10,14,${amount})`;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.restore();
  }

  /** Split the remaining pixels into Voronoi chunks, each with its own small canvas. */
  shatter(count = 10, region = null) {
    const { w, h, ctx } = this;
    const image = ctx.getImageData(0, 0, w, h).data;
    const rg = region || { x: 0, y: 0, w, h };
    const cols = Math.max(1, Math.round(Math.sqrt((count * rg.w) / rg.h)));
    const rows = Math.max(1, Math.round(count / cols));
    const seeds = [];
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        seeds.push({
          x: rg.x + ((i + rand(0.15, 0.85)) / cols) * rg.w,
          y: rg.y + ((j + rand(0.15, 0.85)) / rows) * rg.h,
          x0: w, y0: h, x1: 0, y1: 0, cells: [],
        });
      }
    }
    for (let y = Math.max(0, rg.y); y < Math.min(h, rg.y + rg.h); y += 1) {
      for (let x = Math.max(0, rg.x); x < Math.min(w, rg.x + rg.w); x += 1) {
        const o = (y * w + x) * 4;
        if (image[o + 3] < 150) continue;
        let best = null;
        let bestD = Infinity;
        for (const s of seeds) {
          const dist = Math.abs(x - s.x) + Math.abs(y - s.y) * 1.2;
          if (dist < bestD) {
            bestD = dist;
            best = s;
          }
        }
        best.cells.push(x, y, o);
        best.x0 = Math.min(best.x0, x);
        best.x1 = Math.max(best.x1, x);
        best.y0 = Math.min(best.y0, y);
        best.y1 = Math.max(best.y1, y);
      }
    }
    return seeds.filter((s) => s.cells.length > 9).map((s) => {
      const cw = s.x1 - s.x0 + 1;
      const ch = s.y1 - s.y0 + 1;
      const piece = makeCanvas(cw, ch);
      const out = piece.ctx.createImageData(cw, ch);
      for (let i = 0; i < s.cells.length; i += 3) {
        const o = s.cells[i + 2];
        const t = ((s.cells[i + 1] - s.y0) * cw + (s.cells[i] - s.x0)) * 4;
        out.data[t] = image[o];
        out.data[t + 1] = image[o + 1];
        out.data[t + 2] = image[o + 2];
        out.data[t + 3] = 255;
      }
      piece.ctx.putImageData(out, 0, 0);
      return { canvas: piece.canvas, x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2, w: cw, h: ch };
    });
  }

  /** A few representative colours for dust and pixel debris. */
  palette(n = 6) {
    if (this.colors) return this.colors;
    const image = this.ctx.getImageData(0, 0, this.w, this.h).data;
    const list = [];
    for (let tries = 0; tries < 200 && list.length < n; tries += 1) {
      const o = randInt(0, this.w * this.h - 1) * 4;
      if (image[o + 3] > 200 && image[o] + image[o + 1] + image[o + 2] > 90) list.push(`rgb(${image[o]},${image[o + 1]},${image[o + 2]})`);
    }
    this.colors = list.length ? list : ["#8a8a94"];
    return this.colors;
  }

  color() {
    return pick(this.palette());
  }
}

const flashBuf = { canvas: null, ctx: null };

/** Draw a canvas with a white (or coloured) overlay clipped to its own pixels. */
export function drawFlashed(ctx, source, x, y, color, alpha) {
  if (!flashBuf.canvas) Object.assign(flashBuf, makeCanvas(160, 120));
  const { canvas, ctx: f } = flashBuf;
  if (canvas.width < source.width || canvas.height < source.height) {
    canvas.width = Math.max(canvas.width, source.width);
    canvas.height = Math.max(canvas.height, source.height);
  }
  f.globalCompositeOperation = "source-over";
  f.clearRect(0, 0, canvas.width, canvas.height);
  f.drawImage(source, 0, 0);
  f.globalCompositeOperation = "source-atop";
  f.globalAlpha = alpha;
  f.fillStyle = color;
  f.fillRect(0, 0, source.width, source.height);
  f.globalAlpha = 1;
  ctx.drawImage(canvas, 0, 0, source.width, source.height, x, y, source.width, source.height);
}
