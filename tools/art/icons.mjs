// Skill icons, logo and app icon.
import path from "node:path";
import { Pix, mix, shade, rng } from "./pix.mjs";
import { EFFECTS } from "../../src/game/data/effects.js";
import { FRAME_INDEX, SHEET_COLS, CELL_W, CELL_H } from "../../src/game/data/frames.js";

const IW = 40;
const IH = 44;

function frameOf(out, fighter, name) {
  const sheet = Pix.load(path.join(out, "fighters", `${fighter}.png`));
  const i = FRAME_INDEX[name];
  // Leave out the empty border of the cell, so offsets below stay small.
  return sheet.crop((i % SHEET_COLS) * CELL_W + 8, Math.floor(i / SHEET_COLS) * CELL_H + 8, CELL_W - 16, CELL_H - 8);
}

function effectOf(out, name, k) {
  const { w, h } = EFFECTS[name];
  return Pix.load(path.join(out, "effects", `${name}.png`)).crop(k * w, 0, w, h);
}

function finishFrame(p, border) {
  p.frame(0, 0, IW, IH, "#07060c").frame(1, 1, IW - 2, IH - 2, border).frame(2, 2, IW - 4, IH - 4, shade(border, -0.35));
  p.rect(1, 1, IW - 2, 1, shade(border, 0.45)).rect(1, 1, 1, IH - 2, shade(border, 0.25));
  for (const [x, y] of [[0, 0], [IW - 1, 0], [0, IH - 1], [IW - 1, IH - 1]]) p.set(x, y, null);
  return p;
}

const speedLines = (p, color, seed, n = 16) => {
  const r = rng(seed);
  for (let i = 0; i < n; i += 1) p.overRect(r.int(-4, 34), r.int(4, 39), r.int(6, 18), 1, color, 0.55);
};
const rays = (p, cx, cy, color, n = 14, seed = 1) => {
  const r = rng(seed);
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2 + r.range(-0.1, 0.1);
    const len = r.range(12, 34);
    for (let d = 4; d < len; d += 1) p.over(cx + Math.cos(a) * d, cy + Math.sin(a) * d, color, 0.75);
  }
};
const bolt = (p, x, y0, y1, seed, w = 2) => {
  const r = rng(seed);
  for (let y = y0; y < y1; y += 1) {
    if (y % 4 === 0) x += r.int(-3, 3);
    p.rect(x - 1, y, w + 2, 1, "#4ab8ff").rect(x, y, w, 1, "#f4ffff");
  }
};
const flames = (p, x0, x1, base, height, seed) => {
  const r = rng(seed);
  for (let x = x0; x <= x1; x += 1) {
    const h = height * (0.55 + 0.45 * Math.abs(Math.sin(x * 0.7 + seed))) + r.range(-2, 2);
    for (let y = 0; y < h; y += 1) {
      const t = y / h;
      p.over(x, base - y, t < 0.3 ? "#fff0a0" : t < 0.6 ? "#ffb02e" : t < 0.85 ? "#f4641a" : "#a82412");
    }
  }
};
const star = (p, x, y, s, c = "#e6edf4") => {
  p.line(x - s, y, x + s, y, c).line(x, y - s, x, y + s, c).rect(x - 1, y - 1, 3, 3, c).set(x, y, "#23232c");
};

export function buildIcons(out) {
  const save = (name, pix) => pix.save(path.join(out, "icons", `${name}.png`));
  const spr = (f, n) => frameOf(out, f, n);
  const eff = (name, k = 0) => effectOf(out, name, k);

  const make = (id, border, sky, back, fighter, frame, [ox, oy] = [0, 0], front = null, flip = false) => {
    const p = new Pix(IW, IH).gradientV(0, 0, IW, IH, sky, 6);
    back?.(p);
    if (fighter) p.blit(spr(fighter, frame), ox, oy, { flip });
    front?.(p);
    save(id, finishFrame(p, border));
  };

  // Buster
  make("impactBurst", "#6fd06a", ["#10281c", "#2c6a3a"], (p) => {
    rays(p, 29, 20, "#fff0a0", 18, 6);
    p.poly([[29, 7], [32, 15], [39, 13], [35, 20], [39, 28], [32, 26], [29, 34], [26, 26], [19, 29], [23, 21], [18, 13], [26, 15]], "#ffb02e").poly([[29, 12], [31, 17], [35, 17], [33, 21], [35, 25], [31, 24], [29, 28], [27, 24], [23, 25], [25, 21], [23, 17], [27, 17]], "#fff6c0");
  }, "buster", "cast1", [-40, -22], (p) => {
    for (const [x, y, n] of [[33, 5, 4], [36, 33, 4], [24, 35, 3], [20, 7, 3]]) p.rect(x, y, n, n, "#8a5a34").rect(x, y, n, 1, "#d2904e").rect(x + n - 1, y, 1, n, "#4a2416");
  });
  make("meteorPunch", "#6a94e8", ["#0c1236", "#2c3c8a", "#8a3a5a"], (p) => {
    for (let k = 0; k < 6; k += 1) p.line(2 + k * 5, 44, 12 + k * 4, 20 + (k % 3) * 4, ["#f4641a", "#ffb02e", "#fff0a0"][k % 3], 2);
    p.ellipse(23, 13, 11, 11, "#a82412").ellipse(23, 12, 9, 9, "#f4641a").ellipse(23, 11, 7, 7, "#ffb02e").ellipse(23, 10, 4, 4, "#fff6c0");
  }, "buster", "rise1", [-22, -9], (p) => {
    for (const [x, y] of [[8, 10], [35, 25], [6, 27], [36, 6]]) p.rect(x, y, 2, 2, "#ffe27a");
  });
  make("breaker", "#ff5a4a", ["#2a0c16", "#6a1a24"], (p) => {
    p.poly([[27, 3], [37, 5], [37, 41], [28, 39]], "#7788a0").poly([[27, 3], [30, 4], [31, 40], [28, 39]], "#b4c4d2");
    for (const [x0, y0, x1, y1] of [[30, 20, 37, 9], [30, 20, 38, 18], [30, 20, 37, 32], [30, 20, 32, 6], [30, 20, 32, 38]]) p.line(x0, y0, x1, y1, "#171b24");
    p.ellipse(30, 20, 5, 6, "#ffb02e").ellipse(30, 20, 3, 4, "#fff6c0");
  }, "buster", "punch1", [-39, -20], (p) => {
    for (const [x, y] of [[22, 8], [24, 33], [33, 12], [34, 28]]) p.poly([[x, y], [x + 4, y + 1], [x + 2, y + 5]], "#d6e0e8");
  });
  make("accelerate", "#5fdcff", ["#0a1c3a", "#1a5a8a"], (p) => {
    speedLines(p, "#a8f0ff", 12, 20);
    for (const [k, a] of [[18, 0.25], [9, 0.45]]) p.blit(spr("buster", "dash").map(() => "#5fdcff"), -28 - k, -22, { alpha: a });
  }, "buster", "dash", [-27, -22]);

  // Jade
  make("quakeStomp", "#6fc24e", ["#1b2f2a", "#5a7a3a"], (p) => {
    p.rect(0, 34, IW, 10, "#6b4a30").rect(0, 34, IW, 1, "#b08050");
    for (const [x, h] of [[4, 12], [9, 7], [31, 9], [35, 15]]) p.poly([[x - 3, 35], [x, 35 - h], [x + 3, 35]], "#8a6a4a").line(x, 35 - h, x + 2, 34, "#c8a070");
  }, "jade", "crouch0", [-20, -28], (p) => {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i += 1) p.line(20 + s * 6, 37 + i * 2, 20 + s * (16 + i * 2), 35 + i * 3, "#ffe27a");
  });
  make("titanClap", "#8fd84a", ["#123018", "#2f6a34"], (p) => rays(p, 30, 22, "#d8ffb0", 18, 4), "jade", "cast1", [-34, -21], (p) => {
    for (const rad of [6, 10]) for (let a = -1.1; a < 1.1; a += 0.05) p.set(24 + Math.cos(a) * rad, 21 + Math.sin(a) * rad, rad === 6 ? "#ffffff" : "#b8f07a");
  });
  make("rampage", "#b04bc4", ["#2a0f34", "#7a2a5a"], (p) => {
    rays(p, 20, 20, "#ff6a5a", 20, 9);
    p.glow(20, 22, 22, "#ff4a4a", 0.6);
  }, "jade", "win", [-20, -16]);
  make("boulderToss", "#c8a86a", ["#26341c", "#5a7a34", "#a8a04a"], (p) => {
    rays(p, 20, 15, "#ffe9a0", 16, 8);
    p.rect(0, 40, IW, 4, "#5c4632").rect(0, 40, IW, 1, "#b89468");
  }, "jade", "win", [-21, 3], (p) => {
    p.blit(eff("boulder"), 5, 2);
    for (const [x, y] of [[4, 34], [34, 31], [7, 27], [31, 38]]) p.rect(x, y, 3, 3, "#8a7c70").rect(x, y, 3, 1, "#d8ccb8");
  });

  // Volt
  make("lightningDash", "#36c0f0", ["#0a1440", "#1f5aa8"], (p) => speedLines(p, "#a8f0ff", 5, 26), "volt", "dash", [-25, -22], (p) => {
    p.line(0, 30, 9, 26, "#f4ffff").line(9, 26, 7, 32, "#f4ffff").line(7, 32, 18, 27, "#ffe27a").line(0, 18, 8, 14, "#ffe27a").line(8, 14, 6, 20, "#f4ffff");
  });
  make("thunderfall", "#ffd83a", ["#0c0a2c", "#3a2a78"], (p) => {
    p.ellipse(8, 6, 9, 4, "#4a4488").ellipse(22, 5, 12, 5, "#5a549c").ellipse(34, 7, 8, 4, "#4a4488");
    bolt(p, 9, 8, 40, 3);
    bolt(p, 22, 8, 42, 7, 3);
    bolt(p, 33, 8, 38, 11);
    p.glow(22, 38, 14, "#8ae8ff", 0.8);
  }, null);
  make("overcharge", "#ffe27a", ["#1a1450", "#2a78c0"], (p) => p.glow(20, 22, 22, "#8af0ff", 0.8), "volt", "cast0", [-18, -20], (p) => {
    for (const [a, b, c, d] of [[4, 8, 10, 14], [35, 9, 29, 15], [5, 34, 11, 28], [36, 32, 30, 27]]) p.line(a, b, (a + c) / 2 + 2, (b + d) / 2 - 1, "#f4ffff").line((a + c) / 2 + 2, (b + d) / 2 - 1, c, d, "#ffe27a");
  });
  make("ballLightning", "#4aa8ff", ["#0c0f34", "#2a3c90"], (p) => p.glow(29, 21, 24, "#5ac8ff", 0.8), "volt", "cast1", [-43, -22], (p) => p.blit(eff("orb", 1), 13, 5));

  // Kira
  make("shurikenFan", "#d8283c", ["#1a1030", "#4a2a5c"], (p) => speedLines(p, "#c8a8e8", 8, 10), "kira", "punch1", [-34, -20], (p) => {
    star(p, 26, 11, 4);
    star(p, 32, 21, 4);
    star(p, 26, 32, 4);
  });
  make("shadowClones", "#8a5ad0", ["#120c24", "#3a2458"], null, null, null, [0, 0], (p) => {
    const f = spr("kira", "idle0");
    const ghost = f.map((c) => mix(c, "#a884ff", 0.7));
    p.blit(ghost, -32, -22, { alpha: 0.7 }).blit(ghost, -7, -22, { alpha: 0.7 }).blit(f, -20, -18);
  });
  make("vanishStrike", "#5af0c0", ["#0c1a24", "#1f4a4c"], (p) => {
    for (const [x, y, r] of [[9, 30, 7], [15, 34, 6], [5, 24, 5]]) p.ellipse(x, y, r, r * 0.8, "#6a7a8c").ellipse(x - 1, y - 1, r * 0.6, r * 0.5, "#a8b8c4");
  }, "kira", "jumpKick", [-14, -20], (p) => {
    for (let i = 0; i < 30; i += 1) p.rect(6 + i, 36 - i * 0.95, 1, i > 6 && i < 24 ? 3 : 1, "#eafff8");
  });
  make("paperBombs", "#ff8a4a", ["#1a1030", "#5a2440"], (p) => {
    rays(p, 34, 22, "#ffb02e", 14, 12);
    speedLines(p, "#c8a8e8", 15, 8);
  }, "kira", "punch2", [-41, -20], (p) => {
    p.blit(eff("kunai"), 17, 5).blit(eff("kunai", 1), 19, 30).blit(eff("kunai"), 20, 17);
  });

  // Ember
  make("flameWave", "#f4641a", ["#2a0a10", "#7a2414"], null, "ember", "cast1", [-36, -22], (p) => {
    flames(p, 17, 38, 41, 24, 3);
    flames(p, 8, 20, 41, 10, 5);
  });
  make("risingInferno", "#ffb02e", ["#1c0a18", "#8a2a14"], (p) => {
    for (let y = 4; y < 42; y += 1) for (let k = 0; k < 3; k += 1) p.rect(20 + Math.sin(y * 0.36 + k * 2.1) * (4 + y * 0.28) - 1, y, 3, 1, ["#f4641a", "#ffb02e", "#fff0a0"][k]);
  }, "ember", "rise1", [-20, -9]);
  make("ignite", "#ff5a3a", ["#3a0c10", "#c8481c"], (p) => flames(p, 2, 37, 42, 36, 2), "ember", "win", [-20, -13]);
  make("phoenixDive", "#ffc23a", ["#24081a", "#7a1c24", "#d8501c"], (p) => speedLines(p, "#ff9a3a", 21, 14), null, null, [0, 0], (p) => p.blit(eff("phoenix"), -41, -4));

  // MEK-7
  make("rocketPunch", "#f08a24", ["#10182a", "#3a4a6a"], (p) => speedLines(p, "#ffb02e", 6, 8), "mek", "cast0", [-34, -18], (p) => {
    p.bevel(23, 17, 11, 9, "#93a7b8").rect(32, 18, 4, 7, "#d6e6ec").rect(26, 17, 2, 9, "#f08a24");
    flames(p, 14, 22, 25, 6, 4);
    p.rect(15, 19, 8, 4, "#ffb02e").rect(18, 20, 5, 2, "#fff6c0");
  });
  make("laserBeam", "#ff3a5a", ["#0c1020", "#3a1a3a"], (p) => {
    p.glow(36, 16, 18, "#ff5a7a", 0.6);
  }, "mek", "idle0", [-31, -17], (p) => {
    p.rect(18, 12, 22, 9, "#a8142e").rect(18, 13, 22, 7, "#ff3a5a").rect(18, 15, 22, 3, "#ffe0e8").ellipse(18, 16, 4, 5, "#ff8aa0").ellipse(18, 16, 2, 3, "#ffffff");
  });
  make("missileSalvo", "#a8b8c8", ["#162034", "#5a6a7c"], null, "mek", "crouch0", [-30, -16], (p) => {
    for (const [x, y] of [[8, 7], [28, 5], [27, 22]]) {
      p.line(x - 6, y - 6, x, y, "#e8e4dc", 2).poly([[x, y], [x + 7, y + 2], [x + 9, y + 9], [x + 2, y + 7]], "#d6e0e8").rect(x + 6, y + 6, 4, 4, "#d8392a").rect(x - 2, y - 2, 3, 3, "#ffb02e");
    }
  });
  make("drillRush", "#ffb84a", ["#1a1420", "#5a3424"], (p) => {
    p.glow(38, 28, 20, "#ff9a3a", 0.7);
  }, "mek", "punch1", [-46, -23], (p) => {
    p.blit(eff("drill", 1), 0, 16);
    for (const [x, y, c] of [[33, 14, "#ffffff"], [36, 19, "#ffd83a"], [30, 10, "#ff9a3a"], [35, 38, "#ffd83a"], [31, 41, "#ffffff"], [25, 13, "#ffd83a"]]) p.rect(x, y, 2, 2, c);
  });

  buildLogo().save(path.join(out, "ui/logo.png"));
  Pix.strip(PAD_ICONS.map(padIcon)).save(path.join(out, "ui/pad.png"));
  Pix.strip([chest(false), chest(true)]).save(path.join(out, "ui/chest.png"));

  const app = new Pix(64, 64).gradientV(0, 0, 64, 64, ["#ffd83a", "#f4641a", "#a81c3a"], 8);
  for (let y = 0; y < 64; y += 1) for (let x = 0; x < 64; x += 1) if (Math.floor(((Math.atan2(y - 32, x - 26) + Math.PI) / Math.PI) * 9) % 2) app.over(x, y, "#ffffff", 0.16);
  app.blit(spr("buster", "cast1"), -17, -17);
  app.scale(3).save(path.join(out, "ui/icon-192.png"));
  app.scale(8).save(path.join(out, "ui/icon-512.png"));
}

/** Pictures on the touch buttons, in the order of PAD_ICONS in src/ui/components/PadIcon.jsx. "#" is light, "+" is shaded. */
const PAD_ICONS = [
  // punch
  ["................", ".##.###.###.##..", "###.###.###.###.", "###.###.###.###.", "###.###.###.###.", "+++.+++.+++.###.", "###############.", "###############.", "##########+####.", "##########+####.", ".+++++++++#####.", ".#############..", "..###########...", "...#########....", "...+++++++++....", "...#########...."],
  // kick
  ["...######.......", "...######.......", "...++++++.......", "...######.......", "...######.......", "...######.......", "...#######......", "...########.....", "...##########...", "...############.", "...#############", "...#############", "...++++++++++++.", "...#####..#####.", "...#####..#####.", "................"],
  // jump
  [".......##.......", "......####......", ".....######.....", "....########....", "...##########...", "..############..", ".##############.", ".....######.....", ".....######.....", ".....######.....", ".....++++++.....", "................", "...##########...", "...##########...", "...++++++++++...", "................"],
  // dash
  ["................", ".###....###.....", "..###....###....", "...###....###...", "....###....###..", ".....###....###.", "......###....###", "......###....###", ".....###....###.", "....###....###..", "...###....###...", "..###....###....", ".+++....+++.....", "................", "................", "................"],
  // super
  [".......##.......", ".......##.......", "......####......", "......####......", ".....######.....", "################", ".##############.", "..############..", "...##########...", "...##########...", "...##########...", "..############..", "..#####..#####..", ".++++......++++.", ".++..........++.", "................"],
  // pause
  ["................", "................", "..#####..#####..", "..#####..#####..", "..#####..#####..", "..#####..#####..", "..#####..#####..", "..#####..#####..", "..#####..#####..", "..#####..#####..", "..#####..#####..", "..#####..#####..", "..+++++..+++++..", "................", "................", "................"],
];
function padIcon(rows) {
  const p = new Pix(18, 18);
  rows.forEach((row, y) => [...row].forEach((c, x) => c !== "." && p.set(x + 1, y + 1, c === "#" ? "#ffffff" : "#c9bfe6")));
  return p.outline("#0b0910");
}

/** The treasure chest of the weekly reward: closed, then open. */
function chest(open) {
  const p = new Pix(30, 28);
  const [wood, dark, gold, shine] = ["#9a5a2c", "#6a3818", "#ffc83a", "#fff0a0"];
  p.rect(2, 14, 26, 13, wood).rect(2, 23, 26, 4, dark);
  if (open) {
    p.rect(2, 1, 26, 7, dark).rect(4, 3, 22, 4, "#3a1c10").rect(2, 8, 26, 6, "#1a0c0a");
    for (const [x, y] of [[5, 10], [9, 8], [13, 9], [17, 7], [21, 9], [24, 11], [7, 12], [15, 11], [20, 12]]) p.rect(x - 1, y, 4, 3, gold).rect(x, y, 1, 1, shine);
  } else p.rect(2, 6, 26, 8, shade(wood, 0.15)).rect(4, 4, 22, 2, shade(wood, 0.3)).rect(2, 13, 26, 1, "#1a0c0a");
  for (const x of [2, 25]) p.rect(x, open ? 14 : 6, 3, open ? 13 : 21, gold);
  p.rect(2, 26, 26, 1, "#a87a18").rect(13, open ? 15 : 11, 4, 6, gold).rect(14, open ? 17 : 13, 2, 2, "#3a1c10");
  return p.outline("#0b0910");
}

const GLYPHS = {
  S: [".#######.", "#########", "###...###", "###......", "########.", ".########", "......###", "###...###", "#########", ".#######."],
  O: [".#######.", "#########", "###...###", "###...###", "###...###", "###...###", "###...###", "###...###", "#########", ".#######."],
  N: ["###...###", "####..###", "#####.###", "#########", "#########", "###.#####", "###..####", "###...###", "###...###", "###...###"],
  G: [".#######.", "#########", "###...###", "###......", "###.#####", "###.#####", "###...###", "###...###", "#########", ".#######."],
  A: [".#######.", "#########", "###...###", "###...###", "#########", "#########", "###...###", "###...###", "###...###", "###...###"],
  M: ["###...###", "####.####", "#########", "#########", "###.#.###", "###...###", "###...###", "###...###", "###...###", "###...###"],
  E: ["#########", "#########", "###......", "###......", "#######..", "#######..", "###......", "###......", "#########", "#########"],
  B: ["########.", "#########", "###...###", "###...###", "########.", "#########", "###...###", "###...###", "#########", "########."],
  U: ["###...###", "###...###", "###...###", "###...###", "###...###", "###...###", "###...###", "###...###", "#########", ".#######."],
};

function buildLogo() {
  const word = (str, s, stops, side) => {
    const mask = new Pix(str.length * 10 * s + 4, 10 * s + 2);
    [...str].forEach((ch, n) => GLYPHS[ch].forEach((row, j) => [...row].forEach((c, i) => c === "#" && mask.rect(1 + n * 10 * s + i * s, 1 + j * s, s, s, "#ffffff"))));
    const p = new Pix(mask.w + 8, mask.h + 12);
    for (let d = 5; d > 0; d -= 1) p.blit(mask.map(() => (d > 3 ? shade(side, -0.45) : side)), 3, 3 + d);
    const ramp = new Pix(1, mask.h).gradientV(0, 0, 1, mask.h, stops, stops.length * 2);
    const face = mask.map((_, x, y) => ramp.get(0, y));
    for (let y = 0; y < mask.h; y += 1) {
      for (let x = 0; x < mask.w; x += 1) {
        if (!mask.alpha(x, y)) continue;
        if (!mask.alpha(x, y - 1) || !mask.alpha(x - 1, y)) face.set(x, y, "#fffbe0");
        else if (!mask.alpha(x, y + 1) || !mask.alpha(x + 1, y)) face.set(x, y, shade(stops[stops.length - 1], -0.25));
      }
    }
    return { p: p.blit(face, 3, 3), face };
  };
  const top = word("BONUS", 4, ["#fff3a0", "#ffc83a", "#f4641a", "#c81c2a"], "#6a0c20").p;
  const bottom = word("GAME", 3, ["#e9fbff", "#7ae0ff", "#2a8ad8"], "#123a7a").p;
  const logo = new Pix(top.w - 1, top.h + bottom.h - 6);
  // Cracks and knocked-out chips across the big word.
  const r = rng(42);
  for (const [sx, sy, dir] of [[56, 4, 1], [120, 44, -1], [172, 5, 1], [22, 42, -1]]) {
    let x = sx;
    let y = sy;
    for (let i = 0; i < 34; i += 1) {
      top.tint(x, y, "#3a0812").tint(x + 1, y, "#fff3c0", 0.4);
      y += dir;
      x += r.int(-1, 2);
    }
  }
  for (const [x, y] of [[94, 5], [34, 41], [196, 12], [142, 42]]) [[0, 0], [1, 0], [0, 1], [2, 1], [1, 2], [-1, 1]].forEach(([a, b]) => top.set(x + a, y + b, "#3a0812"));
  // A gold star on each side fills the room next to the shorter word.
  const star = (cx, cy) => {
    const points = (r0) => Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = i % 2 ? r0 * 0.45 : r0;
      return [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
    });
    for (let d = 4; d > 0; d -= 1) logo.poly(points(14).map(([x, y]) => [x, y + d]), "#7a3a0c");
    logo.poly(points(14), "#ffb02e").poly(points(9).map(([x, y]) => [x - 1, y - 1]), "#ffe27a");
  };
  star(21, top.h + 9);
  star(logo.w - 21, top.h + 9);
  logo.blit(bottom, Math.round((logo.w - bottom.w) / 2) + 3, top.h - 9).blit(top, 3, 0);
  return logo.outline("#07060c").outline("#07060c");
}
