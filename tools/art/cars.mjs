// Builds the damage sheets for every car, from the side and (for the garage) from the front.
import path from "node:path";
import { Pix } from "./pix.mjs";
import { drawSide } from "./cars-side.mjs";
import { drawFront, frontShadow } from "./cars-front.mjs";
import { CARS, FRONT_CARS } from "../../src/game/data/cars.js";

function sheet(draw, id) {
  const frames = [];
  for (let d = 0; d < 3; d += 1) for (let r = 0; r < 3; r += 1) for (let h = 0; h < 3; h += 1) frames.push(draw(id, d, r, h));
  return Pix.strip(frames, 9);
}

export function buildCars(out) {
  const save = (name, pix) => pix.save(path.join(out, `cars/${name}.png`));
  for (const id of Object.keys(CARS)) save(id, sheet(drawSide, id));
  for (const id of FRONT_CARS) save(`front_${id}`, sheet(drawFront, id));
  for (const body of new Set(FRONT_CARS.map((id) => CARS[id].body))) save(`shadow_${body}`, frontShadow(body));
}
