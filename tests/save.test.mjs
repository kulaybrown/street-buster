import assert from "node:assert/strict";
import { test } from "node:test";
import { WEEK } from "../src/game/data/rewards.js";
import { applyResults, claimReward, rewardState, buyFighter, buySkill, buyUpgrade, loadSave, newSave, sanitize, stageUnlocked, storeSave, toggleSkill, unlockAll } from "../src/save.js";
import { MAX_LEVEL } from "../src/game/data/upgrades.js";
import { STAGES } from "../src/game/data/stages.js";

const storage = (data = {}) => ({ getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, data });
const run = (stageId, total, cleared = true) => ({ stageId, total, cleared, endless: false, coins: 10, stats: { waves: 1 } });

test("save survives a round trip", () => {
  const s = storage();
  const save = { ...newSave(), gold: 42 };
  storeSave(save, s);
  assert.deepEqual(loadSave(s), save);
});

test("corrupt or hostile data falls back to a valid save", () => {
  assert.deepEqual(loadSave(storage({ "streetBuster.save": "{oops" })), newSave());
  const s = sanitize({ gold: -5, fighters: ["nobody"], fighter: "mek", skills: [null, "nope"], loadouts: { buster: ["laserBeam"] }, upgrades: { power: 99 }, settings: { music: 7 } });
  assert.equal(s.gold, 0);
  assert.deepEqual(s.fighters, ["buster"]);
  assert.equal(s.fighter, "buster");
  assert.deepEqual(s.loadouts.buster, newSave().loadouts.buster);
  assert.equal(s.upgrades.power, MAX_LEVEL);
  assert.equal(s.settings.music, 1);
});

test("gold and skills carry over from the first version of the game", () => {
  const s = loadSave(storage({ "streetBuster.gold": "777", "streetBuster.unlockedSkills": '["breaker","gone"]' }));
  assert.equal(s.gold, 777);
  assert.ok(s.skills.includes("breaker"));
  assert.ok(!s.skills.includes("gone"));
});

test("buying needs enough gold and happens once", () => {
  const poor = newSave();
  assert.equal(buyFighter(poor, "jade"), null);
  const rich = buyFighter({ ...poor, gold: 350 }, "jade");
  assert.equal(rich.gold, 50);
  assert.equal(rich.fighter, "jade");
  assert.equal(buyFighter({ ...rich, gold: 999 }, "jade"), null);
  assert.equal(buySkill({ ...poor, gold: 0 }, "breaker"), null);
  const maxed = { ...poor, gold: 1e6, upgrades: { ...poor.upgrades, power: MAX_LEVEL } };
  assert.equal(buyUpgrade(maxed, "power"), null);
});

test("a third skill replaces the oldest, unowned skills are refused", () => {
  const s = { ...newSave(), skills: [...newSave().skills, "breaker"] };
  assert.deepEqual(toggleSkill(s, "buster", "breaker").loadouts.buster, [s.loadouts.buster[1], "breaker"]);
  assert.equal(toggleSkill(s, "buster", "accelerate"), s);
});

test("clearing a stage unlocks the next and never lowers a record", () => {
  const [one, two] = STAGES;
  const first = applyResults(newSave(), run(one.id, one.par[1]));
  assert.equal(first.summary.stars, 3);
  assert.equal(first.summary.unlocked, two);
  assert.ok(stageUnlocked(first.save, 1) && !stageUnlocked(first.save, 2));
  const worse = applyResults(first.save, run(one.id, 100, false));
  assert.deepEqual(worse.save.stages[one.id], first.save.stages[one.id]);
  assert.ok(worse.summary.gold < first.summary.gold);
  assert.equal(applyResults(newSave(), run(one.id, 1e6, false)).save.stages[one.id].cleared, false);
});

test("unlockAll opens every stage", () => assert.ok(STAGES.every((_, i) => stageUnlocked(unlockAll(newSave()), i))));

test("the weekly reward pays once a day and forgives missed days", () => {
  let s = newSave();
  let day = 20000;
  assert.equal(claimReward(s, null), null, "no date, no reward");
  for (const [i, gold] of WEEK.entries()) {
    assert.deepEqual(rewardState(s, day), { ready: true, done: i });
    const next = claimReward(s, day);
    assert.equal(next.gold, s.gold + gold);
    assert.equal(claimReward(next, day), null, "not twice on one day");
    s = sanitize(JSON.parse(JSON.stringify(next)));
    day += 1 + (i % 3); // some days are missed
  }
  assert.deepEqual(rewardState(s, s.week.last), { ready: false, done: WEEK.length });
  assert.deepEqual(rewardState(s, day), { ready: true, done: 0 }, "a new week starts");
  assert.equal(rewardState(s, s.week.last - 1).ready, false, "travelling west does not pay twice");
  assert.equal(rewardState({ ...s, week: { claimed: 1, last: 99999 } }, day).ready, true, "a clock that was wrong once does not lock the reward");
});

test("only finished runs join the player's own leaderboard, best first", () => {
  let s = newSave();
  for (const score of [100, 900, 500]) s = applyResults(s, run("alley", score)).save;
  s = applyResults(s, run("alley", 9999, false)).save;
  assert.deepEqual(s.runs.alley.map((r) => r.score), [900, 500, 100]);
  for (let i = 0; i < 20; i += 1) s = applyResults(s, run("alley", 1000 + i)).save;
  assert.equal(s.runs.alley.length, 10);
  assert.equal(s.runs.alley[0].score, 1019);
  assert.deepEqual(sanitize({ runs: { alley: [{ score: 5, fighter: "nobody" }, null, { score: 7, fighter: "jade" }] } }).runs, { alley: [{ score: 7, fighter: "jade" }] });
});
