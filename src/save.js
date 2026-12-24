import { FIGHTERS, FIGHTER_IDS } from "./game/data/fighters.js";
import { LOADOUT_SIZE, SKILLS } from "./game/data/skills.js";
import { RUSH, STAGES, STAGE_BY_ID, rankFor, starsFor } from "./game/data/stages.js";
import { WEEK } from "./game/data/rewards.js";
import { MAX_LEVEL, UPGRADES, upgradeCost } from "./game/data/upgrades.js";

const KEY = "streetBuster.save";
const LEGACY = { gold: "streetBuster.gold", highScore: "streetBuster.highScore", skills: "streetBuster.unlockedSkills" };
const RANKS = ["D", "C", "B", "A", "S"];
const RUNS_KEPT = 10; // own best runs remembered for each stage

const freeSkills = (id) => FIGHTERS[id].skills.filter((s) => SKILLS[s].price === 0);

export function newSave() {
  return {
    version: 2,
    gold: 0,
    fighter: "buster",
    fighters: ["buster"],
    skills: FIGHTER_IDS.flatMap(freeSkills),
    loadouts: Object.fromEntries(FIGHTER_IDS.map((id) => [id, freeSkills(id).slice(0, LOADOUT_SIZE)])),
    upgrades: Object.fromEntries(Object.keys(UPGRADES).map((k) => [k, 0])),
    stages: {},
    rush: { best: 0, rounds: 0 },
    runs: {}, // stage id or "rush" -> best runs, highest first: { score, fighter }
    week: { claimed: 0, last: 0 }, // weekly reward: days claimed this week, and the calendar day of the last claim
    settings: { music: 0.6, sfx: 0.8, vibration: true, scanlines: true },
    seenHelp: false,
  };
}

const count = (v, max = Infinity) => (Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0);

/** Accepts anything, returns a valid save. Unknown ids and broken values are dropped. */
export function sanitize(raw) {
  const base = newSave();
  if (!raw || typeof raw !== "object") return base;
  const list = (v) => (Array.isArray(v) ? v : []);
  const save = {
    ...base,
    gold: count(raw.gold),
    fighters: [...new Set(["buster", ...list(raw.fighters).filter((id) => FIGHTERS[id])])],
    skills: [...new Set([...base.skills, ...list(raw.skills).filter((id) => SKILLS[id] && !SKILLS[id].isSuper)])],
    rush: { best: count(raw.rush?.best), rounds: count(raw.rush?.rounds) },
    seenHelp: Boolean(raw.seenHelp),
  };
  save.fighter = save.fighters.includes(raw.fighter) ? raw.fighter : "buster";
  for (const id of FIGHTER_IDS) {
    const picked = list(raw.loadouts?.[id]).filter((s) => FIGHTERS[id].skills.includes(s) && save.skills.includes(s));
    if (picked.length) save.loadouts[id] = [...new Set(picked)].slice(0, LOADOUT_SIZE);
  }
  for (const k of Object.keys(UPGRADES)) save.upgrades[k] = count(raw.upgrades?.[k], MAX_LEVEL);
  for (const { id } of STAGES) {
    const s = raw.stages?.[id];
    if (s) save.stages[id] = { best: count(s.best), stars: count(s.stars, 3), rank: RANKS.includes(s.rank) ? s.rank : "D", cleared: Boolean(s.cleared) };
  }
  for (const { id } of [...STAGES, RUSH]) {
    const runs = list(raw.runs?.[id]).filter((r) => count(r?.score) && FIGHTERS[r.fighter]).map((r) => ({ score: count(r.score), fighter: r.fighter }));
    if (runs.length) save.runs[id] = runs.sort((a, b) => b.score - a.score).slice(0, RUNS_KEPT);
  }
  save.week = { claimed: count(raw.week?.claimed, WEEK.length), last: count(raw.week?.last) };
  const volume = (v, d) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);
  const st = raw.settings || {};
  save.settings = { music: volume(st.music, 0.6), sfx: volume(st.sfx, 0.8), vibration: st.vibration !== false, scanlines: st.scanlines !== false };
  return save;
}

/** Carry gold, bought skills and the high score over from the first version of the game. */
export function migrateLegacy(storage) {
  const save = newSave();
  const old = storage.getItem(LEGACY.gold);
  if (old === null && storage.getItem(LEGACY.highScore) === null) return save;
  save.gold = count(Number(old));
  try {
    const ids = JSON.parse(storage.getItem(LEGACY.skills) || "[]");
    if (Array.isArray(ids)) save.skills = [...new Set([...save.skills, ...ids.filter((id) => SKILLS[id] && !SKILLS[id].isSuper)])];
  } catch {
    // Unreadable legacy data is simply skipped.
  }
  return save;
}

/** `storage` works like the browser's: getItem and setItem. */
export function loadSave(storage) {
  try {
    const raw = storage.getItem(KEY);
    return raw ? sanitize(JSON.parse(raw)) : migrateLegacy(storage);
  } catch {
    return newSave();
  }
}

export function storeSave(save, storage) {
  try {
    storage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Private mode or full storage: keep playing without persistence.
  }
}

/** Everything open, for testing: add ?unlock=all to the URL. Never written to disk. */
export function unlockAll(save) {
  return {
    ...save,
    gold: Math.max(save.gold, 9999),
    fighters: [...FIGHTER_IDS],
    skills: Object.keys(SKILLS).filter((id) => !SKILLS[id].isSuper),
    stages: Object.fromEntries(STAGES.map((s) => [s.id, save.stages[s.id] || { best: 0, stars: 0, rank: "D", cleared: true }])),
  };
}

export const stageUnlocked = (save, index) => index === 0 || Boolean(save.stages[STAGES[index - 1].id]?.cleared);
export const totalStars = (save) => STAGES.reduce((n, s) => n + (save.stages[s.id]?.stars || 0), 0);

export function buyFighter(save, id) {
  const { price } = FIGHTERS[id];
  if (save.fighters.includes(id) || save.gold < price) return null;
  return { ...save, gold: save.gold - price, fighters: [...save.fighters, id], fighter: id };
}

export function buySkill(save, id) {
  const { price } = SKILLS[id];
  if (save.skills.includes(id) || save.gold < price) return null;
  return { ...save, gold: save.gold - price, skills: [...save.skills, id] };
}

export function buyUpgrade(save, id) {
  const level = save.upgrades[id];
  const price = upgradeCost(level);
  if (level >= MAX_LEVEL || save.gold < price) return null;
  return { ...save, gold: save.gold - price, upgrades: { ...save.upgrades, [id]: level + 1 } };
}

/** Toggle a skill in a fighter's loadout; a third pick replaces the oldest one. */
export function toggleSkill(save, fighter, id) {
  if (!save.skills.includes(id) || !FIGHTERS[fighter].skills.includes(id)) return save;
  const now = save.loadouts[fighter];
  const next = now.includes(id) ? now.filter((s) => s !== id) : [...now, id].slice(-LOADOUT_SIZE);
  return { ...save, loadouts: { ...save.loadouts, [fighter]: next } };
}

/** Where the player is in the weekly reward. `day` counts calendar days; it is null when the date is not known. */
export function rewardState(save, day) {
  const { claimed, last } = save.week;
  // A date well before the last claim means the clock was wrong back then, so it must not lock the player out.
  const ready = day !== null && (day > last || day < last - 1);
  return { ready, done: ready ? claimed % WEEK.length : claimed };
}

/** Takes today's gold, or returns null when there is none to take. */
export function claimReward(save, day) {
  const { ready, done } = rewardState(save, day);
  if (!ready) return null;
  return { ...save, gold: save.gold + WEEK[done], week: { claimed: done + 1, last: day } };
}

/** The player's own leaderboard: finished runs only, the best ones first. */
function addRun(save, results) {
  const board = results.endless ? RUSH.id : results.stageId;
  if (!results.total || !(results.cleared || results.endless)) return save.runs;
  const runs = [...(save.runs[board] || []), { score: results.total, fighter: save.fighter }];
  return { ...save.runs, [board]: runs.sort((a, b) => b.score - a.score).slice(0, RUNS_KEPT) };
}

/** Turn a finished run into gold, stars and records. Returns the new save plus a summary. */
export function applyResults(before, results) {
  const save = { ...before, runs: addRun(before, results) };
  if (results.endless) {
    const record = results.total > save.rush.best;
    const gold = results.coins + Math.floor(results.total / 400);
    return {
      save: { ...save, gold: save.gold + gold, rush: { best: Math.max(save.rush.best, results.total), rounds: Math.max(save.rush.rounds, results.stats.waves) } },
      summary: { gold, record, rank: rankFor(results.total, RUSH.par), stars: starsFor(results.total, RUSH.par), firstClear: false, unlocked: null },
    };
  }
  const stage = STAGE_BY_ID[results.stageId];
  const index = STAGES.indexOf(stage);
  const old = save.stages[stage.id];
  const rank = rankFor(results.total, stage.par, results.cleared);
  const stars = starsFor(results.total, stage.par, results.cleared);
  const firstClear = results.cleared && !old?.cleared;
  const gold = results.coins * 2 + Math.floor(results.total / (results.cleared ? 180 : 360)) + (firstClear ? stage.reward : 0);
  const entry = {
    best: Math.max(old?.best || 0, results.total),
    stars: Math.max(old?.stars || 0, stars),
    rank: RANKS[Math.max(RANKS.indexOf(old?.rank || "D"), RANKS.indexOf(rank))],
    cleared: Boolean(old?.cleared || results.cleared),
  };
  return {
    save: { ...save, gold: save.gold + gold, stages: { ...save.stages, [stage.id]: entry } },
    summary: { gold, rank, stars, firstClear, record: results.total > (old?.best || 0), unlocked: firstClear ? STAGES[index + 1] || null : null },
  };
}
