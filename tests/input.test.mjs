import assert from "node:assert/strict";
import { test } from "node:test";
import { readStick } from "../src/game/engine/stick.js";

// Input only listens on the window; nothing here presses real keys.
globalThis.window = { addEventListener() {}, removeEventListener() {} };
const { Input } = await import("../src/game/engine/input.js");
const steps = (input, n) => {
  for (let i = 0; i < n; i += 1) input.step();
};

test("the joystick gives the directions a thumb means", () => {
  const dirs = (x, y, was) => readStick(x, y, was).dirs.join("+");
  assert.equal(dirs(0.1, 0.1), "", "a resting thumb");
  assert.equal(dirs(0.9, 0), "right");
  assert.equal(dirs(-0.8, -0.45), "left", "drifting upward while walking does not jump");
  assert.equal(dirs(0.7, -0.7), "right+up");
  assert.equal(dirs(0, -0.9), "up");
  assert.equal(dirs(0.1, 0.8), "down");
  assert.equal(dirs(0.25, 0), "", "too little to start walking");
  assert.equal(dirs(0.25, 0, ["right"]), "right", "but enough to go on");
  assert.ok(readStick(0.4, 0).push < 0.6 && readStick(1, 0).push === 1, "a light push walks slowly");
});

test("two flicks of the joystick dash, rolling it around does not", () => {
  const input = new Input();
  for (const dirs of [["right"], [], ["right"]]) {
    input.setStick(dirs, 1);
    steps(input, 4);
  }
  assert.ok(input.take("dash"));
  input.reset();
  steps(input, 60);
  for (const dirs of [["right"], ["up"], ["right"], ["right", "up"], ["up"], ["right"]]) {
    input.setStick(dirs, 1);
    steps(input, 3);
  }
  assert.equal(input.take("dash"), false);
});

test("holding punch on the screen repeats it, a held key does not, and a jump goes first", () => {
  const input = new Input();
  const hits = (source, ticks) => {
    let n = 0;
    input.press(source, "punch");
    for (let i = 0; i < ticks; i += 1) {
      input.step();
      if (i % 10 === 0 && input.take("punch")) n += 1;
    }
    input.release(source, "punch");
    input.reset();
    return n;
  };
  assert.ok(hits("touch", 100) >= 7);
  assert.equal(hits("key", 100), 1);
  input.press("touch", "punch");
  steps(input, 40);
  input.take("punch");
  input.press("touch", "up");
  input.step();
  assert.ok(input.peek("up") && !input.peek("punch"));
});

test("one finger lifting does not cancel another source's press", () => {
  const input = new Input();
  input.press("touch", "up");
  input.setStick(["up"], 1);
  input.release("touch", "up");
  assert.equal(input.held.up, true);
  input.setStick([], 1);
  assert.equal(input.held.up, false);
});

test("a press made while a hit freezes the game waits for it", () => {
  const input = new Input();
  input.press("key", "up");
  for (let i = 0; i < 13; i += 1) input.step(true);
  assert.equal(input.peek("up"), true, "still there after the longest stop");
  for (let i = 0; i < 8; i += 1) input.step();
  assert.equal(input.peek("up"), false, "and runs out as usual once the game moves");
});
