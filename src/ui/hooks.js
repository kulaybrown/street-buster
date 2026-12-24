import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { audio } from "../game/engine/audio";
import { onPadInUse, padInUse, readPad } from "../platform/pad";

const visible = (el) => el.offsetParent !== null && !el.disabled;

/** Scrolls whatever is too long for the screen: a panel, or the page. */
const scroll = (root, by, smooth) => {
  for (const el of [root, ...root.querySelectorAll(".panel")]) if (el.scrollHeight > el.clientHeight + 1) el.scrollBy({ top: by, behavior: smooth ? "smooth" : "auto" });
};

function move(root, dx, dy) {
  const items = [...root.querySelectorAll("button, input, [data-nav]")].filter(visible);
  if (!items.length) return;
  const here = document.activeElement;
  if (!items.includes(here)) {
    (items.find((i) => i.dataset.autofocus !== undefined) || items[0]).focus();
    return;
  }
  const a = here.getBoundingClientRect();
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  let best = null;
  let bestD = Infinity;
  for (const el of items) {
    if (el === here) continue;
    const b = el.getBoundingClientRect();
    const x = b.left + b.width / 2 - ax;
    const y = b.top + b.height / 2 - ay;
    const along = x * dx + y * dy;
    if (along <= 4) continue;
    const d = along + Math.abs(x * dy + y * dx) * 2.4;
    if (d < bestD) {
      bestD = d;
      best = el;
    }
  }
  if (best) {
    best.focus();
    best.scrollIntoView({ block: "nearest", inline: "nearest" });
    audio.sfx("move");
  } else if (dy) scroll(root, dy * 90, true); // nothing further that way, so show what is
}

/** One step of a slider, for controllers. Browsers do this for the keyboard by themselves. */
function nudge(slider, by) {
  if (by > 0) slider.stepUp();
  else slider.stepDown();
  slider.dispatchEvent(new Event("input", { bubbles: true }));
}

const HOLD = 380; // a direction held this long (ms) starts to repeat
const AGAIN = 110;

/** Arrow keys / WASD / controller move focus spatially, Z/Enter confirms, X/Esc goes back. */
export function useMenuNav(onBack) {
  const ref = useRef(null);
  const back = useRef(onBack);
  back.current = onBack;

  useEffect(() => {
    const root = ref.current;
    const focusFirst = window.setTimeout(() => root?.querySelector("[data-autofocus]")?.focus({ preventScroll: true }), 40);
    const act = {
      left: () => move(root, -1, 0), right: () => move(root, 1, 0), up: () => move(root, 0, -1), down: () => move(root, 0, 1),
      ok: () => root.contains(document.activeElement) && document.activeElement.click(),
      back: () => back.current?.(),
    };
    const keys = {
      ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", KeyA: "left", KeyD: "right", KeyW: "up", KeyS: "down",
      KeyZ: "ok", KeyJ: "ok", KeyX: "back", KeyK: "back", Escape: "back", Backspace: "back",
    };
    const onKey = (e) => {
      const name = keys[e.code];
      if (!name || e.ctrlKey || e.metaKey || e.altKey) return;
      const slider = e.target.type === "range" && (name === "left" || name === "right");
      if (slider) return;
      e.preventDefault();
      if (!e.repeat || ["left", "right", "up", "down"].includes(name)) act[name]();
    };
    window.addEventListener("keydown", onKey);

    let raf = 0;
    const due = {}; // when a held button acts again; missing while it is up
    let primed = false; // ignore buttons still held from the previous screen
    const poll = () => {
      raf = requestAnimationFrame(poll);
      const pad = readPad();
      const time = performance.now();
      const b = (i) => Boolean(pad?.buttons[i]);
      const { x = 0, y = 0 } = pad || {};
      if (Math.abs(pad?.scroll || 0) > 0.25) scroll(root, pad.scroll * 12);
      const steep = Math.abs(y) > Math.abs(x); // one direction at a time
      const now = { left: b(14) || (!steep && x < -0.5), right: b(15) || (!steep && x > 0.5), up: b(12) || (steep && y < -0.5), down: b(13) || (steep && y > 0.5), ok: b(0) || b(9), back: b(1) };
      for (const [name, on] of Object.entries(now)) {
        if (!on) delete due[name];
        else if (!primed) due[name] = Infinity;
        else if (!(time < due[name])) {
          due[name] = name === "ok" || name === "back" ? Infinity : time + (due[name] ? AGAIN : HOLD);
          const slider = document.activeElement?.type === "range" && root?.contains(document.activeElement);
          if (slider && (name === "left" || name === "right")) nudge(document.activeElement, name === "left" ? -1 : 1);
          else act[name]();
        }
      }
      primed = true;
    };
    poll();
    return () => {
      window.clearTimeout(focusFirst);
      window.removeEventListener("keydown", onKey);
      cancelAnimationFrame(raf);
    };
  }, []);
  return ref;
}

/** Calls `onPress` when any controller button goes down. One still held from the screen before has to be let go first. */
export function usePadPress(onPress) {
  const press = useRef(onPress);
  press.current = onPress;
  useEffect(() => {
    let was = true;
    let raf = 0;
    const poll = () => {
      raf = requestAnimationFrame(poll);
      const down = Boolean(readPad()?.buttons.includes(true));
      if (down && !was) press.current();
      was = down;
    };
    poll();
    return () => cancelAnimationFrame(raf);
  }, []);
}

/** The brand of the controller the player is using, or null while they use keys or fingers. */
export const usePad = () => useSyncExternalStore(onPadInUse, padInUse);

export function useMedia(query) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMatch(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [query]);
  return match;
}
