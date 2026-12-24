// Builds one sprite sheet per fighter. All six are drawn from scratch on the shared rig in rig.mjs.
import path from "node:path";
import { Pix } from "./pix.mjs";
import { framePose, movePose } from "./poses.mjs";
import { add, far as farSide, INK, mid, picture, Rig, skeleton, sx, sy } from "./rig.mjs";
import { CELL_H, CELL_W, FRAME_NAMES, MOVES, SHEET_COLS } from "../../src/game/data/frames.js";

/* ---------- colours: [shine, light, base, dark, deep] ---------- */

const PINK = ["#ffc8b4", "#f0a894", "#cf8a76", "#96604f", "#5e3430"];
const TAN = ["#fbdcae", "#e8bd88", "#c18a63", "#8a5648", "#54303a"];
const GREEN = ["#8ed86a", "#66b850", "#459a3f", "#2b6b30", "#1a4220"];
const EMBERS = ["#ffc07c", "#ee9650", "#c4602f", "#8f3a22", "#5b1c18"];
const NINJA = ["#8c82cc", "#6a60a8", "#463f7c", "#2e2a55", "#1d1a38"];
const STEEL = ["#ffffff", "#d6e6ec", "#93a7b8", "#5d6d82", "#333e4f"];
const COAL = ["#6a6876", "#4c4a57", "#3f3e49", "#33323c", "#1c1b22"];
const PLUM = ["#9058a4", "#6a3f78", "#563262", "#43264d", "#231329"];
const BLUE = ["#6ad4f8", "#23a0d8", "#1a74b0", "#144a86", "#0c1b3a"];
const SHADOW = ["#54427e", "#382a58", "#2c2049", "#241a3c", "#150f24"];
const RUST = ["#f47a40", "#d2481c", "#a4301a", "#7a1c14", "#2b0d10"];
const ORANGE = ["#ffc070", "#f08a24", "#c86a1a", "#a14d14", "#3a1c0c"];
const GOLD = ["#fff7b0", "#ffd83a", "#f0b020", "#c07a1a", "#7a4414"];
const RED = ["#ff8a80", "#f04050", "#d8283c", "#a81a2e", "#6a1020"];

const tones = ([a, b, c, d, e]) => ({ 1: a, 2: b, 3: c, 4: d, 5: e });

/* ---------- the shared body: lean, barefoot, big expressive head ---------- */

const SIZE = { shoulder: 5, arms: [7.6, 7.8], legs: [9, 8.8], chest: 5.2, waist: 3.8, arm: [2.7, 1.8], fore: [2.1, 1.4], hand: 2.5, thigh: [2.8, 2.3], shin: [2.1, 1.4], foot: 1.5 };

function arm(rig, s, k, f, shift) {
  const z = f.size;
  const skin = shift ? farSide(f.skin) : f.skin;
  const fist = shift ? [f.skin[1], f.skin[1], f.skin[2], f.skin[3], f.skin[4]] : f.skin;
  const j = s[k];
  rig.tubes([
    { a: j.shoulder, b: j.elbow, ra: z.arm[0], rb: z.arm[1], bulge: 0.4, ramp: skin },
    { a: j.elbow, b: j.hand, ra: z.fore[0], rb: z.fore[1], bulge: 0.35, ramp: skin },
    { a: j.hand, b: j.hand, ra: z.hand, rb: z.hand, ramp: fist },
  ]);
  // Curled fingers: short creases on the front of the fist.
  const u = [j.hand[0] - j.elbow[0], j.hand[1] - j.elbow[1]];
  const l = Math.hypot(...u) || 1;
  const [ux, uy] = [u[0] / l, u[1] / l];
  const under = ux >= 0 ? [uy, -ux] : [-uy, ux];
  const knuckle = add(j.hand, [ux, uy], 0.8);
  rig.mark(add(knuckle, under, -0.4), add(knuckle, under, 1.4), fist[4]).dot(add(add(knuckle, under, 0.6), [ux, uy], -1.4), fist[3]);
  f.onArm?.(rig, s, j, skin);
}

function leg(rig, s, k, f, shift) {
  const z = f.size;
  const c = (r) => (shift ? farSide(r) : r);
  const j = s[k];
  const skin = c(f.skin);
  const heel = add(j.ankle, j.toe, -0.4);
  const toe = add(j.ankle, j.toe, 3.2);
  const down = [j.toe[1], -j.toe[0]];
  const hem = mid(j.pelvis, j.knee, 0.7);
  rig.tubes([
    { a: j.pelvis, b: j.knee, ra: z.thigh[0], rb: z.thigh[1], bulge: 0.2, ramp: skin },
    { a: j.knee, b: j.ankle, ra: z.shin[0], rb: z.shin[1], bulge: 0.3, ramp: skin },
    { a: add(heel, down, 0.7), b: add(toe, down, 1), ra: z.foot, rb: z.foot * 0.75, ramp: skin },
  ]);
  f.onLeg?.(rig, s, j, skin);
  // Loose shorts, a little wider than the leg, cut off square at the hem.
  const shorts = { a: j.pelvis, b: hem, ra: z.thigh[0] + 0.5, rb: z.thigh[1] + 1, flat: true, ramp: c(f.pants), look: (t) => (f.trim && t > 0.82 ? c(f.trim) : null) };
  rig.tubes(shift ? [shorts] : [shorts, { a: s.at(0, 0), b: s.at(0.16, 0), ra: z.waist, rb: z.waist - 0.2, ramp: f.pants }]);
}

function torso(rig, s, f) {
  const z = f.size;
  rig.tubes([{ a: s.at(0.3, 0), b: s.at(0.74, 0.2), ra: z.waist, rb: z.chest, ramp: f.skin, look: (t) => f.shirt?.(t) }]);
  rig.mark(s.at(0.02, -z.waist), s.at(0.02, z.waist), f.pants[4]);
  f.onTorso?.(rig, s);
}

/** Collar bone, chest and stomach lines. */
function muscles(rig, s, ramp) {
  rig.mark(s.at(0.64, -1.6), s.at(0.61, 1.4), ramp[3]).mark(s.at(0.61, 2.4), s.at(0.66, 4), ramp[3]);
  rig.mark(s.at(0.54, 1.9), s.at(0.26, 1.7), ramp[3]);
  rig.mark(s.at(0.42, 0), s.at(0.42, 3.2), ramp[2]);
}

/** Tapered swoosh along the path the fist or foot has just travelled. */
function swoosh(f, move, tick) {
  const { trail: limb, swing } = MOVES[move];
  if (!limb || tick < swing[0] || tick > swing[1]) return null;
  const from = Math.max(swing[0], tick - 4);
  const path = [];
  for (let k = 0; k <= 16; k += 1) {
    const s = skeleton(movePose(move, from + ((tick - from) * k) / 16), f.size);
    const j = s[limb[1]];
    path.push(limb[0] === "h" ? j.hand : add(j.ankle, j.toe, 2));
  }
  const far = path.reduce((sum, q, i) => (i ? sum + Math.hypot(q[0] - path[i - 1][0], q[1] - path[i - 1][1]) : 0), 0);
  if (far < 9) return null;
  const layer = new Pix(CELL_W, CELL_H);
  for (const [color, wide] of [[f.trail, 3.9], ["#ffffff", 2]]) {
    for (let i = 0; i + 1 < path.length; i += 1) {
      for (let k = 0; k < 6; k += 1) {
        const [x, y] = mid(path[i], path[i + 1], k / 6);
        const r = (wide * (i + k / 6)) / (path.length - 1);
        if (r > 0.5) layer.ellipse(sx(x), sy(y), r, r, color);
      }
    }
  }
  return layer;
}

function frame(f, name, i) {
  const { pose, move, tick } = framePose(name);
  const s = skeleton(pose, f.size);
  s.move = move || name;
  const rig = new Rig();
  f.behind?.(rig, s, i);
  if (!pose.front) arm(rig, s, "F", f, true);
  leg(rig, s, "F", f, true);
  leg(rig, s, "N", f, false);
  rig.tubes([{ a: s.at(0.9, 0.4), b: mid(s.chest, s.head, 0.7), ra: 2.4, rb: 2.2, ramp: farSide(f.skin) }]);
  torso(rig, s, f);
  if (pose.front) arm(rig, s, "F", f, true);
  if (pose.raised) arm(rig, s, "N", f, false);
  f.head(rig, Math.round(sx(s.head[0])), Math.round(sy(s.head[1])), s, i);
  if (!pose.raised) arm(rig, s, "N", f, false);
  const body = rig.finish();
  const trail = move && swoosh(f, move, tick);
  return trail ? trail.blit(body, 0, 0) : body;
}

/* ---------- fighters ---------- */

/** Moves where hair and scarves stream straight back. */
const FAST = new Set(["dash", "jumpKick", "rise1", "punch1", "punch2", "cast1", "jab", "cross", "haymaker", "lunge", "kick", "airKick", "airPunch", "hook", "hook2", "uppercut"]);

/** The stern face Buster, Volt and Ember share, from the brow down. m and n are the mouth. */
const FACE = [
  "4322bb2222b2",
  "43422bbb2bb2",
  "425222wk2wk2",
  "343222222322",
  ".43222222332",
  ".4322222443.",
  "..432mmmm2..",
  "..4322nn22..",
  "...433223...",
];

/** Moves where they shout with their teeth bared. */
const SHOUT = new Set(["haymaker", "axe", "uppercut", "lunge", "cheer", "win", "cast1", "rise1", "hurt"]);
const face = (ramp, s, more) => ({ ...tones(ramp), w: "#ffffff", k: "#12101c", b: "#1c1418", m: SHOUT.has(s.move) ? "#ffffff" : ramp[4], n: SHOUT.has(s.move) ? ramp[4] : ramp[1], ...more });

const buster = {
  trail: "#ffb02e", size: SIZE, skin: PINK, pants: COAL,
  onTorso: (rig, s) => muscles(rig, s, PINK),
  head(rig, x, y, s) {
    rig.lay(picture([
      "...222222...",
      "..22112222..",
      ".3211122222.",
      ".3211222222.",
      "432222222222",
      ...FACE,
    ], face(PINK, s)), x - 6, y - 7, s.tilt);
  },
};

const jade = {
  trail: "#8fe04a", size: SIZE, skin: GREEN, pants: PLUM,
  shirt: (t) => (t > 0.4 ? PLUM : null),
  onTorso(rig, s) {
    rig.mark(s.at(0.44, -4), s.at(0.42, 4.4), PLUM[4]).mark(s.at(0.36, 1.5), s.at(0.26, 1.4), GREEN[3]);
  },
  head(rig, x, y, s) {
    rig.lay(picture([
      ".....hhhhhhh....",
      "...hhHHHHhhhhh..",
      "..hHHhhhdHHHhhh.",
      ".hHhhddhhhhHHhh.",
      ".hhhdhhhdddhhHhh",
      "hhhdhdd222ddhHHh",
      "hhdhd4222222dhHh",
      ".hdd432222222dHh",
      ".hd434bb2222bdhh",
      ".d44322bbb2bbdhh",
      ".d425222wk2wkdhh",
      "..434322222232dh",
      "...4322222233ddh",
      "...432222244ddh.",
      "....4322mmm2dd..",
      ".....4322nn2d...",
      "......433223....",
    ], face(GREEN, s, { b: "#0d2412", h: "#1f5a30", H: "#43994c", d: "#103020" })), x - 8, y - 9, s.tilt);
  },
};

const volt = {
  trail: "#5ae0ff", size: SIZE, skin: TAN, pants: BLUE, trim: GOLD,
  onTorso: (rig, s) => muscles(rig, s, TAN),
  head(rig, x, y, s) {
    rig.lay(picture([
      "......Y.....Y......",
      ".....YY....YY...Y..",
      "Y....YWY..YYY..YY..",
      "YY...YWYY.YWY.YYY..",
      ".YY..YWWYYYWYYYYY..",
      ".oYY.YYWWYYWWYYYo..",
      "..oYYYYWYYYYWYYYo..",
      "YYYYYYYYYYYYYYYoo..",
      ".oYYYYYYYYYYYYYoo..",
      "..ooYYYoYYYoYYood..",
      "...dooYodoYododd...",
      "....do2222d222d2...",
      "....d43222222222...",
      ...FACE.map((row) => `....${row}`),
    ], face(TAN, s, { b: "#6a3a18", k: "#20b4ff", Y: "#ffd83a", W: "#fff7b0", o: "#e08a1c", d: "#a4541a" })), x - 10, y - 14, s.tilt);
  },
};

const kira = {
  trail: "#ff4a68", size: { ...SIZE, shoulder: 4.2, chest: 4.6, waist: 3.5 }, skin: NINJA, pants: SHADOW,
  behind(rig, s, i) {
    const { p } = rig;
    // Ponytail and two scarf tails, streaming back.
    const [hx, hy] = [sx(s.head[0]), sy(s.head[1])];
    const [nx, ny] = [sx(s.chest[0]) - 1, sy(s.chest[1]) - 3];
    const fast = FAST.has(s.move) ? 1.35 : 1;
    const tail = (x0, y0, len, wide, drop, phase, [light, base, dark]) => {
      for (let k = 0; k < len * fast; k += 1) {
        const t = k / (len * fast);
        const y = Math.round(y0 + t * drop + Math.sin(k * 0.38 + i * 1.3 + phase) * 2.2 * t);
        const w = Math.max(1, Math.round(wide * (t < 0.75 ? 1 : (1 - t) * 4)));
        p.rect(Math.round(x0 - k), y, 1, w, base).set(Math.round(x0 - k), y, light).set(Math.round(x0 - k), y + w - 1, dark);
      }
    };
    tail(hx - 5, hy - 7, 13, 4, 7, 0, ["#a25cba", "#7a3d8f", "#4b2260"]);
    tail(nx, ny + 4, 12, 3, 7, 2, [RED[2], RED[3], RED[4]]);
    tail(nx, ny + 1, 17, 3, 1, 1, [RED[1], RED[2], RED[3]]);
    p.outline(INK);
  },
  onTorso: (rig, s) => muscles(rig, s, NINJA),
  head(rig, x, y, s) {
    rig.lay(picture([
      "...222222...",
      "..22112222..",
      ".3211122222.",
      ".3211222222.",
      "43222222mm22",
      "RRRRRRRmmMMR",
      "rrrrrrrrMMrr",
      "433355555555",
      "4335sSSSSSSS",
      "4335sswkswkS",
      "433355ssssss",
      ".43322222222",
      ".4332222222.",
      "..RRRRRRRRR.",
      "..rrrrrrrrr.",
    ], { ...tones(NINJA), w: "#ffffff", k: "#d8203c", s: "#f0bd9c", S: "#c98f74", R: "#f04050", r: "#b01c30", m: "#ffffff", M: "#b4bccc" }), x - 6, y - 7, s.tilt);
  },
};

const FLAME = ["#ffe27a", "#ffb02e", "#f4641a", "#c22a12"];
const ember = {
  trail: "#ff7a2a", size: SIZE, skin: EMBERS, pants: RUST,
  onTorso: (rig, s) => muscles(rig, s, EMBERS),
  head(rig, x, y, s, i) {
    rig.lay(picture([
      "..32222222..",
      ".3222222222.",
      "432222222222",
      ...FACE,
    ], face(EMBERS, s, { b: "#4a1410", k: "#ffd23a" })), x - 6, y - 5, s.tilt);
    // Tongues of flame standing up from the scalp, flickering from frame to frame.
    const hair = new Pix(22, 28);
    const lean = FAST.has(s.move) ? 0.75 : 0.2;
    const tongues = [[1.5, 7], [4, 11], [7.5, 15], [11, 12], [14, 9]].map(([at, tall], k) => [at, tall + Math.sin(i * 2.1 + k * 2.3) * 2.2]);
    for (let q = 0; q < 16; q += 1) {
      const tall = Math.max(...tongues.map(([at, top]) => top - Math.abs(q - at) * 3.4), 4);
      // The flame wraps further down the back of the head.
      const base = q < 2 ? -6 : q < 4 ? -3 : 0;
      for (let h = base; h < tall; h += 1) {
        const t = h / tall;
        hair.set(Math.round(q + 5 - Math.max(0, h) * lean), 21 - h, FLAME[t < 0.22 ? 0 : t < 0.52 ? 1 : t < 0.8 ? 2 : 3]);
      }
    }
    for (let k = 0; k < 3; k += 1) hair.set(6 + ((i * 5 + k * 4) % 11), 3 + ((i * 3 + k * 5) % 6), FLAME[1 + (k % 2)]);
    rig.glow(hair, x - 12, y - 24, s.tilt);
  },
};

const mek = {
  trail: "#4ae0ff", size: { ...SIZE, fore: [2.4, 2], hand: 2.4, shin: [2.5, 1.9], foot: 1.7 }, skin: STEEL, pants: ORANGE,
  onTorso(rig, s) {
    // Chest plates and a small power light.
    rig.mark(s.at(0.62, -4), s.at(0.6, 5), STEEL[3]).mark(s.at(0.36, -3.4), s.at(0.36, 4), STEEL[3]).mark(s.at(0.98, 0.8), s.at(0.62, 1), STEEL[3]);
    rig.dot(s.at(0.76, 3), "#35e2ff").dot(s.at(0.76, 2), "#b8fbff");
  },
  onArm(rig, s, j, skin) {
    // Seams at the shoulder, elbow and wrist.
    const across = (a, b, t) => {
      const [ux, uy] = [b[0] - a[0], b[1] - a[1]];
      const l = Math.hypot(ux, uy) || 1;
      const c = mid(a, b, t);
      rig.mark(add(c, [-uy / l, ux / l], 1.8), add(c, [uy / l, -ux / l], 1.8), skin[3]);
    };
    across(j.shoulder, j.elbow, 0.5);
    across(j.elbow, j.hand, 0.62);
  },
  onLeg: (rig, s, j, skin) => rig.mark(mid(j.knee, j.ankle, 0.2), add(mid(j.knee, j.ankle, 0.2), [2, 0.4]), skin[3]).mark(add(mid(j.knee, j.ankle, 0.75), [-2, 0]), add(mid(j.knee, j.ankle, 0.75), [2, 0]), skin[3]),
  head(rig, x, y, s, i) {
    const lit = i % 4 === 3;
    rig.lay(picture([
      ".ll..........",
      ".ll..........",
      "..3..........",
      "..3.OOOOOO...",
      "..322112222..",
      ".32211122222.",
      ".32112222222.",
      "4322222222222",
      "4322222222222",
      "oOO3kkkkkkkkk",
      "OYO3kCCCCCwCk",
      "OOO3kcccccccC".replace(/C$/, "k"),
      "oOo33kkkkkkkk",
      ".433222222222",
      "..4322k2k2k2.",
      "..4333k3k3k3.",
      "...44333333..",
    ], { ...tones(STEEL), l: lit ? "#ff5340" : "#ff9a82", O: "#f08a24", Y: "#ffd08a", o: "#a14d14", k: "#0b1420", C: lit ? "#b8fcff" : "#35e2ff", c: lit ? "#5ce8ff" : "#1a9ac8", w: "#ffffff" }), x - 6, y - 10, s.tilt);
  },
};

const FIGHTERS = { buster, jade, volt, kira, ember, mek };

export function buildFighters(out) {
  for (const [id, f] of Object.entries(FIGHTERS)) {
    Pix.strip(FRAME_NAMES.map((name, i) => frame(f, name, i)), SHEET_COLS).save(path.join(out, "fighters", `${id}.png`));
  }
}
