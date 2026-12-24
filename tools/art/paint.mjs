// Brushes shared by the stage scenes: lettering, buildings, fences and floors.
// Everything is drawn in flat areas of colour, with no dithering and no random specks.
import { mix, rng, shade } from "./pix.mjs";

/** Stage scenes are 480x260. The fighter's feet sit on row 234, the floor begins near row 198. */
export const W = 480;
export const H = 260;
export const FLOOR = 198;

const FONT = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111", G: "011100101101011",
  H: "101101111101101", I: "111010010010111", K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "110101101101101",
  O: "010101101101010", P: "110101110100100", R: "110101110101101", S: "011100010001110", T: "111010010010010", U: "101101101101111",
  V: "101101101101010", X: "101101010101101", Y: "101101010010010", Z: "111001010100111", F: "111100110100100", W: "101101111111101",
  2: "110001010100111", 4: "101101111001001", " ": "000000000000000", 7: "111001010010010", J: "001001001101010", Q: "010101101011001",
};
export function text(p, str, x, y, color, s = 1) {
  [...str].forEach((ch, n) => {
    const g = FONT[ch] || FONT[" "];
    for (let k = 0; k < 15; k += 1) if (g[k] === "1") p.rect(x + n * 4 * s + (k % 3) * s, y + Math.floor(k / 3) * s, s, s, color);
  });
}
export const textWidth = (str, s = 1) => str.length * 4 * s - s;

export function skyline(p, base, seed, color, lit, [minH, maxH], [minW, maxW], density = 0.3) {
  const r = rng(seed);
  let x = -4;
  while (x < p.w) {
    const w = r.int(minW, maxW);
    const h = r.int(minH, maxH);
    const c = mix(color, "#000000", r.range(0, 0.18));
    p.rect(x, base - h, w, h, c).rect(x, base - h, 1, h, shade(c, 0.08));
    if (r.chance(0.3)) p.rect(x + (w >> 1), base - h - r.int(5, 14), 1, 14, c);
    if (r.chance(0.3)) p.rect(x + 3, base - h - 4, Math.max(3, w >> 1), 4, c);
    for (let yy = base - h + 4; yy < base - 4; yy += 4) {
      for (let xx = x + 2; xx < x + w - 2; xx += 3) if (r.chance(density)) p.rect(xx, yy, 1, 2, r.pick(lit));
    }
    x += w + r.int(-1, 3);
  }
}

export function brickWall(p, x, y, w, h, base, seed) {
  const r = rng(seed);
  for (let j = 0; j < h; j += 4) {
    const off = (j / 4) % 2 ? 4 : 0;
    for (let i = -off; i < w; i += 8) {
      const c = r.chance(0.12) ? shade(base, r.range(-0.22, 0.14)) : shade(base, r.range(-0.07, 0.04));
      for (let jj = 0; jj < 4; jj += 1) {
        for (let ii = 0; ii < 8; ii += 1) {
          const px = i + ii;
          if (px < 0 || px >= w || j + jj >= h) continue;
          p.set(x + px, y + j + jj, jj === 3 || ii === 7 ? shade(base, -0.38) : jj === 0 ? shade(c, 0.07) : c);
        }
      }
    }
  }
}

export function windowPane(p, x, y, w, h, lit, frame = "#17131f") {
  p.rect(x - 1, y - 1, w + 2, h + 2, frame).rect(x - 2, y + h + 1, w + 4, 2, shade(frame, 0.22));
  if (lit) p.gradientV(x, y, w, h, [shade(lit, 0.35), lit], 3);
  else p.rect(x, y, w, h, "#141a2c").line(x + 1, y + h - 3, x + w - 3, y + 1, "#26304a");
  p.rect(x + (w >> 1), y, 1, h, frame).rect(x, y + (h >> 1), w, 1, frame);
}

/** Someone sitting in a lit window, seen as a dark shape. */
export function patron(p, x, base, tall, color = "#1a1030") {
  p.rect(x - 1, base - tall, 4, 4, color).rect(x - 2, base - tall + 1, 6, 2, color).rect(x - 3, base - tall + 6, 8, tall - 6, color).rect(x - 2, base - tall + 5, 6, 1, color);
}

/** Wire fence. Leaves the gaps alone, so whatever is behind keeps showing. */
export function chainLink(p, x0, y0, x1, y1, color, gap = 8) {
  for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) if ((x + y) % gap === 0 || (x - y + gap * 100) % gap === 0) p.set(x, y, color);
}

/** Joints between floor slabs, running towards a vanishing point behind the back wall. */
export function slabs(p, rows, gap, line, light, { cx = p.w / 2, top = FLOOR, spread = 2.1, bottom = p.h } = {}) {
  for (const y of rows) p.rect(0, y, p.w, 1, line).rect(0, y + 1, p.w, 1, light);
  for (let x = cx % gap; x < p.w; x += gap) p.line(x, top + 1, cx + (x - cx) * spread, bottom, line);
}

/** A few round stones, evenly scattered and bigger towards the front. */
export function stones(p, seed, n, y0, y1, colors) {
  const r = rng(seed);
  for (let i = 0; i < n; i += 1) {
    const u = (i * 0.618) % 1;
    const y = Math.round(y0 + u * (y1 - y0));
    const x = Math.round(((i + r.range(0.2, 0.8)) / n) * p.w);
    const w = Math.round(3 + u * 4);
    const c = r.pick(colors);
    p.rect(x, y, w, 1, shade(c, 0.3)).rect(x - 1, y + 1, w + 2, Math.max(1, w >> 1), c).rect(x, y + 1 + Math.max(1, w >> 1), w, 1, shade(c, -0.45));
  }
}

export function crack(p, x, y, steps, color, seed) {
  const r = rng(seed);
  for (let i = 0; i < steps; i += 1) {
    const dx = r.int(3, 7);
    const dy = r.pick([0, 1, -1, 1]);
    p.line(x, y, x + dx, y + dy, color);
    if (i % 2) p.line(x + dx, y + dy, x + dx + 2, y + dy + 2, color);
    x += dx;
    y += dy;
  }
}

/** Darkens the top of the scene in steps, where the score and health bars sit. */
export function shadeTop(p, color = "#05030a", strength = 0.5) {
  for (let y = 0; y < 70; y += 1) {
    const k = (Math.ceil((1 - y / 70) * 5) / 5) * strength;
    for (let x = 0; x < p.w; x += 1) p.tint(x, y, color, k * 0.55);
  }
}
