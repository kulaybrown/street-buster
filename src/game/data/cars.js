/**
 * Every smashable car. The art generator (tools/art) and the game both read this file,
 * so the artwork, the hit boxes and the places you can stand always line up.
 *
 * Cars that drive in are drawn from the side; cars parked in the garage face the player (see cars-front.js).
 * Every sheet holds 27 frames, 9 per row: door damage * 9 + roof damage * 3 + hood damage,
 * each 0 (fine), 1 (dented) or 2 (wrecked).
 */
import { frontView } from "./cars-front.js";

export const SIDE_W = 138;
export const SIDE_H = 72;
export const SIDE_GROUND = 69; // sprite row that sits on the floor

/** Side view shapes: y of the hood and roof, where the cabin starts and ends, wheel positions. */
export const SIDE_BODIES = {
  hatch: { hood: 35, cowl: 47, roof: 12, cabin: [60, 112], deck: 34, wheels: [30, 107], radius: [11, 11] },
  sedan: { hood: 36, cowl: 44, roof: 14, cabin: [58, 98], deck: 35, wheels: [29, 108], radius: [11, 11] },
  lowrider: { hood: 38, cowl: 50, roof: 19, cabin: [64, 98], deck: 37, wheels: [30, 108], radius: [11, 11] },
  muscle: { hood: 37, cowl: 58, roof: 18, cabin: [72, 100], deck: 36, wheels: [28, 107], radius: [11, 13] },
};

/** paint = [shine, light, base, dark, deep]. lights = flashing roof lamps in the side view: [x, y, w, h, glow]. */
export const CARS = {
  racer: { body: "hatch", decal: "racer", paint: ["#ffb3a0", "#ff5a4a", "#e02838", "#a51630", "#5e0d26"], accent: "#ffffff" },
  racerBlue: { body: "hatch", decal: "racer", paint: ["#b8ecff", "#4cb4ff", "#2476e0", "#1a4aa8", "#152a66"], accent: "#ffd83a" },
  racerGreen: { body: "hatch", decal: "racer", paint: ["#e2ffb0", "#8fe04a", "#46ac3c", "#287a3c", "#164a30"], accent: "#ffffff" },
  taxi: { body: "sedan", decal: "taxi", paint: ["#fff6b0", "#ffd94a", "#f5b020", "#c47a14", "#74420f"], accent: "#17141f" },
  police: { body: "sedan", decal: "police", paint: ["#8f9ac4", "#4c5680", "#2c3354", "#1c203a", "#0f1124"], accent: "#f2f4fa", lights: [[67, 10, 11, 3, "rgba(255,48,64,0.55)"], [80, 10, 11, 3, "rgba(58,122,255,0.6)"]] },
  lowrider: { body: "lowrider", decal: "lowrider", paint: ["#f3c0ff", "#b45cf0", "#7a2fc8", "#50209a", "#2c1260"], accent: "#ff5ab0" },
  lowriderTeal: { body: "lowrider", decal: "lowrider", paint: ["#c8fff0", "#4ae0c0", "#18a898", "#107478", "#0c4450"], accent: "#ffb03a" },
  inferno: { body: "muscle", decal: "flames", paint: ["#8a86a4", "#4a475e", "#2a2838", "#1a1824", "#0f0d17"], accent: "#ff8a1e" },
  toxic: { body: "muscle", decal: "stripes", paint: ["#f0ffa0", "#b8f03a", "#7cc81e", "#4c8c1c", "#28501a"], accent: "#17141f" },
};

/** Cars that also have front-facing art. */
export const FRONT_CARS = ["racer", "taxi", "lowrider"];

function sideView(body) {
  const b = SIDE_BODIES[body];
  const split = Math.round((b.cowl + b.cabin[0]) / 2) - 2;
  return {
    w: SIDE_W, h: SIDE_H, ground: SIDE_GROUND, base: [5, SIDE_W - 5], step: Math.max(b.hood, b.deck),
    roof: b.roof, cabin: b.cabin, sink: [0, 4, 12], vent: [28, b.hood - 2], wheels: b.wheels,
    boxes: {
      hood: [2, b.hood - 12, split, SIDE_GROUND],
      door: [split, b.hood - 12, SIDE_W - 4, SIDE_GROUND],
      roof: [b.cowl, b.roof - 12, SIDE_W - 14, b.roof + 13],
    },
  };
}

/** Everything the game needs to place one car: sprite size, floors to stand on and the boxes you can hit. */
export function carView(id, view) {
  const { body } = CARS[id];
  return view === "front"
    ? { ...frontView(body), sheet: `cars/front_${id}`, shadow: `cars/shadow_${body}` }
    : { ...sideView(body), sheet: `cars/${id}` };
}
