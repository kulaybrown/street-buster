/**
 * The game controller. Menus and fights both read it here, so they agree on which one is in use and what its buttons are called.
 * Buttons are numbered as browsers do it (the "standard gamepad"), by their place: 0 is the bottom one of the four on the right.
 */
const STANDARD = ["a", "b", "x", "y", "leftBumper", "rightBumper", "leftTrigger", "rightTrigger", "select", "start", "leftStick", "rightStick", "dpadUp", "dpadDown", "dpadLeft", "dpadRight"];
const fromBrowser = () => [...(globalThis.navigator?.getGamepads?.() ?? [])];

/** What is printed on the buttons. The four on the right of a PlayStation controller are drawn as shapes. */
export const PAD_LABELS = {
  xbox: { 0: "A", 1: "B", 2: "X", 3: "Y", 4: "LB", 5: "RB", 6: "LT", 7: "RT", 9: "MENU" },
  playstation: { 0: "CROSS", 1: "CIRCLE", 2: "SQUARE", 3: "TRIANGLE", 4: "L1", 5: "R1", 6: "L2", 7: "R2", 9: "OPTIONS" },
  nintendo: { 0: "B", 1: "A", 2: "Y", 3: "X", 4: "L", 5: "R", 6: "ZL", 7: "ZR", 9: "+" },
};
const brand = (id = "") => {
  if (/054c|dualsense|dualshock|playstation|\bps[345]\b/i.test(id)) return "playstation";
  return /057e|nintendo|switch|joy-?con|^pro controller/i.test(id) ? "nintendo" : "xbox";
};

let source = fromBrowser;
let current = null; // the index of the controller that was used last
let inUse = null; // its brand while the player plays with it, null after a key or a tap
const listeners = new Set();

const use = (kind) => {
  if (inUse === kind) return;
  inUse = kind;
  listeners.forEach((f) => f());
};

/** Another place to read controllers from. It gives a list like navigator.getGamepads() does. */
export function setPadSource(read) {
  source = read || fromBrowser;
  current = null;
  use(null);
}
/** Turns one of RUN's controllers, whose buttons have names, into a browser one. */
export const fromRun = (pad) => ({ index: pad.index, id: pad.id, connected: pad.connected, mapping: pad.standardMapping ? "standard" : "", buttons: STANDARD.map((name) => pad.buttons[name]), axes: [pad.axes.leftX, pad.axes.leftY, pad.axes.rightX, pad.axes.rightY] });

/**
 * The controller in the player's hands: { buttons: [true, ...], x, y, scroll }, or null. `scroll` is the right stick, up or down.
 * One that was never touched does not count: some devices call themselves controllers and rest with a stick in a corner.
 */
export function readPad() {
  let found = null;
  for (const pad of source()) {
    if (!pad?.connected) continue;
    const buttons = Array.from(pad.buttons, (b) => Boolean(b && (b.pressed || b.value > 0.5)));
    const [x = 0, y = 0, , scroll = 0] = pad.axes;
    const busy = buttons.includes(true) || (pad.mapping === "standard" && Math.hypot(x, y) > 0.5);
    if (busy) {
      current = pad.index;
      use(brand(pad.id));
    }
    if (pad.index === current && (busy || !found)) found = { buttons, x, y, scroll: pad.mapping === "standard" ? scroll : 0 };
  }
  if (!found && current !== null) {
    current = null;
    use(null);
  }
  return found;
}

/** The brand of the controller being played with, or null when it is keys or fingers. */
export const padInUse = () => inUse;
export const onPadInUse = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** A real key or tap means the player has put the controller down. */
export function watchHands(target = window) {
  for (const type of ["keydown", "pointerdown"]) target.addEventListener(type, (e) => e.isTrusted && use(null), true);
}
