import { audio } from "./engine/audio";
import { drawFighterFrame, hasImg, img } from "./engine/assets";
import { Ambient, Fx } from "./engine/fx";
import { chance, clamp, DT, overlaps, rand } from "./engine/util";
import { WORLD_W } from "./engine/view";
import { Fighter } from "./fighter";
import { MATERIALS } from "./targets/base";
import { Projectile } from "./projectiles";
import { createDirector } from "./director";
import { SKILLS } from "./data/skills";
import { UPGRADES } from "./data/upgrades";

const COMBO_WINDOW = 2.1;
const PRAISE = [[10, "NICE!"], [20, "GREAT!"], [35, "BRUTAL!"], [50, "SAVAGE!"], [75, "UNSTOPPABLE!"], [100, "WRECKING BALL!!"]];
const DEBRIS = { wood: ["#8a5a34", "#6d4327", "#b27a48"], metal: ["#8a98a8", "#c9d6e0", "#4b586b"], glass: ["#eaffff", "#8fc4d4"], stone: ["#8a8494", "#b4aebc"], rubber: ["#23202c", "#3a3644", "#5a5664"], magic: ["#c45cff", "#f3c8ff"] };

/** One run of one stage: simulation state, combat rules and drawing. No DOM, no React. */
export class World {
  /** feel(kind) lets the player's phone vibrate: "medium", "heavy" or "success". */
  constructor({ view, stage, fighterId, loadout, upgrades = {}, onEnd, feel = () => {} }) {
    this.view = view;
    this.stage = stage;
    this.onEnd = onEnd;
    this.feel = feel;
    this.tick = 0;
    this.phase = "intro";
    this.phaseT = 0;
    this.targets = [];
    this.solids = [];
    this.hazards = [];
    this.projectiles = [];
    this.pickups = [];
    this.overlays = [];
    this.timers = [];
    this.decals = [];
    this.stats = { hits: 0, broken: 0, maxCombo: 0, hurts: 0, returns: 0, skills: 0, supers: 0, coins: 0, waves: 0 };
    this.score = 0;
    this.shownScore = 0;
    this.combo = 0;
    this.comboT = 0;
    this.hitstop = 0;
    this.slow = 1;
    this.slowAcc = 0;
    this.darkness = 0;
    this.shade = 0;
    this.banner = null;
    this.cine = null;
    this.timeLeft = stage.time + (upgrades.clock || 0) * UPGRADES.clock.per;
    this.elapsed = 0;

    this.fx = new Fx();
    this.fx.ghostRenderer = (ctx, g) => drawFighterFrame(ctx, g.sheet, g.frame, g.x, g.y, g.dir, g.rotation);
    this.fighter = new Fighter(this, fighterId, { loadout, upgrades });
    this.fighter.x = -20;
    this.setBackdrop(stage.bg || "alley", stage.ambient);
    this.director = createDirector(this, stage);
    audio.hurry = false;
  }

  setBackdrop(bg, ambient) {
    this.bg = bg;
    this.far = hasImg(`backgrounds/${bg}_far`) ? img(`backgrounds/${bg}_far`) : null;
    this.nearLayer = img(`backgrounds/${bg}_near`);
    this.ambient = new Ambient(ambient);
  }

  /* ---------- world API used by targets, skills and stage scripts ---------- */

  addTarget(target) {
    this.targets.push(target);
    return target;
  }

  addHazard(hazard) {
    this.hazards.push(hazard);
  }

  projectile(options) {
    this.projectiles.push(new Projectile(this, options));
  }

  /** Custom draw callback that lives until `.done` is set. */
  overlay(draw) {
    const o = { draw, t: 0, done: false };
    this.overlays.push(o);
    return o;
  }

  after(seconds, fn) {
    this.timers.push({ t: seconds, fn });
  }

  announce(text, color = "#ffd83a") {
    this.banner = { text, color, t: 0, life: 1.5 };
  }

  crater(x) {
    this.decals.push({ x, seed: Math.random() * 100 });
    if (this.decals.length > 5) this.decals.shift();
  }

  get multiplier() {
    return 1 + Math.min(this.combo, 50) * 0.04;
  }

  addScore(points) {
    if (this.phase === "play" || this.phase === "clear") this.score += Math.round(points * this.multiplier);
  }

  /** Resolve one attack against everything it touches. Returns how many targets were hit. */
  strike(h) {
    if (this.phase === "intro") return 0;
    const found = [];
    for (const t of this.targets) {
      if (t.dead || h.once?.has(t)) continue;
      let best = null;
      for (const b of t.boxes(h)) {
        if (!overlaps(b, h)) continue;
        const px = clamp(h.x, Math.max(b.x0, h.x0), Math.min(b.x1, h.x1));
        const py = clamp(h.y, Math.max(b.y0, h.y0), Math.min(b.y1, h.y1));
        const d = Math.hypot(px - h.x, py - h.y);
        // Area skills damage every part of a vehicle, at reduced strength each.
        if (b.part && h.kind === "skill" && !h.light && t.partInfo?.()?.length > 1) found.push({ t, b, px, py, d, k: 0.55 });
        else if (!best || d < best.d) best = { t, b, px, py, d, k: 1 };
      }
      if (best) found.push(best);
    }
    if (!found.length) return 0;
    found.sort((a, b) => a.d - b.d);
    let hits = 0;
    const seen = new Set();
    for (const { t, b, px, py, k } of found) {
      if (!seen.has(t) && seen.size >= (h.maxTargets || 3)) break;
      if (t.dead) continue;
      seen.add(t);
      h.once?.add(t);
      const crit = chance((this.fighter.id === "kira" ? 0.2 : 0) + (h.crit || 0)) && h.kind !== "arc" && h.kind !== "blast";
      const dmg = h.dmg * k * rand(0.94, 1.06) * (crit ? 2 : 1);
      const point = { x: px + (h.dir || 0) * 3, y: py };
      const result = t.takeHit({ ...h, dmg, point }, b);
      if (!result) continue;
      hits += 1;
      if (result.blocked) this.onBlocked(point);
      else this.onHit(t, h, result, point, crit);
    }
    return hits;
  }

  onBlocked(p) {
    this.hitstop = Math.max(this.hitstop, 2);
    this.comboT = COMBO_WINDOW;
    this.fx.spark(p.x, p.y, 5, { color: ["#ffffff", "#b4c4d2"] });
    if (!this.blockT || this.tick - this.blockT > 26) {
      this.blockT = this.tick;
      this.fx.text("BLOCKED", p.x, p.y - 12, { color: "#b4c4d2", font: "small" });
    }
    audio.sfx("shield");
  }

  onHit(t, h, { dealt, colors }, p, crit) {
    const { fx, fighter } = this;
    const heavy = h.heavy || crit;
    const mat = MATERIALS[t.material] || MATERIALS.wood;
    this.stats.hits += 1;
    this.combo += 1;
    this.comboT = COMBO_WINDOW;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo);
    this.addScore(dealt * 5);
    fighter.gainRage(h.light ? 0.55 : heavy ? 3.4 : 2);

    this.hitstop = Math.max(this.hitstop, h.stop ?? (heavy ? 6 : 3));
    fx.burst(p.x, p.y, crit ? 1.9 : heavy ? 1.35 : 0.8, crit ? "#ff5a6e" : "#ffd83a");
    if (heavy) {
      fx.ring(p.x, p.y, { r: 22, life: 0.2 });
      this.feel("medium");
    }
    if (mat.spark) fx.spark(p.x, p.y, heavy ? 9 : 5, { color: mat.spark, dir: h.dir ? -h.dir : 0 });
    if (colors?.length) for (const c of colors.slice(0, heavy ? 20 : 11)) fx.pixel(p.x + rand(-5, 5), p.y + rand(-5, 5), c, { dir: (h.dir || 0) * 0.5, speed: heavy ? 150 : 100, up: heavy ? 110 : 70 });
    const n = Math.max(1, Math.round(dealt));
    if (n > 1 || !h.light) {
      fx.text(crit ? `${n}!` : n, p.x + rand(-9, 9), p.y - 12, {
        color: crit ? ["#ffffff", "#ff8a9a", "#ff3a5a"] : heavy ? ["#fff6c0", "#ffd83a", "#ff9a3a"] : "#ffffff",
        font: heavy ? "big" : "small", life: heavy ? 0.75 : 0.5,
      });
    }
    audio.sfx(mat.hit, { gain: h.light ? 0.6 : 1 });
    if (!h.light) audio.sfx(`${h.blow || "punch"}${heavy ? "Big" : ""}`);
    audio.sfx("combo", { n: this.combo });

    const praise = PRAISE.find(([at]) => at === this.combo);
    if (praise) {
      this.praise = { text: praise[1], t: 0 };
      audio.sfx("praise");
    }

    if (t.dead) return;
    if (h.element === "fire" || fighter.id === "ember") {
      const ignite = fighter.buffs.ignite;
      t.ignite(ignite ? (t.burnDps || 0) + 7 : 5 * fighter.techPower, ignite ? 5 : 2.4);
      if (ignite && chance(0.4)) for (const other of this.near(t, 70)) other.ignite(12, 3);
    }
    if (fighter.buffs.overcharge && h.kind !== "arc") this.arc(t, p, dealt * 0.45);
    if (fighter.buffs.rampage && h.kind === "melee") for (const o of this.near(t, 60).slice(0, 2)) this.strike({ ...o.rect(), x: o.x, y: o.y - o.h / 2, dir: h.dir, dmg: h.dmg * 0.35, kind: "arc", light: true, stop: 0, maxTargets: 1 });
  }

  near(t, r) {
    const c = t.center();
    return this.targets.filter((o) => {
      if (o === t || o.dead || o.ignoreAim) return false;
      const q = o.center();
      return Math.hypot(q.x - c.x, q.y - c.y) < r;
    });
  }

  arc(from, p, dmg) {
    const next = this.near(from, 130)[0];
    const c = next ? next.center() : { x: p.x + rand(-30, 30), y: p.y - rand(20, 50) };
    this.fx.bolt(p.x, p.y, c.x, c.y, { width: 2 });
    audio.sfx("zap");
    const to = next || from;
    this.strike({ x0: c.x - 6, x1: c.x + 6, y0: c.y - 6, y1: c.y + 6, x: c.x, y: c.y, dir: 0, dmg, kind: "arc", light: true, stop: 0, maxTargets: 1, once: new Set(this.targets.filter((o) => o !== to)) });
  }

  /** Fire damage over time: scores, but never builds combo or stops time. */
  burnDamage(t, dmg) {
    const p = t.center();
    const result = t.takeHit({ dmg, dir: 0, kind: "arc", light: true, element: "fire", point: { x: p.x + rand(-t.w / 3, t.w / 3), y: p.y + rand(-t.h / 4, t.h / 4) } }, null);
    if (result?.dealt) this.addScore(result.dealt * 5);
  }

  partBroken(label, x, y, points) {
    this.addScore(points);
    this.hitstop = Math.max(this.hitstop, 11);
    this.feel("heavy");
    this.fx.text(`${label} DOWN!`, x, y - 22, { color: ["#fff6c0", "#ffd83a", "#f4641a"], life: 1.3, vy: -26 });
    this.fighter.gainRage(10);
  }

  collapseBonus(n, x, y) {
    const points = n * 45;
    this.addScore(points);
    this.combo += Math.floor(n / 3);
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo);
    this.comboT = COMBO_WINDOW;
    this.fx.text(`COLLAPSE x${n}`, x, y - 40, { color: ["#ffffff", "#bfe6ff", "#5ab8f0"], life: 1.3, vy: -26 });
    this.fighter.gainRage(n * 0.5);
  }

  breakTarget(t, hit) {
    if (t.dead) return;
    t.dead = true;
    t.hp = 0;
    this.stats.broken += 1;
    this.addScore(t.score);
    this.combo += 1;
    this.comboT = COMBO_WINDOW;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo);
    this.hitstop = Math.max(this.hitstop, t.maxHp > 150 ? 13 : 5);
    this.feel(t.maxHp > 150 ? "heavy" : "medium");
    this.fighter.gainRage(clamp(t.maxHp / 22, 1.5, 12));
    t.smashFx();
    t.onBreak(hit);
    const c = t.center();
    this.lastBreak = c;
    this.fx.text(`+${Math.round(t.score * this.multiplier)}`, c.x, c.y - 24, { color: "#8af0a8", font: t.score >= 600 ? "big" : "small", life: 0.95 });
    this.fx.debris(c.x, c.y, DEBRIS[t.material] || DEBRIS.wood, 6, { speed: 130, up: 100 });
    const coins = Math.floor(t.coins) + (chance(t.coins % 1) ? 1 : 0);
    if (coins) this.dropCoins(c.x, c.y, coins);
    if (t.required && !this.stage.endless && this.phase === "play") {
      if (chance(0.05)) this.pickup("clock", c.x, c.y);
      else if (chance(0.05)) this.pickup("rage", c.x, c.y);
    }
    this.director.onBreak(t);
  }

  addTime(seconds, x, y) {
    this.timeLeft = Math.min(99, this.timeLeft + seconds);
    this.timePulse = 0.4;
    this.fx.text(`+${seconds.toFixed(seconds % 1 ? 1 : 0)}s`, x, y, { color: "#7ae0ff", life: 1, vy: -30 });
  }

  blast(x, y, r, dmg) {
    this.fx.explosion(x, y, r / 62);
    audio.sfx("explode");
    this.strike({ x0: x - r, x1: x + r, y0: y - r, y1: y + r, x, y, dir: 0, dmg, heavy: true, kind: "blast", maxTargets: 12, stop: 5, element: "none" });
    this.hazardArea(x, y + r * 0.3, r * 0.55, r * 0.9, 0.6);
  }

  dropCoins(x, y, n) {
    for (let i = 0; i < n; i += 1) this.pickup("coin", x, y);
  }

  pickup(kind, x, y) {
    if (this.pickups.length > 70) return;
    this.pickups.push({ kind, x, y, vx: rand(-90, 90), vy: rand(-230, -110), age: 0, a: rand(4), life: 9 });
  }

  touchesFighter(rect, pad = 0) {
    return overlaps({ x0: rect.x0 + pad, x1: rect.x1 - pad, y0: rect.y0 + pad, y1: rect.y1 }, this.fighter.body());
  }

  hazardArea(x, y, half, height, stun, dir = 0) {
    if (!this.touchesFighter({ x0: x - half, x1: x + half, y0: y - height, y1: y + 2 })) return false;
    return this.hurtFighter(dir || Math.sign(this.fighter.x - x) || 1, stun);
  }

  hurtFighter(dir, stun) {
    if (this.phase !== "play" || !this.fighter.hurt(dir, stun)) return false;
    this.stats.hurts += 1;
    this.combo = 0;
    this.hitstop = Math.max(this.hitstop, 6);
    this.feel("heavy");
    if (this.timeLeft > 4) {
      this.timeLeft -= 2;
      this.fx.text("-2s", this.fighter.x, this.fighter.y - 58, { color: "#ff5a6e", life: 0.9 });
    }
    return true;
  }

  superIntro(fighter) {
    this.cine = { t: 0, name: SKILLS[fighter.def.superId].name, fighter };
    this.view.punchZoom(1.12, fighter.x, fighter.y - 24);
    audio.sfx("super");
  }

  /** Slow-motion beat on the last hit of a stage. */
  finalBlow() {
    this.slow = 0.28;
    const c = this.lastBreak || { x: this.fighter.x, y: this.fighter.y - 24 };
    this.view.punchZoom(1.4, c.x, c.y);
    this.fx.flash("#ffffff", 0.7);
    this.after(0.35, () => {
      this.slow = 1;
    });
  }

  finish(cleared) {
    if (this.phase !== "play") return;
    this.phase = cleared ? "clear" : "timeup";
    this.phaseT = 0;
    audio.hurry = false;
    if (cleared) {
      this.finalBlow();
      this.after(0.4, () => {
        audio.stopMusic();
        audio.sfx("clear");
      });
      this.targets.filter((t) => !t.dead && !t.required).forEach((t) => this.after(rand(0.2, 0.8), () => this.breakTarget(t, { dir: 0 })));
    } else {
      audio.stopMusic();
      audio.sfx("timeup");
    }
  }

  /* ---------- simulation ---------- */

  /** The next step only holds the picture: the stop after a hit, or a skipped step in slow motion. */
  get frozen() {
    return !this.cine && (this.hitstop > 0 || this.slowAcc + this.slow < 1);
  }

  step(input) {
    if (this.cine) {
      this.cine.t += DT;
      if (this.cine.t > 0.78) this.cine = null;
      return;
    }
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      this.view.follow(this.fighter.x, this.focusX());
      return;
    }
    this.slowAcc += this.slow;
    if (this.slowAcc < 1) {
      this.view.follow(this.fighter.x, this.focusX());
      return;
    }
    this.slowAcc -= 1;
    this.tick += 1;
    this.phaseT += DT;

    this.updatePhase();
    this.solids = this.targets.flatMap((t) => t.solids());
    this.fighter.update(input);
    this.fighter.aura();
    if (this.fighter.buffs.shadowClones) this.updateClones();
    for (const t of this.targets) t.update();
    for (const p of this.projectiles) p.update();
    for (const h of this.hazards) h.update();
    for (const o of this.overlays) o.t += DT;
    this.updatePickups();
    for (const timer of this.timers) {
      timer.t -= DT;
      if (timer.t <= 0) timer.fn();
    }
    this.targets = this.targets.filter((t) => !t.gone);
    this.projectiles = this.projectiles.filter((p) => !p.done);
    this.hazards = this.hazards.filter((h) => !h.done);
    this.overlays = this.overlays.filter((o) => !o.done);
    this.timers = this.timers.filter((t) => t.t > 0);
    if (this.phase === "play") this.director.update();

    this.fx.update();
    this.ambient.update();
    this.comboT = Math.max(0, this.comboT - DT);
    if (this.comboT <= 0) this.combo = 0;
    this.shade += (this.darkness - this.shade) * 0.16;
    this.shownScore += (this.score - this.shownScore) * 0.22;
    if (this.score - this.shownScore < 1) this.shownScore = this.score;
    this.timePulse = Math.max(0, (this.timePulse || 0) - DT);
    if (this.banner && (this.banner.t += DT) > this.banner.life) this.banner = null;
    if (this.praise && (this.praise.t += DT) > 1.1) this.praise = null;
    this.view.follow(this.fighter.x, this.focusX());
  }

  focusX() {
    const alive = this.targets.filter((t) => !t.dead && t.required);
    return alive.length ? alive.reduce((s, t) => s + clamp(t.x, 0, WORLD_W), 0) / alive.length : this.fighter.x;
  }

  updatePhase() {
    const { fighter } = this;
    if (this.phase === "intro") {
      this.walkingIn = this.phaseT < 0.95;
      if (this.walkingIn) fighter.x = -20 + (this.phaseT / 0.95) * 90;
      if (!this.saidReady && this.phaseT > 1) {
        this.saidReady = true;
        audio.sfx("ready");
      }
      if (this.phaseT > 1.9) {
        this.phase = "play";
        this.phaseT = 0;
        audio.sfx("go");
        this.director.start();
      }
    } else if (this.phase === "play") {
      const before = Math.ceil(this.timeLeft);
      this.timeLeft = Math.max(0, this.timeLeft - DT);
      this.elapsed += DT;
      const now = Math.ceil(this.timeLeft);
      if (now !== before && now <= 10 && now > 0) audio.sfx("tick");
      audio.hurry = now <= 10 || (audio.hurry && this.stage.boss);
      // Never cut off a super or the boss's death animation with a time-up.
      if (this.timeLeft <= 0 && !fighter.isSuper && !this.targets.some((t) => t.dying)) this.finish(false);
    } else {
      if (this.phase === "clear" && this.phaseT > 0.7 && !fighter.script && fighter.grounded) fighter.state = "win";
      if (this.phase === "timeup" && !fighter.script) {
        fighter.state = "hurt";
        fighter.stun = 1;
      }
      if (this.phaseT > (this.phase === "clear" ? 2.9 : 2.3) && !this.reported) {
        this.reported = true;
        this.onEnd?.(this.results());
      }
    }
  }

  updateClones() {
    const { fighter } = this;
    for (const lag of [11, 22]) {
      const h = fighter.history[lag];
      if (!h?.cue) continue;
      const { def, dir } = h.cue;
      const [near, far, top, bottom] = def.box;
      this.after(0.07, () => this.strike({
        x0: dir > 0 ? h.x + near : h.x - far, x1: dir > 0 ? h.x + far : h.x - near, y0: h.y + top, y1: h.y + bottom,
        x: h.x + dir * def.tip[0], y: h.y + def.tip[1], dir, dmg: def.dmg * fighter.power * 0.5, kind: "shot", light: true, stop: 1, maxTargets: 3,
      }));
    }
  }

  updatePickups() {
    const { fighter } = this;
    for (const p of this.pickups) {
      p.age += DT;
      p.life -= DT;
      if (p.age > 0.5) {
        const dx = fighter.x - p.x;
        const dy = fighter.y - 22 - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const pull = Math.min(420, 60 + p.age * 260);
        p.vx += ((dx / d) * pull - p.vx) * 0.16;
        p.vy += ((dy / d) * pull - p.vy) * 0.16;
        if (d < 15) this.collect(p);
      } else {
        p.vy += 620 * DT;
        if (p.y > -6 && p.vy > 0) p.vy *= -0.5;
      }
      p.x += p.vx * DT;
      p.y = Math.min(-5, p.y + p.vy * DT);
    }
    this.pickups = this.pickups.filter((p) => p.life > 0);
  }

  collect(p) {
    p.life = 0;
    if (p.kind === "coin") {
      this.stats.coins += 1;
      this.addScore(20);
      audio.sfx("coin");
      this.fx.spark(p.x, p.y, 3, { speed: 70 });
    } else if (p.kind === "clock") {
      this.addTime(5, p.x, p.y - 20);
      audio.sfx("clock");
    } else {
      this.fighter.gainRage(35);
      this.fx.text("RAGE UP", p.x, p.y - 20, { color: "#ff9a3a" });
      audio.sfx("buff");
    }
  }

  results() {
    const cleared = this.phase === "clear";
    const endless = Boolean(this.stage.endless);
    const lines = [{ label: "Smash score", value: this.score }];
    if (cleared) lines.push({ label: "Time bonus", value: Math.ceil(this.timeLeft) * 150 });
    lines.push({ label: `Best combo (${this.stats.maxCombo})`, value: this.stats.maxCombo * 25 });
    if (cleared && this.stats.hurts === 0) lines.push({ label: "Untouched", value: 2000 });
    if (endless) lines.push({ label: `Rounds (${this.stats.waves})`, value: this.stats.waves * 500 });
    return { stageId: this.stage.id, cleared, endless, lines, total: lines.reduce((s, l) => s + l.value, 0), stats: { ...this.stats }, coins: this.stats.coins, timeLeft: this.timeLeft, elapsed: this.elapsed };
  }

  /* ---------- drawing ---------- */

  draw() {
    const { view, fx, fighter } = this;
    const ctx = view.begin();
    view.backdrop(ctx, this.far, this.nearLayer);
    view.enterWorld(ctx);
    this.ambient.drawBack(ctx);
    for (const d of this.decals) this.drawCrater(ctx, d);
    this.drawShadows(ctx);
    for (const t of this.targets) t.draw(ctx);
    for (const h of this.hazards) h.draw(ctx);
    view.wings(ctx);
    if (this.shade > 0.02) {
      ctx.globalAlpha = Math.min(0.86, this.shade);
      ctx.fillStyle = "#07040f";
      ctx.fillRect(-view.w, -300, WORLD_W + view.w * 2, 340);
      ctx.globalAlpha = 1;
    }
    fx.drawBehind(ctx);
    this.drawPickups(ctx);
    fighter.draw(ctx);
    for (const p of this.projectiles) p.draw(ctx);
    for (const o of this.overlays) o.draw(ctx, o.t);
    fx.drawFront(ctx);
    if (this.phase === "play") for (const t of this.targets) t.drawOverlay?.(ctx);
    this.ambient.drawFront(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    fx.drawFlash(ctx, view.w, view.h);
  }

  drawShadows(ctx) {
    ctx.fillStyle = "rgba(6,4,12,0.42)";
    const oval = (x, half) => {
      ctx.fillRect(Math.round(x - half), 0, Math.round(half * 2), 3);
      ctx.fillRect(Math.round(x - half + 3), -1, Math.round(half * 2 - 6), 5);
    };
    for (const t of this.targets) {
      if (t.dead || t.delay > 0 || t.rise < 1) continue;
      if (t.shadow) {
        ctx.drawImage(t.shadow, Math.round(t.x - t.shape.w / 2), -t.shape.ground);
        continue;
      }
      const lift = clamp(1 + t.y / 200, 0.3, 1);
      oval(t.x, (t.w / 2) * lift);
    }
    if (!this.fighter.hidden) {
      const under = this.solids.filter((s) => this.fighter.x > s.x0 && this.fighter.x < s.x1 && s.y0 >= this.fighter.y - 2).sort((a, b) => a.y0 - b.y0)[0];
      if (!under) oval(this.fighter.x, 13 * clamp(1 + this.fighter.y / 160, 0.35, 1));
    }
  }

  drawPickups(ctx) {
    const sheet = img("targets/pickups");
    for (const p of this.pickups) {
      const frame = p.kind === "coin" ? Math.floor(p.age * 12 + p.a) % 4 : p.kind === "clock" ? 4 : 5;
      ctx.drawImage(sheet, frame * 16, 0, 16, 16, Math.round(p.x) - 8, Math.round(p.y) - 8, 16, 16);
    }
  }

  drawCrater(ctx, d) {
    ctx.fillStyle = "rgba(8,5,12,0.7)";
    ctx.fillRect(Math.round(d.x - 30), 0, 60, 5);
    ctx.fillRect(Math.round(d.x - 22), -2, 44, 9);
    for (let i = 0; i < 9; i += 1) {
      const dir = i % 2 ? 1 : -1;
      const len = 26 + ((d.seed * (i + 2)) % 34);
      for (let k = 0; k < len; k += 1) ctx.fillRect(Math.round(d.x + dir * (22 + k)), Math.round(2 + (i - 4) * (k / len) * 2.4 + Math.sin(k * 0.6 + d.seed + i) * 1.2), 2, 1);
    }
  }
}

