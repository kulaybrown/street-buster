import { useEffect, useRef } from "react";
import { drawFighterFrame, img, silhouette } from "../../game/engine/assets";
import { CELL_H, CELL_W, loop, strip } from "../../game/data/frames.js";

const IDLE = loop("idle").map((f) => [f, 6]);
const SHOW = [
  ...IDLE, ...IDLE, ...strip("jab").slice(0, 4), ...strip("cross").slice(0, 4), ...strip("haymaker"), ...IDLE,
  ...strip("kick").slice(0, 7), ...strip("axe"), ...IDLE,
  ...strip("duck"), ...strip("hook").slice(0, 5), ...strip("hook2").slice(0, 5), ...strip("uppercut"), ...strip("sweep"), ...strip("duck").reverse(), ...IDLE,
  ...strip("cheer"), ...strip("cheer"), ...strip("cheer"),
];

const still = (frame, ticks, dy, dx) => [frame, ticks, dy, dx];
const REST = IDLE.slice(0, 4);
const HOP = [8, 14, 17, 18, 18, 16, 11, 5];
/** Frames, how many ticks each one lasts, and how far it is moved down and right. */
const MODES = {
  idle: IDLE,
  show: SHOW,
  walk: loop("walk").map((f) => [f, 5]),
  jump: [...REST, still("crouch0", 5), ...loop("air").map((f, i) => still(f, 5, -HOP[i])), still("crouch0", 6)],
  duck: [...REST, ...strip("duck"), still("crouch0", 22), ...strip("uppercut"), ...REST],
  punch: [...REST, ...strip("jab"), ...strip("cross"), ...strip("haymaker")],
  kick: [...REST, ...strip("kick"), ...strip("axe")],
  dash: [...REST, ...Array.from({ length: 10 }, (_, i) => still("dash", 2, 0, i * 3 - 14)), ...REST],
  skill: [...REST, still("cast0", 14), still("cast1", 26)],
  super: [...REST, still("rise0", 10), still("rise1", 16), ...strip("cheer")],
};

/** Animated fighter on a tiny canvas, scaled up by CSS. mode: a name from MODES, or a single frame. */
export function FighterSprite({ id, mode = "idle", locked = false, w = CELL_W, h = CELL_H, dy = 0, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    const ctx = ref.current.getContext("2d");
    const seq = MODES[mode] || [[mode, 60]];
    const total = seq.reduce((s, f) => s + f[1], 0);
    const sheet = locked ? silhouette(`fighters/${id}`, "#1b1730") : img(`fighters/${id}`);
    const start = performance.now();
    let raf = 0;
    const draw = (now) => {
      let t = (((now - start) / 1000) * 60) % total;
      const step = seq.find(([, len]) => (t < len ? true : ((t -= len), false))) || seq[0];
      ctx.clearRect(0, 0, w, h);
      drawFighterFrame(ctx, sheet, step[0], w / 2 + (step[3] || 0), h + dy + (step[2] || 0), 1);
      raf = requestAnimationFrame(draw);
    };
    draw(start);
    return () => cancelAnimationFrame(raf);
  }, [id, mode, locked, w, h, dy]);
  return <canvas ref={ref} width={w} height={h} className={`pixel ${className}`} aria-hidden="true" />;
}
