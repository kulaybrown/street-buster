/**
 * The RUN.world version: `npm run dev:run` and `npm run build:run`. Docs: https://series-1.gitbook.io/rundot-docs
 *
 * This is the only file that may use the RUN SDK. Its licence allows it in the RUN version of a game and nowhere else, so it must
 * not end up in the GitHub Pages build. Any SDK call can fail, and RUN closes a game over an unhandled rejection: catch every one.
 */
import RundotGameAPI from "@series-inc/rundot-game-sdk/api";
import { newSave, sanitize } from "../save.js";
import { dayOf } from "./day.js";
import { fromRun, setPadSource } from "./pad.js";
import { createSignals } from "./signals.js";

const KEY = "save";
const warn = (what) => (error) => console.warn(`[RUN] ${what}`, error);
/** For calls whose answer the game does not need. */
const send = (what, call) => {
  try {
    Promise.resolve(call()).catch(warn(what));
  } catch (error) {
    warn(what)(error);
  }
};
/** For facts about the device, which throw when the host never answered. */
const ask = (what, call, fallback) => {
  try {
    return call();
  } catch (error) {
    warn(what)(error);
    return fallback;
  }
};
const pause = (ms) => new Promise((resolve) => {
  setTimeout(resolve, ms);
});

const signals = createSignals();
signals.watchPage();
ask("lifecycles", () => {
  const { lifecycles } = RundotGameAPI;
  lifecycles.onPause(() => signals.sleep("host"));
  lifecycles.onResume(() => signals.wake("host"));
  lifecycles.onBackButton(() => signals.back());
});
// A last safety net, as the docs advise.
window.addEventListener("unhandledrejection", (event) => {
  warn("unhandled")(event.reason);
  event.preventDefault();
});

// Some phone apps can't read controllers in the page itself, so RUN does it. Hosts that are too old for that leave it to the browser.
if (ask("controllers", () => RundotGameAPI.gamepad.isSupported(), false)) setPadSource(() => ask("controllers", () => RundotGameAPI.gamepad.getGamepads().map(fromRun), []));

const haptics = ask("haptics", () => RundotGameAPI.system.getDevice().haptics, null);
let fullscreen = false;
ask("fullscreen", () => RundotGameAPI.system.onFullscreenStateChange((state) => {
  fullscreen = state.active;
}));
let lastBuzz = 0;
const stepsSent = new Set();

export const platform = Object.assign(signals, {
  online: true,
  vibrates: Boolean(haptics?.supported && haptics.enabled),
  saveDelay: 1500, // cloud writes are rate limited

  /** Throws when the cloud can't be read, because an unread save must never be overwritten. No save at all means a new player. */
  async load() {
    let text;
    for (let attempt = 1; ; attempt += 1) {
      try {
        text = await RundotGameAPI.appStorage.getItem(KEY);
        break;
      } catch (error) {
        if (attempt === 3) throw error;
        await pause(error?.retryAfterMs || attempt * 700);
      }
    }
    if (!text) return newSave();
    try {
      return sanitize(JSON.parse(text));
    } catch (error) {
      // Damaged beyond reading. Keep a copy, so it can still be repaired, and start again.
      warn("save")(error);
      await RundotGameAPI.appStorage.setItem(`${KEY}-damaged`, text);
      return newSave();
    }
  },
  store: (save) => RundotGameAPI.appStorage.setItem(KEY, JSON.stringify(save)),

  quit: () => send("quit", () => RundotGameAPI.requestPopOrQuit()),

  /** kind: "medium", "heavy" or "success". */
  vibrate(kind) {
    const now = performance.now();
    if (!this.vibrates || now - lastBuzz < 140) return;
    lastBuzz = now;
    send("vibrate", () => RundotGameAPI.triggerHapticAsync(kind));
  },

  track: (name, params) => send(name, () => RundotGameAPI.analytics.recordCustomEvent(name, params)),
  /** Every step counts once per visit. */
  funnel(step, name) {
    if (stepsSent.has(step)) return;
    stepsSent.add(step);
    send(name, () => RundotGameAPI.analytics.trackFunnelStep(step, name, "onboarding", 1));
  },

  /** Today, by the server's clock, so changing the phone's date does not hand out rewards. Null when it can't be asked. */
  async today() {
    try {
      const { serverTime } = await RundotGameAPI.requestTimeAsync();
      return dayOf(serverTime);
    } catch (error) {
      warn("time")(error);
      return null;
    }
  },

  /** RUN shows ads in its phone app only. Where it does not, the game must not offer any. */
  hasAds: () => ask("ads", () => RundotGameAPI.capabilities.ads === true, false),
  /** kind: "reward" for an ad the player chooses to watch, "break" for one between two runs. */
  async adReady(kind) {
    try {
      const { ads } = RundotGameAPI;
      return Boolean(await (kind === "reward" ? ads.isRewardedAdReadyAsync() : ads.isInterstitialAdReadyAsync()));
    } catch (error) {
      warn("ad")(error);
      return false;
    }
  },
  /** Shows an ad with the game asleep. True for a "reward" ad only when it was watched to its end. */
  async showAd(kind, id, name) {
    const { ads } = RundotGameAPI;
    const options = { adDisplayId: id, adDisplayName: name };
    signals.sleep("ad");
    try {
      return (await (kind === "reward" ? ads.showRewardedAdAsync(options) : ads.showInterstitialAd(options))) === true;
    } catch (error) {
      warn("ad")(error);
      return false;
    } finally {
      signals.wake("ad");
    }
  },

  /** One board per stage, plus Rush, each for this week and for all time. Gives the new world ranks, where the score beat the player's best. */
  async submitScore({ board, score, seconds, fighter }) {
    const send = async (period) => {
      try {
        const result = await RundotGameAPI.leaderboard.submitScore({ mode: board, period, score, duration: Math.max(5, Math.round(seconds)), metadata: { fighter } });
        return (result.accepted && result.rank) || null;
      } catch (error) {
        warn("score")(error);
        return null;
      }
    };
    return { alltime: await send("alltime"), weekly: await send("weekly") };
  },
  async topScores(board, period) {
    const { context } = await RundotGameAPI.leaderboard.getPodiumScores({ mode: board, period, topCount: 10, contextAhead: 0, contextBehind: 0 });
    const row = (e) => ({ rank: e.rank, name: e.username, score: e.score, fighter: e.metadata?.fighter, mine: e.profileId === context.playerEntry?.profileId });
    return { rows: context.topEntries.map(row), me: context.playerEntry ? row(context.playerEntry) : null };
  },

  canFullscreen: () => ask("fullscreen", () => RundotGameAPI.system.canFullscreen(), false),
  toggleFullscreen: () => send("fullscreen", () => (fullscreen ? RundotGameAPI.system.exitFullscreen() : RundotGameAPI.system.requestFullscreen())),
});
