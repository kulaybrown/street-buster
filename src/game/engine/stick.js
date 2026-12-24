/**
 * Turns a joystick position into directions. x and y run from -1 to 1, y points down, and 1 is as far as the knob goes.
 * `was` is what the stick gave last time: letting go of a direction takes a little more than starting it, so a resting thumb never flickers.
 */
export function readStick(x, y, was = []) {
  const far = Math.hypot(x, y);
  if (far < (was.length ? 0.2 : 0.3)) return { dirs: [], push: 0 };
  const side = Math.abs(x) / far;
  const steep = Math.abs(y) / far;
  const had = (name) => was.includes(name);
  const dirs = [];
  const across = x < 0 ? "left" : "right";
  if (side > (had(across) ? 0.34 : 0.42)) dirs.push(across);
  // Walking with a thumb that drifts upward must not jump, so up needs a real push.
  if (y < 0 && far > 0.55 && steep > (had("up") ? 0.56 : 0.68)) dirs.push("up");
  if (y > 0 && far > 0.45 && steep > (had("down") ? 0.5 : 0.62)) dirs.push("down");
  return { dirs, push: Math.min(1, Math.max(0.45, far / 0.75)) };
}
