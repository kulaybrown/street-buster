import { drawEffect } from "./engine/assets";
import { audio } from "./engine/audio";
import { clamp, easeOut, lerp, pick, rand, TAU } from "./engine/util";
import { WORLD_W } from "./engine/view";
import { pixelLine } from "./engine/fx";

/*
 * Every skill is a generator: it owns the fighter while it runs and `yield n` waits n ticks.
 * w = world, f = fighter. Damage goes through w.strike so combo, score, hit-stop and
 * effects behave exactly like normal attacks.
 */

const front = (f, near, far, top, bottom) => ({
  x0: f.dir > 0 ? f.x + near : f.x - far, x1: f.dir > 0 ? f.x + far : f.x - near, y0: f.y + top, y1: f.y + bottom,
});
const around = (x, y, rx, up, down = 6) => ({ x0: x - rx, x1: x + rx, y0: y - up, y1: y + down });
const ROCK = ["#b0a290", "#8a7c70", "#665a56", "#463c40"];
const BOULDER_G = 620;
const everything = { x0: -20, x1: WORLD_W + 20, y0: -260, y1: 20 };

function hit(w, f, area, dmg, extra = {}) {
  return w.strike({
    ...area, x: extra.x ?? (f.dir > 0 ? area.x0 : area.x1), y: extra.y ?? (area.y0 + area.y1) / 2, dir: f.dir,
    dmg: dmg * f.techPower, kind: "skill", maxTargets: 99, stop: 2, ...extra,
  });
}

/** Where should an aimed skill go? The nearest living target, preferring what's in front. */
function aim(w, f, ahead = true) {
  let best = null;
  let bestD = Infinity;
  for (const t of w.targets) {
    if (t.dead || t.ignoreAim) continue;
    const c = t.center();
    const behind = ahead && Math.sign(c.x - f.x) !== f.dir ? 150 : 0;
    const d = Math.abs(c.x - f.x) + behind + (t.required ? 0 : 60);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best || { x: clamp(f.x + f.dir * 90, 20, WORLD_W - 20), y: -20 };
}

const settle = function* settle(f) {
  f.float = false;
  f.vx = 0;
  while (!f.grounded) yield 1;
};

export const SKILL_SCRIPTS = {
  /* ================= BUSTER ================= */

  * impactBurst(w, f) {
    f.vx = 0;
    f.frame = "cast0";
    audio.sfx("skill");
    for (let i = 0; i < 12; i += 1) {
      const a = rand(TAU);
      w.fx.spark(f.x + Math.cos(a) * 24, f.y - 28 + Math.sin(a) * 18, 1, { angle: a + Math.PI, spread: 0.2, speed: 140, life: 0.16 });
      yield 1;
    }
    f.frame = "cast1";
    const x = f.x + f.dir * 30;
    const y = f.y - 28;
    w.fx.burst(x, y, 2.6, "#ff5a3a");
    for (let i = 0; i < 4; i += 1) w.fx.ring(x + f.dir * i * 20, y, { r: 18 + i * 9, flat: 1.25, color: i % 2 ? "#ffd83a" : "#ffffff", life: 0.24 + i * 0.05 });
    w.fx.puff(f.x, f.y - 2, { n: 9, r: 5, vx: -f.dir * 60, spread: 12 });
    audio.sfx("explode");
    hit(w, f, front(f, 0, 118, -78, 6), 62, { heavy: true, x, y, stop: 7 });
    yield 22;
  },

  * meteorPunch(w, f) {
    const c = aim(w, f);
    f.frame = "rise0";
    f.float = true;
    f.vx = 0;
    f.vy = 0;
    audio.sfx("skill");
    yield 7;
    f.frame = "rise1";
    w.fx.ring(f.x, f.y, { r: 30, flat: 0.3, color: "#ffd83a" });
    w.fx.puff(f.x, f.y, { n: 12, r: 6, spread: 12 });
    while (f.y > -250) {
      f.y -= 13;
      w.fx.fire(f.x, f.y + 4, 2, 4);
      yield 1;
    }
    f.x = clamp(c.x, 30, WORLD_W - 30);
    f.rotation = Math.PI;
    audio.sfx("missile");
    yield 9;
    const once = new Set();
    const floor = () => Math.min(0, ...w.solids.filter((s) => f.x > s.x0 - 6 && f.x < s.x1 + 6).map((s) => s.y0));
    const goal = floor();
    while (f.y < goal) {
      f.y = Math.min(goal, f.y + 17);
      w.fx.puff(f.x, f.y - 40, { n: 4, r: 7, color: ["#fff0a0", "#ffb02e", "#f4641a", "#d8391a"], vy: -90, spread: 7, life: 0.3, grow: -6 });
      yield 1;
    }
    f.rotation = 0;
    f.frame = "crouch0";
    w.fx.explosion(f.x, f.y - 6, 1.4);
    w.fx.flash("#fff0c0", 0.55);
    audio.sfx("explode");
    hit(w, f, around(f.x, f.y, 72, 74, 76), 92, { heavy: true, down: true, x: f.x, y: f.y, once, stop: 10, element: "fire" });
    f.vy = -190;
    f.launched = true;
    yield* settle(f);
    yield 6;
  },

  * breaker(w, f) {
    yield* powerUp(w, f, "breaker", 6, ["#ff3a2c", "#ffb02e"], "BREAKER!");
  },

  * accelerate(w, f) {
    yield* powerUp(w, f, "accelerate", 7, ["#ffe14a", "#ffffff"], "ACCELERATE!");
  },

  * thousandFists(w, f) {
    const c = aim(w, f);
    f.dir = Math.sign(c.x - f.x) || f.dir;
    f.float = true;
    f.vy = 0;
    f.vx = 0;
    // Slide into range first.
    for (let i = 0; i < 14 && Math.abs(c.x - f.x) > 46; i += 1) {
      f.frame = "dash";
      f.x += f.dir * 9;
      w.fx.ghost(f.sheet, "dash", f.x, f.y, f.dir);
      yield 1;
    }
    for (let i = 0; i < 26; i += 1) {
      f.frame = i % 2 ? "punch1" : pick(["cast1", "punch2", "kick2"]);
      const y = f.y - rand(12, 52);
      const x = f.x + f.dir * rand(26, 44);
      w.fx.slash(x - f.dir * 10, y, 34, 0, { color: "#fff6c0", life: 0.08, width: 3 });
      hit(w, f, front(f, -6, 60, -66, 6), 9, { x, y, stop: 0, light: true });
      yield 3;
    }
    f.frame = "cast0";
    yield 14;
    f.frame = "cast1";
    w.fx.flash("#ffffff", 0.85);
    w.view.punchZoom(1.25, f.x + f.dir * 40, f.y - 30);
    audio.sfx("explode");
    for (let i = 0; i < 5; i += 1) w.fx.ring(f.x + f.dir * (30 + i * 24), f.y - 28, { r: 26 + i * 14, color: i % 2 ? "#ffb02e" : "#ffffff", life: 0.36 });
    hit(w, f, front(f, -10, 170, -110, 8), 120, { heavy: true, x: f.x + f.dir * 32, y: f.y - 28, stop: 14 });
    yield 26;
  },

  /* ================= JADE ================= */

  * quakeStomp(w, f) {
    f.vx = 0;
    f.frame = "jump0";
    f.vy = -190;
    f.grounded = false;
    f.launched = true;
    yield 2;
    while (!f.grounded) yield 1;
    f.frame = "crouch0";
    audio.sfx("explode");
    w.fx.ring(f.x, f.y, { r: 60, flat: 0.25, color: "#d8ffb0", life: 0.35 });
    const once = new Set();
    const y = f.y;
    hit(w, f, around(f.x, y, 30, 50), 40, { heavy: true, low: true, down: true, x: f.x, y: y - 4, once, stop: 6 });
    for (let i = 1; i <= 9; i += 1) {
      for (const s of [-1, 1]) {
        const x = f.x + s * (18 + i * 15);
        w.fx.debris(x, y - 2, ["#8a6a4a", "#5c4632", "#b89468"], 5, { up: 190, speed: 40 });
        w.fx.puff(x, y - 2, { n: 1, r: 5 });
        hit(w, f, around(x, y, 12, 58), 40, { heavy: true, low: true, x, y: y - 8, once, stop: 2 });
      }
      yield 2;
    }
    yield 4;
  },

  * titanClap(w, f) {
    f.vx = 0;
    f.frame = "win";
    audio.sfx("swingBig");
    yield 11;
    f.frame = "cast1";
    audio.sfx("explode");
    w.fx.flash("#d8ffb0", 0.35);
    const x = f.x + f.dir * 26;
    const y = f.y - 28;
    w.fx.burst(x, y, 2.6, "#7ad85a");
    for (let i = 0; i < 6; i += 1) w.fx.ring(x + f.dir * i * 24, y, { r: 20 + i * 11, color: i % 2 ? "#7ad85a" : "#ffffff", life: 0.22 + i * 0.05, flat: 1.3 });
    hit(w, f, front(f, -4, 190, -120, 8), 64, { heavy: true, x, y, stop: 8, push: 2.4 });
    yield 24;
  },

  * rampage(w, f) {
    yield* powerUp(w, f, "rampage", 7, ["#c45cff", "#7ad85a"], "RAMPAGE!");
  },

  * boulderToss(w, f) {
    f.vx = 0;
    f.dir = Math.sign(aim(w, f).x - f.x) || f.dir;
    f.frame = "crouch0";
    audio.sfx("swingBig");
    yield 6;
    // Up it comes, road and all.
    f.frame = "win";
    audio.sfx("stoneBreak");
    w.fx.debris(f.x + f.dir * 8, f.y - 2, ROCK, 16, { up: 230, speed: 80 });
    w.fx.puff(f.x, f.y - 2, { n: 4, r: 4, spread: 16 });
    const rock = w.overlay((ctx, t) => drawEffect(ctx, "boulder", 0, f.x, f.y - 46 - Math.min(11, t * 90), f.dir));
    yield 14;
    rock.done = true;
    f.frame = "cast1";
    audio.sfx("swingBig");
    const c = aim(w, f);
    const [x, y] = [f.x + f.dir * 16, f.y - 50];
    const t = 0.26 + Math.abs(c.x - x) / 640;
    w.projectile({
      kind: "boulder", x, y, vx: (c.x - x) / t, vy: (c.y - y) / t - (BOULDER_G * t) / 2, gravity: BOULDER_G, dmg: 78 * f.techPower, dir: f.dir, life: 3, r: 11, arm: t * 0.74,
      impact(p) {
        w.fx.burst(p.x, p.y, 2.6, "#d8ccb8");
        w.fx.ring(p.x, p.y, { r: 44, color: "#d8ffb0", life: 0.28 });
        w.fx.debris(p.x, p.y, ROCK, 28, { up: 250, speed: 190 });
        w.fx.puff(p.x, p.y, { n: 12, r: 7, spread: 16 });
        audio.sfx("stoneBreak");
        audio.sfx("explode");
        w.strike({ ...around(p.x, p.y, 46, 46, 46), x: p.x, y: p.y, dir: p.dir, dmg: p.dmg, heavy: true, kind: "shot", maxTargets: 6, stop: 7, push: 2 });
      },
    });
    yield 15;
  },

  * worldbreaker(w, f) {
    f.float = true;
    f.vx = 0;
    f.frame = "rise1";
    const c = aim(w, f);
    const x0 = f.x;
    for (let i = 0; i <= 22; i += 1) {
      f.y = lerp(0, -150, easeOut(i / 22));
      f.x = lerp(x0, clamp(c.x - f.dir * 24, 30, WORLD_W - 30), i / 22);
      w.fx.ghost(f.sheet, f.frame, f.x, f.y, f.dir);
      yield 1;
    }
    f.frame = "win";
    for (let i = 0; i < 20; i += 1) {
      w.fx.puff(f.x + rand(-30, 30), f.y - 20 + rand(-30, 30), { r: 3, color: ["#7ad85a", "#d8ffb0"], life: 0.25, grow: -6 });
      yield 1;
    }
    f.frame = "crouch0";
    while (f.y < 0) {
      f.y = Math.min(0, f.y + 19);
      w.fx.ghost(f.sheet, f.frame, f.x, f.y, f.dir, { life: 0.3 });
      yield 1;
    }
    audio.sfx("explode");
    w.view.punchZoom(1.3, f.x, -20);
    w.fx.flash("#eaffd0", 0.9);
    w.crater(f.x);
    hit(w, f, everything, 130, { heavy: true, down: true, x: f.x, y: -6, stop: 14 });
    for (let k = 1; k <= 3; k += 1) {
      for (let i = 0; i < 16; i += 1) w.fx.debris(rand(10, WORLD_W - 10), -2, ["#8a6a4a", "#5c4632", "#b89468", "#7ad85a"], 2, { up: 280, speed: 50 });
      yield 13;
      audio.sfx("stoneBreak");
      hit(w, f, everything, 38, { heavy: true, low: true, x: f.x, y: -6, stop: 4 });
    }
    yield 14;
  },

  /* ================= VOLT ================= */

  * lightningDash(w, f) {
    f.vx = 0;
    f.frame = "dash";
    f.invuln = 0.6;
    audio.sfx("skill");
    yield 4;
    const from = f.x;
    const to = clamp(f.x + f.dir * 190, 14, WORLD_W - 14);
    const y = f.y - 26;
    f.float = true;
    f.hidden = true;
    audio.sfx("thunder");
    const once = new Set();
    for (let i = 1; i <= 7; i += 1) {
      const px = f.x;
      f.x = lerp(from, to, i / 7);
      f.vy = 0;
      w.fx.bolt(px, y, f.x, y, { width: 3, jitter: 9, life: 0.24, color: "#ffe14a" });
      w.fx.ghost(f.sheet, "dash", f.x, f.y, f.dir, { alpha: 0.7, life: 0.3 });
      hit(w, f, { x0: Math.min(px, f.x) - 6, x1: Math.max(px, f.x) + 6, y0: f.y - 58, y1: f.y + 6 }, 52, { heavy: true, x: f.x, y, once, stop: 3, element: "bolt" });
      yield 1;
    }
    f.hidden = false;
    f.frame = "cast1";
    yield* settle(f);
    yield 5;
  },

  * thunderfall(w, f) {
    f.vx = 0;
    f.frame = "win";
    audio.sfx("buff");
    yield 12;
    for (let i = 0; i < 5; i += 1) {
      const alive = w.targets.filter((t) => !t.dead && !t.ignoreAim);
      const c = alive.length ? pick(alive).center() : { x: f.x + f.dir * rand(30, 140), y: -10 };
      const x = clamp(c.x + rand(-14, 14), 10, WORLD_W - 10);
      strikeBolt(w, f, x, 27);
      yield 8;
    }
    yield 6;
  },

  * overcharge(w, f) {
    yield* powerUp(w, f, "overcharge", 7, ["#8af0ff", "#ffe14a"], "OVERCHARGE!");
  },

  * ballLightning(w, f) {
    f.vx = 0;
    f.frame = "cast0";
    audio.sfx("buff");
    for (let i = 0; i < 12; i += 1) {
      const a = rand(TAU);
      w.fx.spark(f.x + f.dir * 6 + Math.cos(a) * 26, f.y - 24 + Math.sin(a) * 20, 1, { color: ["#eaffff", "#7ae0ff"], angle: a + Math.PI, spread: 0.2, speed: 150, life: 0.16 });
      yield 1;
    }
    f.frame = "cast1";
    audio.sfx("thunder");
    const [x, y] = [f.x + f.dir * 38, f.y - 30];
    w.fx.ring(x, y, { r: 28, color: "#8af0ff", life: 0.24 });
    w.projectile({ kind: "orb", x, y, vx: f.dir * 60, vy: 0, dmg: 6.5 * f.techPower, dir: f.dir, life: 4 });
    yield 13;
  },

  * stormKing(w, f) {
    f.float = true;
    f.vx = 0;
    f.frame = "win";
    const y0 = f.y;
    for (let i = 0; i <= 18; i += 1) {
      f.y = lerp(y0, -78, easeOut(i / 18));
      yield 1;
    }
    for (let i = 0; i < 15; i += 1) {
      f.y = -78 + Math.sin(i) * 2;
      const alive = w.targets.filter((t) => !t.dead && !t.ignoreAim);
      const x = alive.length ? clamp(pick(alive).center().x + rand(-22, 22), 8, WORLD_W - 8) : rand(20, WORLD_W - 20);
      strikeBolt(w, f, x, 19, 1);
      w.fx.bolt(f.x, f.y - 30, x, -170, { width: 1, life: 0.12 });
      if (i % 3 === 0) w.fx.flash("#c8f0ff", 0.35);
      yield 6;
    }
    w.fx.flash("#ffffff", 0.95);
    audio.sfx("thunder");
    audio.sfx("explode");
    for (let x = 20; x < WORLD_W; x += 34) w.fx.bolt(x + rand(-10, 10), -240, x, 0, { width: 4, life: 0.34, jitter: 14 });
    hit(w, f, everything, 105, { heavy: true, x: f.x, y: -30, stop: 12, element: "bolt" });
    yield 14;
    yield* settle(f);
  },

  /* ================= KIRA ================= */

  * shurikenFan(w, f) {
    f.vx = 0;
    f.frame = "punch0";
    yield 5;
    f.frame = "punch1";
    for (let i = -2; i <= 2; i += 1) {
      w.projectile({ kind: "shuriken", x: f.x + f.dir * 20, y: f.y - 27, vx: f.dir * 330, vy: i * 46, dmg: 17 * f.techPower, dir: f.dir, life: 0.8, pierce: 2, r: 5 });
    }
    audio.sfx("slash");
    yield 11;
  },

  * shadowClones(w, f) {
    f.vx = 0;
    f.frame = "cast0";
    audio.sfx("poof");
    w.fx.puff(f.x, f.y - 22, { n: 16, r: 6, color: ["#4a2a9c", "#7a4ae0", "#2a1a4a"], spread: 18 });
    f.buff("shadowClones", 7);
    yield 13;
  },

  * vanishStrike(w, f) {
    const c = aim(w, f);
    f.vx = 0;
    f.invuln = 0.8;
    audio.sfx("poof");
    w.fx.puff(f.x, f.y - 22, { n: 14, r: 6, color: ["#6a7a8c", "#a8b8c4", "#3a4654"], spread: 14 });
    f.hidden = true;
    f.float = true;
    f.vy = 0;
    yield 14;
    const side = Math.sign(c.x - f.x) || f.dir;
    f.x = clamp(c.x + side * 44, 16, WORLD_W - 16);
    f.y = 0;
    f.dir = -side;
    f.hidden = false;
    f.frame = "jumpKick";
    w.fx.slash(c.x, c.y - 4, 130, -0.5 * side, { width: 8, life: 0.26 });
    w.fx.slash(c.x, c.y - 4, 120, 0.6 * side, { width: 5, life: 0.3, color: "#5af0c0" });
    audio.sfx("slash");
    hit(w, f, around(c.x, c.y, 62, 62, 62), 88, { heavy: true, x: c.x, y: c.y, stop: 9, element: "slash", crit: 0.5 });
    yield 16;
  },

  * paperBombs(w, f) {
    const c = aim(w, f);
    f.vx = 0;
    f.dir = Math.sign(c.x - f.x) || f.dir;
    for (let i = 0; i < 3; i += 1) {
      f.frame = i % 2 ? "punch2" : "punch1";
      const [x, y] = [f.x + f.dir * 18, f.y - 27];
      const [dx, dy] = [c.x + (i - 1) * 13 - x, Math.min(-6, c.y + (1 - i) * 9) - y];
      const d = Math.hypot(dx, dy) || 1;
      w.projectile({ kind: "kunai", x, y, vx: (dx / d) * 430, vy: (dy / d) * 430, gravity: 60, dmg: 36 * f.techPower, dir: f.dir, life: 1.3, r: 4, impact: (p) => pinTag(w, p, i) });
      audio.sfx("slash");
      yield 6;
    }
    yield 5;
  },

  * thousandCuts(w, f) {
    f.hidden = true;
    f.float = true;
    f.vx = 0;
    f.vy = 0;
    w.darkness = 1;
    w.fx.puff(f.x, f.y - 22, { n: 12, r: 6, color: ["#2a1a4a", "#4a2a9c"], spread: 14 });
    yield 10;
    for (let i = 0; i < 18; i += 1) {
      const alive = w.targets.filter((t) => !t.dead && !t.ignoreAim);
      const c = alive.length ? pick(alive).center() : { x: rand(60, 420), y: -40 };
      const a = rand(-1.2, 1.2);
      w.fx.slash(c.x + rand(-16, 16), c.y + rand(-16, 16), rand(90, 170), a, { width: 5, life: 0.24, color: pick(["#ffffff", "#ff5a6e", "#c8a8ff"]) });
      w.fx.ghost(f.sheet, pick(["kick2", "jumpKick", "punch1", "dash"]), c.x + rand(-60, 60), Math.min(0, c.y + rand(10, 40)), pick([-1, 1]), { life: 0.16, alpha: 0.9 });
      audio.sfx("slash");
      hit(w, f, around(c.x, c.y, 48, 60, 60), 15, { x: c.x, y: c.y, stop: 1, light: true, element: "slash" });
      yield 5;
    }
    const c = aim(w, f, false);
    f.x = clamp(c.x - 70, 16, WORLD_W - 16);
    f.y = 0;
    f.dir = 1;
    f.hidden = false;
    f.frame = "crouch0";
    yield 24;
    w.darkness = 0;
    w.fx.flash("#ffffff", 1);
    audio.sfx("explode");
    for (let i = 0; i < 9; i += 1) w.fx.slash(c.x + rand(-60, 60), c.y + rand(-40, 30), 200, rand(-1.4, 1.4), { width: 6, life: 0.4 });
    hit(w, f, everything, 105, { heavy: true, x: c.x, y: c.y, stop: 12, element: "slash" });
    yield 18;
  },

  /* ================= EMBER ================= */

  * flameWave(w, f) {
    f.vx = 0;
    f.frame = "cast0";
    yield 8;
    f.frame = "cast1";
    audio.sfx("fire");
    w.projectile({ kind: "flame", x: f.x + f.dir * 22, y: f.y, vx: f.dir * 185, vy: 0, dmg: 26 * f.techPower, dir: f.dir, life: 1.25, pierce: 99, r: 14, element: "fire", rehit: 11 });
    yield 16;
  },

  * risingInferno(w, f) {
    f.float = true;
    f.vx = f.dir * 26;
    f.vy = 0;
    f.frame = "crouch0";
    audio.sfx("fire");
    yield 6;
    f.frame = "rise1";
    for (let i = 0; i < 26; i += 1) {
      f.y -= lerp(5.6, 1, i / 26);
      if (i % 4 === 0) f.dir *= -1;
      for (let k = 0; k < 3; k += 1) {
        const a = i * 0.7 + (k * TAU) / 3;
        w.fx.fire(f.x + Math.cos(a) * 24, f.y - 12 + k * 12, 1, 2);
      }
      if (i % 4 === 0) hit(w, f, around(f.x, f.y, 34, 58, 26), 15, { x: f.x, y: f.y - 24, stop: 1, light: true, element: "fire" });
      yield 1;
    }
    f.dir = Math.sign(aim(w, f, false).x - f.x) || 1;
    hit(w, f, around(f.x, f.y, 42, 66, 40), 30, { heavy: true, x: f.x, y: f.y - 24, stop: 5, element: "fire" });
    w.fx.explosion(f.x, f.y - 30, 0.8);
    audio.sfx("explode");
    f.vy = -60;
    yield* settle(f);
  },

  * ignite(w, f) {
    yield* powerUp(w, f, "ignite", 7, ["#ff5a3a", "#ffd83a"], "IGNITE!");
  },

  * phoenixDive(w, f) {
    const first = aim(w, f);
    f.vx = 0;
    f.vy = 0;
    f.float = true;
    f.invuln = 2.6;
    f.frame = "crouch0";
    audio.sfx("fire");
    for (let i = 0; i < 9; i += 1) {
      w.fx.fire(f.x, f.y - 16, 3, 12);
      yield 1;
    }
    f.hidden = true;
    w.fx.explosion(f.x, f.y - 24, 0.6);
    const bird = w.overlay((ctx, t) => drawEffect(ctx, "phoenix", Math.floor(t * 15), f.x, f.y - 24, f.dir));
    // Climb on the near side of the target, then sweep down through it and up the other side. Twice.
    const [x0, y0] = [f.x, f.y];
    const start = clamp(first.x + (Math.sign(f.x - first.x) || -f.dir) * 130, 24, WORLD_W - 24);
    f.dir = Math.sign(start - x0) || f.dir;
    for (let i = 1; i <= 11; i += 1) {
      f.x = lerp(x0, start, i / 11);
      f.y = lerp(y0, -96, easeOut(i / 11));
      w.fx.fire(f.x, f.y - 20, 2, 7);
      yield 1;
    }
    for (let pass = 0; pass < 2; pass += 1) {
      const c = aim(w, f, false);
      const from = f.x;
      const to = clamp(c.x + (Math.sign(c.x - from) || f.dir) * 130, 24, WORLD_W - 24);
      const dip = clamp((c.x - from) / (to - from || 1), 0.3, 0.7);
      const low = Math.min(0, c.y + 24);
      const once = new Set();
      f.dir = Math.sign(to - from) || f.dir;
      audio.sfx("missile");
      for (let i = 1; i <= 23; i += 1) {
        const u = i / 23;
        const s = u < dip ? u / dip : (1 - u) / (1 - dip);
        f.x = lerp(from, to, u);
        f.y = lerp(-96, low, s * s * (3 - 2 * s));
        w.fx.fire(f.x - f.dir * 16, f.y - 24, 3, 9);
        hit(w, f, around(f.x, f.y - 24, 30, 26, 26), 62, { heavy: true, x: f.x, y: f.y - 24, once, stop: 3, element: "fire" });
        yield 1;
      }
    }
    // Fold the wings and land as a person again.
    bird.done = true;
    f.hidden = false;
    f.frame = "jump2";
    f.dir = Math.sign(aim(w, f, false).x - f.x) || f.dir;
    w.fx.explosion(f.x, f.y - 24, 0.6);
    f.vy = 260;
    yield* settle(f);
    f.frame = "crouch0";
    w.fx.ring(f.x, f.y, { r: 40, flat: 0.3, color: "#ffb02e" });
    w.fx.fire(f.x, f.y - 4, 8, 16);
    yield 6;
  },

  * supernova(w, f) {
    f.float = true;
    f.vx = 0;
    const y0 = f.y;
    for (let i = 0; i <= 20; i += 1) {
      f.frame = "win";
      f.y = lerp(y0, -70, easeOut(i / 20));
      yield 1;
    }
    const x = f.x;
    const y = f.y - 24;
    const orb = w.overlay((ctx, t) => {
      const r = Math.min(30, t * 34);
      for (const [k, c] of [[1.25, "#f4641a"], [1, "#ffb02e"], [0.72, "#fff0a0"], [0.4, "#ffffff"]]) {
        ctx.fillStyle = c;
        const q = r * k + Math.sin(t * 40) * 1.4;
        for (let yy = -Math.ceil(q); yy <= q; yy += 1) {
          const half = Math.round(Math.sqrt(Math.max(0, q * q - yy * yy)));
          ctx.fillRect(Math.round(x - half), Math.round(y + yy), half * 2, 1);
        }
      }
    });
    audio.sfx("fire");
    for (let i = 0; i < 54; i += 1) {
      const a = rand(TAU);
      const d = rand(60, 110);
      w.fx.spark(x + Math.cos(a) * d, y + Math.sin(a) * d, 1, { angle: a + Math.PI, spread: 0.1, speed: 320, life: 0.24 });
      if (i % 6 === 0) {
        hit(w, f, around(x, y, 110, 110, 110), 8, { x, y, stop: 0, light: true, element: "fire" });
      }
      yield 1;
    }
    orb.done = true;
    w.fx.flash("#fff6d0", 1);
    audio.sfx("explode");
    for (let i = 0; i < 6; i += 1) w.fx.explosion(x + rand(-130, 130), rand(-80, -6), 1.2);
    hit(w, f, everything, 145, { heavy: true, x, y, stop: 14, element: "fire" });
    yield 16;
    yield* settle(f);
  },

  /* ================= MEK-7 ================= */

  * rocketPunch(w, f) {
    f.vx = 0;
    f.frame = "cast0";
    yield 7;
    f.frame = "cast1";
    audio.sfx("missile");
    w.projectile({ kind: "rocket", x: f.x + f.dir * 28, y: f.y - 28, vx: f.dir * 260, vy: 0, dmg: 58 * f.techPower, dir: f.dir, life: 1.4, r: 7, blast: 42 });
    w.fx.puff(f.x + f.dir * 20, f.y - 28, { n: 6, r: 4, vx: -f.dir * 60 });
    yield 15;
  },

  * laserBeam(w, f) {
    f.vx = 0;
    f.frame = "crouch0";
    audio.sfx("buff");
    const eye = () => [f.x + f.dir * 9, f.y - 37];
    f.frame = "idle0";
    for (let i = 0; i < 14; i += 1) {
      const [x, y] = eye();
      w.fx.spark(x + rand(-16, 16), y + rand(-16, 16), 1, { color: ["#ff3a5a", "#ffb0c0"], speed: 30, life: 0.12 });
      yield 1;
    }
    const beam = w.overlay((ctx, t) => {
      const [x, y] = eye();
      const end = f.dir > 0 ? WORLD_W + w.view.w : -w.view.w; // always past the edge of the screen
      const j = Math.sin(t * 60) > 0 ? 1 : 0;
      for (const [width, color] of [[11 + j * 2, "#8a1030"], [7 + j, "#ff3a5a"], [3, "#ffe0e8"]]) {
        ctx.fillStyle = color;
        ctx.fillRect(Math.min(x, end), Math.round(y - width / 2), Math.abs(end - x), width);
      }
    });
    for (let i = 0; i < 48; i += 1) {
      if (i % 5 === 0) {
        const [x, y] = eye();
        audio.sfx("laser");
        hit(w, f, { x0: f.dir > 0 ? x : -20, x1: f.dir > 0 ? WORLD_W + 20 : x, y0: y - 14, y1: y + 14 }, 11.5, { x, y, stop: 0, light: true, element: "fire" });
      }
      yield 1;
    }
    beam.done = true;
    yield 6;
  },

  * missileSalvo(w, f) {
    f.vx = 0;
    f.frame = "crouch0";
    for (let i = 0; i < 6; i += 1) {
      audio.sfx("missile");
      w.projectile({ kind: "missile", x: f.x - f.dir * 4, y: f.y - 34, vx: rand(-60, 60) - f.dir * 40, vy: -rand(210, 280), dmg: 24 * f.techPower, dir: f.dir, life: 3, r: 5, blast: 24, homing: true });
      w.fx.puff(f.x, f.y - 34, { n: 3, r: 3 });
      yield 5;
    }
    yield 6;
  },

  * drillRush(w, f) {
    const c = aim(w, f);
    f.dir = Math.sign(c.x - f.x) || f.dir;
    f.vx = 0;
    f.vy = 0;
    f.float = true;
    f.frame = "cast0";
    audio.sfx("drill");
    for (let i = 0; i < 10; i += 1) {
      w.fx.spark(f.x - f.dir * 10 + rand(-8, 8), f.y - 20 + rand(-8, 8), 1, { color: ["#ffc070", "#ffffff"], speed: 90, life: 0.14 });
      yield 1;
    }
    f.frame = "punch1";
    const drill = w.overlay((ctx, t) => drawEffect(ctx, "drill", Math.floor(t * 44), f.x + f.dir * 44, f.y - 28 + Math.round(Math.sin(t * 90)), f.dir));
    // Stay on the target: close in, and lift off if the weak spot is high up. If it breaks, move on to the next one.
    const chase = (speed) => {
      const t = aim(w, f);
      const gap = (t.x - f.x) * f.dir - 58;
      const lift = clamp(t.y + 28, -70, 0) - f.y;
      if (gap > 0) f.x += f.dir * Math.min(gap, speed);
      f.y += clamp(lift, -5, 5);
      return gap < 1 && Math.abs(lift) < 5;
    };
    for (let i = 0; i < 40 && !chase(8.5); i += 1) {
      w.fx.ghost(f.sheet, "punch1", f.x, f.y, f.dir);
      if (i % 2) w.fx.puff(f.x - f.dir * 14, f.y - 4, { n: 1, r: 4, vx: -f.dir * 60 });
      yield 1;
    }
    for (let i = 0; i < 44; i += 1) {
      chase(4);
      const [x, y] = [f.x + f.dir * 58, f.y - 28];
      if (i % 11 === 0) audio.sfx("drill");
      if (i % 4 === 0) {
        w.fx.spark(x, y, 5, { color: ["#ffffff", "#ffd83a", "#ff9a3a"], angle: f.dir > 0 ? Math.PI : 0, spread: 1.5, speed: 260 });
        hit(w, f, front(f, 4, 72, -54, 2), 8, { x, y, stop: 0, light: true });
      }
      yield 1;
    }
    drill.done = true;
    f.frame = "cast0";
    yield 6;
    f.frame = "cast1";
    w.fx.explosion(f.x + f.dir * 48, f.y - 28, 1);
    audio.sfx("explode");
    hit(w, f, front(f, 0, 92, -72, 6), 42, { heavy: true, x: f.x + f.dir * 48, y: f.y - 28, stop: 8, push: 2 });
    yield 12;
    yield* settle(f);
  },

  * orbitalStrike(w, f) {
    f.vx = 0;
    f.frame = "win";
    const c = aim(w, f, false);
    let x = c.x;
    const reticle = w.overlay((ctx, t) => {
      ctx.fillStyle = Math.floor(t * 14) % 2 ? "#ff3a5a" : "#ffe0e8";
      const r = Math.max(14, 46 - t * 46);
      for (const [dx, dy] of [[-r, 0], [r, 0], [0, -r], [0, r]]) pixelLine(ctx, x + dx, c.y + dy, x + dx * 0.55, c.y + dy * 0.55, 2);
      pixelLine(ctx, x, -260, x, 0, 1);
    });
    for (let i = 0; i < 4; i += 1) {
      audio.sfx("warn");
      yield 11;
    }
    reticle.done = true;
    w.fx.flash("#ffffff", 0.9);
    audio.sfx("explode");
    const beam = w.overlay((ctx, t) => {
      const k = Math.min(1, t * 8) * (1 + Math.sin(t * 70) * 0.06);
      for (const [width, color] of [[74, "#2a6ad8"], [56, "#7ae0ff"], [34, "#eaffff"], [16, "#ffffff"]]) {
        ctx.fillStyle = color;
        ctx.globalAlpha = color === "#2a6ad8" ? 0.5 : 1;
        ctx.fillRect(Math.round(x - (width * k) / 2), -300, Math.round(width * k), 304);
        ctx.globalAlpha = 1;
      }
    });
    for (let i = 0; i < 66; i += 1) {
      x += (aim(w, f, false).x - x) * 0.05;
      w.fx.debris(x + rand(-34, 34), -2, ["#eaffff", "#7ae0ff", "#5a6a7c"], 2, { up: 260, speed: 120 });
      if (i % 6 === 0) {
        audio.sfx("laser");
        hit(w, f, { x0: x - 44, x1: x + 44, y0: -260, y1: 10 }, 21, { x, y: c.y, stop: 1, light: true, element: "fire" });
      }
      yield 1;
    }
    beam.done = true;
    w.fx.explosion(x, -14, 2);
    audio.sfx("explode");
    hit(w, f, { x0: x - 110, x1: x + 110, y0: -260, y1: 10 }, 70, { heavy: true, x, y: c.y, stop: 12 });
    yield 16;
  },
};

/** A paper bomb stuck to whatever the kunai hit. It moves with the target, blinks faster and faster, then blows. */
function pinTag(w, p, i) {
  const [t] = p.once;
  const at = { x: p.x, y: Math.min(-3, p.y) };
  // Each one lands a little further in, so they don't pile up on the edge.
  if (t) at.x = clamp(at.x + p.dir * (2 + i * 9), t.x - t.w / 2 + 3, t.x + t.w / 2 - 3);
  const [dx, dy] = t ? [at.x - t.x, at.y - t.y] : [0, 0];
  audio.sfx("tick");
  w.fx.spark(at.x, at.y, 4);
  const follow = () => {
    if (t && !t.dead) Object.assign(at, { x: t.x + dx, y: t.y + dy });
  };
  const tag = w.overlay((ctx, time) => {
    follow();
    drawEffect(ctx, "kunai", Math.floor(time * (7 + time * 16)), at.x, at.y, p.dir);
  });
  w.after(0.75 + i * 0.16, () => {
    follow();
    tag.done = true;
    w.fx.explosion(at.x, at.y, 0.75);
    audio.sfx("explode");
    w.strike({ ...around(at.x, at.y, 36, 36, 36), x: at.x, y: at.y, dir: p.dir, dmg: p.dmg, heavy: true, kind: "shot", maxTargets: 5, stop: 4 });
  });
}

function* powerUp(w, f, id, seconds, colors, label) {
  f.vx = 0;
  f.frame = "win";
  audio.sfx("buff");
  f.buff(id, seconds);
  w.fx.text(label, f.x, f.y - 62, { color: colors[1], life: 1, vy: -18 });
  for (let i = 0; i < 3; i += 1) {
    w.fx.ring(f.x, f.y - 22, { r: 34 + i * 10, color: colors[i % 2], life: 0.3 });
    w.fx.spark(f.x, f.y - 22, 8, { color: colors, speed: 240 });
    yield 5;
  }
}

function strikeBolt(w, f, x, dmg, stop = 2) {
  const tops = w.solids.filter((s) => x > s.x0 && x < s.x1).map((s) => s.y0);
  const y = Math.min(0, ...tops);
  w.fx.bolt(x + rand(-24, 24), -240, x, y, { width: 3, life: 0.22, jitter: 10 });
  w.fx.burst(x, y, 1.6, "#8af0ff");
  w.fx.ring(x, y, { r: 26, flat: 0.4, color: "#8af0ff", life: 0.22 });
  audio.sfx("thunder");
  w.strike({ x0: x - 24, x1: x + 24, y0: -240, y1: 6, x, y, dir: f.dir, dmg: dmg * f.techPower, heavy: true, kind: "skill", maxTargets: 4, stop, element: "bolt" });
}

