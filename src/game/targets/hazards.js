import { audio } from "../engine/audio";
import { chance, DT, rand } from "../engine/util";
import { WORLD_W } from "../engine/view";
import { Target } from "./base";

/** Ground shockwave: jump over it. */
export class Shockwave {
  constructor(world, x, dir, color = ["#ffd83a", "#f4641a", "#fff6c0"]) {
    Object.assign(this, { world, x, dir, color, done: false });
  }

  update() {
    this.x += this.dir * 165 * DT;
    this.world.fx.debris(this.x, -2, this.color, 2, { up: 130, speed: 26, life: 0.35 });
    if (chance(0.4)) this.world.fx.puff(this.x, -2, { r: 3 });
    this.world.hazardArea(this.x, 0, 7, 15, 0.5, this.dir);
    if (this.x < -10 || this.x > WORLD_W + 10) this.done = true;
  }

  draw(ctx) {
    ctx.fillStyle = this.color[0];
    for (let i = 0; i < 5; i += 1) {
      const h = [6, 12, 17, 11, 5][i] + rand(-2, 2);
      ctx.fillRect(Math.round(this.x - 6 + i * 3), -Math.round(h), 2, Math.round(h));
    }
  }
}

/** Lobbed projectile with a landing marker. Can be punched back at whoever fired it. */
export class Shell extends Target {
  constructor(world, { x, y, tx, flight = 1.15, owner, fiery = false }) {
    super(world, { x, y, w: 15, h: 15, hp: 1, material: "metal", score: 350, solid: false, required: false });
    Object.assign(this, { owner, fiery, tx, vx: (tx - x) / flight, vy: (0 - y - 0.5 * 420 * flight * flight) / flight, mobile: true, ignoreAim: true, returned: false });
  }

  center() {
    return { x: this.x, y: this.y - 7 };
  }

  takeHit(hit) {
    if (this.returned) return null;
    this.returned = true;
    this.flashT = 0.1;
    const c = this.owner.weakPoint();
    const t = 0.34;
    this.vx = (c.x - this.x) / t;
    this.vy = (c.y - this.y - 0.5 * 420 * t * t) / t;
    this.left = t;
    this.world.fx.text("RETURN!", this.x, this.y - 18, { color: "#7ae0ff" });
    this.world.stats.returns += 1;
    audio.sfx("shield");
    return { dealt: 8, colors: ["#ffd83a", "#8a98a8"], dir: hit.dir };
  }

  update() {
    super.update();
    this.vy += 420 * DT;
    this.x += this.vx * DT;
    this.y += this.vy * DT;
    if (this.world.tick % 2 === 0) this.world.fx.puff(this.x, this.y - 7, { r: 2.5, color: this.fiery || this.returned ? ["#ffb02e", "#f4641a"] : ["#6a6474", "#8a8494"], vy: 0, life: 0.3, grow: -3 });
    if (this.returned) {
      this.left -= DT;
      if (this.left <= 0) {
        this.finish();
        this.owner.shellReturned(this.x, this.y);
      }
      return;
    }
    if (this.world.touchesFighter({ x0: this.x - 6, x1: this.x + 6, y0: this.y - 13, y1: this.y }, 0) || this.y >= 0) {
      this.world.hazardArea(this.x, Math.min(0, this.y), 19, 44, 0.55, -1);
      this.finish();
    }
  }

  finish() {
    this.world.fx.explosion(this.x, Math.min(-6, this.y - 6), 0.75);
    audio.sfx("explode");
    this.dead = true;
    this.gone = true;
  }

  draw(ctx) {
    const x = Math.round(this.x);
    const y = Math.round(this.y - 7);
    if (!this.returned) {
      ctx.fillStyle = Math.floor(this.age * 10) % 2 ? "#ff3a4a" : "#ffb0b8";
      const r = 9;
      ctx.fillRect(Math.round(this.tx) - r, 1, r * 2, 1);
      ctx.fillRect(Math.round(this.tx) - r + 3, 3, r * 2 - 6, 1);
      ctx.fillRect(Math.round(this.tx) - r + 3, -1, r * 2 - 6, 1);
    }
    ctx.fillStyle = "#0b0910";
    ctx.fillRect(x - 6, y - 4, 13, 9);
    ctx.fillRect(x - 4, y - 6, 9, 13);
    ctx.fillStyle = this.returned ? "#7ae0ff" : this.fiery ? "#f4641a" : "#4b586b";
    ctx.fillRect(x - 5, y - 3, 11, 7);
    ctx.fillRect(x - 3, y - 5, 7, 11);
    ctx.fillStyle = this.fiery ? "#ffe27a" : "#b4c4d2";
    ctx.fillRect(x - 3, y - 3, 3, 3);
  }
}
