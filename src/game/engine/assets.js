import "@fontsource/press-start-2p/latin-400.css";
import "@fontsource/silkscreen/latin-400.css";
import { audio } from "./audio";
import { makeCanvas } from "./util";
import { CELL_H, CELL_W, FRAME_INDEX, SHEET_COLS } from "../data/frames.js";
import { CARS, FRONT_CARS, carView } from "../data/cars.js";
import { FIGHTERS } from "../data/fighters";
import { EFFECTS } from "../data/effects.js";
import { SKILLS } from "../data/skills";

const BASE = import.meta.env.BASE_URL;
export const artUrl = (name) => `${BASE}art/${name}.png`;

const TARGETS = [
  "crate_big", "crate_wood", "crate_steel", "crate_tnt", "crate_gold",
  "barrel_wood", "barrel_steel", "barrel_boom", "roll_wood", "roll_steel", "roll_boom", "bricks",
  "vending_red", "vending_blue", "arcade_a", "arcade_b", "trashcan", "hydrant", "lamp", "tire", "fridge",
  "television", "idol_stone", "idol_gold", "orb", "titan_body", "titan_head", "titan_claw", "titan_cannon",
  "titan_treads", "pickups",
];
const BACKDROPS = {
  alley: 2, garage: 2, docks: 2, site: 2, neon: 2, scrapyard: 2, cage: 2, foundry: 2,
};

const images = new Map();
const derived = new Map();
let loading = null;

function loadImage(name) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      images.set(name, image);
      resolve();
    };
    image.onerror = () => reject(new Error(`Missing art: ${name}`));
    image.crossOrigin = "anonymous"; // RUN.world runs the game without an origin; without this it could not cut dents and pieces out of the art
    image.src = artUrl(name);
  });
}

export function loadAssets(onProgress) {
  if (loading) return loading;
  const names = [
    ...Object.keys(FIGHTERS).map((id) => `fighters/${id}`),
    ...TARGETS.map((id) => `targets/${id}`),
    ...Object.keys(CARS).map((id) => `cars/${id}`),
    ...new Set(FRONT_CARS.map((id) => carView(id, "front")).flatMap((v) => [v.sheet, v.shadow])),
    ...Object.entries(BACKDROPS).flatMap(([id, n]) => (n > 1 ? [`backgrounds/${id}_far`, `backgrounds/${id}_near`] : [`backgrounds/${id}_near`])),
    ...Object.keys(SKILLS).filter((id) => !SKILLS[id].isSuper).map((id) => `icons/${id}`),
    ...Object.keys(EFFECTS).map((id) => `effects/${id}`),
    "ui/logo",
  ];
  let done = 0;
  const step = (p) => p.then(() => {
    done += 1;
    onProgress?.(done / (names.length + 4));
  });
  loading = Promise.all([
    ...names.map((n) => step(loadImage(n))),
    step(document.fonts.load('8px "Press Start 2P"')),
    step(document.fonts.load('8px "Silkscreen"')),
    step(audio.prepareImpacts()),
    // The game plays fine without the announcer, so a failed download is not an error.
    step(audio.loadVoice("bonusGame", `${BASE}voice/bonus-game.mp3`).catch(() => {})),
  ]).then(() => {
    // Skill shouts keep loading in the background; nobody can use a skill yet.
    for (const id of Object.keys(SKILLS)) audio.loadVoice(id, `${BASE}voice/skills/${id}.mp3`).catch(() => {});
  }).catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
}

export const img = (name) => images.get(name);
export const hasImg = (name) => images.has(name);

/** Memoised derived canvas (tints, silhouettes, recolours...). */
export function derive(key, build) {
  let value = derived.get(key);
  if (!value) {
    value = build();
    derived.set(key, value);
  }
  return value;
}

/** Solid-colour copy of an image, used for hit flashes, ghosts and shadows. */
export function silhouette(name, color) {
  return derive(`sil:${name}:${color}`, () => {
    const source = img(name);
    const { canvas, ctx } = makeCanvas(source.width, source.height);
    ctx.drawImage(source, 0, 0);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
  });
}

/** Draw one fighter frame with its feet centred on (x, y). */
export function drawFighterFrame(ctx, sheet, frame, x, y, dir = 1, rotation = 0) {
  const i = FRAME_INDEX[frame] ?? 0;
  const sx = (i % SHEET_COLS) * CELL_W;
  const sy = Math.floor(i / SHEET_COLS) * CELL_H;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (dir < 0) ctx.scale(-1, 1);
  if (rotation) {
    ctx.translate(0, -24);
    ctx.rotate(rotation);
    ctx.translate(0, 24);
  }
  ctx.drawImage(sheet, sx, sy, CELL_W, CELL_H, -CELL_W / 2, -CELL_H, CELL_W, CELL_H);
  ctx.restore();
}

/** Draw one frame of a skill effect centred on (x, y). Frames wrap round, so any whole number will do. */
export function drawEffect(ctx, name, frame, x, y, dir = 1) {
  const { w, h, frames } = EFFECTS[name];
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (dir < 0) ctx.scale(-1, 1);
  ctx.drawImage(img(`effects/${name}`), (frame % frames) * w, 0, w, h, -w / 2, -h / 2, w, h);
  ctx.restore();
}
