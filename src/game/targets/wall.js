import { audio } from "../engine/audio";
import { img } from "../engine/assets";
import { chance, clamp, DT, makeCanvas, rand } from "../engine/util";
import { Target } from "./base";

const TW = 16;
const TH = 8;
const KINDS = {
  b: { hp: 15, score: 30, frames: [0, 1, 2, 3] },
  s: { hp: 46, score: 90, frames: [4], metal: true },
  g: { hp: 20, score: 200, frames: [5], coins: 3 },
};
const BRICK = ["#a4483a", "#93402f", "#b05442", "#6d2c24", "#d08a70"];
const STEEL = ["#7d8794", "#a9b4c0", "#525c68"];
/** How far a brick can hang sideways from supported masonry before it drops. */
const CANTILEVER = 3;

/** A destructible grid with structural support: cut the base and everything above comes down. */
export class Wall extends Target {
  constructor(world, { x, rows, cols, pattern, hpScale = 1, delay = 0 }) {
    super(world, { x, w: cols * TW, h: rows * TH, material: "stone", score: 2500, coins: 12, hp: 1 });
    this.rows = rows;
    this.cols = cols;
    this.tiles = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const code = pattern?.(c, r) || "b";
        if (code === ".") {
          this.tiles.push(null);
          continue;
        }
        const def = KINDS[code];
        const hp = def.hp * hpScale;
        this.tiles.push({ code, hp, max: hp, frame: def.frames[(c * 3 + r * 7) % def.frames.length], seed: rand(1000) | 0 });
      }
    }
    this.maxHp = this.health;
    this.hp = this.maxHp;
    this.loose = [];
    this.rise = delay ? -delay : 1;
    this.layer = makeCanvas(this.w, this.h);
    this.dirty = true;
    this.timeValue = 9;
  }

  get health() {
    return this.tiles.reduce((s, t) => s + (t ? Math.max(0, t.hp) : 0), 0);
  }

  // Row 0 is the bottom course.
  at(c, r) {
    return c >= 0 && c < this.cols && r >= 0 && r < this.rows ? this.tiles[r * this.cols + c] : null;
  }

  cell(c, r) {
    const x0 = this.x - this.w / 2 + c * TW;
    return { x0, x1: x0 + TW, y0: -(r + 1) * TH, y1: -r * TH };
  }

  boxes(hit) {
    // Narrow phase: only cells that overlap the hitbox.
    const out = [];
    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        if (!this.at(c, r)) continue;
        const b = this.cell(c, r);
        if (!hit || (b.x0 < hit.x1 && b.x1 > hit.x0 && b.y0 < hit.y1 && b.y1 > hit.y0)) out.push({ ...b, c, r });
      }
    }
    return out;
  }

  solids() {
    if (this.dead || this.rise < 1) return [];
    const out = [];
    for (let c = 0; c < this.cols; c += 1) {
      let start = -1;
      for (let r = 0; r <= this.rows; r += 1) {
        const full = r < this.rows && this.at(c, r);
        if (full && start < 0) start = r;
        if (!full && start >= 0) {
          const b = this.cell(c, start);
          out.push({ x0: b.x0, x1: b.x1, y0: -r * TH, y1: b.y1, target: this });
          start = -1;
        }
      }
    }
    return out;
  }

  center() {
    // Aim at the side facing the fighter, low down where it matters.
    const cells = this.boxes();
    if (!cells.length) return super.center();
    const fx = this.world.fighter.x;
    const best = cells.reduce((a, b) => {
      const score = (q) => Math.abs((q.x0 + q.x1) / 2 - fx) + Math.abs(q.r - 2) * 4;
      return score(b) < score(a) ? b : a;
    });
    return { x: (best.x0 + best.x1) / 2, y: (best.y0 + best.y1) / 2 };
  }

  takeHit(hit) {
    if (this.rise < 1) return null;
    const { x, y } = hit.point;
    const reach = hit.kind === "skill" || hit.kind === "blast" ? 999 : hit.heavy ? 25 : 17;
    let dealt = 0;
    let steel = false;
    const broken = [];
    for (const b of this.boxes(hit)) {
      const cx = (b.x0 + b.x1) / 2;
      const cy = (b.y0 + b.y1) / 2;
      const d = Math.hypot(cx - x, (cy - y) * 1.15);
      if (d > reach) continue;
      const t = this.at(b.c, b.r);
      const dmg = hit.dmg * (reach > 900 ? 0.42 : clamp(1.15 - d / (reach * 1.5), 0.35, 1));
      const before = t.hp;
      t.hp -= dmg;
      dealt += before - Math.max(0, t.hp);
      steel ||= t.code === "s";
      if (t.hp <= 0) broken.push(b);
    }
    if (!dealt) return null;
    for (const b of broken) this.popTile(b.c, b.r, hit);
    if (broken.length) this.collapse(hit);
    this.dirty = true;
    this.hp = this.health;
    this.flashT = 0;
    this.shakeT = hit.heavy ? 0.2 : 0.09;
    if (steel) audio.sfx("metal");
    this.checkDown(hit);
    // Many bricks share one swing, so score them like one solid hit.
    return { dealt: Math.min(dealt, hit.dmg * 2.2), colors: steel ? STEEL : BRICK };
  }

  popTile(c, r, hit, power = 1) {
    const t = this.at(c, r);
    if (!t) return;
    const b = this.cell(c, r);
    const cx = (b.x0 + b.x1) / 2;
    const cy = (b.y0 + b.y1) / 2;
    this.tiles[r * this.cols + c] = null;
    const { fx } = this.world;
    const piece = makeCanvas(TW / 2, TH);
    piece.ctx.drawImage(img("targets/bricks"), t.frame * TW + (chance(0.5) ? 8 : 0), 0, 8, TH, 0, 0, 8, TH);
    fx.shards([{ canvas: piece.canvas, x: 4, y: 4, w: 8, h: 8 }], cx - 4, cy - 4, { dir: hit?.dir || 0, power: 0.9 * power, cx: cx - (hit?.dir || 0) * 10, cy: cy + 6 });
    fx.debris(cx, cy, t.code === "s" ? STEEL : BRICK, 3, { dir: hit?.dir || 0, up: 60 });
    this.world.addScore(KINDS[t.code].score);
    if (KINDS[t.code].coins) this.world.dropCoins(cx, cy, KINDS[t.code].coins);
  }

  /** Support spreads from the ground: straight up is free, sideways costs, too far sideways falls. */
  collapse() {
    const cost = new Array(this.tiles.length).fill(Infinity);
    const queue = [];
    for (let c = 0; c < this.cols; c += 1) {
      if (this.at(c, 0)) {
        cost[c] = 0;
        queue.push([c, 0]);
      }
    }
    while (queue.length) {
      const [c, r] = queue.shift();
      const here = cost[r * this.cols + c];
      for (const [dc, dr, k] of [[0, 1, 0], [-1, 0, 1], [1, 0, 1], [0, -1, 1.5]]) {
        const nc = c + dc;
        const nr = r + dr;
        if (!this.at(nc, nr)) continue;
        const i = nr * this.cols + nc;
        const next = dr === 1 ? Math.max(0, here - 0.34) : here + k;
        if (next <= CANTILEVER && next < cost[i] - 0.001) {
          cost[i] = next;
          queue.push([nc, nr]);
        }
      }
    }
    let fell = 0;
    this.tiles.forEach((t, i) => {
      if (!t || cost[i] < Infinity) return;
      const c = i % this.cols;
      const r = Math.floor(i / this.cols);
      this.loose.push({ x: this.cell(c, r).x0, y: this.cell(c, r).y0, vy: rand(0, 20), frame: t.frame, delay: r * 0.012, code: t.code });
      this.tiles[i] = null;
      fell += 1;
    });
    if (fell >= 4) {
      this.world.collapseBonus(fell, this.x, -40);
    }
  }

  checkDown(hit) {
    if (this.dead) return;
    // Loose rubble at the bottom should not hold the stage hostage.
    if (this.tiles.filter(Boolean).length <= 5) {
      for (let r = 0; r < this.rows; r += 1) for (let c = 0; c < this.cols; c += 1) this.popTile(c, r, hit, 1.3);
      this.hp = 0;
      this.world.breakTarget(this, hit);
    }
  }

  onBreak() {
    this.world.fx.puff(this.x, -14, { n: 18, r: 8, spread: this.w / 2, color: ["#b89a8a", "#8a6a5c", "#d8c0b0"] });
  }

  update() {
    super.update();
    if (this.rise < 1) {
      this.rise = Math.min(1, this.rise + DT * 1.3);
      if (this.rise >= 1) audio.sfx("stoneBreak");
    }
    for (const t of this.loose) {
      t.delay -= DT;
      if (t.delay > 0) continue;
      t.vy += 760 * DT;
      t.y += t.vy * DT;
      if (t.y > -TH) {
        t.done = true;
        this.world.fx.debris(t.x + 8, -4, t.code === "s" ? STEEL : BRICK, 3, { up: 110 });
        if (chance(0.3)) this.world.fx.puff(t.x + 8, -3, { r: 4 });
        audio.sfx("stone");
      }
    }
    if (this.loose.length) this.loose = this.loose.filter((t) => !t.done);
    if (this.dead && !this.loose.length) this.gone = true;
  }

  paint() {
    const { ctx } = this.layer;
    const sheet = img("targets/bricks");
    ctx.clearRect(0, 0, this.w, this.h);
    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        const t = this.at(c, r);
        if (!t) continue;
        const x = c * TW;
        const y = this.h - (r + 1) * TH;
        ctx.drawImage(sheet, t.frame * TW, 0, TW, TH, x, y, TW, TH);
        const wear = 1 - t.hp / t.max;
        if (wear > 0.05) {
          ctx.fillStyle = "#1d1014";
          const n = Math.ceil(wear * 5);
          for (let i = 0; i < n; i += 1) {
            const px = (t.seed * (i + 3) * 7) % 13;
            const py = (t.seed * (i + 5) * 3) % 6;
            ctx.fillRect(x + px, y + py, 2, 1);
            ctx.fillRect(x + px + 1, y + py + 1, 1, 1);
          }
        }
      }
    }
    // Edge shading where bricks are exposed.
    ctx.fillStyle = "rgba(10,6,14,0.45)";
    for (let r = 0; r < this.rows; r += 1) {
      for (let c = 0; c < this.cols; c += 1) {
        if (!this.at(c, r)) continue;
        const x = c * TW;
        const y = this.h - (r + 1) * TH;
        if (!this.at(c - 1, r)) ctx.fillRect(x, y, 1, TH);
        if (!this.at(c + 1, r)) ctx.fillRect(x + TW - 2, y, 2, TH);
        if (!this.at(c, r + 1)) ctx.fillRect(x, y, TW, 1);
      }
    }
    this.dirty = false;
  }

  draw(ctx) {
    if (this.dirty) this.paint();
    const x = Math.round(this.x - this.w / 2) + this.jitter();
    if (this.rise > 0 && !this.dead) {
      const shown = Math.round(this.h * Math.min(1, this.rise));
      ctx.drawImage(this.layer.canvas, 0, 0, this.w, shown, x, -shown, this.w, shown);
    }
    const sheet = img("targets/bricks");
    for (const t of this.loose) ctx.drawImage(sheet, t.frame * TW, 0, TW, TH, Math.round(t.x), Math.round(t.y), TW, TH);
  }
}
