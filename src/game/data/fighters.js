// str/spd/tech are 1-10 and shown as bars; mult() turns them into gameplay multipliers.
export const FIGHTERS = {
  buster: {
    id: "buster", name: "BUSTER", title: "The Original", price: 0,
    str: 6, spd: 6, tech: 6, color: "#ffb02e", accent: "#f4641a",
    bio: "Hits things. Very good at it.",
    trait: { name: "Finisher", text: "Combo finishers hit 40% harder." },
    skills: ["impactBurst", "meteorPunch", "breaker", "accelerate"], superId: "thousandFists",
  },
  jade: {
    id: "jade", name: "JADE", title: "Green Machine", price: 300,
    str: 9, spd: 4, tech: 4, color: "#7ad85a", accent: "#b04bc4",
    bio: "The gym asked her to stop bringing the building.",
    trait: { name: "Unshakable", text: "Hazards can't stun her." },
    skills: ["quakeStomp", "titanClap", "rampage", "boulderToss"], superId: "worldbreaker",
  },
  volt: {
    id: "volt", name: "VOLT", title: "Live Wire", price: 500,
    str: 4, spd: 10, tech: 6, color: "#ffe14a", accent: "#36c0f0",
    bio: "Drinks batteries. Do not try this.",
    trait: { name: "Airborne", text: "Can jump a second time in mid-air." },
    skills: ["lightningDash", "thunderfall", "overcharge", "ballLightning"], superId: "stormKing",
  },
  kira: {
    id: "kira", name: "KIRA", title: "Quiet Storm", price: 800,
    str: 5, spd: 9, tech: 7, color: "#ff5a6e", accent: "#8a5ad0",
    bio: "You won't hear her. You'll hear the car.",
    trait: { name: "Weak Points", text: "20% chance to crit for double damage." },
    skills: ["shurikenFan", "shadowClones", "vanishStrike", "paperBombs"], superId: "thousandCuts",
  },
  ember: {
    id: "ember", name: "EMBER", title: "Hot Head", price: 1200,
    str: 7, spd: 6, tech: 8, color: "#ff8a3a", accent: "#ffd83a",
    bio: "Banned from every petrol station in town.",
    trait: { name: "Afterburn", text: "Every hit sets the target on fire." },
    skills: ["flameWave", "risingInferno", "ignite", "phoenixDive"], superId: "supernova",
  },
  mek: {
    id: "mek", name: "MEK-7", title: "Demolition Unit", price: 1800,
    str: 8, spd: 5, tech: 10, color: "#7ae0ff", accent: "#f08a24",
    bio: "Warranty void in all known countries.",
    trait: { name: "Heat Sinks", text: "Skills recharge 25% faster." },
    skills: ["rocketPunch", "laserBeam", "missileSalvo", "drillRush"], superId: "orbitalStrike",
  },
};

export const FIGHTER_IDS = Object.keys(FIGHTERS);
export const fighterMult = (stat) => 0.7 + stat * 0.05;
