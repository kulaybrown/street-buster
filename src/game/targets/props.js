import { audio } from "../engine/audio";
import { img } from "../engine/assets";
import { drawFlashed, PixelBody } from "../engine/pixelbody";
import { chance, clamp, DT, pick, rand } from "../engine/util";
import { WORLD_W } from "../engine/view";
import { MATERIALS, Target } from "./base";

/** Simple smashables. w/h are the collision size, the sprite is centred on it. */
export const PROPS = {
  crate: { sprite: "crate_wood", w: 28, h: 28, hp: 22, score: 150, shards: 7, coins: 0.35 },
  steel: { sprite: "crate_steel", w: 28, h: 28, hp: 62, score: 350, material: "metal", shards: 8, coins: 1 },
  tnt: { sprite: "crate_tnt", w: 28, h: 28, hp: 12, score: 250, shards: 7, explosive: 78 },
  gold: { sprite: "crate_gold", w: 28, h: 28, hp: 34, score: 600, material: "metal", shards: 8, coins: 14 },
  bigCrate: { sprite: "crate_big", w: 52, h: 56, hp: 170, score: 900, shards: 16, coins: 5 },
  barrel: { sprite: "barrel_wood", w: 24, h: 30, hp: 20, score: 150, shards: 7, coins: 0.3 },
  drum: { sprite: "barrel_steel", w: 24, h: 30, hp: 54, score: 300, material: "metal", shards: 7, coins: 1 },
  boom: { sprite: "barrel_boom", w: 24, h: 30, hp: 12, score: 250, material: "metal", shards: 7, explosive: 82 },
  vendingRed: { sprite: "vending_red", w: 34, h: 57, hp: 230, score: 1400, material: "glass", shards: 18, coins: 10, coinOnHit: 0.4 },
  vendingBlue: { sprite: "vending_blue", w: 34, h: 57, hp: 230, score: 1400, material: "glass", shards: 18, coins: 10, coinOnHit: 0.4 },
  arcadeA: { sprite: "arcade_a", w: 28, h: 55, hp: 210, score: 1300, material: "glass", shards: 16, coins: 8, coinOnHit: 0.35, sparks: true },
  arcadeB: { sprite: "arcade_b", w: 28, h: 55, hp: 210, score: 1300, material: "glass", shards: 16, coins: 8, coinOnHit: 0.35, sparks: true },
  trash: { sprite: "trashcan", w: 18, h: 23, hp: 28, score: 150, material: "metal", shards: 5, coins: 0.5 },
  hydrant: { sprite: "hydrant", w: 14, h: 23, hp: 46, score: 400, material: "metal", shards: 5, geyser: true },
  lamp: { sprite: "lamp", w: 8, h: 84, hp: 90, score: 500, material: "metal", shards: 12, solid: false, coins: 2 },
  tire: { sprite: "tire", w: 22, h: 24, hp: 18, score: 120, material: "rubber", shards: 5 },
  fridge: { sprite: "fridge", w: 26, h: 46, hp: 90, score: 500, material: "metal", shards: 10, coins: 2 },
  tv: { sprite: "television", w: 28, h: 22, hp: 26, score: 200, material: "glass", shards: 7, coins: 1, sparks: true },
};

export class Prop extends Target {
  constructor(world, kind, x, y = 0, options = {}) {
    const def = PROPS[kind];
    const scale = options.hpScale || 1;
    super(world, { material: "wood", solid: true, ...def, x, y, ...options, hp: def.hp * scale });
    this.kind = kind;
    this.body = new PixelBody(img(`targets/${def.sprite}`));
    this.vx = 0;
    this.vy = 0;
    this.fuse = 0;
    this.timeValue = clamp(this.maxHp / 42, 0.4, 5);
  }

  get rested() {
    return this.vy === 0;
  }

  floorBelow() {
    let floor = 0;
    for (const s of this.world.solids) {
      if (s.target === this || s.target.mobile) continue;
      if (this.x + this.w / 2 - 3 <= s.x0 || this.x - this.w / 2 + 3 >= s.x1) continue;
      if (s.y0 >= this.y - 3 && s.y0 < floor) floor = s.y0;
    }
    return floor;
  }

  update() {
    super.update();
    if (this.delay > 0) {
      this.delay -= DT;
      return;
    }
    const floor = this.floorBelow();
    if (this.y < floor || this.vy < 0) {
      this.vy += 900 * DT;
      this.y += this.vy * DT;
      if (this.y >= floor && this.vy >= 0) {
        const speed = this.vy;
        this.y = floor;
        this.vy = 0;
        if (speed > 130) this.land(speed);
      }
    }
    if (this.vx) {
      this.x = clamp(this.x + this.vx * DT, this.w / 2 + 2, WORLD_W - this.w / 2 - 2);
      this.vx *= 0.86;
      if (Math.abs(this.vx) < 4) this.vx = 0;
    }
    if (this.fuse > 0) {
      this.fuse -= DT;
      if (this.world.tick % 3 === 0) this.world.fx.spark(this.x, this.y - this.h, 2, { angle: -Math.PI / 2, spread: 1.4, speed: 130 });
      if (this.fuse <= 0) this.explode();
    }
  }

  land(speed) {
    const { world } = this;
    world.fx.puff(this.x, this.y - 1, { n: 4, r: 3, spread: this.w / 2 });
    audio.sfx(MATERIALS[this.material].hit, { gain: 0.7 });
    if (this.hazard) {
      this.hazard = false;
      world.hazardArea(this.x, this.y, this.w / 2 + 5, 60, 0.55);
      // Junk dropped on top of something hurts it as well.
      world.strike({ x0: this.x - this.w / 2, x1: this.x + this.w / 2, y0: this.y - 4, y1: this.y + 26, x: this.x, y: this.y, dir: 0, dmg: 45, heavy: true, kind: "blast", once: new Set([this]), maxTargets: 2 });
      this.hp -= this.maxHp * 0.35;
      if (this.hp <= 0) world.breakTarget(this, { dir: 0, kind: "fall", heavy: true });
      return;
    }
    // A stack that loses its base falls and takes damage: knocking out the bottom pays off.
    if (this.settled && speed > 170) {
      this.hp -= speed * 0.06;
      this.flashT = 0.06;
      if (this.hp <= 0) world.breakTarget(this, { dir: 0, kind: "fall" });
    }
    this.settled = true;
  }

  onDamage(hit, dealt) {
    const p = hit.point || this.center();
    const power = clamp((dealt / this.maxHp) * 5, 0.5, 2.6);
    if (hit.heavy && hit.dir && this.w < 40 && this.fuse <= 0) this.vx += hit.dir * 46 * (hit.push || 1);
    if (this.coinOnHit && chance(this.coinOnHit)) this.world.dropCoins(p.x, p.y, 1);
    if (this.sparks) this.world.fx.spark(p.x, p.y, 4, { color: ["#8af0ff", "#ffffff", "#ffe14a"] });
    return this.body.damage(p.x - (this.x - this.body.w / 2), p.y - (this.y - this.body.h + 1), power, { dir: hit.dir || 0, scorch: hit.element === "fire" });
  }

  takeHit(hit, part) {
    if (this.explosive) {
      if (this.fuse > 0) return null;
      const chained = hit.kind === "blast";
      this.hp = 1;
      this.fuse = chained ? rand(0.08, 0.2) : 0.62;
      this.flashT = 0.1;
      if (!chained) audio.sfx("fuse");
      return { dealt: 6, colors: [] };
    }
    return super.takeHit(hit, part);
  }

  explode() {
    this.hp = 0;
    this.world.breakTarget(this, { dir: 0, kind: "blast", heavy: true });
    this.world.blast(this.x, this.y - this.h / 2, this.explosive, 80);
  }

  onBreak(hit) {
    const { fx } = this.world;
    const top = this.y - this.body.h + 1;
    const p = hit.point || { x: this.x - (hit.dir || 0) * 16, y: this.y - this.h / 2 };
    fx.shards(this.body.shatter(this.shards), this.x - this.body.w / 2, top, { dir: hit.dir || 0, cx: p.x, cy: p.y, power: this.explosive ? 1.6 : 1 });
    fx.debris(this.x, this.y - this.h / 2, this.body.palette(), Math.round(6 + this.w / 4), { speed: 150, up: 120, dir: hit.dir || 0 });
    fx.puff(this.x, this.y - this.h / 2, { n: 4, r: 5, spread: this.w / 3 });
    if (this.sparks) fx.spark(this.x, this.y - this.h / 2, 16, { color: ["#8af0ff", "#ffffff", "#ffe14a"], speed: 280 });
    if (this.geyser) this.world.addHazard(new Geyser(this.world, this.x));
    this.gone = true;
  }

  draw(ctx) {
    if (this.delay > 0) return;
    const x = Math.round(this.x - this.body.w / 2) + this.jitter();
    const y = Math.round(this.y - this.body.h + 1);
    if (this.fuse > 0 && Math.floor(this.fuse * 18) % 2) drawFlashed(ctx, this.body.canvas, x, y, "#ffffff", 0.75);
    else if (this.flashT > 0) drawFlashed(ctx, this.body.canvas, x, y, "#ffffff", 0.7);
    else ctx.drawImage(this.body.canvas, x, y);
  }
}

/** Water column left by a broken hydrant. Launches the player and slowly dies out. */
class Geyser {
  constructor(world, x) {
    Object.assign(this, { world, x, life: 6, done: false });
  }

  update() {
    this.life -= DT;
    if (this.life <= 0) this.done = true;
    const { fx, fighter } = this.world;
    const force = Math.min(1, this.life);
    for (let i = 0; i < 3; i += 1) fx.pixel(this.x + rand(-4, 4), -4, pick(["#eaffff", "#8ad8f0", "#4aa8d8"]), { speed: 30, up: 330 * force, life: 0.8 });
    if (Math.abs(fighter.x - this.x) < 13 && fighter.y > -40 && !fighter.script && fighter.vy > -100) {
      fighter.vy = -520;
      fighter.y = Math.min(fighter.y, -2);
      fighter.grounded = false;
      fighter.launched = true;
      fighter.airJumps = 1;
      fighter.attack = null;
      fighter.state = "jump";
      audio.sfx("jump");
    }
  }

  draw() {}
}

/** Rolling barrel. Not solid: touching it stuns, hitting it scores. */
export class Roller extends Target {
  constructor(world, kind, x, vx, y = 0) {
    const steel = kind === "steel";
    super(world, { x, y, w: 26, h: 28, hp: steel ? 34 : 9, material: kind === "wood" ? "wood" : "metal", score: steel ? 1100 : kind === "boom" ? 900 : 700, solid: false, required: false, coins: steel ? 1 : 0.3 });
    Object.assign(this, { kind, vx, vy: 0, angle: 0, explosive: kind === "boom" ? 74 : 0, mobile: true, timeValue: 1 });
    this.sheet = img(`targets/roll_${kind}`);
    this.size = this.sheet.height;
  }

  get ignoreAim() {
    return this.x < 6 || this.x > WORLD_W - 6;
  }

  update() {
    super.update();
    this.x += this.vx * DT;
    this.angle += (this.vx * DT) / 13;
    this.vy += 720 * DT;
    this.y += this.vy * DT;
    if (this.y >= 0) {
      this.y = 0;
      if (this.vy > 60) {
        this.world.fx.puff(this.x, -1, { n: 2, r: 3 });
        audio.sfx(this.material === "wood" ? "wood" : "metal");
      }
      this.vy = this.vy > 120 ? -this.vy * 0.48 : 0;
    }
    if (this.x < -40 || this.x > WORLD_W + 40) {
      this.gone = true;
      this.dead = true;
    }
    if (!this.dead && this.world.touchesFighter(this.rect(), 4)) {
      if (this.explosive) this.takeHit({ dmg: 99, dir: 0, kind: "blast" });
      else if (this.world.hurtFighter(Math.sign(this.vx) || 1, 0.5)) this.vy = -170;
    }
  }

  takeHit(hit) {
    if (hit.dir) this.vx = hit.dir * Math.abs(this.vx) * 0.6;
    return super.takeHit(hit);
  }

  onBreak(hit) {
    const { fx } = this.world;
    const frame = this.frame();
    const body = new PixelBody(this.sheet, frame * this.size, 0, this.size, this.size);
    fx.shards(body.shatter(7), this.x - this.size / 2, this.y - this.size, { dir: hit.dir || 0, cx: this.x - (hit.dir || 0) * 12, cy: this.y - 8, power: 1.15 });
    fx.debris(this.x, this.y - 14, body.palette(), 9, { speed: 150, up: 110, dir: hit.dir || 0 });
    this.gone = true;
    if (this.explosive) this.world.blast(this.x, this.y - 14, this.explosive, 60);
  }

  frame() {
    return ((Math.round((this.angle / (Math.PI * 2)) * 8) % 8) + 8) % 8;
  }

  draw(ctx) {
    const s = this.size;
    const x = Math.round(this.x - s / 2) + this.jitter();
    const y = Math.round(this.y - s + 1);
    ctx.drawImage(this.sheet, this.frame() * s, 0, s, s, x, y, s, s);
    if (this.flashT > 0) {
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = "#fff";
      ctx.fillRect(x + 4, y + 4, s - 8, s - 8);
      ctx.globalAlpha = 1;
    }
  }
}
