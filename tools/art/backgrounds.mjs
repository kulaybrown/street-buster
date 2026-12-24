// Stage backdrops, 480x260. The fighter's feet sit on row 234, floor begins near row 198.
// Each stage has a `near` layer and usually a `far` layer that scrolls slower.
import path from "node:path";
import { Pix, mix, shade, rng } from "./pix.mjs";
import { drawSide } from "./cars-side.mjs";
import { FLOOR, H, W, brickWall, chainLink, crack, patron, shadeTop, skyline, slabs, stones, text, textWidth, windowPane } from "./paint.mjs";
import { cage, garage, title } from "./scenes.mjs";

function alley() {
  const far = new Pix(W, H);
  far.gradientV(0, 0, W, 210, ["#090b22", "#1c1440", "#4a1f58", "#8c3560"], 12);
  const r = rng(12);
  for (let i = 0; i < 90; i += 1) far.set(r.int(0, W), r.int(0, 110), r.pick(["#ffffff", "#8fa0e0", "#c9b8f0"]));
  far.glow(250, 62, 58, "#ffe9c0", 0.45, 6).ellipse(250, 62, 17, 17, "#fff2cf").ellipse(245, 58, 3, 3, "#e6d3a6").ellipse(256, 66, 4, 4, "#e6d3a6").ellipse(252, 54, 2, 2, "#e6d3a6");
  skyline(far, 204, 4, "#2a1a48", ["#ffcf6a", "#ff8ac0", "#6a5a9a"], [60, 130], [14, 30], 0.12);
  skyline(far, 210, 9, "#170f2c", ["#ffd98a", "#ffb050"], [30, 92], [16, 34], 0.07);

  const p = new Pix(W, H);
  // Left tenement.
  brickWall(p, 0, 0, 176, FLOOR, "#5b2f3c", 21);
  p.rect(172, 0, 5, FLOOR, "#2a1622").rect(0, 118, 176, 4, "#3a1d2a").rect(0, 117, 176, 1, "#8a5260");
  [[14, 22, 1], [54, 22, 0], [96, 22, 1], [136, 22, 0], [14, 72, 0], [54, 72, 1], [96, 72, 0], [136, 72, 1]].forEach(([x, y, on]) => windowPane(p, x, y, 20, 28, on ? "#ffb84a" : null));
  // Fire escape.
  for (const y of [56, 106]) {
    p.rect(44, y, 84, 3, "#1a1622").rect(44, y, 84, 1, "#4a4458");
    for (let i = 0; i < 15; i += 1) p.rect(46 + i * 6, y - 12, 1, 12, "#2a2536");
    p.rect(44, y - 13, 84, 1, "#4a4458");
  }
  for (let i = 0; i < 16; i += 1) p.rect(112 - i * 2, 59 + i * 3, 9, 1, "#3a3448");
  // Shutter door.
  p.rect(18, 134, 52, 64, "#17131f");
  for (let i = 0; i < 15; i += 1) p.rect(20, 136 + i * 4, 48, 3, i % 2 ? "#4a5264" : "#566076").rect(20, 138 + i * 4, 48, 1, "#2a303e");
  text(p, "KEEP OUT", 27, 158, "#ff5a6a");
  // Dumpster.
  p.bevel(92, 166, 58, 34, "#2c6a54").rect(90, 160, 62, 7, "#1c4638").rect(90, 160, 62, 1, "#5aa886").rect(98, 174, 46, 2, "#1f4d3d").rect(98, 184, 46, 2, "#1f4d3d").rect(96, 200, 6, 4, "#0b0910").rect(140, 200, 6, 4, "#0b0910");
  p.ellipse(106, 158, 9, 5, "#23202e").ellipse(120, 157, 8, 6, "#2e2a3c").ellipse(103, 156, 3, 1.5, "#4a4458");
  // Right building + neon.
  brickWall(p, 330, 0, 150, FLOOR, "#3c3a5e", 33);
  p.rect(327, 0, 4, FLOOR, "#1a1830").rect(330, 124, 150, 4, "#26244a");
  [[346, 20, 1], [388, 20, 1], [434, 20, 0], [346, 72, 0], [434, 72, 1]].forEach(([x, y, on]) => windowPane(p, x, y, 22, 30, on ? "#7ae0d0" : null));
  p.rect(382, 62, 40, 50, "#120e1c").frame(382, 62, 40, 50, "#ff4a9c").glow(402, 87, 60, "#ff4a9c", 0.35, 5);
  text(p, "BAR", 387, 68, "#ffd0e8", 2);
  text(p, "24", 391, 86, "#5af0ff", 2);
  p.poly([[395, 106], [409, 106], [402, 100]], "#ffe27a");
  p.rect(352, 140, 34, 58, "#120e1c").rect(355, 143, 28, 55, "#5a2f28").rect(359, 149, 20, 16, "#ffcf7a").rect(378, 172, 2, 4, "#ffe27a").glow(369, 157, 30, "#ffb84a", 0.35);
  p.rect(410, 144, 58, 34, "#0d0b16").rect(412, 146, 54, 30, "#3a2a58").glow(439, 160, 34, "#b04cff", 0.4);
  for (let i = 0; i < 7; i += 1) p.rect(416 + i * 7, 158 - (i % 3) * 2, 3, 14 + (i % 3) * 2, ["#5af0c0", "#ffd86a", "#ff7a8c"][i % 3]);
  // Chain-link in the gap.
  chainLink(p, 177, 132, 327, FLOOR, "#37334f", 10);
  p.rect(177, 130, 150, 2, "#5e587c").rect(226, 128, 3, 70, "#5e587c").rect(276, 128, 3, 70, "#5e587c");
  p.gradientV(0, FLOOR, W, H - FLOOR, ["#322e4a", "#3c3856", "#4a4560"], 5);
  slabs(p, [214, 230, 250], 72, "#2a2742", "#544e6c");
  crack(p, 120, 222, 7, "#26233a", 4);
  crack(p, 420, 242, 6, "#26233a", 9);
  p.rect(0, FLOOR, W, 5, "#4e4a68").rect(0, FLOOR, W, 1, "#7c769a").rect(0, FLOOR + 5, W, 2, "#1c1a2c");
  // Puddles pick up the neon.
  for (const [x, y, rx, c] of [[396, 226, 40, "#c23a80"], [210, 246, 34, "#3a4a8a"], [64, 238, 26, "#8a5a3a"]]) p.ellipse(x, y, rx, 4, mix("#242040", c, 0.45)).ellipse(x - 5, y - 1, rx * 0.6, 1.4, mix("#242040", c, 0.85));
  p.ellipse(290, 222, 14, 3, "#1b1928").ellipse(290, 221, 12, 2, "#3c384e");
  shadeTop(p);
  return { far, near: p };
}

function docks() {
  const far = new Pix(W, H);
  far.gradientV(0, 0, W, 158, ["#1f1a4c", "#5a2a6a", "#c2476a", "#f58a4e", "#ffd07a"], 14);
  far.glow(232, 146, 96, "#fff0b0", 0.7, 7).ellipse(232, 146, 26, 26, "#fff3c4");
  const r = rng(8);
  for (let i = 0; i < 9; i += 1) {
    const x = r.int(-10, W);
    const y = r.int(28, 112);
    for (let k = 0; k < 4; k += 1) far.overRect(x + r.int(-14, 14), y + k * 2, r.int(24, 70), 2, k < 2 ? "#ffb48a" : "#a8406a", 0.4);
  }
  // Sea with sun glints.
  far.gradientV(0, 158, W, 44, ["#e07a56", "#8a3f6a", "#3a2a5c"], 7);
  for (let i = 0; i < 150; i += 1) {
    const y = r.int(159, 200);
    const d = Math.abs(r.range(-1, 1)) * (12 + (y - 158) * 2.4);
    far.rect(232 + (r.chance(0.5) ? d : -d), y, r.int(4, 12), 1, r.chance(0.6) ? "#ffe2a0" : "#ffab70");
  }
  // Ship and cranes on the horizon.
  far.poly([[20, 148], [150, 148], [140, 162], [30, 162]], "#3a1d44").rect(34, 134, 12, 14, "#4a2552").rect(24, 128, 5, 20, "#3a1d44");
  for (let i = 0; i < 10; i += 1) far.rect(54 + i * 9, 141 - (i % 3) * 4, 8, 8 + (i % 3) * 4, ["#5a2c5a", "#6a3458", "#4a2552"][i % 3]);
  for (const [x, s] of [[330, 1], [398, 1.25]]) {
    const c = "#331a40";
    far.rect(x, 160 - 78 * s, 4, 78 * s, c).rect(x + 22 * s, 160 - 78 * s, 4, 78 * s, c).rect(x - 44 * s, 160 - 82 * s, 92 * s, 4, c).line(x + 12 * s, 160 - 112 * s, x - 42 * s, 160 - 82 * s, c).line(x + 12 * s, 160 - 112 * s, x + 46 * s, 160 - 82 * s, c).rect(x + 11 * s, 160 - 112 * s, 3, 32 * s, c).line(x - 26 * s, 160 - 80 * s, x - 26 * s, 160 - 44 * s, c).rect(x - 32 * s, 160 - 44 * s, 13, 6, c);
  }

  const p = new Pix(W, H);
  const container = (x, y, w, h, c, label) => {
    p.rect(x, y, w, h, shade(c, -0.45));
    for (let i = 2; i < w - 2; i += 4) p.rect(x + i, y + 3, 2, h - 6, c).rect(x + i + 2, y + 3, 1, h - 6, shade(c, -0.2)).rect(x + i, y + 3, 1, h - 6, shade(c, 0.18));
    p.rect(x, y, w, 3, shade(c, 0.12)).rect(x, y, w, 1, shade(c, 0.42)).rect(x, y + h - 3, w, 3, shade(c, -0.3)).rect(x, y, 2, h, shade(c, 0.05)).rect(x + w - 2, y, 2, h, shade(c, -0.5));
    if (label) text(p, label, x + 12, y + 14, shade(c, 0.7), 2);
  };
  container(-30, 72, 128, 42, "#2c6f8a", "  SEA");
  container(-12, 114, 128, 42, "#b8482f", "BUSTER");
  container(-42, 156, 128, 42, "#c98a2c", "  BONUS");
  container(86, 156, 62, 42, "#3f7a52", null);
  container(392, 72, 128, 42, "#7a3f8a", "ZOOM");
  container(372, 114, 128, 42, "#3a5aa0", "IRON");
  container(354, 156, 128, 42, "#a83c44", "NEXUS");
  // Lamp poles.
  for (const x of [172, 326]) p.rect(x, 96, 3, 102, "#2a1c34").rect(x, 96, 1, 102, "#7a4c5a").rect(x - 8, 94, 19, 4, "#2a1c34").rect(x - 6, 98, 15, 2, "#fff0b0").glow(x + 1, 102, 34, "#ffe29a", 0.4);
  // Quay edge + planks.
  p.gradientV(0, FLOOR, W, H - FLOOR, ["#5a3440", "#7a4a48", "#8f5c50"], 6);
  for (const y of [198, 205, 214, 226, 241]) p.rect(0, y, W, 1, "#3a2030").rect(0, y + 1, W, 1, "#a8705c");
  const rr = rng(77);
  for (let i = 0; i < 5; i += 1) {
    const [y0, y1] = [[198, 205], [205, 214], [214, 226], [226, 241], [241, 260]][i];
    for (let x = rr.int(0, 40); x < W; x += rr.int(38, 84)) p.rect(x, y0 + 1, 1, y1 - y0, "#3a2030").set(x - 3, y0 + 3, "#2a1624").set(x + 3, y0 + 3, "#2a1624");
  }
  for (let i = 0; i < 26; i += 1) p.rect(rr.int(0, W), rr.pick([202, 210, 219, 233, 248]) + rr.int(-1, 2), rr.int(6, 16), 1, "#6a4048");
  for (const x of [128, 246, 340]) p.rect(x, 190, 10, 10, "#2a1c34").rect(x - 1, 188, 12, 4, "#4a3348").rect(x - 1, 188, 12, 1, "#a8707a");
  return { far, near: p };
}

function site() {
  const far = new Pix(W, H);
  far.gradientV(0, 0, W, 204, ["#2f74b0", "#6fb6d6", "#bfe6e4", "#fff0c4"], 12);
  const r = rng(31);
  for (let i = 0; i < 7; i += 1) {
    const x = r.int(0, W);
    const y = r.int(20, 96);
    for (let k = 0; k < 7; k += 1) far.ellipse(x + k * 8 - 24, y - Math.sin((k / 6) * Math.PI) * 7 + 5, 9, 6, "#ffffff");
    far.rect(x - 28, y, 56, 9, "#ffffff").rect(x - 31, y + 8, 62, 3, "#b9dfe8").rect(x - 24, y + 11, 48, 1, "#9ccbdc");
  }
  skyline(far, 206, 61, "#86b2c4", ["#b8dbe2", "#6d9cb2"], [40, 112], [18, 40], 0.4);
  skyline(far, 208, 67, "#5f8ca4", ["#9cc8d6", "#4c768e"], [22, 70], [20, 42], 0.4);

  const p = new Pix(W, H);
  const beam = (x, y, w, h, c = "#b8492c") => {
    p.rect(x, y, w, h, c);
    if (w > h) p.rect(x, y, w, 1, shade(c, 0.35)).rect(x, y + h - 1, w, 1, shade(c, -0.45)).rect(x, y + 2, w, 1, shade(c, -0.2));
    else p.rect(x, y, 1, h, shade(c, 0.35)).rect(x + w - 1, y, 1, h, shade(c, -0.45)).rect(x + 2, y, 1, h, shade(c, -0.2));
  };
  // Steel frame, left.
  for (const x of [8, 70, 132]) beam(x, 0, 7, FLOOR);
  for (const y of [22, 78, 134]) {
    beam(0, y, 168, 7);
    for (const x of [8, 70, 132]) p.rect(x - 2, y - 2, 11, 11, "#8a3320").set(x, y, "#ffc0a0").set(x + 6, y, "#ffc0a0").set(x, y + 6, "#ffc0a0").set(x + 6, y + 6, "#ffc0a0");
  }
  p.line(15, 78, 70, 29, "#8a3320", 2).line(77, 134, 132, 85, "#8a3320", 2);
  // Tarp and platform.
  for (let y = 0; y < 44; y += 1) for (let x = 0; x < 52; x += 1) p.set(17 + x, 86 + y + Math.round(Math.sin(x * 0.3) * 1.5), x % 9 < 4 ? "#3a78c0" : "#2f67aa");
  // Tower crane, right.
  const yel = "#eeb02c";
  p.rect(410, 0, 2, FLOOR, yel).rect(428, 0, 2, FLOOR, "#b87d18");
  for (let y = 0; y < FLOOR; y += 16) p.line(411, y, 428, y + 16, yel).line(428, y, 411, y + 16, "#b87d18").rect(410, y, 20, 1, yel);
  p.rect(180, 14, 300, 2, yel).rect(180, 26, 300, 2, "#b87d18");
  for (let x = 180; x < W; x += 14) p.line(x, 26, x + 7, 15, yel).line(x + 7, 15, x + 14, 26, "#b87d18");
  p.rect(412, 28, 26, 22, "#e8e4d0").rect(415, 31, 13, 11, "#4a90b8").rect(236, 28, 1, 56, "#3a3a44").rect(230, 28, 14, 4, "#3a3a44").rect(232, 84, 9, 7, "#d43c2c").rect(226, 91, 22, 5, "#8a96a4").rect(222, 96, 30, 6, "#a8b4c0");
  // Site fence + signs + mixer.
  for (let x = 168; x < W; x += 1) {
    const s = x % 6;
    p.rect(x, 164, 1, 34, s === 0 ? "#2f5f56" : s < 3 ? "#4c9484" : "#418274");
  }
  p.rect(168, 162, W - 168, 3, "#7cc4b0").rect(168, 178, W - 168, 2, "#2f5f56");
  p.bevel(258, 168, 44, 20, "#f2c230").rect(260, 170, 40, 16, "#f2c230");
  text(p, "DANGER", 268, 175, "#1b1016");
  p.ellipse(342, 176, 17, 16, "#e07a2c").ellipse(338, 172, 9, 8, "#ffab5a").rect(330, 190, 26, 5, "#3a3a44").ellipse(334, 197, 5, 5, "#23232c").ellipse(354, 197, 5, 5, "#23232c").poly([[352, 164], [366, 154], [370, 164], [358, 172]], "#b85a1c");
  // Dirt.
  p.gradientV(0, FLOOR, W, H - FLOOR, ["#a87848", "#c09058", "#b07f4c"], 6);
  p.rect(0, FLOOR, W, 1, "#6b4527").rect(0, FLOOR + 1, W, 1, "#d8ac74");
  for (const y of [210, 216, 244, 250]) for (let x = 0; x < W; x += 6) p.rect(x, y + ((x / 6) % 2), 4, 2, "#94683c");
  stones(p, 5, 15, FLOOR + 6, 252, ["#d0a878", "#b89068", "#9a7850"]);
  for (const x of [184, 392]) p.poly([[x, 204], [x + 5, 186], [x + 9, 186], [x + 14, 204]], "#f06a24").rect(x + 3, 192, 8, 3, "#ffffff").rect(x + 1, 199, 12, 2, "#ffffff").rect(x - 3, 204, 20, 3, "#a8430f");
  return { far, near: p };
}

function neon() {
  const far = new Pix(W, H);
  far.gradientV(0, 0, W, 206, ["#0a0720", "#1d0f45", "#45136a", "#a02a80"], 12);
  skyline(far, 206, 71, "#2c1558", ["#ff5ac0", "#5af0ff", "#8a5ad0"], [80, 170], [18, 36], 0.22);
  skyline(far, 208, 79, "#160b34", ["#ffb84a", "#5af0ff", "#ff5ac0"], [40, 120], [20, 40], 0.24);

  const p = new Pix(W, H);
  const shop = (x, w, wall, neonC, name, scale, glass) => {
    p.rect(x, 54, w, FLOOR - 54, wall).rect(x, 54, w, 3, shade(wall, 0.25)).rect(x + w - 2, 54, 2, FLOOR - 54, shade(wall, -0.5));
    for (let i = x + 10; i + 14 < x + w; i += 26) windowPane(p, i, 66, 14, 20, (i * 7) % 3 ? glass : null);
    p.rect(x + 6, 98, w - 12, 24, "#0c0818").frame(x + 6, 98, w - 12, 24, neonC).glow(x + w / 2, 110, w * 0.62, neonC, 0.4, 6);
    const tw = textWidth(name, scale);
    text(p, name, Math.round(x + (w - tw) / 2), 110 - Math.round(2.5 * scale), "#ffffff", scale);
    text(p, name, Math.round(x + (w - tw) / 2), 111 - Math.round(2.5 * scale), shade(neonC, 0.25), scale);
    for (let i = 0; i < w - 8; i += 1) p.rect(x + 4 + i, 126, 1, 9, Math.floor(i / 7) % 2 ? shade(neonC, -0.25) : "#f4ecff");
    p.rect(x + 4, 135, w - 8, 1, "#0c0818").rect(x + 8, 140, w - 34, 50, "#0c0818").gradientV(x + 10, 142, w - 38, 46, [shade(glass, 0.25), glass, shade(glass, -0.5)], 5);
    p.rect(x + w - 24, 140, 17, 58, "#0c0818").rect(x + w - 22, 142, 13, 56, shade(wall, -0.3)).rect(x + w - 20, 146, 9, 22, glass);
    const r = rng(x + 3);
    for (let i = 0; i < 6; i += 1) patron(p, Math.round(x + 16 + i * ((w - 46) / 6)), 188, r.int(14, 21));
  };
  shop(-6, 128, "#3a1f5c", "#ff4a9c", "RAMEN", 3, "#ffb84a");
  shop(124, 150, "#1f2a5e", "#36e0f0", "ARCADE", 4, "#8a6aff");
  shop(276, 110, "#4a1f3e", "#ffd23a", "KARAOKE", 2, "#ff6aa8");
  shop(388, 110, "#173c50", "#5af08a", "HOTEL", 3, "#5ad8c0");
  // Hanging vertical signs.
  for (const [x, c, s] of [[116, "#ffd23a", "SMASH"], [268, "#ff4a9c", "BONUS"], [380, "#36e0f0", "PIXEL"]]) {
    p.rect(x, 14, 15, 60, "#0c0818").frame(x, 14, 15, 60, c).glow(x + 7, 44, 38, c, 0.35, 5);
    [...s].forEach((ch, i) => text(p, ch, x + 5, 19 + i * 11, "#ffffff", 2 - 1));
  }
  for (const y of [30, 40]) for (let x = 0; x < W; x += 1) p.set(x, y + Math.round(Math.sin((x / W) * Math.PI * 3) * 6 + 4), "#0a0618");
  // Wet street: every shopfront leaves a ladder of light on the road.
  p.rect(0, FLOOR, W, 6, "#5a4a80").rect(0, FLOOR, W, 1, "#a894d8").rect(0, FLOOR + 6, W, 1, "#120a24");
  p.gradientV(0, FLOOR + 7, W, H - FLOOR - 7, ["#1d1238", "#261a48", "#30225a"], 4);
  for (const [x, w, glass, sign] of [[2, 94, "#ffb84a", "#ff4a9c"], [134, 114, "#8a6aff", "#36e0f0"], [286, 74, "#ff6aa8", "#ffd23a"], [398, 74, "#5ad8c0", "#5af08a"]]) {
    for (let k = 0; k < 9; k += 1) p.overRect(x + k * 2 + ((k * 5) % 4), FLOOR + 9 + k * 6, w - k * 6, 2, k < 5 ? glass : sign, 0.4 - k * 0.028);
  }
  for (let x = 10; x < W; x += 60) p.rect(x, 243, 34, 3, "#8a80b0");
  shadeTop(p, "#05030a", 0.35);
  return { far, near: p };
}

function scrapyard() {
  const far = new Pix(W, H);
  far.gradientV(0, 0, W, 206, ["#3a3f5c", "#8a6a6a", "#d8935c", "#ffd28a"], 12);
  far.glow(330, 120, 70, "#fff0c0", 0.6, 6).ellipse(330, 120, 15, 15, "#fff6d8");
  const r = rng(14);
  for (let x = -20; x < W; x += 1) {
    const h = 34 + Math.sin(x * 0.021) * 18 + Math.sin(x * 0.063 + 1) * 9 + r.range(0, 4);
    far.rect(x, 204 - h, 1, h, "#8a5a50");
    const h2 = 18 + Math.sin(x * 0.034 + 2) * 12 + Math.sin(x * 0.11) * 5 + r.range(0, 5);
    far.rect(x, 206 - h2, 1, h2, "#5c3c40");
  }

  const p = new Pix(W, H);
  // Dead cars from the game itself, squashed flat and faded by rust and dust.
  const dead = ["racer", "taxi", "lowriderTeal", "racerBlue", "police", "toxic", "lowrider", "racerGreen"].map((id) => drawSide(id, 2, 2, 2));
  const wreck = (i, x, y, flip, dark) => {
    const car = dead[i % dead.length];
    const flat = new Pix(car.w, 42);
    const top = 20;
    for (let yy = 0; yy < 42; yy += 1) for (let xx = 0; xx < car.w; xx += 1) flat.set(xx, yy, car.get(xx, top + Math.round((yy * (car.h - 4 - top)) / 41)));
    p.blit(flat.map((c) => mix(mix(c, "#7a4a36", 0.45), "#2a1a24", dark)), x, y, { flip });
  };
  const stack = (x, n, seed, dark) => {
    for (let k = n - 1; k >= 0; k -= 1) wreck(seed + k, x + ((k * 13 + seed * 5) % 13) - 6, 198 - 42 - (n - 1 - k) * 35, (k + seed) % 2 === 0, dark);
  };
  p.rect(0, 150, W, 48, "#3a2a2e");
  for (let x = 0; x < W; x += 9) p.rect(x, 142 + ((x * 7) % 5), 8, 56, x % 2 ? "#5c4038" : "#4c3632").rect(x, 142 + ((x * 7) % 5), 8, 1, "#8a6450");
  stack(-62, 5, 1, 0.56);
  stack(24, 3, 4, 0.46);
  stack(404, 5, 3, 0.56);
  stack(318, 3, 6, 0.46);
  text(p, "NO REFUNDS", 170, 160, "#c8a070", 2);
  // Crane mast.
  p.rect(176, 0, 4, 142, "#4a3a3c").rect(192, 0, 4, 142, "#3a2c30");
  for (let y = 0; y < 142; y += 14) p.line(178, y, 193, y + 14, "#5c484a").line(193, y, 178, y + 14, "#3a2c30");
  p.gradientV(0, FLOOR, W, H - FLOOR, ["#6b4a3c", "#87604a", "#7a5542"], 6);
  p.rect(0, FLOOR, W, 1, "#3a2620");
  stones(p, 9, 14, FLOOR + 5, 252, ["#a87c5c", "#8a6450", "#9aa4ac"]);
  for (const [x, y, rx] of [[120, 240, 30], [330, 224, 22], [430, 246, 26]]) p.ellipse(x, y, rx, 4, "#3a2a2c").ellipse(x - 4, y - 1, rx * 0.5, 1.2, "#6a5a78");
  return { far, near: p };
}

function foundry() {
  const far = new Pix(W, H);
  far.gradientV(0, 0, W, 206, ["#0c070e", "#221018", "#4a1518", "#8a2a18"], 12);
  // Tall furnace windows.
  for (let i = 0; i < 6; i += 1) {
    const x = 20 + i * 80;
    far.rect(x, 52, 34, 100, "#140a10").gradientV(x + 2, 54, 30, 96, ["#7a2214", "#e8581c", "#ffc24a"], 7);
    for (let k = 1; k < 3; k += 1) far.rect(x + k * 11, 52, 2, 100, "#140a10");
    for (let k = 1; k < 5; k += 1) far.rect(x, 52 + k * 20, 34, 2, "#140a10");
    far.glow(x + 17, 110, 52, "#ff7a2c", 0.35, 5);
  }
  const p = new Pix(W, H);
  const steel = "#3a3038";
  // Roof girders and catwalk.
  p.rect(0, 0, W, 9, "#1c141a").rect(0, 9, W, 2, "#5a464c");
  for (let x = 0; x < W; x += 30) p.line(x, 11, x + 15, 28, "#241a22", 3).line(x + 15, 28, x + 30, 11, "#241a22", 3);
  p.rect(0, 28, W, 4, "#2c2028").rect(0, 28, W, 1, "#6a5258");
  for (const x of [0, 156, 312, 464]) p.bevel(x, 32, 16, FLOOR - 32, steel, "#6a5860", "#1a1218").rect(x + 6, 32, 4, FLOOR - 32, "#2a2028");
  // Molten pour.
  const pour = (x, w) => {
    p.glow(x + w / 2, 150, 86, "#ff7a2c", 0.5, 7);
    p.poly([[x - 24, 44], [x + w + 24, 44], [x + w + 14, 78], [x - 14, 78]], "#4a3c44").rect(x - 26, 42, w + 52, 4, "#7a666e").rect(x - 20, 46, w + 40, 2, "#ffb84a");
    for (let y = 76; y < 176; y += 1) for (let i = 0; i < w; i += 1) p.set(x + i + Math.round(Math.sin(y * 0.14) * 0.7), y, i < 2 || i > w - 3 ? "#f4641a" : (y + i * 3) % 13 < 3 ? "#fff6c0" : "#ffc83a");
    p.poly([[x - 34, 172], [x + w + 34, 172], [x + w + 26, 198], [x - 26, 198]], "#33272e").rect(x - 34, 170, w + 68, 4, "#6a5660").rect(x - 29, 174, w + 58, 4, "#ffb02e").rect(x - 24, 174, w + 48, 1, "#fff3b0");
  };
  pour(86, 12);
  pour(388, 12);
  // Gears.
  const gear = (cx, cy, rad, c) => {
    for (let a = 0; a < 12; a += 1) p.ellipse(cx + Math.cos((a * Math.PI) / 6) * rad, cy + Math.sin((a * Math.PI) / 6) * rad, 4, 4, c);
    p.ellipse(cx, cy, rad, rad, (nx, ny) => (nx + ny < -0.4 ? shade(c, 0.2) : c)).ellipse(cx, cy, rad * 0.62, rad * 0.62, shade(c, -0.35)).ellipse(cx, cy, rad * 0.28, rad * 0.28, shade(c, 0.12));
  };
  gear(226, 88, 26, "#54444c");
  gear(270, 116, 18, "#6a4a3c");
  // Pipes.
  for (const [y, c] of [[150, "#5a3c34"], [162, "#4a4650"]]) p.rect(172, y, 140, 7, c).rect(172, y, 140, 1, shade(c, 0.35)).rect(172, y + 6, 140, 1, shade(c, -0.5)).rect(200, y - 1, 5, 9, shade(c, 0.12)).rect(276, y - 1, 5, 9, shade(c, 0.12));
  // Chains.
  for (const x of [184, 300, 348, 452]) for (let y = 32; y < 32 + ((x * 7) % 60) + 40; y += 5) p.rect(x, y, 3, 4, "#6a5a62").rect(x + 1, y + 1, 1, 2, "#1a1218");
  // Grated floor with heat underneath.
  p.gradientV(0, FLOOR, W, H - FLOOR, ["#2a1f26", "#40323a", "#35292f"], 6);
  p.rect(0, FLOOR, W, 2, "#7a5a50").rect(0, FLOOR + 2, W, 1, "#140c12");
  for (const y of [208, 218, 232, 249]) p.rect(0, y, W, 1, "#1a1218").rect(0, y + 1, W, 1, "#5a464c");
  for (let x = 0; x < W; x += 40) p.line(240 + (x - 240) * 0.92, FLOOR + 3, 240 + (x - 240) * 1.25, H, "#1a1218");
  for (const x of [40, 200, 360]) {
    p.rect(x, 246, 80, 9, "#140c12");
    for (let i = 0; i < 80; i += 4) p.rect(x + i, 247, 2, 7, i % 8 ? "#f4641a" : "#ffb02e");
    p.glow(x + 40, 248, 46, "#ff7a2c", 0.3, 5);
  }
  return { far, near: p };
}

export function buildBackgrounds(out) {
  const stages = { alley: alley(), garage: garage(), docks: docks(), site: site(), neon: neon(), scrapyard: scrapyard(), cage: cage(), foundry: foundry() };
  for (const [name, layers] of Object.entries(stages)) {
    for (const [layer, pix] of Object.entries(layers)) pix.save(path.join(out, "backgrounds", `${name}_${layer}.png`));
  }
  title().save(path.join(out, "backgrounds", "title.png"));
}
