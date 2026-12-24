import { platform } from "@platform";
import { audio } from "./engine/audio";
import { Input } from "./engine/input";
import { View } from "./engine/view";
import { World } from "./world";
import { drawHud } from "./hud";

const STEP = 1000 / 60;

/** Glue between a <canvas> and a World: fixed-step loop, resizing, pause and input. */
export function createGame({ canvas, container, stage, fighterId, loadout, upgrades, best = 0, touch = false, cover, vibration = true, onEnd, onPause }) {
  const view = new View(canvas);
  const input = new Input();
  const world = new World({ view, stage, fighterId, loadout, upgrades, onEnd, feel: vibration ? (kind) => platform.vibrate(kind) : undefined });
  const state = { paused: false, touch };
  let raf = 0;
  let last = performance.now();
  let acc = 0;

  const resize = () => {
    view.resize(container.clientWidth, container.clientHeight, window.devicePixelRatio || 1);
    view.setCover(state.touch ? cover?.() : undefined);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  const setPaused = (paused) => {
    if (state.paused === paused) return;
    state.paused = paused;
    input.reset();
    audio.duck(paused);
    onPause?.(paused);
  };

  const step = () => {
    input.step(world.frozen);
    if (input.take("pause") && (world.phase === "play" || world.phase === "intro")) {
      setPaused(true);
      return;
    }
    world.step(input);
  };

  const render = () => {
    world.draw();
    drawHud(view.hud.ctx, view, world, { best, touch: state.touch });
    view.present();
  };

  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    acc = Math.min(acc + now - last, STEP * 5);
    last = now;
    if (!state.paused && !platform.asleep) {
      while (acc >= STEP) {
        step();
        acc -= STEP;
        if (state.paused) break;
      }
      render();
    } else acc = 0;
  };
  raf = requestAnimationFrame(frame);

  // Leaving the game opens the pause menu, so nobody comes back to a lost fight.
  const unwatch = platform.onPause(() => {
    if (world.phase === "play") setPaused(true);
  });
  audio.music(stage.music);

  const game = {
    world,
    view,
    input,
    render,
    step,
    setPaused,
    setTouch: (on) => {
      state.touch = on;
      resize();
    },
    /** Cheap state for the on-screen buttons. */
    snapshot: () => ({
      skills: world.fighter.loadout.map((id) => ({ id, left: world.fighter.cooldowns[id] })),
      rage: world.fighter.rage,
    }),
    destroy() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      unwatch();
      input.destroy();
      audio.duck(false);
      audio.hurry = false;
    },
  };
  if (import.meta.env.DEV) window.__game = game;
  return game;
}
