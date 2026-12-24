// The three big set pieces: the workshop, the cage and the night city behind the menus.
import { Pix, mix, rng, shade } from "./pix.mjs";
import { drawFront } from "./cars-front.mjs";
import { FLOOR, H, W, brickWall, chainLink, patron, shadeTop, skyline, slabs, text, textWidth, windowPane } from "./paint.mjs";

/** Two tones per column make a rolled steel surface. */
const pipe = (p, x, y, w, h, c) => p.rect(x, y, w, h, c).rect(x, y, w, 1, shade(c, 0.35)).rect(x, y + h - 1, w, 1, shade(c, -0.45));
const post = (p, x, y, w, h, c) => p.rect(x, y, w, h, c).rect(x, y, 1, h, shade(c, 0.35)).rect(x + w - 1, y, 1, h, shade(c, -0.45));
const stripes = (p, x, y, w, h, a, b, size = 6) => {
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) p.set(x + i, y + j, (i + j) % (size * 2) < size ? a : b);
};

function tyre(p, cx, cy, r, c = "#2b303c") {
  p.ellipse(cx, cy, r, r, shade(c, -0.45)).ellipse(cx, cy, r - 1, r - 1, c).ellipse(cx, cy, r * 0.55, r * 0.55, "#12151d").ellipse(cx, cy, r * 0.36, r * 0.36, "#7f8c9c");
  for (let a = Math.PI; a < Math.PI * 1.55; a += 0.08) p.set(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2), shade(c, 0.3));
}

/* ---------- garage ---------- */

export function garage() {
  // Outside the open door: the street at dusk.
  const far = new Pix(W, H);
  far.gradientV(0, 0, W, 196, ["#141c42", "#243064", "#4a4688", "#80609a", "#c48a98"], 13);
  skyline(far, 190, 23, "#2c3462", ["#8a86c0", "#ffd48a"], [36, 74], [18, 34], 0.14);
  skyline(far, 190, 29, "#1c2348", ["#ffcf7a", "#7ab0e0"], [14, 42], [20, 40], 0.18);
  far.rect(0, 184, W, 7, "#3c4468").rect(0, 184, W, 1, "#6a74a0").rect(0, 191, W, H - 191, "#232a48").rect(0, 194, W, 1, "#c8b070");
  for (let x = 30; x < W; x += 86) far.rect(x, 140, 2, 46, "#12172f").rect(x, 140, 12, 2, "#12172f").rect(x + 8, 142, 5, 2, "#fff0b8").glow(x + 10, 144, 15, "#ffe09a", 0.4, 3);

  const p = new Pix(W, H);
  const wall = "#4a5c74";
  p.rect(0, 0, W, FLOOR, wall);
  for (let x = 0; x < W; x += 40) p.rect(x, 0, 1, FLOOR, shade(wall, -0.28)).rect(x + 1, 0, 1, FLOOR, shade(wall, 0.12));
  p.rect(0, 162, W, FLOOR - 162, "#35445c").rect(0, 160, W, 2, "#d0a040").rect(0, 162, W, 1, "#232e42").rect(0, 192, W, 6, "#232e42").rect(0, 192, W, 1, "#5a6c86");

  // Roof steel and the crane rail that carries the cars in.
  p.rect(0, 0, W, 40, "#1c2538");
  for (let x = -20; x < W; x += 40) p.line(x, 38, x + 20, 8, "#34445c", 3).line(x + 20, 8, x + 40, 38, "#2a384e", 3);
  pipe(p, 0, 4, W, 6, "#3c4e68");
  pipe(p, 0, 36, W, 7, "#3c4e68");
  p.rect(0, 74, W, 14, "#c48a1c").rect(0, 74, W, 3, "#ffd45a").rect(0, 77, W, 1, "#8a5a10").rect(0, 84, W, 4, "#e0a428").rect(0, 88, W, 1, "#5a3a0c");
  for (let x = 20; x < W; x += 60) p.rect(x, 43, 6, 31, "#2c3a50").rect(x, 43, 1, 31, "#5a6e8a");

  // The open door, with its shutter rolled up at the top.
  const [dx, dw, dy] = [146, 188, 116];
  p.rect(dx - 8, dy - 20, dw + 16, FLOOR - dy + 20, "#28344a").rect(dx - 8, dy - 20, dw + 16, 1, "#7a90ae").rect(dx - 8, dy - 20, 1, FLOOR - dy + 20, "#7a90ae");
  p.rect(dx, dy, dw, FLOOR - dy, null);
  for (let y = dy - 16; y < dy + 8; y += 4) p.rect(dx, y, dw, 3, "#6c7e96").rect(dx, y, dw, 1, "#94a8c0").rect(dx, y + 3, dw, 1, "#36445a");
  p.rect(dx, dy + 8, dw, 3, "#d0a040").rect(dx, dy + 11, dw, 1, "#2a2016").rect(dx + dw / 2 - 6, dy + 8, 12, 2, "#2a3040");
  for (const x of [dx - 6, dx + dw + 1]) stripes(p, x, dy + 12, 5, FLOOR - dy - 12, "#e8b030", "#23262f", 5);

  // Left: pegboard, bench and a red tool chest.
  p.rect(10, 108, 98, 44, "#2a3346").rect(12, 110, 94, 40, "#8c7658").rect(12, 110, 94, 1, "#b89c74").rect(12, 149, 94, 1, "#5c4a34");
  const steel = "#c8d4e0";
  const dark = "#59667a";
  for (const [x, n] of [[18, 22], [25, 18], [32, 14]]) p.rect(x, 114, 3, n, steel).rect(x + 2, 114, 1, n, dark).rect(x - 1, 113, 5, 3, steel).set(x + 1, 113, "#8c7658").rect(x - 1, 114 + n, 5, 3, steel).set(x + 1, 116 + n, "#8c7658");
  p.rect(42, 118, 3, 24, "#a8542c").rect(38, 114, 12, 5, steel).rect(38, 118, 12, 1, dark);
  p.rect(56, 114, 3, 9, "#e04a34").rect(57, 123, 1, 14, steel).rect(63, 114, 3, 9, "#3a90d8").rect(64, 123, 1, 11, steel).rect(70, 114, 3, 9, "#e8b030").rect(71, 123, 1, 8, steel);
  p.poly([[78, 116], [100, 116], [100, 120], [80, 128]], steel).rect(94, 113, 9, 12, "#a8542c").rect(96, 116, 4, 5, "#8c7658");
  p.rect(6, 164, 106, 4, "#a87850").rect(6, 164, 106, 1, "#d8a878").rect(6, 167, 106, 1, "#5c3c28");
  for (const x of [10, 104]) post(p, x, 168, 4, 30, "#52627a");
  p.rect(14, 186, 90, 3, "#52627a").rect(14, 186, 90, 1, "#8498b2");
  p.bevel(20, 170, 34, 16, "#c03a34");
  for (let k = 0; k < 3; k += 1) p.rect(22, 173 + k * 4, 30, 3, "#a02a2c").rect(33, 174 + k * 4, 8, 1, "#ffd0b8");
  p.rect(62, 176, 12, 10, "#3f8a58").rect(62, 176, 12, 1, "#7ac890").rect(66, 174, 4, 2, "#23262f").rect(78, 178, 10, 8, "#d0a040").rect(78, 178, 10, 1, "#ffe08a").rect(92, 174, 7, 12, "#4a7ab8").rect(92, 174, 7, 1, "#8ab8e8");
  p.rect(80, 156, 12, 4, dark).rect(76, 153, 6, 11, "#74849a").rect(90, 153, 6, 11, "#74849a").rect(76, 153, 6, 1, steel).rect(90, 153, 6, 1, steel);
  p.rect(34, 157, 6, 7, "#e8e0c8").rect(40, 159, 2, 3, "#e8e0c8").rect(52, 159, 14, 5, "#c03a34").rect(56, 157, 6, 2, "#23262f");
  // Air hose on a reel.
  p.ellipse(127, 134, 10, 10, "#23262f").ellipse(127, 134, 8, 8, "#d8662c").ellipse(127, 134, 5, 5, "#8a3a1c").ellipse(127, 134, 2.4, 2.4, "#c8d4e0");
  for (let y = 142; y < 186; y += 1) p.rect(133 + Math.round(Math.sin(y * 0.12) * 2), y, 2, 1, "#d8662c");

  // Right: tyre rack, lit sign, lockers and drums.
  for (const x of [350, 412]) post(p, x, 112, 4, 86, "#52627a");
  for (const y of [138, 166, 194]) {
    pipe(p, 350, y, 66, 4, "#61748e");
    if (y < 194) for (let k = 0; k < 3; k += 1) tyre(p, 363 + k * 20, y - 10, 10);
  }
  for (let k = 0; k < 2; k += 1) tyre(p, 366 + k * 27, 182, 12);
  p.rect(424, 106, 50, 20, "#141a2a").frame(424, 106, 50, 20, "#ff6a4a");
  text(p, "TUNE", 434, 111, "#ffe0c8", 2);
  for (const [x, c] of [[424, "#3f6a94"], [441, "#3f6a94"], [458, "#38618a"]]) {
    p.bevel(x, 132, 16, 60, c);
    for (let k = 0; k < 3; k += 1) p.rect(x + 4, 137 + k * 3, 8, 1, shade(c, -0.45));
    p.rect(x + 12, 160, 1, 6, "#d8e4f0");
  }
  for (const [x, c] of [[416, "#c4502c"], [434, "#d0a040"]]) {
    p.rect(x, 172, 17, 26, c).rect(x, 172, 4, 26, shade(c, 0.22)).rect(x + 13, 172, 4, 26, shade(c, -0.3)).rect(x, 172, 17, 2, shade(c, 0.4)).rect(x, 180, 17, 1, shade(c, -0.4)).rect(x, 189, 17, 1, shade(c, -0.4)).rect(x, 197, 17, 1, "#1a1f2c");
  }

  // Floor: smooth concrete, painted bay, hazard line at the door.
  p.gradientV(0, FLOOR, W, H - FLOOR, ["#56667e", "#66788f", "#74879d"], 5);
  slabs(p, [208, 222, 243], 80, "#4a5a70", "#7a8da4");
  stripes(p, dx - 8, FLOOR, dw + 16, 5, "#e8b030", "#2a2e38", 6);
  p.rect(0, FLOOR, dx - 8, 1, "#1d2636").rect(dx + dw + 8, FLOOR, W, 1, "#1d2636").rect(dx - 8, FLOOR + 5, dw + 16, 1, "#3a485c");
  p.poly([[126, 206], [131, 206], [82, 260], [73, 260]], "#e8c04a").poly([[349, 206], [354, 206], [407, 260], [398, 260]], "#e8c04a");
  for (const [x, y, rx] of [[158, 247, 17], [330, 217, 11], [42, 227, 13]]) p.ellipse(x, y, rx, 3, "#3c4a5e").ellipse(x - 3, y - 1, rx * 0.5, 1, "#8ca0c0");
  p.rect(430, 236, 34, 8, "#2c374a");
  for (let k = 0; k < 8; k += 1) p.rect(432 + k * 4, 237, 2, 6, "#0f141f");
  p.rect(430, 236, 34, 1, "#94a8c0");

  // Hanging lamps with a clean cone of light.
  for (const x of [60, 384]) {
    p.rect(x, 43, 1, 50, "#141a28").poly([[x - 4, 92], [x + 5, 92], [x + 13, 101], [x - 12, 101]], "#2f8a6c").rect(x - 4, 92, 9, 1, "#7ae0b8").rect(x - 11, 101, 23, 2, "#fff3c0");
    for (let y = 103; y < FLOOR; y += 1) p.overRect(Math.round(x - 12 - (y - 103) * 0.42), y, Math.round(24 + (y - 103) * 0.84), 1, "#fff0b8", 0.09);
    for (let y = 199; y < 230; y += 1) {
      const half = 66 * Math.sqrt(Math.max(0, 1 - ((y - 213) / 15) ** 2));
      p.overRect(Math.round(x - half), y, Math.round(half * 2), 1, "#fff0b8", 0.12);
    }
  }
  shadeTop(p, "#05030a", 0.4);
  return { far, near: p };
}

/* ---------- the cage ---------- */

function cultist(p, x, y, s, robe, eyes, staff) {
  const [hi, lo] = [shade(robe, 0.16), shade(robe, -0.45)];
  if (staff) {
    p.rect(x + 8 * s, y - 13 * s, Math.max(1, s), 50 * s, "#6a4a34");
    p.ellipse(x + 8 * s, y - 16 * s, 3 * s, 4 * s, "#e8581c").ellipse(x + 8 * s, y - 15 * s, 2 * s, 3 * s, "#ffb02e").ellipse(x + 8 * s, y - 14 * s, s, 1.4 * s, "#fff3b0");
  }
  p.poly([[x - 5 * s, y + 9 * s], [x + 5 * s, y + 9 * s], [x + 10 * s, y + 18 * s], [x + 11 * s, y + 44 * s], [x - 11 * s, y + 44 * s], [x - 10 * s, y + 18 * s]], robe);
  p.line(x - 9 * s, y + 18 * s, x - 10 * s, y + 43 * s, hi).line(x - 3 * s, y + 20 * s, x - 5 * s, y + 43 * s, lo).line(x + 3 * s, y + 20 * s, x + 5 * s, y + 43 * s, lo);
  p.poly([[x, y - 5 * s], [x + 5 * s, y], [x + 7 * s, y + 10 * s], [x + 3 * s, y + 14 * s], [x - 3 * s, y + 14 * s], [x - 7 * s, y + 10 * s], [x - 5 * s, y]], robe);
  p.line(x, y - 5 * s, x - 5 * s, y, hi).line(x - 5 * s, y, x - 7 * s, y + 10 * s, hi);
  p.ellipse(x, y + 6 * s, 3.6 * s, 5 * s, "#07060c");
  p.rect(x - 2 * s, y + 5 * s, s, s, eyes).rect(x + s, y + 5 * s, s, s, eyes);
}

export function cage() {
  // A drowned temple hall full of watchers.
  const far = new Pix(W, H);
  far.gradientV(0, 0, W, 200, ["#0a1024", "#12203c", "#1c3450", "#28485e"], 10);
  // Moonlit round window with an eye in it.
  far.glow(240, 98, 92, "#7ae0d0", 0.34, 5).ellipse(240, 98, 40, 40, "#0a1222").ellipse(240, 98, 37, 37, "#3fa6a0").ellipse(240, 98, 32, 32, "#7ae0c8").ellipse(240, 98, 26, 26, "#2a7a80");
  for (let a = 0; a < 8; a += 1) far.line(240, 98, 240 + Math.cos((a * Math.PI) / 4) * 38, 98 + Math.sin((a * Math.PI) / 4) * 38, "#0a1222", 2);
  far.ellipse(240, 98, 18, 11, "#0a1222").ellipse(240, 98, 16, 9, "#e8fff0").ellipse(240, 98, 7, 7, "#d8283c").ellipse(240, 98, 2.4, 6, "#1a0610");
  for (const x of [14, 116, 326, 428]) {
    const c = "#1a2c44";
    far.rect(x, 0, 38, 200, c).rect(x, 0, 3, 200, shade(c, 0.2)).rect(x + 12, 0, 2, 200, shade(c, -0.3)).rect(x + 24, 0, 2, 200, shade(c, -0.3)).rect(x + 34, 0, 4, 200, shade(c, -0.45));
    far.rect(x - 5, 66, 48, 7, shade(c, 0.12)).rect(x - 5, 66, 48, 1, shade(c, 0.4)).rect(x - 5, 73, 48, 2, shade(c, -0.5));
  }
  for (const [x, c] of [[78, "#7a1c34"], [390, "#7a1c34"]]) {
    far.rect(x, 60, 26, 74, c).rect(x, 60, 2, 74, shade(c, 0.2)).poly([[x, 134], [x + 26, 134], [x + 13, 146]], c).rect(x - 2, 58, 30, 3, "#d0a040");
    far.ellipse(x + 13, 98, 8, 5, "#ffd45a").ellipse(x + 13, 98, 6, 3, c).rect(x + 12, 95, 2, 7, "#ffd45a");
  }
  // Two rows of cultists, the back one paler with distance.
  for (let i = 0; i < 17; i += 1) cultist(far, 8 + i * 29, 140 + (i % 3) * 3, 1, "#24405a", "#6ae0d0", false);
  for (let i = 0; i < 12; i += 1) cultist(far, 24 + i * 40, 154 + ((i * 2) % 5), 1, i % 2 ? "#4a1f38" : "#3a1a32", "#ffd45a", i % 3 === 1);
  for (let i = 1; i < 12; i += 3) far.glow(32 + i * 40, 140, 24, "#ff9a3c", 0.4, 4);

  const p = new Pix(W, H);
  chainLink(p, 0, 44, W, 180, "#41546c", 12);
  pipe(p, 0, 40, W, 5, "#7088a4");
  // Padded posts with gold caps.
  for (const x of [2, 118, 352, 464]) {
    const c = "#a02438";
    p.rect(x, 30, 14, 160, c).rect(x, 30, 3, 160, shade(c, 0.24)).rect(x + 10, 30, 4, 160, shade(c, -0.42));
    for (const y of [70, 110, 150]) p.rect(x, y, 14, 3, "#2a1420").rect(x, y, 14, 1, "#5a2c40");
    p.rect(x - 1, 24, 16, 7, "#d0a040").rect(x - 1, 24, 16, 2, "#ffe08a").rect(x - 1, 30, 16, 1, "#6a4a14");
  }
  // Padded apron with runes.
  p.rect(0, 178, W, 20, "#3a1a30").rect(0, 178, W, 3, "#7a3a54").rect(0, 178, W, 1, "#b8607a").rect(0, 195, W, 3, "#1c0c1a");
  const RUNES = [[0, 0, 0, 6, 0, 0, 4, 3, 4, 3, 0, 6], [0, 6, 2, 0, 2, 0, 4, 6, 1, 3, 3, 3], [0, 0, 4, 0, 2, 0, 2, 6, 0, 6, 4, 6], [0, 3, 2, 0, 2, 0, 4, 3, 4, 3, 2, 6], [0, 0, 4, 6, 4, 0, 0, 6, 2, 0, 2, 6]];
  const rune = (x, y, n, c) => {
    const g = RUNES[n % RUNES.length];
    for (let k = 0; k < 12; k += 4) p.line(x + g[k], y + g[k + 1], x + g[k + 2], y + g[k + 3], c);
  };
  for (let i = 0; i < 20; i += 1) rune(12 + i * 24, 185, i * 3, "#e08a9c");

  // Canvas mat with a painted summoning circle.
  p.gradientV(0, FLOOR, W, H - FLOOR, ["#4c5266", "#5e6478", "#6c7286"], 5);
  p.rect(0, FLOOR, W, 1, "#191424").rect(0, FLOOR + 1, W, 1, "#8088a0");
  slabs(p, [], 96, "#50566a", "#747a90");
  const ring = (rx, ry, w, c) => {
    for (let y = 199; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const o = ((x - 240) / rx) ** 2 + ((y - 230) / ry) ** 2;
        const i = ((x - 240) / (rx - w)) ** 2 + ((y - 230) / (ry - w * 0.3)) ** 2;
        if (o <= 1 && i > 1) p.set(x, y, c);
      }
    }
  };
  p.ellipse(240, 230, 176, 27, "#584a66");
  ring(176, 27, 7, "#b8344c");
  ring(128, 18, 5, "#b8344c");
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * Math.PI * 2 + 0.2;
    rune(Math.round(238 + Math.cos(a) * 149), Math.round(227 + Math.sin(a) * 21.5), k, "#ffb0a8");
  }
  p.ellipse(240, 230, 40, 6, "#b8344c").ellipse(240, 230, 34, 4.4, "#584a66").ellipse(240, 230, 12, 3, "#ffb0a8");
  // Candles gathered at the foot of the posts.
  for (const [x0, seed] of [[22, 0], [136, 2], [334, 1], [446, 3]]) {
    for (let k = 0; k < 4; k += 1) {
      const x = x0 + k * 5 - 4;
      const h = 6 + ((k * 5 + seed * 3) % 7);
      p.rect(x, 203 - h, 3, h, "#e8dcc0").rect(x + 2, 203 - h, 1, h, "#a8946c").rect(x, 200 - h, 2, 3, "#ffb02e").set(x, 199 - h, "#fff3b0").set(x + 1, 201 - h, "#fff3b0");
    }
    p.rect(x0 - 5, 203, 21, 1, "#a8946c").glow(x0 + 5, 194, 22, "#ffb04a", 0.3, 3);
  }
  shadeTop(p, "#05030a", 0.4);
  return { far, near: p };
}

/* ---------- the city behind the menus ---------- */

const TW = 640;
const TH = 357;

function shopfront(p, x, w, y0, base, wall, sign, name, glass) {
  const top = base - 74;
  brickWall(p, x, y0, w, base - y0, wall, x + 7);
  p.rect(x, y0, w, 4, shade(wall, 0.25)).rect(x, y0 + 4, w, 1, shade(wall, -0.5)).rect(x + w - 3, y0, 3, base - y0, shade(wall, -0.55));
  let n = x;
  for (let yy = y0 + 14; yy + 26 < top - 8; yy += 38) {
    for (let xx = x + 12; xx + 18 < x + w - 6; xx += 30) windowPane(p, xx, yy, 16, 22, (n = (n * 7 + 3) % 11) > 4 ? glass : null);
  }
  p.rect(x + 6, top, w - 14, 22, "#0c0818").frame(x + 6, top, w - 14, 22, sign).glow(x + w / 2, top + 11, w * 0.6, sign, 0.3, 4);
  text(p, name, Math.round(x + (w - textWidth(name, 3)) / 2), top + 4, "#ffffff", 3);
  for (let i = 0; i < w - 10; i += 1) p.rect(x + 4 + i, top + 24, 1, 8, Math.floor(i / 8) % 2 ? sign : "#f4ecff");
  p.rect(x + 10, top + 36, w - 44, 34, "#0c0818").gradientV(x + 12, top + 38, w - 48, 30, [shade(glass, 0.4), glass], 3);
  for (let i = 0; i < 4; i += 1) patron(p, Math.round(x + 20 + i * ((w - 56) / 4)), top + 68, 13 + ((i * 5) % 4));
  p.rect(x + w - 30, top + 36, 20, 38, "#0c0818").rect(x + w - 28, top + 38, 16, 36, shade(wall, -0.3)).rect(x + w - 25, top + 42, 10, 16, glass);
}

export function title() {
  const p = new Pix(TW, TH);
  const base = 286;
  p.gradientV(0, 0, TW, base, ["#080a24", "#141040", "#30186a", "#6a2484", "#c03a86", "#ff7a7a"], 16);
  const r = rng(77);
  for (let i = 0; i < 60; i += 1) p.set(r.int(0, TW), r.int(0, 120), r.pick(["#ffffff", "#8fa0e0", "#c9b8f0"]));
  p.glow(446, 82, 96, "#ffd8c0", 0.36, 5).ellipse(446, 82, 34, 34, "#fff2cf").ellipse(434, 72, 6, 5, "#ecd6a8").ellipse(456, 92, 8, 7, "#ecd6a8").ellipse(450, 66, 3, 3, "#ecd6a8");
  for (const [x, y, w] of [[392, 98, 88], [420, 104, 104], [60, 70, 90], [96, 76, 70], [250, 126, 120], [276, 132, 60]]) p.overRect(x, y, w, 4, "#8a3a94", 0.55).overRect(x + 6, y, w - 20, 1, "#ff9ac0", 0.6);
  skyline(p, base, 5, "#43206e", ["#ff8ac0", "#8a6ad0"], [90, 178], [22, 44], 0.12);
  for (const [x, to] of [[210, 130], [300, 372]]) p.poly([[x, base], [x + 6, base], [to + 26, 0], [to - 16, 0]], (px, py) => mix(p.get(px, py), "#c8d8ff", 0.16));
  skyline(p, base, 13, "#2a154c", ["#ffcf6a", "#5ae0ff", "#ff8ac0"], [60, 142], [24, 48], 0.17);
  // Airship.
  p.ellipse(268, 52, 34, 13, "#5a4a8a").ellipse(268, 48, 30, 8, "#7a68b0").rect(252, 64, 30, 6, "#241a40").rect(255, 66, 24, 2, "#ffd86a").poly([[238, 50], [228, 40], [226, 64]], "#43306e").rect(250, 46, 40, 12, "#0c0818").frame(250, 46, 40, 12, "#36e0f0");
  text(p, "SMASH", 251 + 10, 49, "#ffd23a");
  skyline(p, base, 41, "#190d32", ["#ffb84a", "#5af0ff"], [30, 92], [26, 50], 0.08);

  // Overhead railway with a lit train.
  p.rect(0, 196, TW, 7, "#3a2a5c").rect(0, 196, TW, 1, "#8a70c0").rect(0, 203, TW, 3, "#120a24");
  for (let x = 190; x < 460; x += 66) p.rect(x, 206, 9, base - 206, "#2a1c48").rect(x, 206, 2, base - 206, "#5a4488").line(x + 9, 222, x + 26, 206, "#2a1c48", 3).line(x, 222, x - 17, 206, "#2a1c48", 3);
  for (let k = 0; k < 4; k += 1) {
    const x = 196 + k * 64;
    p.rect(x, 174, 61, 21, "#c8d0e4").rect(x, 174, 61, 3, "#f4f8ff").rect(x, 188, 61, 3, "#e8344c").rect(x, 193, 61, 3, "#23203a").rect(x + 61, 180, 3, 10, "#23203a");
    for (let i = 0; i < 6; i += 1) p.rect(x + 4 + i * 9, 179, 7, 7, "#ffe28a").rect(x + 4 + i * 9, 179, 7, 1, "#fff8d8");
  }

  shopfront(p, -14, 134, 92, base, "#6a3444", "#ff4a9c", "BONUS", "#ffb84a");
  shopfront(p, 120, 82, 150, base, "#3c4478", "#36e0f0", "BAR", "#7ae0d0");
  shopfront(p, 440, 92, 134, base, "#5a3a6a", "#ffd23a", "RAMEN", "#ffb84a");
  shopfront(p, 532, 122, 72, base, "#3a3a68", "#5af08a", "ARCADE", "#c08aff");
  // Water tower and tall signs on the roofs.
  p.rect(34, 78, 3, 16, "#1c1430").rect(62, 78, 3, 16, "#1c1430").rect(30, 48, 39, 30, "#7a4a38").poly([[26, 48], [73, 48], [50, 32]], "#4a2c30");
  for (let x = 34; x < 68; x += 6) p.rect(x, 48, 1, 30, "#5a3428");
  p.rect(30, 56, 39, 1, "#c8885c").rect(30, 70, 39, 1, "#c8885c");
  for (const [x, y, c, s] of [[106, 104, "#ffd23a", "FIGHT"], [524, 92, "#ff4a9c", "SMASH"]]) {
    p.rect(x, y, 22, 86, "#0c0818").frame(x, y, 22, 86, c).glow(x + 11, y + 43, 48, c, 0.26, 4);
    [...s].forEach((ch, i) => text(p, ch, x + 8, y + 8 + i * 15, "#ffffff", 2));
  }

  // Pavement and wet road.
  p.rect(0, base, TW, 9, "#5a4a80").rect(0, base, TW, 2, "#a894d8").rect(0, base + 9, TW, 2, "#120a24");
  p.gradientV(0, base + 11, TW, TH - base - 11, ["#241a40", "#2c2050", "#342860"], 4);
  for (const [x, w, c] of [[14, 84, "#ff4a9c"], [134, 48, "#36e0f0"], [454, 58, "#ffd23a"], [546, 84, "#5af08a"]]) {
    for (let k = 0; k < 9; k += 1) p.overRect(x + ((k * 7) % 5) * 2 - k, base + 14 + k * 6, w - k * 4, 2, c, 0.42 - k * 0.03);
  }
  for (let x = -20; x < TW; x += 96) p.poly([[x + 6, 330], [x + 54, 330], [x + 50, 336], [x, 336]], "#e8dcff");
  // Tonight's victims.
  p.blit(drawFront("racer", 0, 1, 0), 204, 240).blit(drawFront("lowrider", 0, 2, 1), 316, 246, { flip: true });
  return p;
}
