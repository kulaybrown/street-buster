// Cars seen from the side, for the ones that drive in. Flat colour bands and clean lines only: no dithering, no noise.
// Each body is painted in layers, damaged by changing its shape, then outlined like every other prop.
import { Pix, mix } from "./pix.mjs";
import { CARS, SIDE_BODIES as CAR_BODIES, SIDE_GROUND as CAR_GROUND, SIDE_H as CAR_H, SIDE_W as CAR_W } from "../../src/game/data/cars.js";

const INK = "#0b0910";
const HOLE = "#17111f";
const CHROME = ["#ffffff", "#cfd9e6", "#8f9db2", "#56617a", "#30384e"];
const GLASS = ["#8fd0e4", "#4f93b8", "#2f6490", "#1d3f66"];
const GLARE = "#d8f6fb";
const TAU = Math.PI * 2;

/* ---------- helpers ---------- */

/** Corner-cutting: turns a rough outline into a smooth one. Repeat a point to keep it sharp. */
function smooth(points, rounds = 2) {
  let p = points;
  for (let k = 0; k < rounds; k += 1) {
    p = p.flatMap((a, i) => {
      const b = p[(i + 1) % p.length];
      return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]];
    });
  }
  return p;
}

const mask = (points) => new Pix(CAR_W, CAR_H).poly(points, "#ffffff");
const each = (m, fn) => {
  for (let y = 0; y < m.h; y += 1) for (let x = 0; x < m.w; x += 1) if (m.alpha(x, y)) fn(x, y);
};
const isEdge = (m, x, y) => !m.alpha(x - 1, y) || !m.alpha(x + 1, y) || !m.alpha(x, y - 1) || !m.alpha(x, y + 1);
/** A line that only lands where `m` is filled. */
function lineIn(p, m, x0, y0, x1, y1, color) {
  const l = new Pix(CAR_W, CAR_H).line(x0, y0, x1, y1, color);
  each(l, (x, y) => m.alpha(x, y) && p.set(x, y, color));
}

const FONT = {
  T: "111010010010010", A: "010101111101101", X: "101101010101101", I: "111010010010111", P: "110101110100100", O: "111101101101111",
  L: "100100100100111", C: "111100100100111", E: "111100110100111", 7: "111001010010010",
};
function text(p, str, x, y, color, k = 1) {
  [...str].forEach((ch, i) => [...FONT[ch]].forEach((on, n) => on === "1" && p.rect(x + (i * 4 + (n % 3)) * k, y + Math.floor(n / 3) * k, k, k, color)));
}

/* ---------- shapes ---------- */

/** Front end for each damage level, from the lower bumper up to the base of the windscreen. */
function nose(b, name, hit) {
  const h = b.hood;
  if (hit === 2) return [[14, 62], [11, 58], [13, 52], [10, 48], [15, 45], [21, 47], [27, 43], [33, 46], [40, 42], [b.cowl - 2, h + 4], [b.cowl, h - 1]];
  if (hit === 1) return [[8, 62], [6, 58], [8, 51], [6, 46], [12, 41], [19, h], [25, h - 6], [25, h - 6], [31, h + 1], [38, h - 3], [b.cowl, h - 2]];
  if (name === "lowrider") return [[8, 62], [5, 58], [5, 48], [7, 42], [13, 39], [24, h], [b.cowl, h - 2]];
  if (name === "muscle") return [[9, 62], [6, 58], [8, 51], [4, 45], [5, 40], [12, 38], [24, h], [b.cowl, h - 2]];
  if (name === "sedan") return [[7, 62], [4, 58], [4, 47], [6, 41], [12, 38], [22, h], [b.cowl, h - 2]];
  return [[7, 62], [4, 58], [4, 49], [6, 43], [12, 38], [26, h], [b.cowl, h - 2]];
}

const TOPS = {
  hatch: [[63, 14], [74, 12], [98, 12], [112, 14], [112, 14], [123, 31], [130, 36], [133, 43], [133, 57], [130, 62]],
  sedan: [[60, 16], [68, 14], [92, 14], [99, 16], [111, 33], [128, 34], [133, 38], [134, 46], [134, 57], [131, 62]],
  lowrider: [[65, 21], [73, 19], [92, 19], [99, 21], [110, 36], [122, 34], [136, 31], [136, 31], [133, 42], [134, 57], [131, 62]],
  muscle: [[74, 20], [82, 18], [94, 18], [102, 20], [122, 33], [132, 32], [135, 36], [133, 46], [134, 57], [130, 62]],
};

/** Window outlines: windscreen, front door glass, rear side glass. */
const WINDOWS = {
  hatch: { screen: [[50, 34], [65, 15], [69, 15], [56, 34]], front: [[58, 34], [71, 15], [83, 15], [83, 34]], back: [[87, 15], [101, 15], [114, 30], [114, 34], [87, 34]] },
  sedan: { screen: [[47, 35], [61, 17], [65, 17], [53, 35]], front: [[55, 35], [67, 17], [78, 17], [78, 35]], back: [[82, 17], [92, 17], [102, 31], [102, 35], [82, 35]] },
  lowrider: { screen: [[53, 37], [66, 22], [70, 22], [59, 37]], front: [[61, 37], [72, 22], [82, 22], [82, 37]], back: [[86, 22], [93, 22], [102, 34], [102, 37], [86, 37]] },
  muscle: { screen: [[61, 36], [75, 21], [79, 21], [67, 36]], front: [[69, 36], [81, 21], [92, 21], [92, 36]], back: [[96, 21], [99, 21], [112, 33], [108, 36], [96, 36]] },
};

/* ---------- paint ---------- */

function wheel(p, cx, r, style, flat) {
  const cy = CAR_GROUND - 1 - r + (flat ? 2 : 0);
  const rim = r - 4;
  for (let y = -r; y <= r; y += 1) {
    for (let x = -r - 2; x <= r + 2; x += 1) {
      if (cy + y >= CAR_GROUND) continue;
      // A flat tyre bulges where it meets the road.
      const squash = flat && y > r - 6 ? 1.16 : 1;
      const d = Math.hypot(x / squash, y);
      if (d > r + 0.3) continue;
      let c = d > r - 1 ? "#0f0d16" : "#24212e";
      if (d > r - 2.6 && d <= r - 1.2 && x + y < -4) c = "#4a4658";
      if (style === "whitewall" && d <= r - 1.6 && d > rim) c = "#f4eee0";
      if (d <= rim + 0.4) {
        const a = Math.atan2(y, x);
        const lit = x + y < 0;
        if (d > rim - 0.7) c = lit ? CHROME[1] : CHROME[2];
        else if (d < 1.6) c = CHROME[lit ? 0 : 1];
        else if ((style === "cap" || style === "whitewall") && d > rim - 2) c = CHROME[3];
        else if (style === "cap" || style === "whitewall") c = d < 3.4 ? CHROME[2] : lit ? CHROME[1] : CHROME[2];
        else c = Math.cos((a + Math.PI / 2) * 5) > -0.12 ? (lit ? CHROME[1] : CHROME[2]) : "#1a1722";
      }
      p.set(cx + x, cy + y, c);
    }
  }
}

function glassPane(p, points, state, shell) {
  const m = mask(points);
  // Never touch the silhouette: leave two pixels of painted frame around it.
  each(m, (x, y) => [[0, 0], [2, 0], [-2, 0], [0, -2], [1, -1], [-1, -1]].every(([a, c]) => shell.alpha(x + a, y + c)) || m.set(x, y, null));
  const ys = points.map((q) => q[1]);
  const top = Math.min(...ys);
  const span = Math.max(...ys) - top;
  const x0 = Math.min(...points.map((q) => q[0]));
  each(m, (x, y) => {
    if (isEdge(m, x, y)) return p.set(x, y, INK);
    if (state === 2) return p.set(x, y, HOLE);
    const t = (y - top) / span;
    const k = x + (y - top) * 0.8 - x0;
    const glare = (k > 15 && k < 19) || (k > 21 && k < 23);
    return p.set(x, y, glare ? GLARE : GLASS[t < 0.25 ? 0 : t < 0.5 ? 1 : t < 0.8 ? 2 : 3]);
  });
  return m;
}

/** Star-shaped crack made of clean lines. */
function crack(p, m, cx, cy, size) {
  for (const [a, l] of [[0.3, 1], [1.5, 0.8], [2.7, 1], [3.7, 0.9], [4.6, 0.7], [5.6, 1]]) {
    lineIn(p, m, cx, cy, cx + Math.cos(a) * size * l, cy + Math.sin(a) * size * l, "#d8f6fb");
  }
  lineIn(p, m, cx - 3, cy + 1, cx, cy + 4, "#d8f6fb");
  lineIn(p, m, cx + 1, cy - 4, cx + 4, cy - 1, "#d8f6fb");
}

/** Crumpled metal: flat facets around a pushed-in point, shaded as a hollow, with creases running out. */
function dent(p, m, cx, cy, rx, ry, [shine, light, base, dark, deep]) {
  const reach = [1, 0.72, 1.05, 0.7, 0.95, 0.68, 1, 0.75];
  const at = (i) => {
    const a = (i / 8) * TAU + 0.25;
    return [cx + Math.cos(a) * rx * reach[i % 8], cy + Math.sin(a) * ry * reach[i % 8]];
  };
  const hub = [cx + 1, cy - 1];
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) / 8) * TAU + 0.25;
    const facing = Math.cos(a) * 0.6 + Math.sin(a) * 0.8; // light falls from the top left
    const c = facing > 0.75 ? light : facing > 0.1 ? base : facing > -0.6 ? dark : deep;
    each(mask([hub, at(i), at(i + 1)]), (x, y) => m.alpha(x, y) && p.alpha(x, y) && p.set(x, y, c));
  }
  for (const i of [0, 2, 4, 6]) {
    const [x, y] = at(i);
    lineIn(p, m, hub[0], hub[1], x, y, deep);
    lineIn(p, m, x, y, x + (x - cx) * 0.55, y + (y - cy) * 0.55, deep);
  }
  const [ax, ay] = at(1);
  const [bx, by] = at(2);
  lineIn(p, m, ax, ay, bx, by, shine);
}

function engine(p, h, cowl) {
  p.poly([[14, h + 9], [18, h + 3], [cowl, h], [cowl, 60], [14, 60]], HOLE);
  // Radiator.
  p.rect(16, h + 6, 4, 14, CHROME[3]).rect(16, h + 6, 1, 14, CHROME[2]);
  for (let y = h + 8; y < h + 19; y += 2) p.rect(17, y, 3, 1, CHROME[4]);
  // Block, valve cover, pulley, hoses.
  p.rect(23, h + 4, 17, 12, CHROME[3]).rect(23, h + 4, 17, 1, CHROME[1]).rect(23, h + 5, 1, 11, CHROME[2]);
  p.rect(24, h, 15, 4, "#d8402c").rect(24, h, 15, 1, "#ff9a7a").rect(24, h + 3, 15, 1, "#8a1f22");
  for (let x = 26; x < 38; x += 4) p.rect(x, h + 1, 2, 2, CHROME[1]);
  p.ellipse(27, h + 11, 3.6, 3.6, CHROME[4]).ellipse(27, h + 11, 2.4, 2.4, CHROME[1]).set(27, h + 11, INK);
  p.line(20, h + 8, 24, h + 6, "#4a4658", 2).line(38, h + 2, cowl - 3, h + 7, "#4a4658", 2);
  p.line(33, h - 1, 36, h - 5, "#ffb02e").line(29, h - 1, 28, h - 4, "#4cb4ff");
}

/* ---------- decals, painted under the panel lines ---------- */

const DECALS = {
  racer(put, { accent }) {
    // Two slanted racing bands and a number roundel.
    for (let y = 38; y < 60; y += 1) for (const [x, w] of [[46, 4], [52, 2]]) for (let i = 0; i < w; i += 1) put(x + i + Math.round((60 - y) * 0.35), y, accent);
    for (let y = -7; y <= 7; y += 1) for (let x = -7; x <= 7; x += 1) if (Math.hypot(x, y) < 7.4) put(72 + x, 48 + y, Math.hypot(x, y) > 6.2 ? "#17141f" : "#fff8ea");
    const seven = new Pix(12, 12);
    text(seven, "7", 0, 0, "#17141f", 2);
    each(seven, (x, y) => put(69 + x, 43 + y, "#17141f"));
  },
  taxi(put) {
    for (let x = 8; x < 134; x += 1) for (let y = 42; y < 48; y += 1) put(x, y, (Math.floor(x / 3) + Math.floor((y - 42) / 3)) % 2 ? "#17141f" : "#fff8ea");
  },
  police(put, { accent }) {
    for (let y = 36; y < 60; y += 1) for (let x = 48; x < 100; x += 1) put(x, y, y < 39 ? "#ffffff" : y > 55 ? "#aeb6cc" : accent);
    const word = new Pix(26, 6);
    text(word, "POLICE", 0, 0, "#1c4fb0");
    each(word, (x, y) => put(55 + x, 45 + y, "#1c4fb0"));
  },
  lowrider(put, { accent }) {
    // Cream lower half under a chrome spear, plus a pinstripe.
    for (let x = 4; x < 136; x += 1) {
      const y = 46 + Math.round(Math.sin(x / 21) * 2);
      put(x, y, CHROME[0]);
      put(x, y + 1, CHROME[2]);
      for (let k = y + 2; k < 60; k += 1) put(x, k, k > 56 ? "#c4a888" : k > 53 ? "#e2cba8" : "#fbeed2");
      put(x, y - 3, accent);
    }
  },
  flames(put) {
    // Hot-rod flames licking back from the nose.
    const tongue = [[42, 62], [46, 88], [50, 56], [54, 74], [58, 46]];
    for (let x = 4; x < 92; x += 1) {
      for (let y = 38; y < 62; y += 1) {
        let reach = 0;
        for (const [ty, len] of tongue) reach = Math.max(reach, len - Math.abs(y - ty + Math.sin(x / 7) * 1.2) * 13);
        const d = reach - x;
        if (d > 0) put(x, y, d < 5 ? "#d8301e" : d < 16 ? "#ff7a1e" : d < 32 ? "#ffb82e" : "#fff0a0");
      }
    }
  },
  stripes(put, { accent }) {
    for (let x = 4; x < 136; x += 1) {
      for (let k = 0; k < 4; k += 1) put(x, 41 + k, accent);
      put(x, 47, accent);
    }
    // Hazard flashes behind the front wheel.
    for (let x = 48; x < 66; x += 1) for (let y = 51; y < 58; y += 1) if ((x + y) % 8 < 4) put(x, y, accent);
  },
};

/* ---------- one finished frame ---------- */

function drawCar(id, door, roof, hood) {
  const { body: name, decal, paint, accent } = CARS[id];
  const b = CAR_BODIES[name];
  const [shine, light, base, dark, deep] = paint;
  const p = new Pix(CAR_W, CAR_H);
  if (hood === 2) engine(p, b.hood, b.cowl);

  /* bodywork */
  const shell = mask(smooth([...nose(b, name, hood), ...TOPS[name]]));
  const top = Array.from({ length: CAR_W }, (_, x) => {
    for (let y = 0; y < CAR_H; y += 1) if (shell.alpha(x, y)) return y;
    return CAR_H;
  });
  const belt = b.hood - 1;
  const crease = 49;
  each(shell, (x, y) => {
    const d = y - top[x];
    const rear = !shell.alpha(x + 2, y);
    let c;
    if (d === 0) c = shine;
    else if (y < belt) c = d < 3 ? light : dark;
    else if (d < 3) c = light;
    else if (y > 59) c = deep;
    else if (y > 55 || rear) c = dark;
    else if (y === crease) c = dark;
    else if (y === crease + 1) c = light;
    else c = base;
    p.set(x, y, c);
  });
  const panel = (x, y) => shell.alpha(x, y) && y > belt + 1 && y <= 59 && y - top[x] > 2;
  DECALS[decal]((x, y, c) => panel(x, y) && p.set(x, y, c), { accent });

  /* wheel arches */
  b.wheels.forEach((cx, i) => {
    const r = b.radius[i];
    const cy = CAR_GROUND - 1 - r;
    for (let y = -r - 4; y <= r; y += 1) {
      for (let x = -r - 4; x <= r + 4; x += 1) {
        const d = Math.hypot(x, y);
        if (!shell.alpha(cx + x, cy + y)) continue;
        if (d <= r + 2.4) p.set(cx + x, cy + y, INK);
        else if (d <= r + 3.6 && y < 4) p.set(cx + x, cy + y, x < 3 ? light : dark);
      }
    }
  });

  /* glass */
  const w = WINDOWS[name];
  const sideState = Math.max(door, roof === 2 ? 2 : 0);
  const screen = glassPane(p, w.screen, roof, shell);
  const front = glassPane(p, w.front, sideState, shell);
  const back = glassPane(p, w.back, roof === 2 ? 2 : 0, shell);
  const [fx, fy] = [(w.front[0][0] + w.front[3][0]) / 2 + 3, b.hood - 9];
  if (sideState < 2) {
    // Headrest and steering wheel behind the glass.
    p.rect(fx + 3, b.hood - 8, 4, 6, GLASS[3]).rect(fx + 2, b.hood - 4, 7, 2, GLASS[3]);
  }
  if (sideState === 1) crack(p, front, fx, fy, 9);
  if (roof === 1) {
    crack(p, screen, (w.screen[0][0] + w.screen[2][0]) / 2, b.hood - 10, 9);
    crack(p, back, (w.back[0][0] + w.back[3][0]) / 2 - 2, b.hood - 9, 9);
  }

  /* panel lines */
  const dx0 = w.front[0][0] - 2;
  const dx1 = w.front[2][0] + 2;
  const seam = mix(deep, INK, 0.25);
  const line = (...a) => lineIn(p, shell, ...a, seam);
  line(dx1, b.hood, dx1, 59);
  line(dx0, b.hood, dx0 - 2, 48);
  line(dx0 - 2, 48, dx0, 59);
  line(dx0, 59, dx1, 59);
  p.rect(dx1 - 8, b.hood + 5, 5, 1, CHROME[0]).rect(dx1 - 8, b.hood + 6, 5, 1, CHROME[3]);
  if (hood < 2) line(18, 47, 44, 47 - (name === "muscle" ? 1 : 0));

  /* front and rear ends */
  lights(p, name, b, hood, door, paint);
  extras(p, name, id, b, { hood, roof, door }, paint, accent);

  /* damage to the side */
  const metal = id === "police" ? ["#ffffff", "#e6eaf4", "#c2c9da", "#8f98b4", "#5a6384"] : paint;
  const side = mask([[dx0 - 1, b.hood + 1], [dx1 + 1, b.hood + 1], [dx1 + 1, 60], [dx0 - 1, 60]]);
  if (door === 1) {
    dent(p, side, Math.round((dx0 + dx1) / 2) + 1, 48, 11, 8, metal);
    lineIn(p, shell, dx1 + 4, 42, dx1 + 14, 39, deep);
    lineIn(p, shell, dx1 + 4, 43, dx1 + 14, 40, light);
  }
  if (door === 2) {
    openDoor(p, dx0, dx1, b.hood, front);
    dent(p, shell, dx1 + 10, 43, 7, 5, metal);
  }
  if (hood === 1) {
    line(19, b.hood + 1, 26, b.hood + 9);
    line(31, b.hood + 2, 27, b.hood + 10);
    lineIn(p, shell, 32, b.hood + 3, 28, b.hood + 10, light);
  }
  if (hood === 2) {
    // The hood has folded up against the windscreen like a paper fan.
    const [c, h] = [b.cowl, b.hood];
    p.poly([[c + 3, h - 1], [c - 6, h - 7], [c - 3, h - 11], [c - 13, h - 19], [c - 16, h - 16], [c - 9, h - 9], [c - 12, h - 5], [c - 2, h + 3]], base);
    p.poly([[c - 6, h - 7], [c - 3, h - 11], [c - 9, h - 9], [c - 12, h - 5]], dark);
    p.line(c - 13, h - 19, c - 3, h - 11, shine).line(c - 6, h - 7, c + 3, h - 1, light).line(c - 16, h - 16, c - 9, h - 9, deep);
  }

  if (roof) cave(p, b, belt, roof);
  if (roof) {
    // Creases across the bent roof.
    const cx = Math.round((b.cabin[0] + b.cabin[1]) / 2);
    for (const k of [-1, 1]) p.line(cx + k * 8, topAt(p, cx + k * 8) + 1, cx + k * 2, topAt(p, cx) + 2, deep);
  }
  roofGear(p, name, id, b, roof, paint);

  /* wheels last so nothing bends them */
  const rubber = { hatch: "alloy", sedan: id === "taxi" ? "cap" : "alloy", lowrider: "whitewall", muscle: "alloy" }[name];
  // Chassis shadow between the wheels.
  p.rect(b.wheels[0], 62, b.wheels[1] - b.wheels[0], 2, INK);
  wheel(p, b.wheels[0] + (hood === 2 ? 1 : 0), b.radius[0], rubber, hood === 2);
  wheel(p, b.wheels[1], b.radius[1], rubber, false);
  if (hood === 2) wreckedNose(p, paint, name);
  return p.outline(INK);
}

const topAt = (p, x) => {
  for (let y = 0; y < CAR_H; y += 1) if (p.alpha(x, y)) return y;
  return CAR_H;
};

/** Push the roof down, squeezing everything between it and the window line. */
function cave(p, b, belt, level) {
  const src = p.clone();
  const mid = (b.cabin[0] + b.cabin[1]) / 2;
  const half = (b.cabin[1] - b.cabin[0]) / 2 + 9;
  const depth = level === 1 ? 5 : Math.min(13, belt - b.roof - 8);
  for (let x = Math.floor(mid - half); x <= mid + half; x += 1) {
    const top = topAt(src, x);
    if (top >= belt - 5) continue;
    const t = 1 - Math.abs(x - mid) / half;
    // A clear dip for a dent, a flat collapse for a wreck.
    const sag = Math.round(depth * (level === 1 ? Math.max(0, Math.min(1, t * 1.9 - 0.55)) : Math.min(1, t * 1.7)));
    if (sag <= 0) continue;
    for (let y = top; y <= belt; y += 1) {
      const from = y < top + sag ? -1 : y < top + sag + 3 ? y - sag : Math.round(top + 3 + ((y - top - sag - 3) * (belt - top - 3)) / Math.max(1, belt - top - sag - 3));
      p.set(x, y, from < 0 ? null : src.get(x, Math.min(belt, from)));
    }
  }
}

function openDoor(p, x0, x1, h, windowMask) {
  p.poly([[x0, h], [x1, h], [x1, 59], [x0 + 1, 59], [x0 - 2, 48]], HOLE);
  each(windowMask, (x, y) => !isEdge(windowMask, x, y) && p.set(x, y, HOLE));
  // Seat, headrest, steering wheel, sill.
  const s = x1 - 13;
  p.poly([[s, h - 4], [s + 6, h - 5], [s + 9, h + 13], [s + 2, h + 14]], "#b8683c");
  p.rect(s, h - 9, 6, 5, "#b8683c").rect(s, h - 9, 6, 1, "#e8a06a");
  p.line(s, h - 4, s + 2, h + 13, "#e8a06a").line(s + 5, h - 3, s + 7, h + 12, "#7c3e28");
  p.rect(s - 9, h + 13, 19, 5, "#94502f").rect(s - 9, h + 13, 17, 1, "#e8a06a");
  p.line(x0 + 3, h + 9, x0 + 7, h + 1, CHROME[2], 2).line(x0 + 1, h + 11, x0 + 5, h + 8, "#4a4658", 2);
  p.rect(x0 + 1, 58, x1 - x0 - 1, 1, CHROME[2]);
  p.rect(x1, h, 1, 59 - h, CHROME[1]);
}

function lights(p, name, b, hood, door, [shine, , , dark, deep]) {
  if (hood < 2) {
    const y = name === "lowrider" ? 43 : name === "muscle" ? 42 : 42;
    const x = name === "muscle" ? 7 : 8;
    if (name === "lowrider" || name === "muscle") {
      p.ellipse(x + 2, y + 1, 3.2, 3.2, CHROME[2]).ellipse(x + 2, y + 1, 2.2, 2.2, hood ? HOLE : "#fff6c0");
      if (!hood) p.set(x + 1, y, "#ffffff");
      else p.line(x + 1, y - 1, x + 3, y + 3, CHROME[1]);
    } else {
      p.poly([[x - 1, y + 4], [x + 1, y - 1], [x + 11, y - 3], [x + 9, y + 4]], INK);
      p.poly([[x + 1, y + 3], [x + 2, y], [x + 9, y - 1], [x + 8, y + 3]], hood ? CHROME[4] : "#e8fbff");
      p.rect(x + 7, y, 2, 3, "#ff9a2e");
      if (hood) p.line(x + 2, y + 2, x + 5, y, CHROME[1]);
      else p.rect(x + 2, y + 1, 3, 1, "#ffffff");
    }
    // Bumper.
    const drop = hood ? 2 : 0;
    if (name === "lowrider") p.rect(3, 51 + drop, 17, 4, CHROME[1]).rect(3, 51 + drop, 17, 1, CHROME[0]).rect(3, 54 + drop, 17, 1, CHROME[3]);
    else if (name === "muscle") p.rect(6, 50 + drop, 12, 3, CHROME[1]).rect(6, 50 + drop, 12, 1, CHROME[0]).rect(8, 55, 9, 3, INK);
    else {
      p.line(5, 50 + drop, 18, 50 + drop, deep).rect(6, 53 + drop, 9, 4, INK).rect(6, 54 + drop, 9, 1, CHROME[4]);
      p.rect(5, 51 + drop, 12, 1, shine);
    }
  }
  // Tail lamp.
  const [tx, ty] = { hatch: [128, 39], sedan: [129, 40], lowrider: [130, 38], muscle: [129, 39] }[name];
  p.rect(tx - 1, ty - 1, 6, 8, INK).rect(tx, ty, 4, 6, door === 2 ? "#5a1420" : "#ff3040");
  if (door < 2) p.rect(tx, ty, 2, 2, "#ffb0b0");
  if (name === "lowrider") p.rect(120, 51, 16, 4, CHROME[1]).rect(120, 51, 16, 1, CHROME[0]).rect(120, 54, 16, 1, CHROME[3]);
  else if (name === "muscle") p.rect(121, 50, 13, 3, CHROME[1]).rect(121, 50, 13, 1, CHROME[0]);
  else p.line(120, 50, 133, 50, deep).rect(120, 51, 12, 1, dark);
}

/** Whatever makes each car itself: skirts, blowers, side pipes, fins. */
function extras(p, name, id, b, hit, [shine, light, base, dark], accent) {
  // Door mirror.
  const m = WINDOWS[name].front[0][0] - 3;
  p.rect(m, b.hood - 5, 5, 4, base).rect(m, b.hood - 5, 5, 1, shine).rect(m, b.hood - 2, 5, 1, dark);
  if (name === "hatch") {
    // Side skirt and exhaust.
    p.rect(44, 60, 50, 2, accent);
    p.rect(127, 61, 7, 3, CHROME[2]).rect(127, 61, 7, 1, CHROME[0]);
  }
  if (name === "lowrider") {
    // Tail fin edge, hood ornament and side vents.
    p.line(112, 37, 135, 32, CHROME[0]).line(112, 38, 134, 33, CHROME[2]);
    if (!hit.hood) p.line(12, 37, 17, 34, CHROME[0]).line(13, 38, 18, 35, CHROME[2]);
    for (let i = 0; i < 3; i += 1) p.rect(112 + i * 4, 41, 2, 3, CHROME[1]);
  }
  if (name === "muscle") {
    // Blower through the hood, side pipes, rear lip.
    if (hit.hood < 2) {
      const y = b.hood - 12 + (hit.hood ? 2 : 0);
      p.rect(31, y + 5, 17, 8, CHROME[2]).rect(31, y + 5, 17, 1, CHROME[0]).rect(31, y + 11, 17, 2, CHROME[3]);
      for (let x = 34; x < 47; x += 4) p.rect(x, y + 6, 1, 5, CHROME[3]);
      p.rect(29, y, 18, 5, INK).rect(30, y + 1, 16, 3, CHROME[1]).rect(30, y + 1, 16, 1, CHROME[0]).rect(30, y + 1, 3, 3, "#d8301e");
    }
    p.rect(44, 60, 48, 3, CHROME[2]).rect(44, 60, 48, 1, CHROME[0]).rect(44, 62, 48, 1, CHROME[3]);
    p.poly([[120, 32], [135, 28], [136, 31], [124, 35]], base).line(120, 31, 135, 27, light);
  }
}

/** Things bolted to the roof. Drawn after it bends, so they tilt or fall off instead of smearing. */
function roofGear(p, name, id, b, roof, [shine, , base, dark]) {
  if (name === "hatch") {
    if (roof < 2) {
      const y = roof;
      p.poly([[108, 13], [113, 9 + y], [117, 9 + y], [116, 17]], dark);
      p.poly([[103, 9 + y], [109, 6 + y], [129, 6 + y], [129, 9 + y], [110, 10 + y]], base);
      p.line(109, 5 + y, 128, 5 + y, shine).line(110, 9 + y, 128, 9 + y, dark);
    } else {
      // Snapped off one mount and hanging over the back.
      p.poly([[108, 15], [113, 13], [132, 23], [130, 27]], base).line(112, 13, 131, 23, shine).line(109, 16, 129, 27, dark);
    }
  }
  const cx = Math.round((b.cabin[0] + b.cabin[1]) / 2) + 1;
  const y = topAt(p, cx);
  if (id === "taxi" && roof < 2) {
    p.rect(cx - 10, y - 8, 20, 8, INK).rect(cx - 9, y - 7, 18, 6, roof ? "#c8b888" : "#fff6c0").rect(cx - 9, y - 2, 18, 1, roof ? "#94845c" : "#e0b850");
    text(p, "TAXI", cx - 8, y - 7, "#17141f");
    if (roof) p.line(cx + 2, y - 7, cx + 5, y - 2, INK).line(cx + 5, y - 7, cx + 3, y - 4, INK);
  }
  if (id === "police" && roof < 2) {
    p.rect(cx - 13, y - 5, 26, 5, INK).rect(cx - 12, y - 4, 11, 3, roof ? "#7a1c2c" : "#ff3040").rect(cx + 1, y - 4, 11, 3, "#3a7aff");
    p.rect(cx + 2, y - 4, 4, 1, "#c0dcff").rect(cx - 1, y - 4, 2, 3, CHROME[1]);
    if (!roof) p.rect(cx - 11, y - 4, 4, 1, "#ffc0c0");
  }
}

/** Loose bumper on the road and a headlight hanging by its wire. */
function wreckedNose(p, [shine, , base, dark], name) {
  const metal = name === "lowrider" || name === "muscle";
  p.line(12, 50, 8, 54, INK).line(8, 54, 9, 57, INK);
  p.ellipse(8, 59, 3.4, 3.4, CHROME[2]).ellipse(8, 59, 2.2, 2.2, "#e8fbff").line(7, 58, 9, 61, CHROME[4]);
  p.poly([[2, 68], [3, 64], [15, 66], [17, 69], [4, 69]], metal ? CHROME[2] : base);
  p.line(3, 64, 15, 66, metal ? CHROME[0] : shine).line(4, 68, 16, 68, metal ? CHROME[3] : dark);
}

export { drawCar as drawSide };
