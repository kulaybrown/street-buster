/**
 * The plain web version: `npm run dev`, and `npm run build` for GitHub Pages. Saves live in this browser, and nothing is online.
 * vite.config.js decides whether "@platform" means this file or run.js. Both offer the same things.
 */
import { loadSave, storeSave } from "../save.js";
import { dayOf } from "./day.js";
import { createSignals } from "./signals.js";

const signals = createSignals();
signals.watchPage();

export const platform = Object.assign(signals, {
  online: false, // world ranking
  vibrates: false,
  saveDelay: 0,
  load: async () => loadSave(window.localStorage), // @rundot-ignore-storage
  store: async (save) => storeSave(save, window.localStorage), // @rundot-ignore-storage
  quit() {},
  vibrate() {},
  track() {},
  funnel() {},
  today: async () => dayOf(Date.now()),
  hasAds: () => false,
  adReady: async () => false,
  showAd: async () => false,
  submitScore: async () => ({}),
  topScores: async () => ({ rows: [], me: null }),
  canFullscreen: () => false,
  toggleFullscreen() {},
});
