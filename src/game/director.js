import { audio } from "./engine/audio";
import { chance, clamp, pick, rand } from "./engine/util";
import { WORLD_W } from "./engine/view";
import { Prop, Roller } from "./targets/props";
import { Car } from "./targets/car";
import { Wall } from "./targets/wall";
import { Idol } from "./targets/idol";
import { Titan } from "./targets/titan";

const CRATE = { W: "crate", S: "steel", T: "tnt", G: "gold", O: "barrel", D: "drum", B: "boom" };

/** Drop a stack from ASCII rows (top row first). Columns are 30px wide, centred on x. */
function stack(w, x, rows, options = {}) {
  const cols = Math.max(...rows.map((r) => r.length));
  rows.forEach((row, i) => {
    const level = rows.length - 1 - i;
    [...row].forEach((ch, c) => {
      if (!CRATE[ch]) return;
      w.addTarget(new Prop(w, CRATE[ch], x + (c - (cols - 1) / 2) * 30, -200 - level * 38 - c * 5, { delay: level * 0.05, hpScale: w.stage.tough, ...options }));
    });
  });
}
const drop = (w, kind, x, options = {}) => w.addTarget(new Prop(w, kind, x, options.y ?? -210, { hpScale: w.stage.tough, ...options }));

/** Each stage is a list of waves; the next one starts when everything required is broken. */
const WAVES = {
  alley: [
    (w) => stack(w, 270, ["..W..", ".WWW.", "WWWWW"]),
    (w) => {
      stack(w, 190, ["W.", "WS", "WT"]);
      stack(w, 340, [".G.", "WSW", "WTW"]);
    },
    (w) => {
      drop(w, "bigCrate", 180);
      drop(w, "bigCrate", 300);
      stack(w, 240, ["T"]);
    },
    (w) => {
      stack(w, 120, ["O", "D", "O"]);
      stack(w, 330, ["O.O", "DBD", "ODO"]);
    },
    (w) => {
      drop(w, "bigCrate", 240);
      stack(w, 360, ["W.W", "SGS", "WTW", "WSW"]);
      stack(w, 130, ["W", "S", "S"]);
    },
  ],
  garage: [
    (w) => w.addTarget(new Car(w, { model: "racer", view: "front", x: 270, hp: { door: 290, hood: 300, roof: 220 } })),
    (w) => w.addTarget(new Car(w, { model: "taxi", view: "front", x: 290, hp: { door: 340, hood: 360, roof: 270 }, arrive: "crane", score: 4200 })),
    (w) => w.addTarget(new Car(w, { model: "lowrider", view: "front", x: 250, hp: { door: 380, hood: 400, roof: 300 }, arrive: "crane", score: 5200 })),
  ],
  site: [
    (w) => w.addTarget(new Wall(w, { x: 280, cols: 9, rows: 13, hpScale: 1.3, pattern: (c, r) => ((c + r * 2) % 17 === 5 ? "g" : "b") })),
    (w) => {
      // Twin towers: topple one, turn around, topple the other.
      const twin = (c, r) => (r === 0 && c % 3 === 1 ? "s" : (c * 3 + r) % 13 === 6 ? "g" : "b");
      w.addTarget(new Wall(w, { x: 120, cols: 5, rows: 14, hpScale: 1.4, delay: 0.3, pattern: twin }));
      w.addTarget(new Wall(w, { x: 370, cols: 5, rows: 14, hpScale: 1.4, delay: 0.5, pattern: twin }));
    },
    (w) => w.addTarget(new Wall(w, {
      x: 285, cols: 11, rows: 15, delay: 0.4, hpScale: 1.3,
      pattern: (c, r) => (r === 0 && c % 3 === 1 ? "s" : r === 7 ? "s" : c === 5 && r > 7 ? "g" : (c * 5 + r * 3) % 23 === 4 ? "g" : "b"),
    })),
  ],
  neon: [
    (w) => {
      drop(w, "vendingRed", 230);
      drop(w, "vendingBlue", 282);
      drop(w, "trash", 180);
      drop(w, "hydrant", 338);
      drop(w, "trash", 366);
    },
    (w) => {
      ["arcadeA", "arcadeB", "arcadeA"].forEach((k, i) => drop(w, k, 200 + i * 44));
      drop(w, "lamp", 340);
      drop(w, "tv", 200, { y: -330 });
      drop(w, "tv", 288, { y: -350 });
    },
    (w) => {
      drop(w, "vendingRed", 150);
      drop(w, "arcadeB", 200);
      drop(w, "hydrant", 250);
      drop(w, "arcadeA", 300);
      drop(w, "vendingBlue", 350);
      drop(w, "gold", 300, { y: -340 });
      drop(w, "boom", 400);
    },
  ],
  scrapyard: [
    (w) => w.addTarget(new Car(w, { model: "inferno", x: 280, hp: { hood: 620, door: 580, roof: 460 }, score: 7000 })),
    (w) => w.addTarget(new Car(w, { model: "toxic", x: 250, hp: { hood: 760, door: 700, roof: 540 }, arrive: "drive", score: 9000 })),
  ],
  cage: [(w) => w.addTarget(new Idol(w, { x: 300 }))],
  foundry: [(w) => w.addTarget(new Titan(w))],
};

class WaveDirector {
  constructor(world, stage) {
    this.world = world;
    this.stage = stage;
    this.waves = WAVES[stage.id];
    this.index = -1;
    this.wait = 0;
    this.junkT = 5;
  }

  start() {
    this.next();
  }

  next() {
    this.index += 1;
    this.waves[this.index](this.world);
    this.world.stats.waves = this.index + 1;
    if (this.index > 0) this.world.announce(this.index === this.waves.length - 1 ? "FINAL WAVE!" : `WAVE ${this.index + 1}`);
  }

  required() {
    return this.world.targets.filter((t) => t.required && !t.dead);
  }

  update() {
    if (this.stage.id === "scrapyard") this.dropJunk();
    if (this.wait > 0) {
      this.wait -= 1;
      if (this.wait === 0) this.next();
      return;
    }
    if (this.required().length) return;
    if (this.index >= this.waves.length - 1) this.world.finish(true);
    else this.wait = 42;
  }

  /** The scrapyard crane drops junk on a marked spot. Good aim by the player's feet = free car damage. */
  dropJunk() {
    const { world } = this;
    this.junkT -= 1 / 60;
    if (this.junkT > 0) return;
    this.junkT = rand(3, 4.6);
    const x = clamp(world.fighter.x + rand(-26, 26), 24, WORLD_W - 24);
    audio.sfx("warn");
    const marker = world.overlay((ctx, t) => {
      ctx.fillStyle = Math.floor(t * 14) % 2 ? "#ff3a4a" : "#ffb0b8";
      ctx.fillRect(Math.round(x - 14), 2, 28, 1);
      ctx.fillRect(Math.round(x - 9), 4, 18, 1);
      ctx.fillRect(Math.round(x - 9), 0, 18, 1);
    });
    world.after(0.75, () => {
      marker.done = true;
      if (world.phase === "play") world.addTarget(new Prop(world, pick(["tire", "tire", "tv", "fridge", "drum", "boom"]), x, -250, { hazard: true, required: false }));
    });
  }

  onBreak() {}

  get label() {
    return this.waves.length > 1 ? `WAVE ${Math.max(1, this.index + 1)}/${this.waves.length}` : this.stage.name;
  }

  get progress() {
    const list = this.world.targets.filter((t) => t.required);
    const max = list.reduce((s, t) => s + t.maxHp, 0);
    if (!max) return this.wait || this.index < 0 ? 1 : 0;
    this.peak = this.peakWave === this.index ? Math.max(this.peak, max) : max;
    this.peakWave = this.index;
    return clamp(list.reduce((s, t) => s + (t.dead ? 0 : t.health), 0) / this.peak, 0, 1);
  }

  get parts() {
    for (const t of this.world.targets) {
      const parts = !t.dead && t.partInfo();
      if (parts) return parts;
    }
    return null;
  }
}

class BarrelDirector extends WaveDirector {
  constructor(world, stage) {
    super(world, stage);
    this.waves = [];
    this.goal = 40;
    this.smashed = 0;
    this.spawnT = 0.2;
  }

  start() {}

  update() {
    const { world } = this;
    if (this.smashed >= this.goal) {
      world.finish(true);
      return;
    }
    this.spawnT -= 1 / 60;
    if (this.spawnT > 0) return;
    const pace = this.smashed / this.goal;
    this.spawnT = rand(1.05, 1.35) - pace * 0.55;
    spawnRoller(world, pace);
    if (chance(0.22 + pace * 0.3)) world.after(0.28, () => world.phase === "play" && spawnRoller(world, pace));
  }

  onBreak(t) {
    if (t instanceof Roller && this.world.phase === "play") this.smashed += 1;
  }

  get label() {
    return `BARRELS ${Math.min(this.goal, this.smashed)}/${this.goal}`;
  }

  get progress() {
    return 1 - clamp(this.smashed / this.goal, 0, 1);
  }
}

function spawnRoller(world, pace) {
  const roll = Math.random();
  const kind = roll < 0.16 + pace * 0.06 ? "boom" : roll < 0.36 + pace * 0.14 ? "steel" : "wood";
  const speed = rand(78, 108) + pace * 52;
  if (chance(0.38)) {
    const x = clamp(world.fighter.x + rand(-120, 120), 40, WORLD_W - 40);
    world.addTarget(new Roller(world, kind, x, Math.sign(world.fighter.x - x || 1) * speed * 0.7, -230));
  } else {
    const side = chance(0.6) ? 1 : -1;
    world.addTarget(new Roller(world, kind, side > 0 ? WORLD_W + 24 : -24, -side * speed, chance(0.35) ? -90 : 0));
  }
}

/* ---------- endless ---------- */

const STREET_CARS = ["racer", "racerBlue", "racerGreen", "taxi", "police", "lowrider", "lowriderTeal"];
const RUSH_WAVES = [
  { from: 0, make: (w, k) => stack(w, rand(230, 300), ["..W..", ".WTW.", "WWSWW"], { hpScale: k }) },
  { from: 0, make: (w, k) => stack(w, rand(220, 310), ["OO.", "ODO", "OBO"], { hpScale: k }) },
  { from: 0, make: (w, k) => ["trash", "vendingRed", "vendingBlue", "trash"].forEach((p, i) => drop(w, p, 190 + i * 44, { hpScale: k * 0.7 })) },
  { from: 1, make: (w, k) => w.addTarget(new Car(w, { model: pick(STREET_CARS), x: rand(230, 300), hp: { door: 130 * k, hood: 140 * k, roof: 100 * k }, arrive: "drive", score: 2600 })) },
  { from: 1, make: (w, k) => w.addTarget(new Wall(w, { x: rand(230, 310), cols: 6, rows: 11, hpScale: k * 0.8, pattern: (c, r) => ((c * 3 + r) % 11 === 2 ? "g" : "b") })) },
  { from: 2, make: (w, k) => {
    drop(w, "bigCrate", 210, { hpScale: k * 0.8 });
    stack(w, 310, ["S.S", "GTG", "SWS"], { hpScale: k * 0.8 });
  } },
  { from: 2, make: (w, k) => {
    ["arcadeA", "hydrant", "arcadeB"].forEach((p, i) => drop(w, p, 210 + i * 46, { hpScale: k * 0.7 }));
    drop(w, "lamp", 370, { hpScale: k * 0.6 });
  } },
  { from: 4, make: (w, k) => w.addTarget(new Car(w, { model: pick(["inferno", "toxic"]), x: rand(230, 300), hp: { hood: 170 * k, door: 160 * k, roof: 120 * k }, arrive: "drive", score: 3800 })) },
];
const RUSH_PLACES = [["alley", "motes"], ["docks", "gulls"], ["neon", "rain"], ["site", "dust"], ["scrapyard", "dust"], ["garage", "motes"], ["foundry", "embers"], ["cage", "embers"]];

class RushDirector extends WaveDirector {
  constructor(world, stage) {
    super(world, stage);
    this.round = 0;
    this.place = Math.floor(rand(RUSH_PLACES.length));
    world.setBackdrop(...RUSH_PLACES[this.place]);
    this.rollT = 9;
  }

  start() {
    this.next();
  }

  next() {
    const { world } = this;
    const k = 1 + this.round * 0.17;
    const pool = RUSH_WAVES.filter((r) => r.from <= this.round && r !== this.last);
    this.last = pick(pool);
    if (this.round > 0 && this.round % 3 === 0) {
      this.place = (this.place + 1) % RUSH_PLACES.length;
      world.setBackdrop(...RUSH_PLACES[this.place]);
      world.fx.flash("#ffffff", 1);
      world.announce(`ROUND ${this.round + 1}`);
      audio.sfx("go");
    }
    this.index = this.round;
    this.last.make(world, k);
    this.round += 1;
  }

  update() {
    const { world } = this;
    if (this.round > 3) {
      this.rollT -= 1 / 60;
      if (this.rollT <= 0) {
        this.rollT = Math.max(3.2, 8.5 - this.round * 0.3);
        spawnRoller(world, clamp(this.round / 20, 0, 1));
      }
    }
    if (this.wait > 0) {
      this.wait -= 1;
      if (this.wait === 0) this.next();
      return;
    }
    if (this.required().length) return;
    world.stats.waves = this.round;
    world.addTime(Math.max(1, 3 - Math.floor(this.round / 4)), world.fighter.x, world.fighter.y - 60);
    audio.sfx("clock");
    this.wait = 30;
  }

  onBreak(t) {
    if (this.world.phase !== "play" || !t.timeValue) return;
    const gain = Math.round(t.timeValue * Math.max(0.1, 0.7 - this.round * 0.04) * 10) / 10;
    if (gain >= 0.3) this.world.addTime(gain, t.x, t.center().y - 38);
  }

  get label() {
    return `ROUND ${Math.max(1, this.round)}`;
  }
}

export function createDirector(world, stage) {
  if (stage.endless) return new RushDirector(world, stage);
  if (stage.id === "docks") return new BarrelDirector(world, stage);
  return new WaveDirector(world, stage);
}
