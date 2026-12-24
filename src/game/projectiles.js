import { audio } from "./engine/audio";
import { drawEffect } from "./engine/assets";
import { pixelLine } from "./engine/fx";
import { clamp, DT, rand } from "./engine/util";
import { WORLD_W } from "./engine/view";

/** gravity pulls it down, impact(p) replaces the usual explosion, and it touches nothing until arm seconds have passed. */
export class Projectile {
  constructor(world, options) {
    Object.assign(this, { world, r: 6, pierce: 1, life: 1, age: 0, once: new Set(), done: false }, options);
    this.hits = 0;
  }

  update() {
    const { world } = this;
    const { fx } = world;
    this.age += DT;
    this.life -= DT;
    if (this.kind === "orb") {
      this.hover();
      return;
    }
    if (this.homing && this.age > 0.32) this.seek();
    this.vy += (this.gravity || 0) * DT;
    this.x += this.vx * DT;
    this.y += this.vy * DT;
    if (this.rehit && world.tick % this.rehit === 0) this.once.clear();

    if (this.kind === "flame") {
      const top = 34 * Math.min(1, this.life * 3);
      fx.fire(this.x + rand(-11, 11), this.y - rand(0, top), 3, 5);
    } else if (this.kind === "rocket" || this.kind === "missile") {
      fx.puff(this.x, this.y, { r: 3, color: ["#ffb02e", "#f4641a", "#8a8494"], vx: -this.vx * 0.2, vy: 0, life: 0.3, grow: -4, spread: 2 });
    }

    const area = this.kind === "flame"
      ? { x0: this.x - 15, x1: this.x + 15, y0: this.y - 46, y1: this.y + 4 }
      : { x0: this.x - this.r, x1: this.x + this.r, y0: this.y - this.r, y1: this.y + this.r };
    const bursts = this.blast || this.impact;
    const n = this.age < (this.arm ?? (this.blast ? 0.1 : 0)) ? 0 : world.strike({
      ...area, x: this.x, y: this.kind === "flame" ? this.y - 18 : this.y, dir: this.dir, dmg: bursts ? this.dmg * 0.25 : this.dmg,
      heavy: !this.rehit && this.dmg > 30, light: true, kind: "shot", once: this.once, maxTargets: 3, stop: 1, element: this.element,
    });
    if (n) {
      this.hits += n;
      if (bursts) this.explode();
      else if (this.hits >= this.pierce) this.done = true;
    }
    if (this.kind !== "flame" && this.y > 0) {
      if (bursts) this.explode();
      this.done = true;
    }
    if (this.life <= 0 || this.x < -20 || this.x > WORLD_W + 20) this.done = true;
  }

  seek() {
    let best = null;
    let bestScore = -Infinity;
    for (const t of this.world.targets) {
      if (t.dead || t.ignoreAim) continue;
      const c = t.center();
      const score = t.health - Math.hypot(c.x - this.x, c.y - this.y) * 0.5;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    if (!best) return;
    const a = Math.atan2(best.y - this.y, best.x - this.x);
    const k = Math.min(1, (this.age - 0.32) * 0.5);
    this.vx += (Math.cos(a) * 330 - this.vx) * k * 0.35;
    this.vy += (Math.sin(a) * 330 - this.vy) * k * 0.35;
  }

  /** Ball lightning: drifts after the nearest target and keeps zapping whatever is close. */
  hover() {
    const { world } = this;
    const { fx } = world;
    const near = world.targets.filter((t) => !t.dead && !t.ignoreAim)
      .map((t) => ({ t, c: t.center() }))
      .map((o) => ({ ...o, d: Math.hypot(o.c.x - this.x, o.c.y - this.y) }))
      .sort((a, b) => a.d - b.d);
    const goal = near[0]?.c;
    const ease = 3 * DT;
    this.vx += ((goal ? clamp((goal.x - this.x) * 1.4, -78, 78) : this.dir * 40) - this.vx) * ease;
    this.vy += ((goal ? clamp((clamp(goal.y - 6, -90, -18) - this.y) * 2, -50, 50) : 0) - this.vy) * ease;
    this.x += this.vx * DT;
    this.y += this.vy * DT;
    this.beat = (this.beat || 0) + 1;
    if (this.beat % 5 === 0) fx.spark(this.x + rand(-8, 8), this.y + rand(-8, 8), 1, { color: ["#eaffff", "#7ae0ff", "#ffe14a"], speed: 90 });
    if (this.beat % 14 === 0) {
      const reached = near.filter((o) => o.d < 105).slice(0, 2);
      for (const { t, c } of reached) {
        fx.bolt(this.x, this.y, c.x, c.y, { width: 2, color: "#8af0ff" });
        world.strike({
          x0: c.x - 8, x1: c.x + 8, y0: c.y - 8, y1: c.y + 8, x: c.x, y: c.y, dir: 0, dmg: this.dmg, kind: "shot", light: true, stop: 0,
          maxTargets: 1, element: "bolt", once: new Set(world.targets.filter((o) => o !== t)),
        });
      }
      if (reached.length) audio.sfx("zap");
    }
    if (this.life > 0) return;
    this.done = true;
    fx.burst(this.x, this.y, 2.2, "#8af0ff");
    for (const r of [26, 42]) fx.ring(this.x, this.y, { r, color: r > 30 ? "#5ad0ff" : "#ffffff", life: 0.3 });
    audio.sfx("thunder");
    world.strike({ x0: this.x - 38, x1: this.x + 38, y0: this.y - 38, y1: this.y + 38, x: this.x, y: this.y, dir: this.dir, dmg: this.dmg * 4, heavy: true, kind: "shot", maxTargets: 6, stop: 4, element: "bolt" });
  }

  explode() {
    const { world } = this;
    const r = this.blast;
    this.done = true;
    if (this.impact) {
      this.impact(this);
      return;
    }
    world.fx.explosion(this.x, this.y, r / 50);
    audio.sfx("explode");
    world.strike({ x0: this.x - r, x1: this.x + r, y0: this.y - r, y1: this.y + r, x: this.x, y: this.y, dir: this.dir, dmg: this.dmg, heavy: true, kind: "shot", maxTargets: 6, stop: 4, element: "fire" });
  }

  draw(ctx) {
    const x = Math.round(this.x);
    const y = Math.round(this.y);
    if (this.kind === "shuriken") {
      const spin = Math.floor(this.age * 30) % 2;
      ctx.fillStyle = "#0b0910";
      ctx.fillRect(x - 3, y - 3, 7, 7);
      ctx.fillStyle = "#e6edf4";
      if (spin) {
        ctx.fillRect(x - 5, y, 11, 1);
        ctx.fillRect(x, y - 5, 1, 11);
      } else {
        pixelLine(ctx, x - 3, y - 3, x + 3, y + 3);
        pixelLine(ctx, x + 3, y - 3, x - 3, y + 3);
      }
      ctx.fillRect(x - 1, y - 1, 3, 3);
    } else if (this.kind === "boulder") drawEffect(ctx, "boulder", Math.floor(this.age * 22), x, y, this.dir);
    else if (this.kind === "orb") drawEffect(ctx, "orb", Math.floor(this.age * 18), x, y);
    else if (this.kind === "kunai") drawEffect(ctx, "kunai", 0, x, y, this.dir);
    else if (this.kind === "rocket" || this.kind === "missile") {
      const a = Math.atan2(this.vy, this.vx);
      const big = this.kind === "rocket" ? 6 : 4;
      for (const [w, c] of [[big + 1, "#0b0910"], [big - 1, "#c9d6e0"]]) {
        ctx.fillStyle = c;
        pixelLine(ctx, x - Math.cos(a) * big, y - Math.sin(a) * big, x + Math.cos(a) * big, y + Math.sin(a) * big, w);
      }
      ctx.fillStyle = this.kind === "rocket" ? "#f08a24" : "#d8392a";
      ctx.fillRect(Math.round(x + Math.cos(a) * big) - 1, Math.round(y + Math.sin(a) * big) - 1, 3, 3);
    }
  }
}
