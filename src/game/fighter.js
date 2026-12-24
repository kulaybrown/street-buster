import { audio } from "./engine/audio";
import { drawFighterFrame, img, silhouette } from "./engine/assets";
import { approach, chance, clamp, DT, pick, rand } from "./engine/util";
import { FIGHTERS, fighterMult } from "./data/fighters";
import { SKILLS } from "./data/skills";
import { UPGRADES } from "./data/upgrades";
import { SKILL_SCRIPTS } from "./skills";
import { WORLD_W } from "./engine/view";
import { loop, STEP, strip } from "./data/frames.js";

const HALF = 8; // body half-width
const GRAVITY = 1080;
const JUMP = 404;

/**
 * Attack table. Times are 60 Hz ticks before speed scaling.
 * Frames and their timing come from data/frames.js. box = [near, far, top, bottom] in front of the fighter, tip = where the fist/foot is.
 */
const ATTACKS = {
  // Standing string: jab, cross, overhead haymaker (or finish with a kick).
  jab: { hit: [3, 8], box: [2, 35, -44, -20], tip: [27, -29], dmg: 10, chain: 8, next: "cross" },
  cross: { hit: [3, 8], box: [2, 38, -44, -18], tip: [31, -28], dmg: 11, chain: 8, next: "haymaker" },
  haymaker: { hit: [8, 13], box: [0, 41, -52, -8], tip: [34, -23], dmg: 24, chain: 18, heavy: true, finisher: true, lunge: 95, next: "jab" },
  kick: { hit: [6, 11], box: [2, 37, -50, -12], tip: [24, -32], dmg: 17, chain: 13, next: "axe" },
  axe: { hit: [7, 12], box: [0, 36, -62, -4], tip: [28, -19], dmg: 25, chain: 16, heavy: true, finisher: true, lunge: 60, next: "kick" },
  // Crouching string: lunging body blow, low hook, rising uppercut.
  hook: { hit: [3, 8], box: [2, 40, -40, -6], tip: [30, -19], dmg: 12, chain: 9, crouch: true, lunge: 45, next: "hook2" },
  hook2: { hit: [3, 8], box: [2, 37, -44, -10], tip: [29, -24], dmg: 13, chain: 9, crouch: true, next: "uppercut" },
  uppercut: { hit: [6, 12], box: [0, 33, -72, -8], tip: [18, -46], dmg: 24, chain: 17, crouch: true, heavy: true, finisher: true, lunge: 60, next: "hook" },
  sweep: { hit: [5, 10], box: [-6, 37, -20, 4], tip: [24, -8], dmg: 19, chain: 13, crouch: true, low: true, next: "sweep" },
  airPunch: { hit: [3, 11], box: [-2, 36, -42, 0], tip: [27, -17], dmg: 14, chain: 12, air: true, next: "airKick" },
  airKick: { hit: [3, 14], box: [-4, 38, -36, 6], tip: [27, -19], dmg: 20, chain: 14, air: true, heavy: true, next: "airPunch" },
  lunge: { hit: [2, 11], box: [0, 43, -46, -14], tip: [32, -26], dmg: 23, chain: 15, heavy: true, lunge: 210, next: "jab" },
  dive: { hit: [1, 999], box: [-8, 26, -26, 10], tip: [16, -5], dmg: 14, air: true, dive: true },
};
const KICKS = ["kick", "axe", "sweep", "airKick", "dive"];
for (const [name, def] of Object.entries(ATTACKS)) {
  def.blow = KICKS.includes(name) ? "kick" : "punch"; // which sound it lands with
  def.frames = strip(name);
  def.total = def.dive ? Infinity : def.frames.length * STEP;
}

const [IDLE, WALK, CROUCH, AIR] = ["idle", "walk", "crouch", "air"].map(loop);
const DUCK = strip("duck");
const CHEER = strip("cheer");
const STRIDE = 48; // distance covered by one full walk cycle, so feet never slide

export class Fighter {
  constructor(world, id, { loadout = [], upgrades = {} } = {}) {
    this.world = world;
    this.def = FIGHTERS[id];
    this.id = id;
    this.sheet = img(`fighters/${id}`);
    this.white = silhouette(`fighters/${id}`, "#ffffff");
    this.loadout = loadout.slice(0, 2);
    const up = (key) => (upgrades[key] || 0) * UPGRADES[key].per;
    this.base = {
      power: fighterMult(this.def.str) * (1 + up("power")),
      move: fighterMult(this.def.spd) * (1 + up("speed")),
      attack: 0.86 + this.def.spd * 0.024 + up("speed"),
      tech: (0.78 + this.def.tech * 0.037) * (1 + up("power")),
      recharge: 1 + up("focus") + (id === "mek" ? 0.25 : 0),
      rage: 1 + up("rage"),
    };
    this.cooldowns = Object.fromEntries(this.loadout.map((s) => [s, 0]));
    this.buffs = {};
    this.rage = 0;
    this.history = [];
    this.reset(70);
  }

  reset(x) {
    Object.assign(this, {
      x, y: 0, vx: 0, vy: 0, dir: 1, grounded: true, support: null, duck: 0, stride: 0, state: "idle", attack: null, attackT: 0,
      hitSet: new Set(), script: null, wait: 0, frame: "idle0", rotation: 0, anim: 0, hidden: false, invuln: 0,
      flashT: 0, stun: 0, dashT: 0, dashCd: 0, coyote: 0, airJumps: 0, float: false, squash: 0, landT: 0,
    });
  }

  /* ---------- derived stats ---------- */

  get power() {
    return this.base.power * (this.buffs.breaker ? 2 : 1) * (this.buffs.rampage ? 1.6 : 1);
  }

  get techPower() {
    return this.base.tech * (this.buffs.breaker ? 2 : 1) * (this.buffs.rampage ? 1.6 : 1);
  }

  get haste() {
    return this.buffs.accelerate ? 1.6 : 1;
  }

  get busy() {
    return Boolean(this.script) || this.state === "hurt" || this.state === "win";
  }

  body() {
    const h = this.state === "crouch" || ATTACKS[this.attack]?.crouch ? 34 : 46;
    return { x0: this.x - HALF, x1: this.x + HALF, y0: this.y - h, y1: this.y };
  }

  /* ---------- update ---------- */

  update(input) {
    this.anim += DT;
    this.tickTimers();
    if (this.script) this.runScript();
    else if (this.state === "win") this.vx = 0;
    else if (this.state === "hurt") {
      this.stun -= DT;
      this.vx = approach(this.vx, 0, 420 * DT);
      if (this.stun <= 0 && this.grounded) this.state = "idle";
    } else this.control(input);
    this.physics();
    if (!this.script) this.animate(input);
    this.record();
  }

  tickTimers() {
    for (const id of this.loadout) this.cooldowns[id] = Math.max(0, this.cooldowns[id] - DT * this.base.recharge);
    for (const id of Object.keys(this.buffs)) {
      this.buffs[id] -= DT;
      if (this.buffs[id] <= 0) delete this.buffs[id];
    }
    this.invuln = Math.max(0, this.invuln - DT);
    this.flashT = Math.max(0, this.flashT - DT);
    this.dashCd = Math.max(0, this.dashCd - DT);
    this.landT = Math.max(0, this.landT - DT);
    this.coyote = this.grounded ? 0.09 : Math.max(0, this.coyote - DT);
  }

  control(input) {
    if (this.world.phase !== "play") {
      this.vx = approach(this.vx, 0, 900 * DT);
      this.attack = null;
      // The world walks the fighter in from the left during the intro.
      this.state = this.world.walkingIn ? "walk" : "idle";
      return;
    }
    if (input.peek("super") && this.rage >= 100 && input.take("super")) {
      this.castSuper();
      return;
    }
    for (const [slot, action] of [[0, "skill1"], [1, "skill2"]]) {
      if (input.peek(action) && this.trySkill(slot)) {
        input.take(action);
        return;
      }
    }

    const axis = input.axis;
    if (this.dashT > 0) {
      this.dashT -= DT;
      this.vx = this.dir * 285 * Math.min(1.35, this.base.move * this.haste);
      if (this.world.tick % 2 === 0) this.world.fx.ghost(this.sheet, "dash", this.x, this.y, this.dir, { alpha: 0.35 });
      if (input.take("punch") || input.take("kick")) {
        this.dashT = 0;
        this.startAttack(this.grounded ? "lunge" : "airKick");
      } else if (this.dashT <= 0) this.state = "idle";
      return;
    }

    const def = ATTACKS[this.attack];
    const canAct = !def || (!def.dive && this.attackT >= def.chain);
    if (input.peek("dash") && this.dashCd <= 0 && (canAct || this.attackT > (def?.hit[1] ?? 0)) && !def?.dive) {
      input.take("dash");
      if (axis) this.dir = axis;
      this.attack = null;
      this.state = "dash";
      this.dashT = this.id === "kira" ? 0.21 : 0.16;
      this.dashCd = 0.38;
      this.invuln = Math.max(this.invuln, 0.22);
      if (!this.grounded) this.vy = Math.min(this.vy, 0);
      this.world.fx.puff(this.x - this.dir * 6, this.y - 2, { n: 4, r: 3, vx: -this.dir * 40 });
      audio.sfx("dash");
      return;
    }

    if (canAct && (input.peek("punch") || input.peek("kick"))) {
      const kind = input.take("punch") ? "punch" : (input.take("kick"), "kick");
      if (axis && !this.attack) this.dir = axis;
      else if (axis && this.attackT >= def.chain) this.dir = axis;
      this.startAttack(this.chooseAttack(kind, input, def));
      return;
    }

    // Jumping cancels the tail of any grounded attack.
    if (input.peek("up") && canAct) {
      const canJump = this.grounded || this.coyote > 0;
      if (canJump || (this.id === "volt" && this.airJumps > 0)) {
        input.take("up");
        if (!canJump) {
          this.airJumps -= 1;
          this.world.fx.ring(this.x, this.y, { r: 16, color: "#ffe14a", flat: 0.35, life: 0.22 });
          this.world.fx.spark(this.x, this.y, 6, { color: ["#ffe14a", "#8af0ff"] });
        }
        this.jump(canJump ? 1 : 0.88);
      }
    }
    if (!this.grounded && !input.held.up && this.vy < -170 && !this.float && !this.launched) this.vy = -170;

    if (def) {
      this.advanceAttack(def);
      if (!def.air) this.vx = approach(this.vx, 0, 700 * DT);
      else if (!def.dive) this.steer(axis * (input.push ?? 1), 0.8);
      return;
    }

    if (this.grounded && input.held.down) {
      this.state = "crouch";
      if (axis) this.dir = axis;
      this.vx = approach(this.vx, 0, 900 * DT);
      return;
    }
    this.state = this.grounded ? (axis ? "walk" : "idle") : "jump";
    if (axis) this.dir = axis;
    this.steer(axis * (input.push ?? 1), 1);
  }

  steer(axis, k) {
    const top = 104 * this.base.move * this.haste * k;
    this.vx = approach(this.vx, axis * top, (this.grounded ? 1100 : 620) * DT);
  }

  jump(k = 1) {
    this.vy = -JUMP * k;
    this.grounded = false;
    this.support = null;
    this.coyote = 0;
    this.attack = null;
    this.state = "jump";
    this.launched = false;
    this.world.fx.puff(this.x, this.y - 1, { n: 3, r: 3 });
    audio.sfx("jump");
  }

  chooseAttack(kind, input, current) {
    if (!this.grounded) {
      if (kind === "kick" && input.held.down) return "dive";
      if (current?.air && current.next) return current.next;
      return kind === "punch" ? "airPunch" : "airKick";
    }
    if (input.held.down) {
      if (kind === "kick") return "sweep";
      return current?.crouch && !current.low ? current.next : "hook";
    }
    // punch, punch, punch and punch, punch, kick are both three-hit strings.
    if (kind === "punch") return this.attack === "jab" ? "cross" : this.attack === "cross" ? "haymaker" : "jab";
    return this.attack === "cross" || this.attack === "kick" ? "axe" : "kick";
  }

  startAttack(name) {
    const def = ATTACKS[name];
    this.attack = name;
    this.attackT = 0;
    this.hitSet = new Set();
    this.state = "attack";
    if (def.crouch) this.duck = DUCK.length;
    if (def.lunge) this.vx = this.dir * def.lunge;
    if (def.dive) {
      this.vy = 330;
      this.vx = this.dir * 70;
    }
    audio.sfx(def.heavy ? "swingBig" : def.blow === "kick" ? "swingKick" : "swing");
  }

  advanceAttack(def) {
    const speed = this.base.attack * this.haste;
    this.attackT += speed;
    if (this.attackT >= def.hit[0] && this.attackT <= def.hit[1] + 1) this.tryHit(def);
    if (def.dive) {
      if (this.grounded) this.diveLand();
      return;
    }
    if (this.attackT >= def.total || (def.air && this.grounded)) {
      this.attack = null;
      this.state = this.grounded ? "idle" : "jump";
    }
  }

  tryHit(def) {
    const [near, far, top, bottom] = def.box;
    const d = this.dir;
    // Crouching on top of something: every low hit reaches down into it.
    const onTop = this.support && def.crouch;
    const area = {
      x0: d > 0 ? this.x + near : this.x - far, x1: d > 0 ? this.x + far : this.x - near,
      y0: this.y + top, y1: this.y + (onTop ? Math.max(bottom, 6) : bottom),
    };
    const finisher = def.finisher && this.id === "buster" ? 1.4 : 1;
    const landed = this.world.strike({
      ...area, x: this.x + d * def.tip[0], y: this.y + def.tip[1], dir: d, dmg: def.dmg * this.power * finisher,
      heavy: def.heavy, low: def.low, blow: def.blow, kind: "melee", once: this.hitSet, maxTargets: def.heavy ? 6 : 3, down: def.dive || onTop,
    });
    if (landed) {
      this.lastAttack = { area: { x0: area.x0 - this.x, x1: area.x1 - this.x, y0: area.y0 - this.y, y1: area.y1 - this.y }, tip: [d * def.tip[0], def.tip[1]], dmg: def.dmg * this.power * 0.45, heavy: def.heavy };
      if (def.air && !def.dive && this.vy > 0) this.vy *= 0.35; // brief hang on contact
      if (def.dive && !this.grounded) this.bounceOff();
    }
    if (this.attackT < def.hit[0] + 2 && !this.cloneCue) this.cloneCue = { def, dir: d };
  }

  bounceOff() {
    this.vy = -230;
    this.attack = null;
    this.state = "jump";
    this.launched = true;
  }

  diveLand() {
    const { fx } = this.world;
    this.attack = null;
    this.state = "idle";
    this.world.strike({ x0: this.x - 34, x1: this.x + 34, y0: this.y - 22, y1: this.y + 12, x: this.x, y: this.y - 2, dir: this.dir, dmg: 18 * this.power, heavy: true, low: true, down: true, blow: "kick", kind: "stomp", once: this.hitSet, maxTargets: 6 });
    fx.ring(this.x, this.y, { r: 34, flat: 0.3, color: "#fff6c0" });
    fx.puff(this.x, this.y - 1, { n: 8, r: 4, spread: 14 });
    audio.sfx("kickBig");
  }

  /* ---------- skills ---------- */

  trySkill(slot) {
    const id = this.loadout[slot];
    if (!id || this.cooldowns[id] > 0 || this.script) return false;
    const attacking = ATTACKS[this.attack];
    if (attacking?.dive) return false;
    this.cooldowns[id] = SKILLS[id].cd;
    this.world.stats.skills += 1;
    audio.say(id, { dip: 0.6 });
    this.run(SKILL_SCRIPTS[id](this.world, this));
    return true;
  }

  castSuper() {
    this.rage = 0;
    // Supers steer the fighter directly; leftover momentum would fight the script.
    this.vx = 0;
    this.vy = 0;
    this.world.stats.supers += 1;
    this.world.superIntro(this);
    audio.say(this.def.superId, { delay: 0.15, dip: 0.5 });
    this.run(SKILL_SCRIPTS[this.def.superId](this.world, this), true);
  }

  run(generator, isSuper = false) {
    this.attack = null;
    this.dashT = 0;
    this.state = "script";
    this.script = generator;
    this.isSuper = isSuper;
    this.wait = 0;
    this.runScript();
  }

  /** Skill scripts are generators: `yield n` waits n ticks. */
  runScript() {
    if (this.wait > 0) {
      this.wait -= 1;
      return;
    }
    const { done, value } = this.script.next();
    if (done) this.endScript();
    else this.wait = Math.max(0, (value || 1) - 1);
  }

  endScript() {
    this.script = null;
    this.isSuper = false;
    this.float = false;
    this.hidden = false;
    this.rotation = 0;
    this.state = this.grounded ? "idle" : "jump";
    this.attack = null;
    this.x = clamp(this.x, 12, WORLD_W - 12);
  }

  buff(id, seconds) {
    this.buffs[id] = seconds;
  }

  gainRage(amount) {
    if (this.isSuper) return;
    const before = this.rage;
    this.rage = Math.min(100, this.rage + amount * this.base.rage);
    if (before < 100 && this.rage >= 100) {
      audio.sfx("buff");
      this.world.fx.text("SUPER READY!", this.x, this.y - 66, { color: ["#fff6c0", "#ffd83a", "#f4641a"], life: 1.2, vy: -20 });
    }
  }

  hurt(dir, seconds = 0.5) {
    if (this.invuln > 0 || this.script || this.id === "jade" || this.state === "win") return false;
    this.state = "hurt";
    this.attack = null;
    this.dashT = 0;
    this.stun = seconds;
    this.invuln = seconds + 0.9;
    this.flashT = 0.12;
    this.vx = dir * 120;
    this.vy = Math.min(this.vy, -120);
    this.grounded = false;
    this.support = null;
    audio.sfx("hurt");
    return true;
  }

  /* ---------- movement ---------- */

  physics() {
    if (this.float) {
      this.x = clamp(this.x + this.vx * DT, 12, WORLD_W - 12);
      this.y = Math.min(0, this.y + this.vy * DT);
      this.grounded = false;
      return;
    }
    const solids = this.world.solids;
    // Horizontal
    if (this.vx) {
      const nx = this.x + this.vx * DT;
      let to = nx;
      for (const s of solids) {
        if (this.y <= s.y0 + 1 || this.y - 40 >= s.y1) continue;
        const inside = this.x + HALF > s.x0 + 0.5 && this.x - HALF < s.x1 - 0.5;
        if (inside || nx + HALF <= s.x0 || nx - HALF >= s.x1) continue;
        if (this.vy >= 0 && this.y - s.y0 <= 12) {
          // Ledge forgiveness: nearly high enough counts. Step far enough in to actually stand there.
          this.y = s.y0;
          this.vy = 0;
          to = this.vx > 0 ? s.x0 - HALF + 3 : s.x1 + HALF - 3;
          continue;
        }
        to = this.vx > 0 ? Math.min(to, s.x0 - HALF) : Math.max(to, s.x1 + HALF);
        if (this.dashT > 0) this.dashT = 0;
      }
      this.x = to;
    }
    if (!this.world.walkingIn) this.x = clamp(this.x, 12, WORLD_W - 12);

    // Vertical
    const wasAir = !this.grounded;
    this.vy = Math.min(640, this.vy + GRAVITY * DT * (this.vy > 0 ? 1.12 : 1));
    const ny = this.y + this.vy * DT;
    this.grounded = false;
    this.support = null;
    let land = 0;
    if (this.vy >= 0) {
      for (const s of solids) {
        if (this.x + HALF - 2 <= s.x0 || this.x - HALF + 2 >= s.x1) continue;
        if (this.y <= s.y0 + 1.5 && ny >= s.y0 && s.y0 < land) {
          land = s.y0;
          this.support = s.target;
        }
      }
    }
    if (this.vy >= 0 && ny >= land) {
      const speed = this.vy;
      this.y = land;
      this.vy = 0;
      this.grounded = true;
      this.airJumps = 1;
      this.launched = false;
      if (wasAir && speed > 180) {
        this.landT = 0.09;
        this.world.fx.puff(this.x, this.y - 1, { n: 3, r: 3, spread: 8 });
        audio.sfx("land");
      }
    } else this.y = ny;

    // Something landed on us or appeared around us: ease out sideways.
    for (const s of solids) {
      if (this.y <= s.y0 + 2 || this.y - 30 >= s.y1) continue;
      const left = this.x + HALF - s.x0;
      const right = s.x1 - (this.x - HALF);
      if (left <= 0.5 || right <= 0.5) continue;
      const goLeft = s.x0 < 24 ? false : s.x1 > WORLD_W - 24 ? true : left < right;
      this.x += goLeft ? -Math.min(4, left) : Math.min(4, right);
      break;
    }
  }

  /* ---------- presentation ---------- */

  animate(input) {
    const cycle = (names, fps) => names[Math.floor(this.anim * fps) % names.length];
    const def = ATTACKS[this.attack];
    if (def) {
      const i = Math.floor(this.attackT / STEP);
      this.frame = def.frames[Math.min(i, def.frames.length - 1)][0];
      return;
    }
    // Sink into the crouch and rise out of it instead of snapping.
    this.duck = this.state === "crouch" ? Math.min(DUCK.length, this.duck + 0.5) : this.state === "idle" ? Math.max(0, this.duck - 0.5) : 0;
    switch (this.state) {
      case "walk": {
        const back = input && Math.sign(this.vx) !== this.dir;
        this.stride = (this.stride + ((back ? -1 : 1) * Math.abs(this.vx) * DT) / STRIDE + 1) % 1;
        this.frame = WALK[Math.floor(this.stride * WALK.length) % WALK.length];
        break;
      }
      case "jump": this.frame = AIR[Math.floor(clamp((this.vy + JUMP) / (JUMP * 2.1), 0, 0.999) * AIR.length)]; break;
      case "crouch": this.frame = this.duck < DUCK.length ? DUCK[Math.floor(this.duck)][0] : cycle(CROUCH, 5); break;
      case "dash": this.frame = "dash"; break;
      case "hurt": this.frame = "hurt"; break;
      case "win": this.frame = CHEER[Math.floor(this.anim * 24) % CHEER.length][0]; break;
      default:
        if (this.landT > 0) this.frame = DUCK[this.landT > 0.045 ? 2 : 1][0];
        else this.frame = this.duck > 0 ? DUCK[Math.min(DUCK.length - 1, Math.floor(this.duck))][0] : cycle(IDLE, 9);
    }
  }

  record() {
    this.history.unshift({ x: this.x, y: this.y, dir: this.dir, frame: this.frame, cue: this.cloneCue });
    this.cloneCue = null;
    if (this.history.length > 40) this.history.pop();
  }

  draw(ctx) {
    if (this.hidden) return;
    if (this.invuln > 0 && this.state !== "dash" && !this.script && Math.floor(this.anim * 22) % 2) return;
    const y = this.y - (this.state === "win" ? Math.abs(Math.sin(this.anim * 6)) * 7 : 0);
    if (this.buffs.shadowClones) {
      for (const lag of [11, 22]) {
        const h = this.history[lag];
        if (!h) continue;
        ctx.globalAlpha = 0.62;
        drawFighterFrame(ctx, silhouette(`fighters/${this.id}`, lag === 11 ? "#7a4ae0" : "#4a2a9c"), h.frame, h.x, h.y, h.dir);
        ctx.globalAlpha = 1;
      }
    }
    drawFighterFrame(ctx, this.flashT > 0 ? this.white : this.sheet, this.frame, this.x, y, this.dir, this.rotation * this.dir);
    const glow = this.buffs.breaker ? "#ff3a2c" : this.buffs.rampage ? "#c45cff" : null;
    if (glow && this.world.tick % 6 < 3) {
      ctx.globalAlpha = 0.28;
      drawFighterFrame(ctx, silhouette(`fighters/${this.id}`, glow), this.frame, this.x, y, this.dir, this.rotation * this.dir);
      ctx.globalAlpha = 1;
    }
  }

  /** Buff particles, spawned from the world step so they respect hit-stop. */
  aura() {
    const { fx } = this.world;
    const at = () => [this.x + rand(-11, 11), this.y - rand(2, 42)];
    if (this.buffs.breaker && chance(0.6)) fx.fire(...at(), 1, 2);
    if (this.buffs.accelerate) {
      if (chance(0.5)) fx.spark(...at(), 1, { color: ["#ffe14a", "#fff6c0"], speed: 60 });
      if (Math.abs(this.vx) > 30 && this.world.tick % 3 === 0) fx.ghost(this.sheet, this.frame, this.x, this.y, this.dir, { alpha: 0.4 });
    }
    if (this.buffs.rampage && chance(0.5)) fx.puff(...at(), { r: 2, color: ["#c45cff", "#7ad85a"], vy: -34, life: 0.35, grow: -3 });
    if (this.buffs.overcharge && chance(0.3)) {
      const [x, y] = at();
      fx.bolt(x, y, x + rand(-14, 14), y + rand(-12, 12), { width: 1, jitter: 4, life: 0.09 });
    }
    if (this.buffs.ignite && chance(0.7)) fx.fire(this.x + rand(-9, 9), this.y - rand(0, 44), 1, 2);
    if (this.rage >= 100 && this.world.tick % 9 === 0) fx.spark(this.x + pick([-9, 9]), this.y - rand(4, 40), 1, { color: ["#ffd83a", "#f4641a"], speed: 40, angle: -Math.PI / 2, spread: 0.6, life: 0.5 });
  }
}
