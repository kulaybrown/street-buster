import { drawFighterFrame, img } from "./engine/assets";
import { drawText } from "./engine/text";
import { clamp, easeOut } from "./engine/util";
import { SKILLS } from "./data/skills";
import { PAD_LABELS, padInUse } from "../platform/pad";

const HOT = ["#fff6c0", "#ffd83a", "#f4641a"];
const pad = (n, len) => String(Math.round(n)).padStart(len, "0");

function bar(ctx, x, y, w, h, t, colors, back = "#1c1824") {
  ctx.fillStyle = "#0b0910";
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = back;
  ctx.fillRect(x, y, w, h);
  const fill = Math.round(w * clamp(t, 0, 1));
  ctx.fillStyle = colors[0];
  ctx.fillRect(x, y, fill, h);
  ctx.fillStyle = colors[1];
  ctx.fillRect(x, y, fill, 1);
}

/** The keys to show next to the skills and the super, or the buttons of the controller in use. */
const hints = () => {
  const pad = PAD_LABELS[padInUse()];
  return pad ? { skills: [pad[4], pad[5]], super: pad[3] } : { skills: ["C", "V"], super: "SPACE" };
};

export function drawHud(ctx, view, world, { best = 0, touch = false } = {}) {
  const { w, h } = view;
  const { left: L, right } = view.inset;
  const R = w - right;
  const { fighter } = world;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const playing = world.phase === "play";
  const narrow = w < 280;

  /* top strip */
  ctx.fillStyle = fighter.def.color;
  ctx.fillRect(L + 5, 5, 22, 22);
  ctx.fillStyle = "#1a1624";
  ctx.fillRect(L + 6, 6, 20, 20);
  ctx.save();
  ctx.beginPath();
  ctx.rect(L + 6, 6, 20, 20);
  ctx.clip();
  drawFighterFrame(ctx, fighter.sheet, "idle0", L + 16, 55, 1);
  ctx.restore();
  drawText(ctx, fighter.def.name, L + 31, 3, { font: "small", color: fighter.def.color });
  drawText(ctx, pad(world.shownScore, narrow ? 6 : 7), L + 31, 14, { color: "#ffffff" });

  if (!narrow) drawText(ctx, `BEST ${pad(Math.max(best, world.score), 6)}`, R - 6, 3, { font: "small", align: "right", color: "#b4aebc" });
  ctx.drawImage(img("targets/pickups"), 0, 0, 16, 16, R - 50, narrow ? 2 : 11, 16, 16);
  drawText(ctx, `${world.stats.coins}`, R - 6, narrow ? 6 : 15, { align: "right", color: "#ffd83a" });

  const secs = Math.ceil(world.timeLeft);
  const low = secs <= 10 && playing;
  const pulse = low && world.timeLeft % 1 > 0.7;
  drawText(ctx, pad(secs, 2), w / 2 + 1, 4, { size: 2, align: "center", color: world.timePulse > 0 ? "#7ae0ff" : low ? (pulse ? "#ffffff" : "#ff4a5a") : ["#ffffff", "#ffe9b0", "#ffc84a"] });

  /* target integrity */
  const bw = Math.min(170, w - 60);
  const bx = Math.round((w - bw) / 2);
  const { director } = world;
  drawText(ctx, director.label, w / 2, 23, { font: "small", align: "center", color: "#ffffff" });
  bar(ctx, bx, 34, bw, 4, director.progress, director.progress < 0.3 ? ["#ff4a3a", "#ffb0a0"] : ["#ffb02e", "#fff0b0"]);
  const parts = director.parts;
  if (parts && parts.length > 1) {
    const pw = Math.floor((bw - (parts.length - 1) * 4) / parts.length);
    parts.forEach((p, i) => {
      const x = bx + i * (pw + 4);
      bar(ctx, x, 41, pw, 2, p.locked ? 1 : p.ratio, p.locked ? ["#4b586b", "#7788a0"] : p.ratio < 0.5 ? ["#ff7a3a", "#ffc0a0"] : ["#6fd8a0", "#c8ffe0"]);
      drawText(ctx, p.ratio <= 0 ? "BUSTED" : p.label, x + pw / 2, 42, { font: "small", align: "center", color: p.ratio <= 0 ? "#ff5a4a" : p.locked ? "#7788a0" : "#e8e4f0" });
    });
  } else if (parts) drawText(ctx, parts[0].label, w / 2, 38, { font: "small", align: "center", color: "#e8c8ff" });

  /* combo */
  if (world.combo > 1) {
    const pop = clamp((world.comboT - 1.98) / 0.12, 0, 1);
    const cy = narrow && parts ? 58 : 50; // clear of the part labels on narrow screens
    drawText(ctx, world.combo, L + 8, cy - pop * 3, { size: 2, color: world.combo >= 35 ? ["#ffffff", "#ff9ad0", "#ff3a7a"] : world.combo >= 10 ? HOT : "#ffffff" });
    const cw = String(world.combo).length * 16;
    drawText(ctx, "HITS", L + 12 + cw, cy, { font: "small", color: "#ffd83a" });
    drawText(ctx, `x${world.multiplier.toFixed(1)}`, L + 12 + cw, cy + 9, { font: "small", color: "#8af0a8" });
    bar(ctx, L + 9, cy + 21, 44, 2, world.comboT / 2.1, ["#ffd83a", "#fff6c0"]);
  }
  if (world.praise) {
    const t = world.praise.t;
    drawText(ctx, world.praise.text, L + 8 - (1 - easeOut(Math.min(1, t * 6))) * 90, narrow ? 88 : 78, { color: HOT, alpha: t > 0.8 ? (1.1 - t) * 3.3 : 1 });
  }

  if (!touch) drawLoadout(ctx, w, h, fighter);

  /* messages */
  if (world.phase === "intro") drawIntro(ctx, w, h, world);
  if (world.phase === "play" && world.phaseT < 0.7) shout(ctx, w, h, "SMASH!", world.phaseT / 0.7, HOT);
  if (world.banner) {
    const { text, color, t, life } = world.banner;
    const k = Math.min(1, t * 7) * Math.min(1, (life - t) * 7);
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = "#0b0910";
    ctx.fillRect(0, Math.round(h * 0.4 - 11 * k), w, Math.round(22 * k));
    ctx.globalAlpha = 1;
    if (k > 0.6) drawText(ctx, text, w / 2, h * 0.4 - 5, { align: "center", color });
  }
  if (world.phase === "clear" && world.phaseT > 0.35) shout(ctx, w, h, "DESTROYED!", Math.min(0.6, (world.phaseT - 0.35) * 0.9), ["#ffffff", "#ffe27a", "#ff9a3a", "#e8301a"]);
  if (world.phase === "timeup") shout(ctx, w, h, "TIME UP", Math.min(0.6, world.phaseT * 0.9), ["#ffffff", "#c8b8ff", "#7a5ae0"]);
  if (world.cine) drawCine(ctx, w, h, world.cine);
}

function shout(ctx, w, h, text, t, color) {
  const size = text.length * 24 + 8 > w ? 2 : 3;
  const s = 1 + (1 - Math.min(1, t * 6)) * 1.6;
  const y = h * 0.42 - 12 * s;
  drawText(ctx, text, w / 2, y, { size, scale: s, align: "center", color, alpha: t > 0.8 ? (1 - t) * 5 : 1 });
}

function drawLoadout(ctx, w, h, fighter) {
  const keys = hints();
  fighter.loadout.forEach((id, i) => {
    const x = 6 + i * 26;
    const y = h - 26;
    const left = fighter.cooldowns[id];
    const active = fighter.buffs[id];
    ctx.fillStyle = active ? "#ffffff" : left > 0 ? "#3a3448" : "#ffd83a";
    ctx.fillRect(x - 1, y - 1, 22, 24);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img(`icons/${id}`), 2, 2, 36, 40, x, y, 20, 22);
    ctx.imageSmoothingEnabled = false;
    if (left > 0) {
      ctx.fillStyle = "rgba(8,6,14,0.74)";
      ctx.fillRect(x, y, 20, Math.ceil(22 * (left / SKILLS[id].cd)));
      drawText(ctx, Math.ceil(left), x + 10, y + 6, { align: "center", color: "#fff" });
    }
    drawText(ctx, keys.skills[i], x + 20, y + 13, { font: "small", align: "right", color: "#ffffff" });
  });
  const full = fighter.rage >= 100;
  const bw = Math.min(92, w * 0.34);
  const x = Math.round(w - bw - 7);
  const y = h - 9;
  const flicker = full && Math.floor(fighter.anim * 10) % 2;
  bar(ctx, x, y, bw, 4, fighter.rage / 100, full ? (flicker ? ["#ffffff", "#ffffff"] : ["#ff5a2a", "#ffe27a"]) : ["#d8391a", "#ff9a5a"]);
  drawText(ctx, full ? `${keys.super}: SUPER!` : "SUPER", w - 6, y - 12, { font: "small", align: "right", color: full ? (flicker ? "#ffffff" : "#ffd83a") : "#b4aebc" });
}

function drawIntro(ctx, w, h, world) {
  const t = world.phaseT;
  const k = easeOut(Math.min(1, t * 3.4));
  const y = Math.round(h * 0.4);
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = "#0b0910";
  ctx.fillRect(0, y - 24, Math.round(w * k), 48);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#f4641a";
  ctx.fillRect(Math.round(w * (1 - k)), y - 25, Math.round(w * k), 2);
  ctx.fillRect(0, y + 23, Math.round(w * k), 2);
  const { stage } = world;
  const wide = stage.name.length * 16 + 8 < w;
  drawText(ctx, stage.endless ? "ENDLESS" : stage.boss ? "FINAL STAGE" : "BONUS STAGE", w / 2, y - 20, { font: "small", align: "center", color: "#7ae0ff", alpha: k });
  drawText(ctx, stage.name, w / 2 + (1 - k) * 160, y - (wide ? 11 : 6), { size: wide ? 2 : 1, align: "center", color: HOT });
  drawText(ctx, stage.goal, w / 2, y + 9, { font: "small", align: "center", color: "#e8e4f0", alpha: clamp(t * 3 - 1, 0, 1) });
  if (t > 1) shout(ctx, w, h * 1.62, "READY", Math.min(0.5, t - 1), ["#ffffff", "#bfe6ff", "#5ab8f0"]);
}

function drawCine(ctx, w, h, cine) {
  const k = easeOut(Math.min(1, cine.t * 7)) * Math.min(1, (0.78 - cine.t) * 9);
  const { def, sheet } = cine.fighter;
  ctx.fillStyle = "rgba(6,4,12,0.66)";
  ctx.fillRect(0, 0, w, h);
  const bh = Math.round(64 * k);
  const y = Math.round(h / 2 - bh / 2);
  ctx.fillStyle = def.accent;
  ctx.fillRect(0, y - 2, w, bh + 4);
  ctx.fillStyle = "#120e1c";
  ctx.fillRect(0, y, w, bh);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, y, w, bh);
  ctx.clip();
  ctx.fillStyle = def.color;
  ctx.globalAlpha = 0.34;
  for (let i = 0; i < 16; i += 1) {
    const ly = y + ((i * 37) % 64);
    const len = 40 + ((i * 53) % 90);
    ctx.fillRect(Math.round(((i * 97 + cine.t * 900) % (w + len)) - len), ly, len, 1 + (i % 2));
  }
  ctx.globalAlpha = 1;
  ctx.translate(Math.round(56 - (1 - k) * 90 + cine.t * 14), Math.round(h / 2 + 102));
  ctx.scale(3, 3);
  drawFighterFrame(ctx, sheet, "cast1", 0, 0, 1);
  ctx.restore();
  const narrow = w < 280;
  drawText(ctx, def.name, w - 10, h / 2 - 20, { font: "small", align: "right", color: def.color, alpha: k });
  drawText(ctx, narrow ? cine.name.split(" ")[0] : cine.name.toUpperCase(), w - 10 + (1 - k) * 120, h / 2 - 7, { align: "right", color: HOT });
  if (narrow) drawText(ctx, cine.name.split(" ")[1] || "", w - 10 + (1 - k) * 120, h / 2 + 4, { align: "right", color: HOT });
}
