import { chance, clamp, rand } from "./engine/util";

const REACH = 24;

/** A small AI that plays through the same interface as Input. Drives the title-screen demo and the balance tests. */
export class Bot {
  constructor() {
    this.held = {};
    this.queue = new Set();
    this.think = 0;
    this.axis = 0;
    this.lastX = 0;
  }

  peek(action) {
    return this.queue.has(action);
  }

  take(action) {
    return this.queue.delete(action);
  }

  /** Nearest thing worth hitting: { t, x, gap, top, bottom }. */
  aim(world) {
    const f = world.fighter;
    let best = null;
    for (const t of world.targets) {
      if (t.dead || t.ignoreAim || t.fuse > 0 || t.enter < 1) continue;
      for (const b of t.boxes()) {
        if (b.part?.hp <= 0 || (b.part === "core" && !t.exposed)) continue;
        const x = clamp(f.x, b.x0, b.x1);
        const above = Math.max(0, f.y - 44 - b.y1);
        const cost = Math.abs(x - f.x) + above * 0.8 + (t.required ? 0 : 50);
        if (!best || cost < best.cost) best = { t, x, gap: Math.abs(x - f.x), side: Math.sign((x === f.x ? t.x : x) - f.x) || 1, top: b.y0, bottom: b.y1, cost };
      }
    }
    return best;
  }

  step(world) {
    this.queue.delete("up");
    this.think -= 1;
    if (this.think > 0 || world.phase !== "play") return;
    const f = world.fighter;
    this.think = 5;
    this.held.down = false;
    this.held.up = true;
    this.axis = 0;
    const best = this.aim(world);
    const stuck = Math.abs(f.x - this.lastX) < 1;
    this.lastX = f.x;
    if (!best) return;

    if (world.targets.some((t) => t.fuse > 0 && Math.abs(t.x - f.x) < 66)) {
      this.axis = f.x < 70 ? 1 : f.x > 410 ? -1 : -best.side;
      if (chance(0.3)) this.queue.add("dash");
      return;
    }
    if (best.gap > REACH) {
      this.axis = best.side;
      if (best.gap > 110 && chance(0.25)) this.queue.add("dash");
      if (stuck && f.grounded) this.queue.add("up"); // hop over whatever blocks the way
      if (stuck && chance(0.5)) this.queue.add("punch");
      return;
    }
    if (best.side !== f.dir) this.axis = best.side;
    if (f.rage >= 100) this.queue.add("super");
    if (chance(0.16)) this.queue.add(chance(0.5) ? "skill1" : "skill2");
    if (best.bottom < f.y - 40 && f.grounded) {
      if (!f.attack) this.queue.add("up"); // out of reach from the floor: jump now, swing on the next thought
      return;
    }
    if (best.top > f.y - 22) this.held.down = true;
    this.queue.add(rand() < 0.62 ? "punch" : "kick");
  }
}
