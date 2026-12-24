import { drawText } from "./text";
import { chance, clamp, DT, lerp, makeCanvas, pick, rand, randInt, TAU } from "./util";

const GRAVITY = 620;
const LIMITS = { pixels: 420, chunks: 110, puffs: 110, sparks: 130 };

/** Hard-edged discs, pre-rendered per radius and colour. */
const discs = new Map();
function disc(r, color) {
  const key = `${r}|${color}`;
  let c = discs.get(key);
  if (!c) {
    const { canvas, ctx } = makeCanvas(r * 2 + 1, r * 2 + 1);
    ctx.fillStyle = color;
    for (let y = -r; y <= r; y += 1) {
      const k = Math.round(Math.sqrt((r + 0.4) ** 2 - y * y));
      if (k >= 0) ctx.fillRect(r - k, r + y, k * 2 + 1, 1);
    }
    c = canvas;
    discs.set(key, c);
  }
  return c;
}

export function pixelLine(ctx, x0, y0, x1, y1, width = 1) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  const o = width >> 1;
  for (let i = 0; i <= n; i += 1) ctx.fillRect(Math.round(lerp(x0, x1, i / n)) - o, Math.round(lerp(y0, y1, i / n)) - o, width, width);
}

export function pixelRing(ctx, x, y, rx, ry, width = 1) {
  const n = Math.max(12, Math.ceil(rx * 4.5));
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    ctx.fillRect(Math.round(x + Math.cos(a) * rx), Math.round(y + Math.sin(a) * ry), width, width);
  }
}

/** All short-lived visuals. Everything is in world space with y=0 at the floor. */
export class Fx {
  constructor() {
    this.pixels = [];
    this.chunks = [];
    this.puffs = [];
    this.sparks = [];
    this.rings = [];
    this.bursts = [];
    this.texts = [];
    this.bolts = [];
    this.slashes = [];
    this.ghosts = [];
    this.flashAlpha = 0;
    this.flashColor = "#fff";
  }

  /* ---------- spawners ---------- */

  pixel(x, y, color, { speed = 120, up = 60, dir = 0, size, life } = {}) {
    if (this.pixels.length > LIMITS.pixels) this.pixels.shift();
    const a = rand(TAU);
    const s = rand(0.25, 1) * speed;
    this.pixels.push({
      x, y, color,
      vx: Math.cos(a) * s + dir * speed * 0.7,
      vy: Math.sin(a) * s * 0.7 - up * rand(0.4, 1.3),
      size: size || randInt(1, 2),
      life: life || rand(0.5, 1.4),
    });
  }

  debris(x, y, colors, n, options) {
    for (let i = 0; i < n; i += 1) this.pixel(x + rand(-4, 4), y + rand(-4, 4), pick(colors), options);
  }

  /** Throw the pieces returned by PixelBody.shatter. ox/oy = world position of the body's top-left. */
  shards(pieces, ox, oy, { power = 1, dir = 0, cx, cy } = {}) {
    for (const p of pieces) {
      if (this.chunks.length > LIMITS.chunks) this.chunks.shift();
      const x = ox + p.x;
      const y = oy + p.y;
      const dx = x - (cx ?? x);
      const dy = y - (cy ?? y + 10);
      const len = Math.hypot(dx, dy) || 1;
      const push = rand(50, 130) * power;
      this.chunks.push({
        canvas: p.canvas, x, y, r: Math.max(2, Math.min(p.w, p.h) / 2),
        vx: (dx / len) * push + dir * rand(20, 110) * power,
        vy: (dy / len) * push * 0.7 - rand(60, 170) * power,
        a: 0, va: rand(-9, 9), life: rand(1.6, 3), rest: false,
      });
    }
  }

  spark(x, y, n = 6, { color = ["#fff6c0", "#ffd83a", "#ff9a3a"], speed = 220, dir = 0, spread = TAU, angle = 0, life = 0.28 } = {}) {
    for (let i = 0; i < n; i += 1) {
      if (this.sparks.length > LIMITS.sparks) this.sparks.shift();
      const a = dir ? (dir > 0 ? 0 : Math.PI) + rand(-1.2, 1.2) : angle + rand(-spread / 2, spread / 2);
      const s = rand(0.4, 1) * speed;
      this.sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, color: pick(color), life: life * rand(0.6, 1.3), max: life });
    }
  }

  puff(x, y, { n = 1, r = 5, color = ["#8a8494", "#b4aebc", "#6a6474"], vx = 0, vy = -14, spread = 5, life = 0.55, grow = 6 } = {}) {
    for (let i = 0; i < n; i += 1) {
      if (this.puffs.length > LIMITS.puffs) this.puffs.shift();
      const t = life * rand(0.7, 1.3);
      this.puffs.push({ x: x + rand(-spread, spread), y: y + rand(-spread, spread) * 0.6, r: r * rand(0.6, 1.1), grow, color: pick(color), vx: vx + rand(-18, 18), vy: vy + rand(-12, 6), life: t, max: t });
    }
  }

  fire(x, y, n = 3, spread = 5) {
    this.puff(x, y, { n, r: 3.5, color: ["#fff0a0", "#ffb02e", "#f4641a", "#d8391a"], vy: -46, spread, life: 0.36, grow: -4 });
  }

  ring(x, y, { r = 40, color = "#fff", life = 0.3, flat = 1, width = 2 } = {}) {
    this.rings.push({ x, y, r, color, life, max: life, flat, width });
  }

  /** Star-shaped contact flash. */
  burst(x, y, size = 1, color = "#ffd83a") {
    this.bursts.push({ x, y, size, color, life: 0.13, max: 0.13, a: rand(TAU) });
  }

  text(str, x, y, options = {}) {
    if (this.texts.length > 26) this.texts.shift();
    this.texts.push({ str: String(str), x, y, vy: options.vy ?? -46, life: options.life ?? 0.7, max: options.life ?? 0.7, options });
  }

  bolt(x0, y0, x1, y1, { life = 0.16, color = "#7ae0ff", width = 2, jitter = 7 } = {}) {
    const pts = [[x0, y0]];
    const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 11));
    for (let i = 1; i < n; i += 1) pts.push([lerp(x0, x1, i / n) + rand(-jitter, jitter), lerp(y0, y1, i / n) + rand(-jitter, jitter) * 0.6]);
    pts.push([x1, y1]);
    this.bolts.push({ pts, life, max: life, color, width });
  }

  slash(x, y, len, angle, { color = "#eafff8", life = 0.16, width = 4 } = {}) {
    this.slashes.push({ x, y, len, angle, color, life, max: life, width });
  }

  ghost(sheet, frame, x, y, dir, { life = 0.22, alpha = 0.5, rotation = 0 } = {}) {
    if (this.ghosts.length > 24) this.ghosts.shift();
    this.ghosts.push({ sheet, frame, x, y, dir, life, max: life, alpha, rotation });
  }

  flash(color = "#fff", alpha = 0.6) {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  explosion(x, y, size = 1) {
    this.burst(x, y, 2.4 * size, "#fff0a0");
    this.ring(x, y, { r: 46 * size, color: "#fff0a0", life: 0.32, width: 2 });
    this.ring(x, y, { r: 66 * size, color: "#f4641a", life: 0.42, width: 1 });
    this.puff(x, y, { n: Math.round(9 * size), r: 8 * size, color: ["#fff0a0", "#ffb02e", "#f4641a"], spread: 13 * size, vy: -30, life: 0.42, grow: 8 });
    this.puff(x, y - 6, { n: Math.round(8 * size), r: 7 * size, color: ["#4a4450", "#2c2834", "#6a6470"], spread: 18 * size, vy: -42, life: 1, grow: 9 });
    this.spark(x, y, Math.round(16 * size), { speed: 340 * size, life: 0.42 });
  }

  /* ---------- simulation ---------- */

  update() {
    const alive = (list, fn) => {
      let n = 0;
      for (let i = 0; i < list.length; i += 1) {
        const p = list[i];
        p.life -= DT;
        fn?.(p);
        if (p.life > 0) list[n++] = p;
      }
      list.length = n;
    };
    alive(this.pixels, (p) => {
      p.vy += GRAVITY * DT;
      p.x += p.vx * DT;
      p.y += p.vy * DT;
      if (p.y > (p.floor ??= rand(-1, 9))) {
        p.y = p.floor;
        p.vy *= -0.36;
        p.vx *= 0.55;
        if (Math.abs(p.vy) < 24) p.vy = 0;
      }
    });
    alive(this.chunks, (p) => {
      if (p.rest) return;
      p.vy += GRAVITY * DT;
      p.x += p.vx * DT;
      p.y += p.vy * DT;
      p.a += p.va * DT;
      const floor = (p.floor ??= rand(-1, 8)) - p.r;
      if (p.y > floor) {
        p.y = floor;
        if (p.vy > 90 && chance(0.4)) this.puff(p.x, p.y + p.r, { r: 2, life: 0.28, vy: -8 });
        p.vy *= -0.34;
        p.vx *= 0.6;
        p.va *= 0.45;
        if (Math.abs(p.vy) < 30) {
          p.rest = true;
          p.a = Math.round(p.a / (Math.PI / 2)) * (Math.PI / 2) + rand(-0.15, 0.15);
        }
      }
    });
    alive(this.sparks, (p) => {
      p.vy += 240 * DT;
      p.vx *= 0.94;
      p.vy *= 0.96;
      p.x += p.vx * DT;
      p.y += p.vy * DT;
    });
    alive(this.puffs, (p) => {
      p.vx *= 0.95;
      p.x += p.vx * DT;
      p.y += p.vy * DT;
      p.r += p.grow * DT;
    });
    alive(this.rings);
    alive(this.bursts);
    alive(this.bolts);
    alive(this.slashes);
    alive(this.ghosts);
    alive(this.texts, (p) => {
      p.y += p.vy * DT;
      p.vy *= 0.92;
    });
    this.flashAlpha = Math.max(0, this.flashAlpha - 0.055);
  }

  /* ---------- drawing ---------- */

  drawBehind(ctx) {
    for (const g of this.ghosts) {
      ctx.globalAlpha = (g.life / g.max) * g.alpha;
      this.drawGhost(ctx, g);
    }
    ctx.globalAlpha = 1;
    for (const p of this.chunks) {
      if (p.life < 0.5 && Math.floor(p.life * 24) % 2) continue;
      ctx.save();
      ctx.translate(Math.round(p.x), Math.round(p.y));
      ctx.rotate(p.a);
      ctx.drawImage(p.canvas, -Math.round(p.canvas.width / 2), -Math.round(p.canvas.height / 2));
      ctx.restore();
    }
  }

  drawFront(ctx) {
    for (const p of this.puffs) {
      const t = p.life / p.max;
      const r = Math.round(clamp(p.r * (t < 0.45 ? t / 0.45 : 1), 0, 24));
      if (r > 0) ctx.drawImage(disc(r, p.color), Math.round(p.x) - r, Math.round(p.y) - r);
    }
    for (const p of this.pixels) {
      if (p.life < 0.25 && Math.floor(p.life * 40) % 2) continue;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y) - p.size, p.size, p.size);
    }
    for (const r of this.rings) {
      const t = 1 - r.life / r.max;
      const e = 1 - (1 - t) ** 2;
      ctx.fillStyle = r.color;
      ctx.globalAlpha = 1 - t * t;
      pixelRing(ctx, r.x, r.y, r.r * e, r.r * e * r.flat, Math.max(1, Math.round(r.width * (1 - t) + 0.4)));
    }
    ctx.globalAlpha = 1;
    for (const s of this.slashes) {
      const t = 1 - s.life / s.max;
      const c = Math.cos(s.angle);
      const q = Math.sin(s.angle);
      ctx.fillStyle = s.color;
      const n = Math.ceil(s.len);
      for (let i = 0; i <= n; i += 1) {
        const u = i / n;
        if (u < t * 1.2 - 0.3) continue;
        const w = Math.sin(u * Math.PI) * s.width * (1 - t * 0.7);
        if (w < 0.4) continue;
        const px = s.x + c * (u - 0.5) * s.len;
        const py = s.y + q * (u - 0.5) * s.len;
        ctx.fillRect(Math.round(px - (Math.abs(q) * w) / 2), Math.round(py - (Math.abs(c) * w) / 2), Math.max(1, Math.round(Math.abs(q) * w)), Math.max(1, Math.round(Math.abs(c) * w)));
      }
    }
    for (const b of this.bolts) {
      const on = b.life / b.max;
      for (const [color, width] of [[b.color, b.width + 1], ["#ffffff", Math.max(1, b.width - 1)]]) {
        ctx.fillStyle = color;
        if (on < 0.4 && color === "#ffffff") continue;
        for (let i = 1; i < b.pts.length; i += 1) pixelLine(ctx, b.pts[i - 1][0], b.pts[i - 1][1], b.pts[i][0], b.pts[i][1], width);
      }
    }
    for (const s of this.sparks) {
      ctx.fillStyle = s.color;
      pixelLine(ctx, s.x, s.y, s.x - s.vx * 0.022, s.y - s.vy * 0.022, 1);
    }
    for (const b of this.bursts) {
      const t = 1 - b.life / b.max;
      const r = (5 + t * 13) * b.size;
      for (let i = 0; i < 8; i += 1) {
        const a = b.a + (i / 8) * TAU;
        const len = r * (i % 2 ? 0.55 : 1);
        ctx.fillStyle = i % 2 ? b.color : "#ffffff";
        const inner = r * t * 0.8;
        pixelLine(ctx, b.x + Math.cos(a) * inner, b.y + Math.sin(a) * inner, b.x + Math.cos(a) * len, b.y + Math.sin(a) * len, t < 0.5 ? 2 : 1);
      }
      if (t < 0.45) {
        const q = Math.max(1, Math.round(4.5 * b.size * (1 - t)));
        ctx.drawImage(disc(q, "#ffffff"), Math.round(b.x) - q, Math.round(b.y) - q);
      }
    }
    for (const p of this.texts) {
      const t = p.life / p.max;
      drawText(ctx, p.str, p.x, p.y, { align: "center", ...p.options, alpha: t < 0.25 ? t * 4 : 1 });
    }
  }

  drawGhost(ctx, g) {
    this.ghostRenderer?.(ctx, g);
  }

  drawFlash(ctx, w, h) {
    if (this.flashAlpha <= 0.02) return;
    ctx.globalAlpha = this.flashAlpha;
    ctx.fillStyle = this.flashColor;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
}

/** Looping stage weather. */
export class Ambient {
  constructor(kind, w = 480) {
    this.kind = kind;
    this.w = w;
    this.t = 0;
    const n = { rain: 90, embers: 34, dust: 26, motes: 22, gulls: 4 }[kind] || 0;
    this.items = Array.from({ length: n }, () => this.make(true));
  }

  make(anywhere) {
    const y = anywhere ? rand(-230, 20) : null;
    switch (this.kind) {
      case "rain": return { x: rand(-20, this.w + 60), y: y ?? -240, v: rand(360, 500), len: randInt(4, 8) };
      case "embers": return { x: rand(0, this.w), y: anywhere ? rand(-200, 24) : 26, v: rand(12, 38), s: rand(TAU), c: pick(["#ffb02e", "#f4641a", "#ffe27a"]) };
      case "gulls": return { x: rand(0, this.w), y: rand(-200, -130), v: rand(9, 20) * pick([-1, 1]), s: rand(TAU) };
      default: return { x: rand(0, this.w), y: rand(-190, 10), v: rand(3, 10), s: rand(TAU) };
    }
  }

  update() {
    this.t += DT;
    this.items.forEach((p, i) => {
      if (this.kind === "rain") {
        p.y += p.v * DT;
        p.x -= p.v * 0.18 * DT;
        if (p.y > 22) this.items[i] = this.make(false);
      } else if (this.kind === "embers") {
        p.y -= p.v * DT;
        p.x += Math.sin(this.t * 1.6 + p.s) * 14 * DT;
        if (p.y < -230) this.items[i] = this.make(false);
      } else if (this.kind === "gulls") {
        p.x += p.v * DT;
        if (p.x < -20) p.x = this.w + 20;
        if (p.x > this.w + 20) p.x = -20;
      } else {
        p.x += p.v * DT;
        p.y += Math.sin(this.t * 0.7 + p.s) * 4 * DT;
        if (p.x > this.w) p.x = 0;
      }
    });
  }

  drawBack(ctx) {
    if (this.kind === "gulls") {
      ctx.fillStyle = "#2a1838";
      for (const p of this.items) {
        const f = Math.round(Math.sin(this.t * 7 + p.s) * 2);
        const x = Math.round(p.x);
        const y = Math.round(p.y);
        ctx.fillRect(x - 3, y - f, 3, 1);
        ctx.fillRect(x, y, 1, 1);
        ctx.fillRect(x + 1, y - f, 3, 1);
      }
    } else if (this.kind === "motes" || this.kind === "dust") {
      ctx.fillStyle = this.kind === "motes" ? "rgba(255,240,200,0.34)" : "rgba(255,226,180,0.3)";
      for (const p of this.items) ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
  }

  drawFront(ctx) {
    if (this.kind === "rain") {
      ctx.fillStyle = "rgba(170,210,255,0.4)";
      for (const p of this.items) {
        for (let i = 0; i < p.len; i += 2) ctx.fillRect(Math.round(p.x + i * 0.18), Math.round(p.y - i), 1, 2);
        if (p.y > 10 && chance(0.1)) ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y), 3, 1);
      }
    } else if (this.kind === "embers") {
      for (const p of this.items) {
        if (Math.sin(this.t * 5 + p.s * 3) < -0.5) continue;
        ctx.fillStyle = p.c;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      }
    }
  }
}


export function drawArrow(ctx, x, y, color = "#ffd83a") {
  x = Math.round(x);
  y = Math.round(y);
  ctx.fillStyle = "#0b0910";
  for (let i = 0; i < 6; i += 1) ctx.fillRect(x - 5 + i, y - 1 + i, 11 - i * 2, 2);
  ctx.fillStyle = color;
  for (let i = 0; i < 4; i += 1) ctx.fillRect(x - 3 + i, y + i, 7 - i * 2, 1);
}
