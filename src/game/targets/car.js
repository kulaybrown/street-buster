import { audio } from "../engine/audio";
import { derive, img } from "../engine/assets";
import { PixelBody } from "../engine/pixelbody";
import { chance, clamp, DT, easeOut, lerp, rand } from "../engine/util";
import { drawArrow } from "../engine/fx";
import { CARS, carView } from "../data/cars.js";
import { Target } from "./base";

const HOIST = 250; // how far above the floor the crane starts
const TRIM = ["#cfd9e6", "#8f9db2", "#30384e"];
const GLASS = ["#eaffff", "#bfeef5", "#8fc4d4"];

/** 0 = fine, 1 = dented, 2 = wrecked. */
const tier = (p) => (p.hp <= 0 ? 2 : p.hp <= p.max * 0.5 ? 1 : 0);

/** A burnt-out copy of the fully wrecked frame, shared by every car with the same sheet. */
const burntOut = (sheet, rect) => derive(`burnt:${sheet}`, () => {
  const body = new PixelBody(img(sheet), ...rect);
  body.burn(0.55);
  return body.canvas;
});

/**
 * Cars take damage per part, and each part swaps between its own damage art. See data/cars.js.
 * view: "side" for cars that drive in, "front" for parked ones. arrive: "drive", "crane" or nothing.
 */
export class Car extends Target {
  constructor(world, { model = "racer", view = "side", x, hp, arrive = null, score = 3000 }) {
    const { paint, lights } = CARS[model];
    const shape = carView(model, view);
    super(world, { x, w: shape.base[1] - shape.base[0], h: shape.ground - shape.roof, hp: hp.door + hp.hood + hp.roof, material: "metal", score, coins: 16 });
    Object.assign(this, { shape, arrive, sheet: img(shape.sheet), chips: [...paint.slice(1, 4), ...TRIM] });
    if (view === "side") this.lights = lights;
    if (shape.shadow) this.shadow = img(shape.shadow);
    this.parts = Object.fromEntries(Object.entries(shape.boxes).map(([id, box]) => [id, { id, box, label: id.toUpperCase(), hp: hp[id], max: hp[id] }]));
    this.timeValue = clamp(this.maxHp / 90, 3, 9);
    this.goal = x;
    this.enter = arrive ? 0 : 1;
    if (arrive === "drive") {
      this.x = 580;
      audio.sfx("missile");
    } else if (arrive === "crane") {
      this.y = -HOIST;
      this.hook = 0;
    }
    this.hop = 0;
    this.hopV = 0;
  }

  get health() {
    return Object.values(this.parts).reduce((s, p) => s + Math.max(0, p.hp), 0);
  }

  partInfo() {
    return Object.values(this.parts).map((p) => ({ label: p.label, ratio: Math.max(0, p.hp / p.max) }));
  }

  /** Sprite pixel -> world position. */
  local(x, y) {
    return { x: this.x - this.shape.w / 2 + x, y: this.y - this.shape.ground + y };
  }

  boxes() {
    return Object.values(this.parts).map((p) => {
      const a = this.local(p.box[0], p.box[1]);
      const b = this.local(p.box[2], p.box[3]);
      return { x0: a.x, y0: a.y, x1: b.x, y1: b.y, part: p };
    });
  }

  solids() {
    if (this.dead || this.y < -6) return [];
    const { base, step, roof, cabin, sink } = this.shape;
    const body = this.local(base[0], step);
    // The roof really does sink as it caves in.
    const top = this.local(cabin[0], Math.min(step - 8, roof + sink[tier(this.parts.roof)]));
    return [
      { x0: body.x, x1: body.x + base[1] - base[0], y0: body.y, y1: 0, target: this },
      { x0: top.x, x1: top.x + cabin[1] - cabin[0], y0: top.y, y1: body.y + 2, target: this },
    ];
  }

  center() {
    // Aim skills at a part that still needs breaking.
    const alive = Object.values(this.parts).filter((p) => p.hp > 0);
    const p = alive.sort((a, b) => b.hp - a.hp)[0] || this.parts.door;
    const c = this.local((p.box[0] + p.box[2]) / 2, (p.box[1] + p.box[3]) / 2);
    return { x: c.x, y: Math.min(-8, c.y) };
  }

  takeHit(hit, b) {
    let part = b?.part || this.parts.door;
    let dmg = hit.dmg;
    if (hit.down && this.parts.roof.hp > 0 && hit.point.y < this.shape.roof - this.shape.ground + 16) part = this.parts.roof;
    if (part.hp <= 0) {
      // Hitting a wrecked part still rattles the rest of the car.
      const alive = Object.values(this.parts).filter((p) => p.hp > 0);
      if (!alive.length) return null;
      part = alive.sort((p, q) => q.hp - p.hp)[0];
      dmg *= 0.5;
    }
    const before = tier(part);
    const dealt = Math.min(part.hp, dmg);
    const frame = this.frameRect();
    part.hp -= dealt;
    this.hp = this.health;
    this.flashT = 0.06;
    this.shakeT = hit.heavy ? 0.24 : 0.12;
    if (hit.heavy) this.hopV = -46;
    if (chance(0.3)) audio.sfx("glass");
    if (before === 0 && tier(part) > 0) {
      audio.sfx("glassBreak");
      audio.sfx("metalBreak");
      this.world.fx.debris(hit.point.x, hit.point.y, GLASS, 14, { up: 130, dir: hit.dir });
    }
    if (part.hp <= 0) this.breakPart(part, hit, frame);
    if (Object.values(this.parts).every((p) => p.hp <= 0)) this.world.breakTarget(this, hit);
    return { dealt, colors: this.chips };
  }

  /** The part flies off in chunks cut from how the car looked just before the hit. */
  breakPart(part, hit, frame) {
    const { world } = this;
    const [x0, y0, x1, y1] = part.box.map((v, i) => clamp(v, 0, i % 2 ? this.shape.h : this.shape.w));
    const c = this.local((x0 + x1) / 2, (y0 + y1) / 2);
    world.partBroken(part.label, c.x, c.y, 1200);
    world.fx.puff(c.x, c.y, { n: 8, r: 6, spread: 16 });
    world.fx.spark(c.x, c.y, 18, { speed: 300 });
    world.fx.debris(c.x, c.y, [...GLASS, ...this.chips], 22, { up: 170, speed: 170 });
    audio.sfx("metalBreak");
    audio.sfx("glassBreak");
    const pieces = new PixelBody(this.sheet, ...frame).shatter(12, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }).filter((_, i) => i % 2 === 0);
    const o = this.local(0, 0);
    world.fx.shards(pieces, o.x, o.y, { dir: hit.dir, cx: c.x, cy: c.y + 10, power: 1.15 });
  }

  frameRect() {
    const i = tier(this.parts.door) * 9 + tier(this.parts.roof) * 3 + tier(this.parts.hood);
    const { w, h } = this.shape;
    return [(i % 9) * w, Math.floor(i / 9) * h, w, h];
  }

  /** Roll in from the right, or come down on the workshop crane. */
  approach() {
    const { fx } = this.world;
    if (this.arrive === "drive") {
      this.enter = Math.min(1, this.enter + DT / 0.85);
      this.x = lerp(580, this.goal, easeOut(this.enter));
      if (this.enter < 0.8 && this.world.tick % 2 === 0) for (const x of this.shape.wheels) fx.puff(this.local(x + 10, 0).x, -2, { n: 1, r: 4, vx: 50 });
      return;
    }
    this.enter = Math.min(1, this.enter + DT / 0.9);
    // Lowered smoothly, then let go just above the floor.
    this.y = this.enter < 0.8 ? lerp(-HOIST, -26, easeOut(this.enter / 0.8)) : lerp(-26, 0, ((this.enter - 0.8) / 0.2) ** 2);
    if (this.enter < 1) return;
    this.y = 0;
    this.hopV = -40;
    audio.sfx("metal");
    audio.sfx("stoneBreak");
    for (const x of this.shape.wheels) fx.puff(this.local(x, 0).x, 0, { n: 5, r: 5, spread: 16 });
  }

  update() {
    super.update();
    if (this.enter < 1) this.approach();
    if (this.hook !== undefined && this.enter >= 1) this.hook += 420 * DT;
    this.hopV += 420 * DT;
    this.hop = Math.min(0, this.hop + this.hopV * DT);
    if (this.hop === 0) this.hopV = 0;

    // Steam from a hurt engine.
    const engine = tier(this.parts.hood);
    const vent = this.local(...this.shape.vent);
    if (engine && !this.dead && chance(engine === 2 ? 0.22 : 0.08)) this.world.fx.puff(vent.x + rand(-9, 9), vent.y, { r: 4, color: ["#5a5664", "#7a7684", "#3a3644"], vy: -34, life: 0.9, grow: 7 });
    if (this.dead) {
      this.wreckT += DT;
      if (chance(0.5)) this.world.fx.fire(this.x + rand(-44, 44), this.y - rand(16, 40), 1, 4);
      if (chance(0.2)) this.world.fx.puff(this.x + rand(-34, 34), this.y - 46, { r: 6, color: ["#3a3644", "#23202c"], vy: -44, life: 1.2, grow: 9 });
      if (this.world.phase === "play" && this.wreckT > 1.3) this.gone = true;
    }
  }

  onBreak(hit) {
    const { world } = this;
    this.wreckT = 0;
    this.hopV = -190;
    world.fx.explosion(this.x, -30, 1.5);
    world.fx.explosion(this.x + rand(-40, 40), -44, 0.9);
    audio.sfx("explode");
    const rect = this.frameRect();
    const o = this.local(0, 0);
    world.fx.shards(new PixelBody(this.sheet, ...rect).shatter(26).filter((_, i) => i % 2), o.x, o.y, { cx: this.x, cy: this.y - 10, power: 1.7, dir: hit.dir });
    this.wreck = burntOut(this.shape.sheet, rect);
  }

  draw(ctx) {
    const o = this.local(0, 0);
    const x = Math.round(o.x) + this.jitter();
    const y = Math.round(o.y + this.hop);
    if (this.dead) {
      if (this.world.phase === "play" && this.wreckT > 0.9 && Math.floor(this.wreckT * 20) % 2) return;
      ctx.drawImage(this.wreck, x, y);
      return;
    }
    const rect = this.frameRect();
    const { w, h } = this.shape;
    if (this.hook < HOIST) this.drawHook(ctx);
    ctx.drawImage(this.sheet, ...rect, x, y, w, h);
    if (this.lights && tier(this.parts.roof) === 0) {
      const [lx, ly, lw, lh, glow] = this.lights[Math.floor(this.age * 5) % 2];
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x + lx, y + ly, lw, lh);
      ctx.fillStyle = glow;
      ctx.fillRect(x + lx - 2, y + ly - 3, lw + 4, lh + 4);
    }
    if (this.flashT > 0) {
      ctx.globalAlpha = 0.55;
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(this.sheet, ...rect, x, y, w, h);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
  }

  /** Two chains and a hook block; it winds back up once the car is down. */
  drawHook(ctx) {
    const { cabin, roof } = this.shape;
    const a = this.local(cabin[0] + 8, roof);
    const b = this.local(cabin[1] - 8, roof);
    const y = Math.round(a.y - 26 - this.hook);
    const x = Math.round((a.x + b.x) / 2);
    const chain = (x0, y0, x1, y1) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i < n; i += 1) {
        ctx.fillStyle = i % 4 < 2 ? "#cfd9e6" : "#56617a";
        ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 2, 1);
      }
    };
    chain(x, y - 300, x, y);
    if (this.enter < 1) {
      chain(x, y + 4, a.x, a.y + 4);
      chain(x, y + 4, b.x, b.y + 4);
    }
    for (const [dx, dy, w, h, c] of [[-8, -6, 17, 12, "#0b0910"], [-7, -5, 15, 10, "#f5b020"], [-7, -5, 15, 2, "#ffe07a"], [-7, 3, 15, 2, "#c47a14"], [-2, 6, 5, 5, "#0b0910"], [-1, 6, 3, 4, "#8f9db2"]]) {
      ctx.fillStyle = c;
      ctx.fillRect(x + dx, y + dy, w, h);
    }
  }

  /** Small markers over parts that still need work, once at least one part is down. */
  drawOverlay(ctx) {
    const list = Object.values(this.parts);
    if (this.dead || this.enter < 1 || list.every((p) => p.hp > 0)) return;
    if (Math.floor(this.age * 3) % 4 === 3) return;
    for (const p of list) {
      if (p.hp <= 0) continue;
      const c = this.local((p.box[0] + p.box[2]) / 2, Math.max(-2, p.box[1]));
      drawArrow(ctx, c.x, c.y - 9 + Math.round(Math.sin(this.age * 8) * 1.5));
    }
  }
}
