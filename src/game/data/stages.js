// `par` is the score needed for 2 and 3 stars. Rank letters are derived from the same numbers.
export const STAGES = [
  { id: "alley", name: "CRATE CRUSHER", place: "Back Alley", bg: "alley", time: 60, music: "street", ambient: "motes", tough: 1.15, par: [30000, 50000], reward: 200, goal: "Smash every crate", tip: "TNT has a short fuse. Hit it, then dash away." },
  { id: "garage", name: "HOT HATCH", place: "City Garage", bg: "garage", time: 60, music: "hotrod", ambient: "motes", par: [48000, 80000], reward: 220, goal: "Wreck three cars, part by part", tip: "Jump on the roof and kick down to cave it in." },
  { id: "docks", name: "BARREL BLITZ", place: "Harbour Pier", bg: "docks", time: 60, music: "shanty", ambient: "gulls", par: [22000, 38000], reward: 240, goal: "Break 40 barrels", tip: "Red barrels blow up whatever is near them." },
  { id: "site", name: "WALL BREAKER", place: "Tower Site", bg: "site", time: 75, music: "hammer", ambient: "dust", par: [45000, 78000], reward: 260, goal: "Bring down every wall", tip: "Knock out the bottom bricks and gravity does the rest." },
  { id: "neon", name: "ARCADE RIOT", place: "Neon Street", bg: "neon", time: 75, music: "neon", ambient: "rain", tough: 1.35, par: [38000, 65000], reward: 280, goal: "Trash the whole street", tip: "A broken hydrant will launch you." },
  { id: "scrapyard", name: "MUSCLE MELTDOWN", place: "Scrapyard", bg: "scrapyard", time: 75, music: "scrap", ambient: "dust", par: [46000, 78000], reward: 320, goal: "Total both muscle cars", tip: "Falling junk hurts the car too." },
  { id: "cage", name: "CURSED IDOL", place: "The Cage", bg: "cage", time: 80, music: "ritual", ambient: "embers", par: [22000, 38000], reward: 360, goal: "Break the orbs, then the idol", tip: "The idol can't be hurt while an orb is alive." },
  { id: "foundry", name: "SCRAP TITAN", place: "The Foundry", bg: "foundry", time: 110, music: "titan", ambient: "embers", par: [36000, 62000], reward: 600, goal: "Tear off its arms, then hit the core", tip: "Punch the cannon shells to send them back.", boss: true },
];
export const STAGE_BY_ID = Object.fromEntries(STAGES.map((s) => [s.id, s]));

export const RUSH = {
  id: "rush", name: "RUSH MODE", place: "Everywhere", time: 45, music: "heat", goal: "Every break adds time",
  tip: "Bigger targets give more time back.", reward: 0, par: [120000, 240000], endless: true,
};

export function rankFor(score, par, cleared = true) {
  if (!cleared) return "D";
  if (score >= par[1] * 1.3) return "S";
  if (score >= par[1]) return "A";
  if (score >= par[0]) return "B";
  return "C";
}
export const starsFor = (score, par, cleared = true) => (!cleared ? 0 : score >= par[1] ? 3 : score >= par[0] ? 2 : 1);
