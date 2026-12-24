import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { RUSH, STAGES } from "../src/game/data/stages.js";
import { AdBreaks } from "../src/platform/ad-breaks.js";
import { SaveKeeper } from "../src/platform/keeper.js";
import { createSignals } from "../src/platform/signals.js";

const root = new URL("../", import.meta.url);
const quietly = async (fn) => {
  const { warn } = console;
  console.warn = () => {};
  try {
    await fn();
  } finally {
    console.warn = warn;
  }
};

test("quick changes become one write with the newest save", async () => {
  const written = [];
  const keeper = new SaveKeeper(async (s) => written.push(s), { delay: 20 });
  for (let gold = 1; gold <= 5; gold += 1) keeper.put({ gold });
  await wait(60);
  assert.deepEqual(written, [{ gold: 5 }]);
  keeper.put({ gold: 6 });
  await keeper.flush();
  assert.deepEqual(written.at(-1), { gold: 6 });
});

test("a save made during a slow write is written after it, never next to it", async () => {
  let running = 0;
  const written = [];
  const keeper = new SaveKeeper(async (s) => {
    running += 1;
    assert.equal(running, 1);
    await wait(15);
    written.push(s.gold);
    running -= 1;
  });
  keeper.put({ gold: 1 });
  keeper.put({ gold: 2 });
  keeper.put({ gold: 3 });
  await wait(80);
  assert.deepEqual(written, [1, 3]);
});

test("a failed save is tried again, but not over a newer one", () => quietly(async () => {
  let fail = true;
  const written = [];
  const keeper = new SaveKeeper(async (s) => {
    if (fail) throw new Error("offline");
    written.push(s.gold);
  });
  keeper.put({ gold: 1 });
  await wait(5);
  fail = false;
  await keeper.flush();
  assert.deepEqual(written, [1]);
  fail = true;
  keeper.put({ gold: 2 });
  await wait(5);
  fail = false;
  keeper.put({ gold: 3 });
  await wait(5);
  assert.deepEqual(written, [1, 3]);
}));

test("nothing is written when the stored save could not be read", async () => {
  const keeper = new SaveKeeper(async () => assert.fail("must not write"));
  keeper.locked = true;
  keeper.put({ gold: 1 });
  await keeper.flush();
});

test("the game sleeps until every reason to sleep is gone", () => {
  const signals = createSignals();
  const log = [];
  const stop = signals.onPause(() => log.push("pause"));
  signals.onResume(() => log.push("resume"));
  signals.sleep("host");
  signals.sleep("hidden");
  signals.wake("hidden");
  assert.equal(signals.asleep, true);
  signals.wake("host");
  signals.wake("host");
  assert.equal(signals.asleep, false);
  stop();
  signals.sleep("host");
  assert.deepEqual(log, ["pause", "resume"]);
});

test("there is a ranking board for Rush and every stage", () => {
  const config = JSON.parse(readFileSync(new URL("rundot/leaderboard.config.json", root), "utf8"));
  assert.deepEqual(Object.keys(config.modes).sort(), [RUSH, ...STAGES].map((s) => s.id).sort());
});

test("only run.js touches the RUN SDK, and only web.js the browser's storage", () => {
  const src = new URL("src/", root);
  const using = (word) => readdirSync(src, { recursive: true }).map((f) => f.replaceAll("\\", "/")).filter((f) => /\.jsx?$/.test(f) && readFileSync(new URL(f, src), "utf8").includes(word));
  assert.deepEqual(using("rundot-game-sdk"), ["platform/run.js"]);
  assert.deepEqual(using("localStorage"), ["platform/web.js"]);
});

test("the store thumbnail is a 512 x 512 JPG", () => {
  const file = new URL("public/thumbnail.jpg", root);
  assert.ok(existsSync(file));
  const jpg = readFileSync(file);
  assert.equal(jpg.readUInt16BE(0), 0xffd8);
  // Walk the segments to the frame header, which holds the size.
  let at = 2;
  while (![0xc0, 0xc1, 0xc2].includes(jpg[at + 1])) at += 2 + jpg.readUInt16BE(at + 2);
  assert.deepEqual([jpg.readUInt16BE(at + 7), jpg.readUInt16BE(at + 5)], [512, 512]);
});

test("ads between runs are rare and never close together", () => {
  const minute = 60000;
  const breaks = new AdBreaks({ first: 3, every: 3, gap: 3 * minute });
  let shown = 0;
  for (let run = 1; run <= 12; run += 1) {
    breaks.runDone();
    if (run < 3) assert.equal(breaks.due(run * minute), false, "not for new arrivals");
    if (breaks.due(run * minute)) {
      breaks.shown(run * minute);
      shown += 1;
    }
  }
  assert.equal(shown, 4);
  breaks.runDone();
  breaks.runDone();
  breaks.runDone();
  assert.equal(breaks.due(12 * minute + 1000), false, "three quick runs are not enough");
});
