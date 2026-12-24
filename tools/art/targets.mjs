// Everything that can be smashed, drawn in one style: dark outline, flat tones, light from the top left.
import path from "node:path";
import { Pix, mix, shade, rng } from "./pix.mjs";

const OUT = "#0b0910";
const pad = (p, n = 1) => new Pix(p.w + n * 2, p.h + n * 2).blit(p, n, n);
const outlined = (p) => pad(p).outline(OUT);

/** The big one: a crate seen from the corner, lid and two sides. */
function bigCrate() {
  const wood = ["#3e1d14", "#64331f", "#8a4c2a", "#b06a38", "#d2904e", "#f2bc78"];
  const p = new Pix(58, 59);
  /** One side of the box: u runs left to right, v top to bottom, tone darkens the whole side. */
  const side = (x0, x1, top, bottom, planks, tone, brace) => {
    const w = x1 - x0;
    for (let x = x0; x <= x1; x += 1) {
      const u = x - x0;
      const [ya, yb] = [top(x), bottom(x)].map(Math.round);
      const h = yb - ya;
      for (let y = ya; y <= yb; y += 1) {
        const v = y - ya;
        const [edgeX, edgeY] = [Math.min(u, w - u), Math.min(v, h - v)];
        let c;
        if (edgeX < 4 || edgeY < 5) {
          c = 3;
          if (v === 0 || (u === 0 && x0 > 0)) c = 5;
          else if (v === 1 || (edgeX < 4 && u === 1)) c = 4;
          else if (v === h || u === w) c = 1;
          if (edgeX >= 4 && v === 4) c = 1;
          if (edgeX >= 4 && v === h - 4) c = 4;
          if (edgeX === 3 && edgeY > 4) c = 1;
          if (edgeX === 1 && (v === 2 || v === h - 2)) c = 0;
        } else {
          const n = ((u - 4) / (w - 7)) * planks;
          const size = (w - 7) / planks;
          const at = Math.floor((n % 1) * size);
          c = at === 0 ? 0 : at === 1 ? 3 : Math.floor(n) % 2 ? 1 : 2;
          if (v < 7) c = Math.max(0, c - 1);
        }
        if (brace && edgeX >= 4 && edgeY >= 5) {
          const d = v - (h - 5) + ((u - 4) / (w - 8)) * (h - 10);
          if (d > -5 && d <= 3) c = d <= -4 ? 5 : d > 2 ? 0 : 3;
        }
        p.set(x, y, wood[Math.max(0, c - tone)]);
      }
    }
  };
  // Lid: inside a frame, boards run towards the back corner.
  const [L, F, B] = [[0, 9], [24, 19], [33, 0]];
  const [ax, ay, bx, by] = [F[0] - L[0], F[1] - L[1], B[0] - L[0], B[1] - L[1]];
  const det = ax * by - ay * bx;
  for (let y = 0; y < 21; y += 1) {
    for (let x = 0; x < 58; x += 1) {
      const s = ((x - L[0]) * by - (y - L[1]) * bx) / det;
      const t = (ax * (y - L[1]) - ay * (x - L[0])) / det;
      if (s < -0.01 || t < -0.01 || s > 1.02 || t > 1.02) continue;
      const rim = Math.min(s, 1 - s) < 0.15 || Math.min(t, 1 - t) < 0.11;
      const seam = ((s - 0.15) / 0.7) * 4;
      p.set(x, y, rim ? wood[5] : t > 0.8 || s < 0.2 ? wood[2] : seam % 1 < 0.16 ? wood[2] : wood[Math.floor(seam) % 2 ? 3 : 4]);
    }
  }
  side(0, 23, (x) => 9 + x * 0.42, (x) => 47.5 + x * 0.42, 4, 1, false);
  side(24, 57, (x) => 19 - (x - 24) * 0.28, (x) => 57.5 - (x - 24) * 0.28, 5, 0, true);
  return outlined(p);
}

/* ---------- crates ---------- */

function crate(kind) {
  const pal = {
    wood: ["#8a5a34", "#6d4327", "#b27a48", "#4a2b1a"],
    steel: ["#6f7f92", "#526173", "#a9bccb", "#313b49"],
    tnt: ["#c23a2b", "#96261f", "#f0705a", "#571412"],
    gold: ["#e2a92c", "#b77d18", "#ffe27a", "#7b4c0d"],
  }[kind];
  const [base, dark, light, deep] = pal;
  const p = new Pix(28, 28);
  const r = rng(kind.length * 77);
  p.rect(0, 0, 28, 28, dark);
  // Planks.
  for (let i = 0; i < 4; i += 1) {
    const y = 4 + i * 5;
    p.rect(3, y, 22, 4, i % 2 ? base : mix(base, dark, 0.35));
    p.rect(3, y, 22, 1, mix(base, light, 0.35));
    p.rect(3, y + 4, 22, 1, deep);
    if (kind === "wood") {
      for (let k = 0; k < 3; k += 1) {
        const gx = r.int(4, 18);
        p.rect(gx, y + r.int(1, 3), r.int(2, 6), 1, mix(dark, deep, 0.3));
      }
    }
  }
  // Diagonal brace.
  for (let i = 0; i < 20; i += 1) {
    p.rect(4 + i, 22 - i, 1, 4, base).set(4 + i, 22 - i, light).set(4 + i, 26 - i, deep);
  }
  // Frame.
  p.bevel(0, 0, 28, 4, base, light, deep).bevel(0, 24, 28, 4, base, light, deep);
  p.bevel(0, 0, 4, 28, base, light, deep).bevel(24, 0, 4, 28, base, light, deep);
  for (const [x, y] of [[1, 1], [25, 1], [1, 25], [25, 25]]) p.rect(x, y, 2, 2, deep).set(x, y, light);
  if (kind === "tnt") {
    p.rect(3, 9, 22, 10, "#f3e3c0").rect(3, 9, 22, 1, "#fff6dc").rect(3, 18, 22, 1, "#a8936a");
    const T = (x) => p.rect(x, 11, 5, 2, "#1b1016").rect(x + 2, 11, 1, 6, "#1b1016");
    T(5);
    p.rect(12, 11, 1, 6, "#1b1016").rect(16, 11, 1, 6, "#1b1016").set(13, 12, "#1b1016").set(14, 13, "#1b1016").set(15, 14, "#1b1016").set(13, 13, "#1b1016").set(15, 15, "#1b1016");
    T(18);
  }
  if (kind === "gold") p.rect(11, 10, 6, 8, deep).rect(12, 11, 4, 6, "#fff3b0").rect(13, 12, 2, 4, base);
  return outlined(p);
}

/* ---------- barrels ---------- */

const BARREL = {
  wood: { ramp: ["#4a2b1a", "#6d4327", "#96613a", "#c48a55"], hoop: ["#2f3542", "#6c7a8c", "#a9bccb"] },
  steel: { ramp: ["#173049", "#24527a", "#3a80b4", "#7cc4e6"], hoop: ["#12253a", "#2f6a98", "#8fd3ee"] },
  boom: { ramp: ["#5a1210", "#9c221a", "#d8392a", "#ff7a5c"], hoop: ["#3a0c0c", "#f2b632", "#ffe27a"] },
};

function barrel(kind) {
  const { ramp, hoop } = BARREL[kind];
  const p = new Pix(24, 30);
  for (let y = 0; y < 30; y += 1) {
    const bulge = kind === "wood" ? Math.round(Math.sin((y / 29) * Math.PI) * 2) : y > 1 && y < 28 ? 1 : 0;
    const x0 = 2 - bulge;
    const w = 20 + bulge * 2;
    const isHoop = [3, 4, 10, 19, 25, 26].includes(y) && (kind === "wood" || [3, 4, 25, 26].includes(y) || y === 10 || y === 19);
    for (let x = 0; x < w; x += 1) {
      const u = x / (w - 1);
      const v = Math.sin(u * Math.PI) * 0.75 + (u < 0.45 ? 0.32 : -0.1);
      const pal = isHoop ? hoop : ramp;
      const k = Math.max(0, Math.min(pal.length - 1, Math.floor(v * pal.length * 0.92 + 0.2)));
      p.set(x0 + x, y, pal[k]);
      if (kind === "wood" && !isHoop && x % 5 === 0) p.set(x0 + x, y, ramp[0]);
    }
  }
  p.rect(3, 0, 18, 1, shade(ramp[2], 0.3));
  if (kind === "boom") {
    // Flame label.
    p.rect(7, 12, 10, 6, "#ffe27a");
    p.poly([[12, 11], [15, 15], [14, 18], [10, 18], [9, 15]], "#1b1016").rect(11, 15, 2, 3, "#ff7a2c");
  }
  if (kind === "steel") p.rect(8, 13, 8, 4, "#f0e6c8").rect(9, 14, 6, 1, "#24527a").rect(9, 15, 4, 1, "#24527a");
  return outlined(p);
}

function barrelRoll(kind) {
  const { ramp, hoop } = BARREL[kind];
  const face = new Pix(28, 28);
  face.ellipse(13.5, 13.5, 13, 13, hoop[1]).ellipse(13.5, 13.5, 11.4, 11.4, (nx, ny, x) => (kind === "wood" ? (x % 5 === 0 ? ramp[0] : x % 5 < 3 ? ramp[2] : ramp[1]) : ramp[1]));
  if (kind === "wood") face.rect(3, 12, 22, 4, ramp[1]).rect(3, 12, 22, 1, ramp[3]).rect(3, 15, 22, 1, ramp[0]);
  else {
    face.ellipse(13.5, 13.5, 8, 8, ramp[2]).ellipse(13.5, 13.5, 6.5, 6.5, ramp[1]).ellipse(18, 9, 2, 2, ramp[0]);
    if (kind === "boom") face.poly([[13, 7], [18, 14], [16, 19], [11, 19], [9, 14]], "#ffe27a").rect(12, 14, 3, 5, "#ff7a2c");
  }
  const frames = [];
  for (let i = 0; i < 8; i += 1) {
    const f = face.rotate(i * 45, 14, 14);
    // Lighting stays fixed while the barrel turns.
    for (let y = 0; y < 28; y += 1) {
      for (let x = 0; x < 28; x += 1) {
        const d = (x - 13.5 + (y - 13.5)) / 13;
        if (d < -0.85) f.tint(x, y, "#fff2d0", 0.3);
        if (d > 0.75) f.tint(x, y, "#0a0612", 0.38);
      }
    }
    frames.push(outlined(f));
  }
  return Pix.strip(frames);
}

/* ---------- masonry ---------- */

function bricks() {
  const tile = (base, seed, kind = "brick") => {
    const r = rng(seed);
    const p = new Pix(16, 8);
    const hi = shade(base, 0.22);
    const lo = shade(base, -0.4);
    p.rect(0, 0, 16, 8, "#2b1d20").rect(0, 0, 15, 7, base).rect(0, 0, 15, 1, hi).rect(0, 0, 1, 7, hi).rect(1, 6, 14, 1, lo).rect(14, 1, 1, 6, lo);
    if (kind === "brick") p.rect(r.int(2, 9), r.int(2, 4), r.int(2, 4), 1, shade(base, -0.2));
    if (kind === "gold") p.rect(3, 2, 9, 1, "#fff6c0").set(12, 3, "#ffffff");
    if (kind === "steel") p.set(2, 2, "#dfe9f0").set(12, 2, "#dfe9f0").set(2, 5, "#2c3542").set(12, 5, "#2c3542");
    return p;
  };
  return Pix.strip([
    tile("#a4483a", 3), tile("#93402f", 8), tile("#b05442", 13), tile("#85382e", 21),
    tile("#7d8794", 31, "steel"), tile("#e8b030", 41, "gold"),
  ]);
}

/* ---------- street furniture ---------- */

function vending(body, accent) {
  const p = new Pix(34, 58);
  const r = rng(body.length + accent.charCodeAt(2) * 13);
  p.bevel(0, 0, 34, 55, body).rect(2, 55, 6, 3, "#15131c").rect(26, 55, 6, 3, "#15131c");
  p.rect(0, 0, 34, 1, shade(body, 0.4)).rect(31, 1, 2, 53, shade(body, -0.25));
  p.rect(2, 2, 29, 8, accent).rect(2, 2, 29, 1, shade(accent, 0.4)).rect(2, 9, 29, 1, shade(accent, -0.4));
  for (let i = 0; i < 5; i += 1) p.rect(6 + i * 5, 4, 3, 4, "#ffffff").set(7 + i * 5, i % 2 ? 5 : 6, accent);
  // Lit window with cans.
  p.rect(2, 12, 21, 28, "#10212f").rect(3, 13, 19, 26, "#bfeef5").gradientV(3, 13, 19, 26, ["#e9fdff", "#8fd4e6"], 4);
  const cans = ["#e5483f", "#f0a22c", "#47b04b", "#3f73d8", "#b04bc4", "#f2e2b0"];
  for (let row = 0; row < 4; row += 1) {
    p.rect(3, 19 + row * 6, 19, 1, "#38596a");
    for (let c = 0; c < 5; c += 1) {
      const col = r.pick(cans);
      p.rect(4 + c * 4, 14 + row * 6, 2, 5, col).set(4 + c * 4, 14 + row * 6, "#ffffff").rect(5 + c * 4, 15 + row * 6, 1, 4, shade(col, -0.3));
    }
  }
  for (let i = 0; i < 14; i += 1) p.over(5 + i, 36 - i * 1.6, "#ffffff", 0.35).over(6 + i, 36 - i * 1.6, "#ffffff", 0.35);
  // Buttons, coin slot, tray.
  p.rect(25, 13, 5, 26, shade(body, -0.35));
  for (let i = 0; i < 5; i += 1) p.rect(26, 15 + i * 3, 3, 2, i % 2 ? "#ffe27a" : "#8ff0a8");
  p.rect(26, 32, 3, 1, "#0b0910").rect(26, 34, 3, 3, "#c9ced8").set(27, 35, "#30343f");
  p.rect(4, 43, 18, 8, "#0d0b14").rect(5, 44, 16, 2, "#262230").rect(4, 51, 18, 1, shade(body, 0.3));
  return outlined(p);
}

function arcade(side, marquee) {
  const p = new Pix(30, 56);
  p.poly([[2, 0], [28, 0], [28, 12], [25, 14], [25, 28], [29, 33], [29, 56], [1, 56], [1, 33], [5, 28], [5, 14], [2, 12]], side);
  p.rect(2, 0, 26, 1, shade(side, 0.4)).rect(27, 34, 2, 22, shade(side, -0.35)).rect(1, 34, 1, 22, shade(side, 0.25));
  p.rect(3, 2, 24, 8, marquee).rect(3, 2, 24, 1, shade(marquee, 0.5)).rect(3, 9, 24, 1, shade(marquee, -0.4));
  for (let i = 0; i < 6; i += 1) p.rect(5 + i * 4, 4, 2, 4, "#ffffff").set(6 + i * 4, i % 2 ? 6 : 5, marquee);
  p.rect(6, 13, 18, 15, "#0b0910").rect(7, 14, 16, 13, "#122a4a");
  // On-screen scene: sky, ground, two sprites.
  p.rect(7, 22, 16, 5, "#2f9a4e").rect(9, 19, 3, 3, "#ffd83a").rect(18, 18, 3, 4, "#ff5a4a").rect(13, 16, 3, 1, "#ffffff").set(8, 15, "#ffffff").set(20, 16, "#ffffff");
  p.poly([[4, 28], [26, 28], [29, 34], [1, 34]], shade(side, -0.45));
  p.rect(7, 30, 1, 3, "#c9ced8").rect(6, 28, 3, 2, "#ff4a4a");
  for (let i = 0; i < 3; i += 1) p.rect(14 + i * 4, 30, 2, 2, ["#ffd83a", "#4ae08a", "#4ab8ff"][i]);
  p.rect(9, 38, 12, 11, shade(side, -0.4)).rect(11, 40, 3, 6, "#0b0910").rect(16, 40, 3, 6, "#0b0910").set(12, 41, "#ff9a3a").set(17, 41, "#ff9a3a");
  p.poly([[2, 50], [28, 42], [28, 45], [2, 53]], marquee);
  return outlined(p);
}

function trashcan() {
  const p = new Pix(18, 24);
  for (let y = 4; y < 24; y += 1) {
    for (let x = 1; x < 17; x += 1) {
      const u = (x - 1) / 15;
      const c = ["#3b444f", "#66727f", "#95a3af", "#c6d1d8"][Math.min(3, Math.floor(Math.sin(u * Math.PI) * 2.4 + (u < 0.4 ? 0.9 : 0)))];
      p.set(x, y, x % 4 === 0 ? shade(c, -0.35) : c);
    }
  }
  p.bevel(0, 2, 18, 3, "#7c8a97").rect(7, 0, 4, 2, "#5b6673").rect(1, 9, 16, 1, "#4a5561").rect(1, 18, 16, 1, "#4a5561");
  return outlined(p);
}

function hydrant() {
  const p = new Pix(16, 24);
  const c = "#d43c2c";
  p.bevel(4, 6, 8, 15, c).bevel(2, 20, 12, 4, shade(c, -0.15)).bevel(3, 4, 10, 3, shade(c, 0.05)).ellipse(7.5, 3, 3, 3, c).rect(6, 0, 3, 2, "#e8b030");
  p.bevel(0, 10, 4, 5, shade(c, -0.1)).bevel(12, 10, 4, 5, shade(c, -0.2)).ellipse(7.5, 12, 2, 2, "#e8b030");
  return outlined(p);
}

function lamp() {
  const p = new Pix(22, 84);
  p.rect(9, 10, 4, 70, "#39414e").rect(9, 10, 1, 70, "#79879a").rect(12, 10, 1, 70, "#20262f").bevel(6, 78, 10, 6, "#39414e");
  p.rect(7, 30, 8, 2, "#4d5868").poly([[3, 0], [19, 0], [22, 9], [0, 9]], "#4d5868").rect(3, 0, 16, 1, "#8fa0b5").rect(3, 9, 16, 3, "#fff3b0").rect(5, 12, 12, 1, "#ffd76a");
  return outlined(p);
}

function tire() {
  const p = new Pix(24, 24);
  p.ellipse(11.5, 11.5, 11, 11, (nx, ny) => (Math.floor(Math.atan2(ny, nx) * 5.1) % 2 && Math.hypot(nx, ny) > 0.86 ? "#14141a" : nx + ny < -0.7 ? "#50505e" : "#2c2c36"));
  p.ellipse(11.5, 11.5, 6.5, 6.5, "#15151b").ellipse(11.5, 11.5, 5, 5, (nx, ny) => (nx + ny < 0 ? "#c4cdd6" : "#7d8894")).ellipse(11.5, 11.5, 1.5, 1.5, "#23232c");
  for (const [a, b] of [[11, 7], [11, 15], [7, 11], [15, 11]]) p.rect(a, b, 2, 2, "#3a3f4a");
  return outlined(p);
}

function fridge() {
  const p = new Pix(26, 46);
  p.bevel(0, 0, 26, 46, "#c8d4d6", "#f4fbfb", "#7d8f96").rect(0, 16, 26, 1, "#5d6d75").rect(0, 17, 26, 1, "#f4fbfb").rect(3, 6, 2, 7, "#6b7a82").rect(3, 21, 2, 12, "#6b7a82");
  p.rect(14, 4, 6, 5, "#ffd83a").rect(15, 5, 4, 1, "#a87a10").rect(17, 24, 5, 5, "#ff7a8c").rect(9, 27, 5, 4, "#7ad0ff").rect(20, 38, 4, 6, "#a96a3c");
  return outlined(p);
}

function television() {
  const p = new Pix(28, 24);
  p.bevel(0, 3, 28, 21, "#6b4a35").rect(2, 5, 19, 16, "#15131c").gradientV(3, 6, 17, 14, ["#7fd6e8", "#2b5f86"], 4);
  for (let i = 0; i < 12; i += 1) p.over(4 + i, 17 - i, "#ffffff", 0.4);
  p.ellipse(24, 8, 1.6, 1.6, "#e0c080").ellipse(24, 13, 1.6, 1.6, "#e0c080").rect(23, 17, 3, 1, "#2b1d16").rect(23, 19, 3, 1, "#2b1d16");
  p.line(13, 3, 7, 0, "#a9b4bf").line(14, 3, 20, 0, "#a9b4bf");
  return outlined(p);
}

/* ---------- cursed idol ---------- */

function idol(material) {
  const gold = material === "gold";
  const ramp = gold ? ["#5d3208", "#a8660f", "#e0a326", "#ffd95c", "#fff6c0"] : ["#262a33", "#3f4652", "#626c79", "#8a95a1", "#b7c1c8"];
  const p = new Pix(64, 88);
  const fill = (x0, y0, w, h, bias = 0) => {
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const v = 0.78 - (x / w) * 0.5 - (y / h) * 0.18 + bias;
        const k = Math.max(0, Math.min(4, Math.floor(v * 5)));
        p.set(x0 + x, y0 + y, ramp[k]);
      }
    }
    p.rect(x0, y0, w, 1, ramp[4]).rect(x0, y0 + h - 1, w, 1, ramp[0]).rect(x0 + w - 1, y0, 1, h, ramp[0]);
  };
  // Plinth, body, arms, head, crown.
  fill(4, 76, 56, 12);
  fill(8, 70, 48, 6, 0.1);
  fill(14, 44, 36, 26);
  fill(6, 42, 10, 24, -0.05);
  fill(48, 42, 10, 24, -0.2);
  fill(4, 60, 16, 9, 0.05);
  fill(44, 60, 16, 9, -0.12);
  fill(10, 14, 44, 30, 0.05);
  fill(16, 6, 32, 9, 0.12);
  for (let i = 0; i < 4; i += 1) p.poly([[17 + i * 8, 7], [21 + i * 8, 0], [25 + i * 8, 7]], ramp[3]).line(17 + i * 8, 6, 21 + i * 8, 0, ramp[4]);
  // Carved face.
  const cut = ramp[0];
  p.rect(16, 20, 13, 8, cut).rect(35, 20, 13, 8, cut).rect(18, 22, 9, 5, gold ? "#ff3a4a" : "#14161c").rect(37, 22, 9, 5, gold ? "#ff3a4a" : "#14161c");
  if (gold) p.rect(21, 23, 3, 3, "#ffe0b0").rect(40, 23, 3, 3, "#ffe0b0");
  p.rect(15, 18, 14, 2, ramp[4]).rect(35, 18, 14, 2, ramp[4]).rect(30, 21, 4, 11, ramp[3]).rect(33, 21, 1, 11, cut).rect(29, 31, 6, 2, cut);
  p.rect(18, 35, 28, 7, cut);
  for (let i = 0; i < 6; i += 1) p.rect(19 + i * 5 - (i > 4 ? 1 : 0), 35, 3, i % 5 === 0 ? 5 : 3, ramp[4]);
  // Chest gem and glyph bands.
  p.ellipse(32, 56, 7, 7, cut).ellipse(32, 56, 5, 5, gold ? "#e0243a" : ramp[1]);
  if (gold) p.ellipse(30.5, 54.5, 1.6, 1.6, "#ffb8c0");
  for (let i = 0; i < 6; i += 1) p.rect(8 + i * 8, 80, 4, 4, cut).rect(9 + i * 8, 81, 2, 2, ramp[3]);
  if (!gold) {
    // Stone shell: cracks, moss.
    const r = rng(5);
    for (let k = 0; k < 7; k += 1) {
      let x = r.int(12, 52);
      let y = r.int(8, 60);
      for (let i = 0; i < 9; i += 1) {
        p.tint(x, y, ramp[0]);
        x += r.int(-1, 1);
        y += 1;
      }
    }
    // Moss hangs from the ledges.
    for (const [x0, y, w] of [[5, 60, 13], [45, 60, 11], [9, 70, 20], [38, 70, 16], [5, 76, 26], [40, 76, 18]]) {
      for (let x = x0; x < x0 + w; x += 1) {
        const drop = 1 + ((x * 7) % 4);
        p.rect(x, y, 1, drop, "#4d6b3c").set(x, y, "#7a9c54").set(x, y + drop, "#34492c");
      }
    }
  }
  return outlined(p);
}

function orb() {
  const frames = [0, 1, 2, 3].map((i) => {
    const p = new Pix(20, 20);
    p.glow(9.5, 9.5, 10, "#b03cff", 0.55);
    p.ellipse(9.5, 9.5, 6.5, 6.5, (nx, ny) => (nx + ny < -0.6 ? "#f3c8ff" : nx + ny < 0.3 ? "#c45cff" : "#6a1fb8"));
    p.ellipse(9.5, 9.5, 3, 3, "#2a0a4a").rect(8 + (i % 2), 8, 2, 3, "#ffe27a").set(6, 5, "#ffffff");
    return p;
  });
  return Pix.strip(frames);
}

/* ---------- boss: Scrap Titan ---------- */

const RUST = ["#26140f", "#4b2a1c", "#7b4427", "#a9623a", "#d08f58"];
const STEEL = ["#171b24", "#2d3543", "#4b586b", "#7788a0", "#b4c4d2"];

function plate(p, pts, ramp, seed) {
  const r = rng(seed);
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  p.poly(pts, (x, y) => {
    const v = 0.95 - ((x - x0) / (x1 - x0)) * 0.42 - ((y - y0) / (y1 - y0)) * 0.5;
    return ramp[Math.max(0, Math.min(4, Math.floor(v * 4.6)))];
  });
  // A few long scrapes instead of all-over grit.
  for (let k = 0; k < (x1 - x0) / 14; k += 1) {
    const [x, y, len] = [r.int(x0 + 4, x1 - 10), r.int(y0 + 4, y1 - 5), r.int(4, 8)];
    for (let i = 0; i < len; i += 1) p.tint(x + i, y - (i >> 2), ramp[1]).tint(x + i, y + 1 - (i >> 2), ramp[4], 0.45);
  }
  return p;
}
const rivets = (p, list) => list.forEach(([x, y]) => p.rect(x, y, 2, 2, "#12141c").set(x, y, "#dfe9f0"));
const hazard = (p, x, y, w, h) => {
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) p.tint(x + i, y + j, (i + j) % 8 < 4 ? "#f2b632" : "#1a1a20");
};

function titanBody() {
  const p = new Pix(90, 74);
  // Exhaust stacks.
  p.bevel(58, 0, 7, 16, STEEL[2]).bevel(68, 4, 7, 14, STEEL[2]).rect(59, 1, 5, 2, "#0b0910").rect(69, 5, 5, 2, "#0b0910");
  plate(p, [[10, 14], [78, 14], [88, 28], [85, 56], [70, 72], [20, 72], [5, 56], [2, 28]], STEEL, 11);
  plate(p, [[10, 14], [40, 14], [30, 34], [3, 34], [2, 28]], RUST, 23);
  plate(p, [[60, 52], [86, 48], [84, 57], [70, 72], [56, 72]], RUST, 31);
  hazard(p, 24, 16, 46, 5);
  p.line(3, 35, 30, 35, OUT).line(56, 72, 60, 51, OUT);
  // Furnace core behind bars.
  p.ellipse(43, 44, 17, 17, "#12141c").ellipse(43, 44, 15, 15, (nx, ny) => {
    const d = Math.hypot(nx, ny);
    return d < 0.35 ? "#fff3b0" : d < 0.6 ? "#ffb02e" : d < 0.85 ? "#f4641a" : "#9c2a12";
  });
  for (let i = -2; i <= 2; i += 1) p.rect(42 + i * 7, 28, 2, 33, STEEL[1]).rect(42 + i * 7, 28, 1, 33, STEEL[3]);
  for (let a = 0; a < 12; a += 1) {
    const x = Math.round(43 + Math.cos((a / 12) * Math.PI * 2) * 17);
    const y = Math.round(44 + Math.sin((a / 12) * Math.PI * 2) * 17);
    p.rect(x - 1, y - 1, 2, 2, STEEL[4]).set(x, y, STEEL[0]);
  }
  // A salvaged headlight and licence plate: it is made of your victims.
  p.ellipse(13, 48, 5, 5, STEEL[1]).ellipse(13, 48, 3.5, 3.5, "#fff3c0").rect(63, 60, 15, 7, "#e8ece4").frame(63, 60, 15, 7, STEEL[1]).rect(65, 62, 2, 3, "#23232c").rect(68, 62, 2, 3, "#23232c").rect(71, 62, 1, 3, "#23232c").rect(74, 62, 2, 3, "#23232c");
  rivets(p, [[12, 18], [76, 20], [8, 38], [80, 38], [24, 67], [48, 67]]);
  return outlined(p);
}

function titanHead() {
  const p = new Pix(42, 32);
  p.rect(20, 0, 2, 7, STEEL[3]).rect(18, 0, 6, 2, "#ff5340");
  plate(p, [[8, 7], [34, 7], [41, 16], [39, 26], [30, 31], [10, 31], [2, 26], [0, 16]], STEEL, 47);
  plate(p, [[24, 7], [34, 7], [41, 16], [39, 24], [28, 20]], RUST, 53);
  p.rect(2, 13, 28, 8, "#0b0910").rect(4, 15, 24, 4, "#4a0d14").ellipse(12, 16.5, 4, 3, "#ff3040").ellipse(11, 16, 1.6, 1.4, "#ffe0d0");
  for (let i = 0; i < 6; i += 1) p.rect(6 + i * 5, 25, 3, 4, "#d8dfe4").rect(6 + i * 5, 28, 3, 1, STEEL[1]);
  rivets(p, [[33, 11], [35, 22]]);
  return outlined(p);
}

function titanClaw() {
  const p = new Pix(38, 72);
  p.rect(16, 14, 9, 24, STEEL[1]).rect(17, 14, 3, 24, STEEL[3]).rect(23, 14, 2, 24, STEEL[0]);
  p.ellipse(20, 11, 11, 11, (nx, ny) => RUST[Math.max(0, Math.min(4, Math.floor(2.4 - (nx + ny) * 1.6)))]).ellipse(20, 11, 4, 4, STEEL[1]).ellipse(19, 10, 2, 2, STEEL[4]);
  plate(p, [[7, 34], [33, 34], [36, 50], [30, 56], [10, 56], [4, 50]], STEEL, 61);
  hazard(p, 7, 36, 26, 4);
  // Three-pronged car-crusher claw.
  p.poly([[5, 52], [13, 56], [9, 64], [14, 71], [8, 71], [1, 62]], STEEL[3]).poly([[35, 52], [27, 56], [31, 64], [26, 71], [32, 71], [38, 62]], STEEL[2]).poly([[16, 56], [24, 56], [22, 68], [18, 68]], STEEL[4]);
  rivets(p, [[8, 44], [29, 44]]);
  return outlined(p);
}

function titanCannon() {
  const p = new Pix(58, 34);
  plate(p, [[22, 6], [48, 4], [57, 12], [57, 26], [46, 33], [22, 30]], STEEL, 71);
  p.ellipse(44, 17, 10, 10, (nx, ny) => RUST[Math.max(0, Math.min(4, Math.floor(2.4 - (nx + ny) * 1.6)))]).ellipse(44, 17, 4, 4, STEEL[1]);
  for (let y = 0; y < 14; y += 1) p.rect(4, 11 + y, 22, 1, STEEL[Math.max(0, Math.min(4, Math.round(4 - (y / 13) * 4)))]);
  p.bevel(0, 8, 7, 20, STEEL[2]).rect(1, 11, 3, 14, "#0b0910").rect(1, 13, 2, 10, "#f4641a").rect(12, 9, 3, 18, RUST[3]).rect(19, 9, 3, 18, RUST[3]);
  hazard(p, 24, 7, 10, 22);
  return outlined(p);
}

function titanTreads() {
  const frames = [0, 1].map((f) => {
    const p = new Pix(108, 30);
    p.poly([[10, 0], [98, 0], [107, 10], [107, 20], [96, 29], [12, 29], [0, 20], [0, 10]], STEEL[0]);
    for (let i = 0; i < 18; i += 1) {
      p.rect(8 + i * 5.4 + f * 2.7, 0, 3, 3, STEEL[3]).rect(8 + i * 5.4 + (1 - f) * 2.7, 26, 3, 3, STEEL[2]);
    }
    for (let i = 0; i < 5; i += 1) {
      const cx = 14 + i * 20;
      p.ellipse(cx, 15, 9, 9, STEEL[1]).ellipse(cx, 15, 7, 7, (nx, ny) => (nx + ny < 0 ? STEEL[3] : STEEL[2])).ellipse(cx, 15, 3, 3, RUST[2]);
      const a = (f * Math.PI) / 4;
      for (let k = 0; k < 4; k += 1) p.set(cx + Math.cos(a + (k * Math.PI) / 2) * 5, 15 + Math.sin(a + (k * Math.PI) / 2) * 5, STEEL[0]);
    }
    return outlined(p);
  });
  return Pix.strip(frames, 1);
}

/* ---------- pickups ---------- */

function pickups() {
  const coin = [6, 4, 1.4, 4].map((w, i) => {
    const p = new Pix(16, 16);
    p.ellipse(7.5, 7.5, w, 6, "#e8a020").ellipse(7.5, 7.5, Math.max(0.6, w - 1.6), 4.4, "#ffd83a");
    if (w > 3) p.rect(7, 5, 1 + (i === 0 ? 1 : 0), 6, "#b9740f").set(5, 4, "#fffbe0");
    return p.outline(OUT);
  });
  const clock = new Pix(16, 16);
  clock.ellipse(7.5, 8, 6.5, 6.5, "#35c5ff").ellipse(7.5, 8, 4.8, 4.8, "#f4fcff").rect(7, 5, 1, 4, "#14304a").rect(7, 8, 3, 1, "#ff4a4a").rect(6, 0, 3, 2, "#35c5ff").outline(OUT);
  const rage = new Pix(16, 16);
  rage.poly([[8, 1], [13, 6], [14, 11], [11, 15], [5, 15], [2, 11], [3, 7], [6, 8]], "#f4641a").poly([[8, 6], [11, 10], [10, 14], [6, 14], [5, 10]], "#ffd83a").rect(7, 11, 2, 3, "#fff6c0").outline(OUT);
  return Pix.strip([...coin, clock, rage]);
}

export function buildTargets(out) {
  const all = {
    crate_big: bigCrate(),
    crate_wood: crate("wood"),
    crate_steel: crate("steel"),
    crate_tnt: crate("tnt"),
    crate_gold: crate("gold"),
    barrel_wood: barrel("wood"),
    barrel_steel: barrel("steel"),
    barrel_boom: barrel("boom"),
    roll_wood: barrelRoll("wood"),
    roll_steel: barrelRoll("steel"),
    roll_boom: barrelRoll("boom"),
    bricks: bricks(),
    vending_red: vending("#c5342c", "#ffb02e"),
    vending_blue: vending("#2450a8", "#36d0e8"),
    arcade_a: arcade("#4a2a86", "#ff4a9c"),
    arcade_b: arcade("#17605c", "#ffb02e"),
    trashcan: trashcan(),
    hydrant: hydrant(),
    lamp: lamp(),
    tire: tire(),
    fridge: fridge(),
    television: television(),
    idol_stone: idol("stone"),
    idol_gold: idol("gold"),
    orb: orb(),
    titan_body: titanBody(),
    titan_head: titanHead(),
    titan_claw: titanClaw(),
    titan_cannon: titanCannon(),
    titan_treads: titanTreads(),
    pickups: pickups(),
  };
  for (const [name, pix] of Object.entries(all)) pix.save(path.join(out, "targets", `${name}.png`));
}
