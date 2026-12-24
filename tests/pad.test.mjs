import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { fromRun, padInUse, readPad, setPadSource } from "../src/platform/pad.js";

globalThis.window = { addEventListener() {}, removeEventListener() {} };
const { Input } = await import("../src/game/engine/input.js");

/** A pretend controller. `down` lists the buttons being pressed. */
const make = (id = "Xbox Wireless Controller", index = 0) => ({
  index, id, connected: true, mapping: "standard", down: [], axes: [0, 0, 0, 0],
  get buttons() {
    return Array.from({ length: 17 }, (_, i) => ({ pressed: this.down.includes(i), value: this.down.includes(i) ? 1 : 0 }));
  },
});
let pads = [];
beforeEach(() => {
  pads = [make()];
  setPadSource(() => pads);
});
const steps = (input, n) => {
  for (let i = 0; i < n; i += 1) input.step();
};
/** An Input that has seen the controller at rest. */
const playing = () => {
  const input = new Input();
  pads[0].down = [8];
  readPad();
  pads[0].down = [];
  input.step();
  return input;
};

test("a controller counts once it is used, and its brand is known", () => {
  assert.equal(readPad(), null, "plugged in but never touched");
  for (const [id, name] of [["Xbox 360 Controller (XInput STANDARD GAMEPAD)", "xbox"], ["Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)", "playstation"], ["Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)", "nintendo"], ["057e-2009-Nintendo Switch Pro Controller", "nintendo"], ["Some other pad", "xbox"]]) {
    pads[0].id = id;
    pads[0].down = [0];
    assert.equal(readPad().buttons[0], true);
    assert.equal(padInUse(), name, id);
  }
  const resting = Object.assign(make("Racing wheel", 0), { mapping: "", axes: [-1, 1, 0, 0] });
  setPadSource(() => [resting, null, make("Xbox", 2)]);
  assert.equal(readPad(), null, "a device resting off centre does not play by itself");
});

test("with two controllers the one used last plays", () => {
  pads = [make("Xbox", 0), make("DualSense", 1)];
  pads[0].down = [0];
  readPad();
  pads[0].down = [];
  pads[1].axes = [0.9, 0, 0, 0];
  assert.equal(readPad().x, 0.9);
  assert.equal(padInUse(), "playstation");
});

test("buttons and stick reach the fight", () => {
  const input = playing();
  for (const [button, action] of [[0, "up"], [1, "kick"], [2, "punch"], [3, "super"], [4, "skill1"], [5, "skill2"], [6, "dash"], [7, "dash"], [9, "pause"], [12, "up"]]) {
    pads[0].down = [button];
    input.step();
    assert.ok(input.take(action), `${button} is ${action}`);
    pads[0].down = [];
    input.step();
  }
  pads[0].axes = [0.4, 0];
  input.step();
  assert.equal(input.axis, 1);
  assert.ok(input.push < 0.6, "a light push walks slowly");
  pads[0].axes = [-1, 0];
  input.step();
  assert.ok(input.axis === -1 && input.push === 1);
  pads[0].axes = [0, -1];
  input.step();
  assert.ok(input.axis === 0 && !input.peek("up"), "up on the stick does not jump");
  pads[0].axes = [0, 1];
  input.step();
  assert.equal(input.held.down, true);
});

test("two flicks of a controller's stick dash", () => {
  const input = playing();
  for (const x of [1, 0, 1]) {
    pads[0].axes = [x, 0];
    steps(input, 5);
  }
  assert.ok(input.take("dash"));
});

test("a button still held from a menu does nothing until it is let go", () => {
  const input = playing();
  input.reset();
  pads[0].down = [0, 9];
  steps(input, 5);
  assert.ok(!input.peek("up") && !input.peek("pause"));
  pads[0].down = [];
  input.step();
  pads[0].down = [0];
  input.step();
  assert.ok(input.peek("up"));
});

test("losing the controller lets go of everything and pauses", () => {
  const input = playing();
  pads[0].axes = [1, 0];
  steps(input, 3);
  assert.equal(input.axis, 1);
  pads = [];
  input.step();
  assert.equal(input.axis, 0);
  assert.ok(input.take("pause"));
  assert.equal(padInUse(), null);
  steps(input, 20);
  assert.equal(input.peek("pause"), false, "once is enough");
});

test("an idle controller leaves the joystick on the screen alone", () => {
  const input = playing();
  input.setStick(["right"], 0.5);
  steps(input, 5);
  assert.ok(input.axis === 1 && input.push === 0.5);
});

test("RUN's controllers are read like the browser's", () => {
  const off = { pressed: false, value: 0 };
  const buttons = Object.fromEntries(["a", "b", "x", "y", "leftBumper", "rightBumper", "leftTrigger", "rightTrigger", "select", "start", "guide", "leftStick", "rightStick", "dpadUp", "dpadDown", "dpadLeft", "dpadRight"].map((n) => [n, off]));
  const run = { index: 0, id: "Backbone One", connected: true, standardMapping: true, buttons: { ...buttons, x: { pressed: true, value: 1 }, dpadLeft: { pressed: true, value: 1 } }, axes: { leftX: 0.2, leftY: -0.3, rightX: 0, rightY: 0 } };
  setPadSource(() => [fromRun(run)]);
  const pad = readPad();
  assert.deepEqual(pad.buttons.flatMap((on, i) => (on ? [i] : [])), [2, 14]);
  assert.deepEqual([pad.x, pad.y], [0.2, -0.3]);
});
