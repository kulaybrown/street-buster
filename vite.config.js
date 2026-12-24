import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/** `--mode run` makes the RUN.world version. Everything else is the plain web version, which contains none of the RUN SDK. */
export default defineConfig(async ({ command, mode }) => {
  const run = mode === "run";
  // RUN serves the game from a folder it picks, GitHub Pages from https://<user>.github.io/street-buster/.
  const place = run ? { base: "./", outDir: "dist-run" } : { base: "/street-buster/", outDir: "dist" };
  const plugins = [react()];
  if (run) {
    // RUN can lend its own copy of React to a game. Ours travels with the game, so it can't change underneath it.
    process.env.RUNDOT_GAME_DISABLE_EMBEDDED_LIBS ??= "true";
    const sdk = await import("@series-inc/rundot-game-sdk/vite");
    plugins.push(sdk.rundotGameLibrariesPlugin());
    if (command === "serve") plugins.push(sdk.rundotGamePlaygroundPlugin());
  }
  return {
    plugins,
    base: place.base,
    resolve: { alias: { "@platform": fileURLToPath(new URL(`./src/platform/${run ? "run" : "web"}.js`, import.meta.url)) } },
    build: {
      outDir: place.outDir,
      // Fonts stay separate files instead of being inlined into the CSS.
      assetsInlineLimit: 0,
    },
  };
});
