import { clamp, lerp, makeCanvas } from "./util";

export const WORLD_W = 480;
export const GROUND = 26; // px between the feet line and the bottom of the view
const BACKDROP_H = 260;

/** Owns the low-res buffers, camera and the final upscale. */
export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.world = makeCanvas(320, 180);
    this.hud = makeCanvas(320, 180);
    this.w = 320;
    this.h = 180;
    this.camX = 0;
    this.zoom = 1;
    this.zoomTo = 1;
    // World pixels at each side that lie under a thumb, and where the HUD has to start to stay clear of a notch.
    this.covered = { left: 0, right: 0 };
    this.inset = { left: 0, right: 0 };
    this.focus = { x: 160, y: 90 };
    this.snapped = false;
  }

  resize(cssW, cssH, dpr = 1) {
    if (!cssW || !cssH) return;
    const aspect = cssW / cssH;
    let w;
    let h;
    if (aspect >= 1.2) {
      h = 180;
      w = clamp(Math.round(h * aspect), 216, 440);
    } else {
      w = 212;
      h = clamp(Math.round(w / aspect), 176, BACKDROP_H);
    }
    // Upscale by a whole number, let CSS do the last fraction: pixels stay even at any size.
    const fit = Math.min(cssW / w, cssH / h);
    const k = clamp(Math.ceil(fit * dpr), 1, 8);
    this.w = w;
    this.h = h;
    this.k = k;
    this.fit = fit;
    for (const layer of [this.world, this.hud]) {
      layer.canvas.width = w;
      layer.canvas.height = h;
      layer.ctx.imageSmoothingEnabled = false;
    }
    this.canvas.width = w * k;
    this.canvas.height = h * k;
    this.canvas.style.width = `${Math.round(w * fit)}px`;
    this.canvas.style.height = `${Math.round(h * fit)}px`;
    this.ctx.imageSmoothingEnabled = false;
    this.snapped = false;
  }

  /** What the on-screen controls cover, in CSS pixels. */
  setCover({ left = 0, right = 0, hudLeft = 0, hudRight = 0 } = {}) {
    const px = (v) => Math.max(0, Math.round(v / (this.fit || 1)));
    this.covered = { left: px(left), right: px(right) };
    this.inset = { left: px(hudLeft), right: px(hudRight) };
    this.snapped = false;
  }

  get floorY() {
    return this.h - GROUND;
  }

  punchZoom(z, x, y) {
    this.zoom = Math.max(this.zoom, z);
    if (x !== undefined) this.focus = { x, y };
  }

  follow(x, focusX) {
    // Lean toward the target, but always keep the fighter well inside the part of the frame that no thumb covers.
    const { left, right } = this.covered;
    const open = this.w - left - right;
    const margin = Math.min(64, this.w * 0.26, open * 0.4);
    const lean = clamp(lerp(x, focusX, 0.35) - left - open / 2, x - this.w + margin + right, x - margin - left);
    const target = clamp(lean, -left, WORLD_W - this.w + right);
    this.camX = this.snapped ? lerp(this.camX, target, 0.09) : target;
    this.snapped = true;
    this.zoom = lerp(this.zoom, this.zoomTo, 0.1);
  }

  /** Begin drawing in world space: origin at (camera x, feet line). */
  begin() {
    const { ctx } = this.world;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    return ctx;
  }

  enterWorld(ctx) {
    ctx.setTransform(1, 0, 0, 1, -Math.round(this.camX), this.floorY);
  }

  backdrop(ctx, far, near) {
    const y = this.h - BACKDROP_H;
    ctx.fillStyle = "#07060c";
    ctx.fillRect(0, 0, this.w, this.h);
    if (far) this.layer(ctx, far, Math.round(-this.camX * 0.45), y);
    this.layer(ctx, near, -Math.round(this.camX), y);
  }

  /** One backdrop picture, continued by its mirror image wherever the camera looks past its ends. */
  layer(ctx, image, x, y) {
    const mirror = (end) => {
      ctx.setTransform(-1, 0, 0, 1, end, y);
      ctx.drawImage(image, 0, 0);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    };
    ctx.drawImage(image, x, y);
    if (x > 0) mirror(x);
    if (x + image.width < this.w) mirror(x + image.width * 2);
  }

  /** Darkness beyond the ends of the stage, so it is clear where the arena stops. Drawn in world space. */
  wings(ctx) {
    const { left, right } = this.covered;
    if (!left && !right) return;
    for (const [out, dark] of [[0, 0.3], [5, 0.3], [11, 0.4], [18, 0.45]]) {
      ctx.fillStyle = `rgba(7,6,12,${dark})`;
      ctx.fillRect(-left - 60, -300, left + 60 - out, 340);
      ctx.fillRect(WORLD_W + out, -300, right + 60 - out, 340);
    }
  }

  present() {
    const { ctx, w, h, k } = this;
    const z = this.zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (z > 1.004) {
      const fx = clamp(this.focus.x - this.camX, 0, w);
      const fy = clamp(this.floorY + this.focus.y, 0, h);
      const vw = w / z;
      const vh = h / z;
      const ox = clamp(fx - vw / 2, 0, w - vw);
      const oy = clamp(fy - vh / 2, 0, h - vh);
      ctx.drawImage(this.world.canvas, ox, oy, vw, vh, 0, 0, w * k, h * k);
    } else ctx.drawImage(this.world.canvas, 0, 0, w * k, h * k);
    ctx.drawImage(this.hud.canvas, 0, 0, w * k, h * k);
  }
}
