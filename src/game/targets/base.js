import { audio } from "../engine/audio";
import { box, chance, DT, rand } from "../engine/util";

/** How each material sounds and what it throws off when hit. */
export const MATERIALS = {
  wood: { hit: "wood", smash: ["woodBreak"], spark: null },
  metal: { hit: "metal", smash: ["metalBreak"], spark: ["#fff6c0", "#ffd83a", "#ff9a3a"] },
  glass: { hit: "glass", smash: ["glassBreak", "metalBreak"], spark: ["#eaffff", "#bfeef5"] },
  stone: { hit: "stone", smash: ["stoneBreak"], spark: null },
  rubber: { hit: "rubber", smash: ["rubber"], spark: null },
  magic: { hit: "shield", smash: ["glassBreak"], spark: ["#f3c8ff", "#c45cff"] },
};

export class Target {
  constructor(world, options) {
    Object.assign(this, {
      world, x: 0, y: 0, w: 28, h: 28, hp: 30, material: "wood", score: 200, solid: true, required: true, coins: 0, timeValue: 0,
      dead: false, gone: false, flashT: 0, shakeT: 0, burnT: 0, burnDps: 0, age: 0,
    }, options);
    this.maxHp = this.hp;
  }

  center() {
    return { x: this.x, y: this.y - this.h / 2 };
  }

  rect() {
    return box(this.x - this.w / 2, this.y - this.h, this.x + this.w / 2, this.y);
  }

  boxes() {
    return [this.rect()];
  }

  solids() {
    return this.solid && !this.dead ? [{ ...this.rect(), target: this }] : [];
  }

  /** Remaining health 0..1, used by the integrity bar. */
  get health() {
    return Math.max(0, this.hp);
  }

  partInfo() {
    return null;
  }

  /** Apply a hit. Returns { dealt, colors } or { blocked: true } or null if nothing happened. */
  takeHit(hit) {
    const dealt = Math.min(this.hp, hit.dmg);
    this.hp -= hit.dmg;
    this.flashT = 0.07;
    this.shakeT = hit.heavy ? 0.22 : 0.12;
    const colors = this.onDamage(hit, dealt) || [];
    if (this.hp <= 0.01) this.world.breakTarget(this, hit);
    return { dealt, colors };
  }

  onDamage() {}

  ignite(dps, seconds) {
    this.burnDps = Math.min(60, Math.max(this.burnDps, dps));
    this.burnT = seconds;
  }

  update() {
    this.age += DT;
    this.flashT = Math.max(0, this.flashT - DT);
    this.shakeT = Math.max(0, this.shakeT - DT);
    if (this.burnT > 0 && !this.dead) {
      this.burnT -= DT;
      if (chance(0.45)) this.world.fx.fire(this.x + rand(-this.w / 2, this.w / 2), this.y - rand(4, this.h), 1, 2);
      this.burnTick = (this.burnTick || 0) - DT;
      if (this.burnTick <= 0) {
        this.burnTick = 0.4;
        this.world.burnDamage(this, this.burnDps * 0.4);
      }
    }
  }

  jitter() {
    return this.shakeT > 0 ? Math.round(rand(-1, 1) * (1 + this.shakeT * 9)) : 0;
  }

  smashFx() {
    for (const name of MATERIALS[this.material].smash) audio.sfx(name);
  }

  onBreak() {}

  draw() {}
}
