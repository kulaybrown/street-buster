// Draws everything in public/art. All of it is code: nothing is read from art/source.
// Usage: npm run art            (everything)
//        npm run art fighters   (one group)
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const out = path.join(root, "public/art");

const groups = {
  fighters: async () => (await import("./fighters.mjs")).buildFighters(out),
  cars: async () => (await import("./cars.mjs")).buildCars(out),
  targets: async () => (await import("./targets.mjs")).buildTargets(out),
  backgrounds: async () => (await import("./backgrounds.mjs")).buildBackgrounds(out),
  effects: async () => (await import("./effects.mjs")).buildEffects(out),
  icons: async () => (await import("./icons.mjs")).buildIcons(out),
};

const wanted = process.argv.slice(2);
for (const [name, build] of Object.entries(groups)) {
  if (wanted.length && !wanted.includes(name)) continue;
  const t = Date.now();
  await build();
  console.log(`art: ${name} (${Date.now() - t}ms)`);
}
