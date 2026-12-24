import { readPad } from "../../platform/pad.js";
import { readStick } from "./stick.js";

export const ACTIONS = ["left", "right", "up", "down", "punch", "kick", "skill1", "skill2", "super", "dash", "pause"];

export const KEY_MAP = {
  ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
  KeyA: "left", KeyD: "right", KeyW: "up", KeyS: "down",
  KeyZ: "punch", KeyJ: "punch",
  KeyX: "kick", KeyK: "kick",
  KeyC: "skill1", KeyU: "skill1",
  KeyV: "skill2", KeyI: "skill2",
  Space: "super", KeyL: "super",
  ShiftLeft: "dash", ShiftRight: "dash", KeyO: "dash",
  Escape: "pause", KeyP: "pause",
};

const PAD_BUTTONS = { 0: "up", 1: "kick", 2: "punch", 3: "super", 4: "skill1", 5: "skill2", 6: "dash", 7: "dash", 9: "pause", 12: "up", 13: "down", 14: "left", 15: "right" };
const BUFFER = 8; // ticks a press stays valid, so slightly early inputs still come out
const DOUBLE_TAP = 14;
const DOUBLE_FLICK = 22; // a thumb on a joystick or a controller is slower than a key
const REPEAT = 16; // ticks a finger has to stay on punch or kick before it repeats by itself

/** Merges keyboard, gamepad, joystick and on-screen buttons into one set of actions. */
export class Input {
  constructor() {
    this.sources = { key: new Set(), pad: new Set(), touch: new Set(), stick: new Set() };
    this.push = 1; // how far the joystick is pushed; keys always push all the way
    this.padDirs = []; // what the controller's stick gives
    this.padStale = null; // controller buttons still down from before this fight or a pause: they count after they are let go
    this.padHere = false;
    this.rested = { punch: 0, kick: 0 };
    this.held = {};
    this.buffer = {};
    this.lastTap = { left: -99, right: -99 };
    this.tick = 0;
    this.enabled = true;
    this.onKeyDown = (event) => {
      const action = KEY_MAP[event.code];
      if (!action || !this.enabled || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      if (!event.repeat) this.press("key", action);
    };
    this.onKeyUp = (event) => {
      const action = KEY_MAP[event.code];
      if (action) this.release("key", action);
    };
    this.onBlur = () => this.reset();
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
  }

  /** tap: whether this press can be one half of a double tap. */
  press(source, action, tap = true) {
    if (this.sources[source].has(action)) return;
    this.sources[source].add(action);
    this.held[action] = true;
    this.buffer[action] = BUFFER;
    if (tap && (action === "left" || action === "right")) {
      if (this.tick - this.lastTap[action] < (source === "stick" || source === "pad" ? DOUBLE_FLICK : DOUBLE_TAP)) this.buffer.dash = BUFFER;
      this.lastTap[action] = this.tick;
    }
  }

  release(source, action) {
    this.sources[source].delete(action);
    this.held[action] = Object.values(this.sources).some((s) => s.has(action));
  }

  /** The joystick's new directions. Only a flick from rest counts toward a double tap, not a thumb that rolls around the ring. */
  setStick(dirs, push) {
    const now = this.sources.stick;
    const flick = !now.size;
    for (const d of [...now]) if (!dirs.includes(d)) this.release("stick", d);
    for (const d of dirs) this.press("stick", d, flick);
    this.push = dirs.length ? push : 1;
  }

  pollGamepad() {
    const pad = readPad();
    const { pad: held, stick } = this.sources;
    // Unplugged, or out of battery: let go of everything and wait in the pause menu.
    if (!pad && this.padHere) this.buffer.pause = BUFFER;
    this.padHere = Boolean(pad);
    const down = Object.keys(PAD_BUTTONS).filter((i) => pad?.buttons[i]);
    this.padStale = (this.padStale || down).filter((i) => down.includes(i));
    const now = new Set(down.filter((i) => !this.padStale.includes(i)).map((i) => PAD_BUTTONS[i]));
    const { dirs, push } = readStick(pad?.x || 0, pad?.y || 0, this.padDirs);
    this.padDirs = dirs;
    if (!stick.size) this.push = dirs.length && !now.has("left") && !now.has("right") ? push : 1;
    for (const d of dirs) if (d !== "up") now.add(d); // jumping has a button of its own
    const flick = !["left", "right", "down"].some((d) => held.has(d));
    for (const action of [...held]) if (!now.has(action)) this.release("pad", action);
    for (const action of now) this.press("pad", action, flick);
  }

  /** `frozen`: the world stands still for the weight of a hit. Presses made then wait for it, or a jump right after a punch would be lost. */
  step(frozen = false) {
    this.tick += 1;
    this.pollGamepad();
    if (!frozen) for (const action of ACTIONS) if (this.buffer[action] > 0) this.buffer[action] -= 1;
    // Hold a button on the screen to keep hitting. A waiting jump goes first.
    for (const action of ["punch", "kick"]) {
      this.rested[action] = this.sources.touch.has(action) ? this.rested[action] + 1 : 0;
      if (this.rested[action] > REPEAT && !(this.buffer.up > 0)) this.buffer[action] = Math.max(this.buffer[action] || 0, 1);
    }
  }

  /** True once per press; consumes the buffered input. */
  take(action) {
    if (!(this.buffer[action] > 0)) return false;
    this.buffer[action] = 0;
    return true;
  }

  peek(action) {
    return this.buffer[action] > 0;
  }

  get axis() {
    return (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0);
  }

  reset() {
    Object.values(this.sources).forEach((s) => s.clear());
    this.held = {};
    this.buffer = {};
    this.push = 1;
    this.padDirs = [];
    this.padStale = null;
  }

  destroy() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
  }
}
