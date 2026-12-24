// Big one-off pictures used by single skills: a boulder, ball lightning, a paper bomb, a firebird and a drill.
import path from "node:path";
import { EFFECTS } from "../../src/game/data/effects.js";
import { Pix, rng } from "./pix.mjs";

const INK = "#0b0910";
const TAU = Math.PI * 2;

/** Paint a flat shape in nested bands, from the rim inwards. deep: how many pixels each band is thick. */
function bands(shape, colors, deep = 2) {
  const out = new Pix(shape.w, shape.h);
  let left = shape.clone();
  for (let layer = 0; ; layer += 1) {
    const color = colors[Math.min(colors.length - 1, Math.floor(layer / deep))];
    const next = left.clone();
    let any = false;
    for (let y = 0; y < shape.h; y += 1) {
      for (let x = 0; x < shape.w; x += 1) {
        if (!left.alpha(x, y)) continue;
        any = true;
        out.set(x, y, color);
        if (!left.alpha(x - 1, y) || !left.alpha(x + 1, y) || !left.alpha(x, y - 1) || !left.alpha(x, y + 1)) next.set(x, y, null);
      }
    }
    if (!any) return out;
    left = next;
  }
}

/** A lump of road. The facets turn with it, the light stays top left. */
function boulder(k, n, w, h) {
  const p = new Pix(w, h);
  const turn = (k / n) * TAU;
  const edge = [12.6, 11, 12.8, 10.6, 12.2, 11.4, 12.9, 10.8, 12];
  const tones = ["#d8ccb8", "#b0a290", "#8a7c70", "#665a56", "#463c40"];
  const slice = TAU / edge.length;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const [dx, dy] = [x + 0.5 - w / 2, y + 0.5 - h / 2];
      const a = (((Math.atan2(dy, dx) - turn) % TAU) + TAU) % TAU;
      const i = Math.floor(a / slice);
      const t = a / slice - i;
      const r = Math.hypot(dx, dy);
      const rim = edge[i] + (edge[(i + 1) % edge.length] - edge[i]) * t;
      if (r > rim) continue;
      // Outer ring of facets around a flat top.
      const top = r < rim * 0.52;
      const facing = top ? -2.2 : (i + 0.5) * slice + turn;
      const light = top ? 0.72 : Math.cos(facing + 2.2);
      p.set(x, y, tones[light > 0.85 ? 0 : light > 0.4 ? 1 : light > -0.15 ? 2 : light > -0.7 ? 3 : 4]);
    }
  }
  // Cracks and a scrap of road paint.
  const at = (r, a) => [w / 2 + Math.cos(a + turn) * r, h / 2 + Math.sin(a + turn) * r];
  const crack = (list) => list.slice(1).forEach((q, i) => p.line(...at(...list[i]).map(Math.floor), ...at(...q).map(Math.floor), "#463c40"));
  crack([[1, 0], [5, 0.5], [7, 0.2], [11, 0.5]]);
  crack([[2, 2.6], [6, 2.2], [10, 2.5]]);
  for (const r of [-4, -2, 0]) p.rect(...at(5, 4.2 + r * 0.12).map(Math.floor), 2, 2, "#ffd83a");
  return p.outline(INK);
}

function orb(k, n, w, h) {
  const p = new Pix(w, h);
  const r = rng(40 + k * 7);
  const [cx, cy] = [w / 2, h / 2];
  // Loose sparks crawling around the ball.
  for (let s = 0; s < 5; s += 1) {
    let a = (s / 5) * TAU + k * 0.5 + r.range(-0.3, 0.3);
    let [x, y] = [cx + Math.cos(a) * 7, cy + Math.sin(a) * 7];
    for (let d = 9; d <= 15; d += 2) {
      a += r.range(-0.34, 0.34);
      const [nx, ny] = [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
      p.line(Math.floor(x), Math.floor(y), Math.floor(nx), Math.floor(ny), d < 12 ? "#eaffff" : "#5ad0ff");
      [x, y] = [nx, ny];
    }
  }
  const grow = [0, 0.7, 0.2, -0.4][k];
  for (const [size, color] of [[9.4, "#1f5ad0"], [8.2, "#3a9cf4"], [6.6, "#7ae0ff"], [4.8, "#d8fbff"], [3, "#ffffff"]]) p.ellipse(cx, cy, size + grow, size + grow, color);
  // A yellow flicker, Volt's own colour.
  p.line(cx - 4, cy - 1, cx - 1, cy - 3 + k, "#ffe14a").line(cx - 1, cy - 3 + k, cx + 1, cy + 1, "#ffe14a").line(cx + 1, cy + 1, cx + 4, cy - k + 1, "#ffe14a");
  return p;
}

/** Points right: blade, wrapped grip, ring, and the paper tag hanging under it. */
function kunai(k, n, w, h) {
  const p = new Pix(w, h);
  p.poly([[10, 1], [19, 4], [10, 7]], "#c8d4e0").poly([[10, 1], [19, 4], [10, 4]], "#f4faff");
  p.rect(5, 3, 6, 2, "#8a2438").rect(6, 3, 1, 2, "#d8506a").rect(9, 3, 1, 2, "#d8506a").rect(2, 2, 3, 4, "#8a98a8").rect(3, 3, 1, 2, null);
  const paper = k ? "#fff0a0" : "#f4e8cc";
  p.rect(6, 6, 6, 5, paper).rect(6, 10, 6, 1, k ? "#ffb02e" : "#c8b490").rect(8, 6, 2, 2, k ? "#ff3a2c" : "#c22a3a").rect(8, 9, 2, 1, k ? "#ff3a2c" : "#c22a3a");
  return p.outline(k ? "#7a1c14" : INK);
}

/** Firebird in flight, beak to the right. The wings beat over four frames. */
function phoenix(k, n, w, h) {
  const FIRE = ["#a81c18", "#e8441c", "#ff8a24", "#ffc23a", "#ffee9a", "#ffffff"];
  const FAR = ["#7a1418", "#b82c18", "#e8641c", "#ff9a2e"];
  const beat = [-1, -0.62, 0.78, 0.5][k];
  const [bx, by] = [48, 33 - beat * 2];
  /** Wing with five feathers, hinged at the shoulder. lift -1 is high, 1 is low. */
  const wing = (x, y, lift, size) => {
    const shape = new Pix(w, h);
    const tips = [[-2, 27], [-10, 28], [-17, 25], [-22, 20], [-25, 13]];
    const at = ([a, b]) => [x + a * size, y + b * lift * size + (1 - Math.abs(lift)) * a * 0.12];
    for (const [i, tip] of tips.entries()) {
      const root = [x - 1 - i * 2.4, y];
      const [tx, ty] = at(tip);
      shape.poly([[root[0] + 6, root[1]], [tx + 2.4, ty], [tx - 1.4, ty + lift * 2], [root[0] - 5, root[1]]], "#ffffff");
    }
    return shape;
  };
  const p = new Pix(w, h).blit(bands(wing(bx + 4, by, beat * 0.86, 0.86), FAR, 1), 0, 0);
  const body = new Pix(w, h);
  // Three tail streamers that wave as it flies.
  for (const [i, [y0, len, wide]] of [[-3, 38, 2.6], [0, 45, 3.4], [4, 34, 2.4]].entries()) {
    for (let d = 0; d < len; d += 0.5) {
      const t = d / len;
      const y = by + y0 * (1 + t) + Math.sin(d * 0.2 - k * (TAU / 4) + i * 1.4) * 3.4 * t;
      const r = wide * (1 - t) ** 0.6;
      if (r > 0.4) body.ellipse(bx - 6 - d, y, r, r, "#ffffff");
    }
  }
  body.ellipse(bx, by, 13, 7, "#ffffff").ellipse(bx + 11, by - 3, 7, 5, "#ffffff").ellipse(bx + 18, by - 7, 5.4, 5, "#ffffff");
  // Crest.
  for (const [dx, dy] of [[-7, -7], [-9, -3], [-3, -9]]) body.poly([[bx + 15, by - 10], [bx + 19, by - 9], [bx + 16 + dx, by - 9 + dy]], "#ffffff");
  p.blit(bands(body, FIRE, 1), 0, 0);
  p.poly([[bx + 22, by - 9], [bx + 30, by - 5], [bx + 22, by - 4]], "#ffee9a").line(bx + 23, Math.floor(by - 5), bx + 28, Math.floor(by - 5), "#ff8a24");
  p.rect(bx + 18, Math.floor(by - 9), 3, 2, "#5a0c14").set(bx + 20, Math.floor(by - 9), "#ffffff");
  p.blit(bands(wing(bx - 1, by - 1, beat, 1), FIRE, 1), 0, 0);
  return p;
}

/** Steel drill bit on an orange collar, tip to the right. */
function drill(k, n, w, h) {
  const p = new Pix(w, h);
  const cy = h / 2;
  const STEEL = ["#ffffff", "#d6e6ec", "#93a7b8", "#5d6d82", "#333e4f"];
  for (let x = 9; x < w - 2; x += 1) {
    const half = 10.6 * (1 - (x - 9) / (w - 11)) + 0.7;
    for (let y = Math.ceil(cy - half); y < cy + half; y += 1) {
      const v = (y + 0.5 - cy) / half;
      // Grooves wind round the cone and move along as it spins.
      const groove = (((x * 0.13 + v * 0.42 + (1 - k / n)) % 1) + 1) % 1;
      const tone = v < -0.62 ? 1 : v < 0.12 ? 0 : v < 0.6 ? 1 : 2;
      p.set(x, y, STEEL[groove < 0.3 ? tone + 2 : groove < 0.42 ? Math.max(0, tone - 1) : tone + (v > 0.6 ? 1 : 0)]);
    }
  }
  p.rect(2, 2, 7, h - 4, "#f08a24").rect(2, 2, 7, 3, "#ffc070").rect(2, h - 7, 7, 5, "#a14d14").rect(8, 2, 1, h - 4, "#a14d14");
  for (let b = 0; b < 3; b += 1) p.rect(4, 4 + ((b * 7 + k * 2) % (h - 8)), 2, 2, "#3a1c0c");
  return p.outline(INK);
}

const DRAW = { boulder, orb, kunai, phoenix, drill };

export function buildEffects(out) {
  for (const [name, { w, h, frames }] of Object.entries(EFFECTS)) {
    Pix.strip(Array.from({ length: frames }, (_, k) => DRAW[name](k, frames, w, h)), frames).save(path.join(out, "effects", `${name}.png`));
  }
}
