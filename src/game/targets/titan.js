import { audio } from "../engine/audio";
import { img } from "../engine/assets";
import { drawFlashed, PixelBody } from "../engine/pixelbody";
import { drawArrow, pixelLine } from "../engine/fx";
import { chance, clamp, DT, easeOut, lerp, overlaps, pick, rand } from "../engine/util";
import { WORLD_W } from "../engine/view";
import { Shell, Shockwave } from "./hazards";
import { Prop } from "./props";
import { Target } from "./base";

/**
 * Final boss. The claw and cannon protect the core; break both to expose it.
 * It never ends the run, it only costs time: this is still a bonus game.
 */
export class Titan extends Target {
  constructor(world, { x = 388 } = {}) {
    super(world, { x, w: 100, h: 130, material: "metal", score: 12000, coins: 40, hp: 1 });
    this.parts = {
      claw: { label: "CLAW", hp: 860, max: 860 },
      cannon: { label: "CANNON", hp: 700, max: 700 },
      core: { label: "CORE", hp: 1650, max: 1650 },
      head: { label: "HEAD", hp: 380, max: 380, bonus: true },
    };
    this.maxHp = this.health;
    this.hp = this.maxHp;
    this.bodies = {
      core: new PixelBody(img("targets/titan_body")),
      head: new PixelBody(img("targets/titan_head")),
      claw: new PixelBody(img("targets/titan_claw")),
      cannon: new PixelBody(img("targets/titan_cannon")),
    };
    for (const body of Object.values(this.bodies)) body.resist = 0.72;
    this.flash = {};
    this.home = { x: x - 46, y: -62 };
    this.claw = { ...this.home, mode: "idle", t: 0 };
    this.recoil = 0;
    this.shots = 0;
    this.think = 2.2;
    this.sway = 0;
    this.enter = 0;
    this.dying = 0;
    audio.sfx("roar");
  }

  get health() {
    return ["claw", "cannon", "core"].reduce((s, k) => s + Math.max(0, this.parts[k].hp), 0);
  }

  get exposed() {
    return this.parts.claw.hp <= 0 && this.parts.cannon.hp <= 0;
  }

  partInfo() {
    return ["claw", "cannon", "core"].map((k) => ({ label: this.parts[k].label, ratio: Math.max(0, this.parts[k].hp / this.parts[k].max), locked: k === "core" && !this.exposed }));
  }

  weakPoint() {
    if (this.parts.cannon.hp > 0) return { x: this.x - 58, y: -86 };
    return { x: this.x - 4, y: -58 };
  }

  center() {
    if (this.parts.claw.hp > 0) return { x: this.claw.x, y: clamp(this.claw.y + 26, -70, -20) };
    return this.weakPoint();
  }

  boxes(hit) {
    if (this.enter < 1 || this.dying) return [];
    const { x } = this;
    const out = [];
    if (this.parts.head.hp > 0) out.push({ x0: x - 34, x1: x + 10, y0: -134, y1: -100, part: "head" });
    if (this.parts.cannon.hp > 0) out.push({ x0: x - 92, x1: x - 32, y0: -108, y1: -70, part: "cannon" });
    if (this.parts.claw.hp > 0) out.push({ x0: this.claw.x - 21, x1: this.claw.x + 21, y0: this.claw.y - 6, y1: Math.min(4, this.claw.y + 64), part: "claw" });
    // The armour sits behind the arms: it only blocks a hit that touches nothing breakable.
    if (this.exposed || !hit || !out.some((b) => overlaps(b, hit))) out.push({ x0: x - 48, x1: x + 48, y0: -102, y1: -4, part: "core" });
    return out;
  }

  /** Reaches past the screen edge: there is nothing to hit behind the boss, so nobody may get stuck there. */
  solids() {
    return this.dead ? [] : [{ x0: this.x - 50, x1: WORLD_W + 60, y0: -100, y1: 0, target: this }];
  }

  takeHit(hit, b) {
    // Burn damage arrives without a box: it eats whatever is still protecting the core.
    let id = b?.part || (this.parts.claw.hp > 0 ? "claw" : this.parts.cannon.hp > 0 ? "cannon" : "core");
    if (id === "core" && !this.exposed) {
      // Area skills that wash over the armour should still count against an arm.
      if (hit.kind !== "skill") return { blocked: true };
      id = this.parts.claw.hp > 0 ? "claw" : "cannon";
    }
    const part = this.parts[id];
    const vulnerable = (id === "claw" && this.claw.mode === "rest") || (id === "core" && this.stagger > 0);
    const before = part.hp;
    part.hp = Math.max(0, part.hp - hit.dmg * (vulnerable ? 1.5 : 1));
    const dealt = before - part.hp;
    this.hp = this.health;
    this.flash[id] = 0.07;
    this.shakeT = hit.heavy ? 0.16 : 0.08;
    const origin = this.origin(id);
    const colors = this.bodies[id].damage(hit.point.x - origin.x, hit.point.y - origin.y, clamp(dealt / 16, 0.5, 2.1), { dir: hit.dir, scorch: hit.element === "fire" });
    if (part.hp <= 0 && before > 0) this.breakPart(id, hit);
    return { dealt, colors };
  }

  origin(id) {
    const s = Math.round(this.sway);
    switch (id) {
      case "head": return { x: this.x - 34, y: -136 + s };
      case "cannon": return { x: this.x - 92 + this.recoil, y: -108 + s };
      case "claw": return { x: this.claw.x - 21, y: this.claw.y - 12 };
      default: return { x: this.x - 46, y: -103 + s };
    }
  }

  breakPart(id, hit) {
    const { world } = this;
    const o = this.origin(id);
    const body = this.bodies[id];
    const cx = o.x + body.w / 2;
    const cy = o.y + body.h / 2;
    if (id === "core") {
      this.dying = 0.01;
      world.lastBreak = { x: cx, y: cy };
      world.finalBlow();
      return;
    }
    world.partBroken(this.parts[id].label, cx, cy, id === "head" ? 2500 : 3000);
    world.fx.shards(body.shatter(18), o.x, o.y, { cx, cy: cy + 8, power: 1.5, dir: hit.dir });
    world.fx.explosion(cx, cy, 1.2);
    audio.sfx("explode");
    world.dropCoins(cx, cy, 8);
    if (id === "head") this.stagger = 3;
    if (this.exposed && !this.announced) {
      this.announced = true;
      this.think = 1.6;
      world.announce("CORE EXPOSED!", "#ffb02e");
      audio.sfx("roar");
      audio.hurry = true;
    }
  }

  shellReturned(x, y) {
    this.world.strike({ x0: x - 30, x1: x + 30, y0: y - 30, y1: y + 30, x, y, dir: 1, dmg: 85, heavy: true, kind: "skill", maxTargets: 1, stop: 6 });
  }

  update() {
    super.update();
    const { world } = this;
    for (const k of Object.keys(this.flash)) this.flash[k] = Math.max(0, this.flash[k] - DT);
    this.stagger = Math.max(0, (this.stagger || 0) - DT);
    this.recoil *= 0.88;
    this.sway = Math.sin(this.age * 2.2) * 1.6;
    if (this.enter < 1) {
      this.enter = Math.min(1, this.enter + DT / 1.6);
      if (this.enter >= 1) audio.sfx("roar");
    }
    if (this.dying) {
      this.die();
      return;
    }
    if (chance(0.16)) world.fx.puff(this.x + pick([17, 27]), -100, { r: 4, color: ["#4a4450", "#6a6470", "#2c2834"], vy: -40, life: 1, grow: 8 });
    if (this.exposed && chance(0.35)) world.fx.fire(this.x + rand(-16, 12), -58 + rand(-12, 12), 1, 3);
    this.updateClaw();
    if (world.phase !== "play" || this.enter < 1) return;
    this.think -= DT;
    if (this.think <= 0) this.decide();
    if (this.shots > 0) {
      this.shotT -= DT;
      if (this.shotT <= 0) this.fire();
    }
  }

  decide() {
    const { claw, cannon } = this.parts;
    const options = [];
    if (claw.hp > 0 && this.claw.mode === "idle") options.push("slam", "slam");
    if (cannon.hp > 0) options.push("volley");
    if (this.exposed) options.push("meteors", "junk", "stomp");
    const move = pick(options.length ? options : ["volley"]);
    this.think = this.exposed ? rand(2, 2.8) : rand(2.4, 3.4);
    if (move === "slam") {
      Object.assign(this.claw, { mode: "raise", t: 0, fromX: this.claw.x, fromY: this.claw.y });
      audio.sfx("warn");
    } else if (move === "volley" && cannon.hp > 0) {
      this.shots = 3;
      this.shotT = 0.5;
      audio.sfx("warn");
    } else if (move === "meteors") {
      for (let i = 0; i < 3; i += 1) this.world.after(i * 0.2, () => !this.dying && this.lob(this.x - 6, -70, this.world.fighter.x + rand(-60, 60), true));
    } else if (move === "junk") {
      for (let i = 0; i < 2; i += 1) this.world.after(i * 0.35, () => this.world.addTarget(new Prop(this.world, pick(["tire", "tv", "drum", "boom", "crate"]), clamp(this.world.fighter.x + rand(-50, 50), 30, this.x - 80), -260, { hazard: true, required: false })));
      audio.sfx("roar");
    } else if (move === "stomp") {
      this.world.fx.puff(this.x - 50, -2, { n: 10, r: 6, spread: 16 });
      this.world.addHazard(new Shockwave(this.world, this.x - 58, -1));
      audio.sfx("stoneBreak");
    }
  }

  fire() {
    this.shots -= 1;
    this.shotT = 0.42;
    this.recoil = 9;
    this.lob(this.x - 90, -84, this.world.fighter.x + rand(-24, 24), false);
    this.world.fx.puff(this.x - 92, -90, { n: 5, r: 5, vx: -50 });
    audio.sfx("missile");
  }

  lob(x, y, tx, fiery) {
    this.world.addTarget(new Shell(this.world, { x, y, tx: clamp(tx, 16, this.x - 62), owner: this, fiery }));
  }

  updateClaw() {
    const c = this.claw;
    if (this.parts.claw.hp <= 0) return;
    c.t += DT;
    if (c.mode === "idle") {
      c.x = this.home.x + Math.sin(this.age * 1.7) * 2;
      c.y = this.home.y + this.sway;
    } else if (c.mode === "raise") {
      const k = easeOut(Math.min(1, c.t / 0.62));
      if (c.t < 0.5) c.aim = clamp(this.world.fighter.x, 40, this.x - 60);
      c.x = lerp(c.fromX, c.aim, k);
      c.y = lerp(c.fromY, -138, k);
      if (c.t > 0.85) Object.assign(c, { mode: "slam", t: 0 });
    } else if (c.mode === "slam") {
      c.y += (420 + c.t * 2600) * DT;
      if (c.y >= -60) {
        c.y = -60;
        Object.assign(c, { mode: "rest", t: 0 });
        this.world.hazardArea(c.x, 0, 23, 60, 0.65, -1); // always knock away from the boss
        for (const d of [-1, 1]) this.world.addHazard(new Shockwave(this.world, c.x + d * 16, d));
        this.world.fx.puff(c.x, -2, { n: 10, r: 6, spread: 20 });
        audio.sfx("explode");
      }
    } else if (c.mode === "rest") {
      if (c.t > 1.35) Object.assign(c, { mode: "back", t: 0, fromX: c.x, fromY: c.y });
    } else if (c.mode === "back") {
      const k = easeOut(Math.min(1, c.t / 0.55));
      c.x = lerp(c.fromX, this.home.x, k);
      c.y = lerp(c.fromY, this.home.y, k) - Math.sin(k * Math.PI) * 26;
      if (k >= 1) c.mode = "idle";
    }
  }

  die() {
    const { world } = this;
    this.dying += DT;
    if (world.tick % 5 === 0) {
      world.fx.explosion(this.x + rand(-46, 46), rand(-124, -10), rand(0.6, 1.1));
      audio.sfx("explode");
    }
    this.flash.core = this.flash.core > 0 ? this.flash.core : chance(0.3) ? 0.07 : 0;
    if (this.dying > 1.7) {
      this.dying = 0;
      world.breakTarget(this, { dir: 0, heavy: true, kind: "skill" });
    }
  }

  onBreak() {
    const { world } = this;
    for (const id of ["core", "head"]) {
      if (this.parts[id].hp <= 0 && id === "head") continue;
      const o = this.origin(id);
      world.fx.shards(this.bodies[id].shatter(id === "core" ? 38 : 12), o.x, o.y, { cx: this.x, cy: -40, power: 2.2 });
    }
    for (let i = 0; i < 5; i += 1) world.fx.explosion(this.x + rand(-60, 60), rand(-110, -10), 1.7);
    world.fx.flash("#ffffff", 1);
    audio.sfx("explode");
    audio.sfx("metalBreak");
    this.gone = true;
  }

  drawPart(ctx, id) {
    const o = this.origin(id);
    const slide = (1 - easeOut(this.enter)) * 190;
    const x = Math.round(o.x + slide) + (id === "core" || this.flash[id] > 0 ? this.jitter() : 0);
    const y = Math.round(o.y);
    const { canvas } = this.bodies[id];
    if (this.flash[id] > 0) drawFlashed(ctx, canvas, x, y, "#ffffff", 0.6);
    else ctx.drawImage(canvas, x, y);
    return { x, y };
  }

  draw(ctx) {
    const slide = (1 - easeOut(this.enter)) * 190;
    const treads = img("targets/titan_treads");
    const th = treads.height / 2;
    const f = this.enter < 1 && Math.floor(this.age * 14) % 2 ? 1 : 0;
    ctx.drawImage(treads, 0, f * th, treads.width, th, Math.round(this.x - treads.width / 2 + slide), -th + 2, treads.width, th);
    if (this.parts.head.hp > 0) this.drawPart(ctx, "head");
    const b = this.drawPart(ctx, "core");
    if (!this.exposed) {
      // Armour shutters over the furnace while the arms still protect it.
      ctx.fillStyle = "#2d3543";
      ctx.fillRect(b.x + 29, b.y + 30, 31, 31);
      for (let i = 0; i < 6; i += 1) {
        ctx.fillStyle = i % 2 ? "#4b586b" : "#5c6b80";
        ctx.fillRect(b.x + 30, b.y + 31 + i * 5, 29, 4);
      }
      ctx.fillStyle = Math.sin(this.age * 5) > 0 ? "#f4641a" : "#a8300f";
      for (let i = 0; i < 5; i += 1) ctx.fillRect(b.x + 31, b.y + 35 + i * 5, 27, 1);
    }
    if (this.parts.cannon.hp > 0) {
      const p = this.drawPart(ctx, "cannon");
      if (this.shots > 0 && Math.floor(this.age * 16) % 2) {
        ctx.fillStyle = "#fff6c0";
        ctx.fillRect(p.x + 2, p.y + 13, 5, 12);
      }
    }
    if (this.parts.claw.hp > 0) {
      const c = this.claw;
      const sx = this.x - 40 + slide;
      const sy = -78 + this.sway;
      const cx = c.x + slide;
      const n = Math.max(1, Math.ceil(Math.hypot(cx - sx, c.y - sy) / 7));
      for (let i = 0; i <= n; i += 1) {
        const x = Math.round(lerp(sx, cx, i / n));
        const y = Math.round(lerp(sy, c.y, i / n) - Math.sin((i / n) * Math.PI) * Math.min(18, n));
        ctx.fillStyle = "#0b0910";
        ctx.fillRect(x - 4, y - 4, 8, 8);
        ctx.fillStyle = i % 2 ? "#7788a0" : "#4b586b";
        ctx.fillRect(x - 3, y - 3, 6, 6);
      }
      this.drawPart(ctx, "claw");
      if (c.mode === "raise") {
        ctx.fillStyle = Math.floor(this.age * 14) % 2 ? "#ff3a4a" : "#ffb0b8";
        pixelLine(ctx, c.aim - 20, 2, c.aim + 20, 2, 1);
        pixelLine(ctx, c.aim - 14, 4, c.aim + 14, 4, 1);
        pixelLine(ctx, c.aim - 14, 0, c.aim + 14, 0, 1);
      }
    }
  }

  drawOverlay(ctx) {
    if (this.enter < 1 || this.dying || Math.floor(this.age * 3) % 4 === 3) return;
    const bob = Math.round(Math.sin(this.age * 8) * 1.5);
    if (this.parts.claw.hp > 0 && this.claw.mode === "rest") drawArrow(ctx, this.claw.x, this.claw.y - 22 + bob);
    if (this.exposed) drawArrow(ctx, this.x - 4, -90 + bob, "#ff5a3a");
  }
}
