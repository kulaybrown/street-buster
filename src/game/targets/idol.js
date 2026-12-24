import { audio } from "../engine/audio";
import { img } from "../engine/assets";
import { drawFlashed, PixelBody } from "../engine/pixelbody";
import { pixelLine } from "../engine/fx";
import { chance, clamp, DT, rand, TAU } from "../engine/util";
import { Shockwave } from "./hazards";
import { Target } from "./base";

class Orb extends Target {
  constructor(world, idol, phase, hp) {
    super(world, { w: 18, h: 18, hp, material: "magic", score: 500, solid: false, coins: 1 });
    Object.assign(this, { idol, phase, form: 0 });
    this.place();
  }

  place() {
    const a = this.phase + this.idol.spin;
    const r = this.form;
    // Dips low enough on the near side for grounded fighters to reach.
    this.x = this.idol.x + Math.cos(a) * 66 * r;
    this.y = -38 + Math.sin(a) * 29 * r;
  }

  update() {
    super.update();
    this.form = Math.min(1, this.form + DT * 1.6);
    this.place();
  }

  onBreak() {
    this.world.fx.spark(this.x, this.y - 9, 18, { color: ["#f3c8ff", "#c45cff", "#ffe27a"], speed: 260 });
    this.world.fx.ring(this.x, this.y - 9, { r: 30, color: "#c45cff" });
    this.gone = true;
    this.idol.orbLost();
  }

  draw(ctx) {
    const sheet = img("targets/orb");
    const i = Math.floor(this.age * 8) % 4;
    const x = Math.round(this.x - 10) + this.jitter();
    const y = Math.round(this.y - 19);
    ctx.fillStyle = "rgba(176,60,255,0.5)";
    if (this.idol.shielded && Math.floor(this.age * 20) % 2) pixelLine(ctx, this.x, this.y - 9, this.idol.x, -44, 1);
    ctx.drawImage(sheet, i * 20, 0, 20, 20, x, y, 20, 20);
    if (this.flashT > 0) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(x + 5, y + 5, 10, 10);
    }
  }
}

/** Two forms (stone, then gold). While any orb lives the idol is untouchable. */
export class Idol extends Target {
  constructor(world, { x, shell = 820, gold = 1080, orbHp = 52 }) {
    super(world, { x, w: 58, h: 86, hp: shell + gold, material: "stone", score: 6000, coins: 24 });
    this.goldHp = gold;
    this.orbHp = orbHp;
    this.form = "stone";
    this.body = new PixelBody(img("targets/idol_stone"));
    this.body.resist = 0.7;
    this.spin = 0;
    this.hop = 0;
    this.hopV = 0;
    this.attackT = 4;
    this.summon(4);
  }

  get shielded() {
    return this.orbs > 0;
  }

  get ignoreAim() {
    return this.shielded;
  }

  partInfo() {
    return [{ label: this.shielded ? `ORBS ${this.orbs}` : this.form === "gold" ? "GOLD" : "STONE", ratio: this.shielded ? this.orbs / this.orbTotal : this.form === "gold" ? this.hp / this.goldHp : (this.hp - this.goldHp) / (this.maxHp - this.goldHp) }];
  }

  summon(n) {
    this.orbs = n;
    this.orbTotal = n;
    for (let i = 0; i < n; i += 1) this.world.addTarget(new Orb(this.world, this, (i / n) * TAU, this.orbHp));
    audio.sfx("roar");
  }

  orbLost() {
    this.orbs -= 1;
    if (this.orbs === 0) {
      this.world.announce("SHIELD DOWN!", "#c45cff");
      this.world.fx.ring(this.x, -44, { r: 90, color: "#c45cff", life: 0.5 });
      audio.sfx("glassBreak");
    }
  }

  takeHit(hit) {
    if (this.shielded) {
      this.world.fx.ring(hit.point.x, hit.point.y, { r: 13, color: "#c45cff", life: 0.2 });
      return { blocked: true };
    }
    const floor = this.form === "stone" ? this.goldHp : 0;
    const dealt = Math.min(this.hp - floor, hit.dmg);
    this.hp -= dealt;
    this.flashT = 0.06;
    this.shakeT = hit.heavy ? 0.22 : 0.1;
    const colors = this.body.damage(hit.point.x - this.x + this.body.w / 2, hit.point.y + this.body.h - 1, clamp(dealt / 15, 0.6, 2.4), { dir: hit.dir, scorch: hit.element === "fire" });
    if (this.form === "gold" && chance(0.35)) this.world.dropCoins(hit.point.x, hit.point.y, 1);
    if (this.hp <= floor + 0.01) {
      if (this.form === "stone") this.reveal();
      else this.world.breakTarget(this, hit);
    }
    return { dealt, colors };
  }

  reveal() {
    const { world } = this;
    world.fx.shards(this.body.shatter(24), this.x - this.body.w / 2, -this.body.h, { cx: this.x, cy: -30, power: 1.6 });
    world.fx.flash("#ffe27a", 0.7);
    world.partBroken("STONE SHELL", this.x, -70, 2000);
    audio.sfx("stoneBreak");
    this.form = "gold";
    this.material = "metal";
    this.body = new PixelBody(img("targets/idol_gold"));
    this.body.resist = 0.7;
    this.summon(3);
    this.attackT = 2.5;
  }

  update() {
    super.update();
    this.spin += DT * (this.form === "gold" ? 1.55 : 1.1);
    if (this.dead) return;
    // Hop and slam: a ground wave in each direction.
    this.hopV += 620 * DT;
    this.hop += this.hopV * DT;
    if (this.hop >= 0) {
      if (this.jumping) {
        this.jumping = false;
        audio.sfx("stoneBreak");
        this.world.fx.puff(this.x, -2, { n: 12, r: 6, spread: 34 });
        for (const d of [-1, 1]) this.world.addHazard(new Shockwave(this.world, this.x + d * 34, d, ["#c45cff", "#f3c8ff", "#6a1fb8"]));
      }
      this.hop = 0;
      this.hopV = 0;
    }
    if (this.world.phase !== "play") return;
    this.attackT -= DT;
    if (this.attackT < 0.5 && !this.jumping) {
      this.shakeT = 0.1;
      if (!this.warned) audio.sfx("warn");
      this.warned = true;
    }
    if (this.attackT <= 0) {
      this.attackT = this.form === "gold" ? rand(3.2, 4.2) : rand(4.4, 5.6);
      this.warned = false;
      this.jumping = true;
      this.hopV = -190;
    }
  }

  onBreak(hit) {
    const { world } = this;
    world.fx.shards(this.body.shatter(34), this.x - this.body.w / 2, -this.body.h, { cx: this.x, cy: -24, power: 1.9, dir: hit.dir });
    world.fx.explosion(this.x, -44, 1.6);
    world.fx.flash("#ffe27a", 0.9);
    audio.sfx("explode");
    this.gone = true;
  }

  draw(ctx) {
    const x = Math.round(this.x - this.body.w / 2) + this.jitter();
    const y = Math.round(this.hop - this.body.h + 1);
    if (this.flashT > 0) drawFlashed(ctx, this.body.canvas, x, y, "#ffffff", 0.6);
    else ctx.drawImage(this.body.canvas, x, y);
    if (this.shielded) {
      ctx.fillStyle = Math.floor(this.age * 12) % 2 ? "rgba(196,92,255,0.55)" : "rgba(243,200,255,0.4)";
      for (let i = 0; i < 60; i += 1) {
        const a = (i / 60) * TAU + this.age;
        ctx.fillRect(Math.round(this.x + Math.cos(a) * 42), Math.round(-44 + this.hop + Math.sin(a) * 50), 1, 1);
      }
    }
  }
}
