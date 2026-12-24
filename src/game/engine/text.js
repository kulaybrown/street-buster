import { makeCanvas } from "./util";

const FONTS = {
  big: (n) => `${8 * n}px "Press Start 2P"`,
  small: (n) => `${8 * n}px "Silkscreen"`,
};
const cache = new Map();
const measure = makeCanvas(8, 8).ctx;

/** Rasterise once with hard edges, then reuse; the HUD redraws the same strings constantly. */
function raster(text, color, outline, font, size) {
  const key = `${font}${size}|${color}|${outline}|${text}`;
  let entry = cache.get(key);
  if (entry) return entry;
  if (cache.size > 600) cache.clear();

  const css = FONTS[font](size);
  measure.font = css;
  const w = Math.ceil(measure.measureText(text).width) + 4;
  const h = 8 * size + 6;
  const { canvas, ctx } = makeCanvas(w, h, true);
  ctx.font = css;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  ctx.fillText(text, 1, 8 * size + 1);

  const image = ctx.getImageData(0, 0, w, h);
  const d = image.data;
  const on = new Uint8Array(w * h);
  for (let i = 0; i < on.length; i += 1) on[i] = d[i * 4 + 3] > 120 ? 1 : 0;
  ctx.clearRect(0, 0, w, h);
  const stamp = (fill, dx, dy) => {
    ctx.fillStyle = fill;
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (on[y * w + x]) ctx.fillRect(x + dx, y + dy, 1, 1);
  };
  if (outline) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [0, 2], [1, 2]]) stamp(outline, dx, dy);
  if (Array.isArray(color)) {
    const top = 1;
    const span = 8 * size;
    for (let y = 0; y < h; y += 1) {
      ctx.fillStyle = color[Math.max(0, Math.min(color.length - 1, Math.floor(((y - top) / span) * color.length)))];
      for (let x = 0; x < w; x += 1) if (on[y * w + x]) ctx.fillRect(x, y, 1, 1);
    }
  } else stamp(color, 0, 0);
  entry = { canvas, w: w - 3 };
  cache.set(key, entry);
  return entry;
}

export function drawText(ctx, text, x, y, options = {}) {
  const { color = "#fff", outline = "#0b0910", align = "left", font = "big", size = 1, scale = 1, alpha = 1 } = options;
  const entry = raster(String(text), color, outline, font, size);
  const w = entry.w * scale;
  const px = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
  if (alpha < 1) ctx.globalAlpha = Math.max(0, alpha);
  if (scale === 1) ctx.drawImage(entry.canvas, Math.round(px), Math.round(y));
  else ctx.drawImage(entry.canvas, Math.round(px), Math.round(y), Math.round(entry.canvas.width * scale), Math.round(entry.canvas.height * scale));
  if (alpha < 1) ctx.globalAlpha = 1;
  return w;
}

export function textWidth(text, options = {}) {
  measure.font = FONTS[options.font || "big"](options.size || 1);
  return Math.ceil(measure.measureText(String(text)).width);
}
