// Skill metadata. Behaviour lives in game/skills.js under the same id.
// The first two skills of each fighter are free; the rest are bought with gold.
export const SKILLS = {
  impactBurst: { name: "Impact Burst", cd: 7, price: 0, text: "Shockwave punch that hits everything in front of you." },
  meteorPunch: { name: "Meteor Punch", cd: 10, price: 0, text: "Launch off-screen, then crash down on the target." },
  breaker: { name: "Breaker", cd: 15, price: 350, text: "Double damage for 6 seconds." },
  accelerate: { name: "Accelerate", cd: 15, price: 350, text: "Attack and move 60% faster for 7 seconds." },

  quakeStomp: { name: "Quake Stomp", cd: 7, price: 0, text: "Stomp out shockwaves that roll in both directions." },
  titanClap: { name: "Titan Clap", cd: 8, price: 0, text: "A thunderous clap with huge range and knockback." },
  rampage: { name: "Rampage", cd: 16, price: 400, text: "+60% damage, and every hit shakes loose extra debris damage." },
  boulderToss: { name: "Boulder Toss", cd: 8, price: 400, text: "Rip a chunk out of the road and throw it. It shatters on impact." },

  lightningDash: { name: "Lightning Dash", cd: 5, price: 0, text: "Flash straight through targets, shocking them on the way." },
  thunderfall: { name: "Thunderfall", cd: 9, price: 0, text: "Five lightning bolts rain on whatever is still standing." },
  overcharge: { name: "Overcharge", cd: 15, price: 450, text: "For 7 seconds every hit arcs lightning to nearby targets." },
  ballLightning: { name: "Ball Lightning", cd: 10, price: 450, text: "A drifting orb that zaps targets while you keep fighting." },

  shurikenFan: { name: "Shuriken Fan", cd: 4, price: 0, text: "Throw five piercing stars from a safe distance." },
  shadowClones: { name: "Shadow Clones", cd: 14, price: 0, text: "Two clones copy your attacks for 7 seconds." },
  vanishStrike: { name: "Vanish Strike", cd: 8, price: 500, text: "Vanish, reappear behind the target and cut it in half." },
  paperBombs: { name: "Paper Bombs", cd: 9, price: 500, text: "Pin three tagged kunai to the target. They go off in turn." },

  flameWave: { name: "Flame Wave", cd: 6, price: 0, text: "A wall of fire that travels along the ground." },
  risingInferno: { name: "Rising Inferno", cd: 8, price: 0, text: "Spiralling uppercut that hits many times." },
  ignite: { name: "Ignite", cd: 16, price: 550, text: "For 7 seconds your burns stack and spread." },
  phoenixDive: { name: "Phoenix Dive", cd: 9, price: 550, text: "Turn into a firebird. Swoop through the target and back again." },

  rocketPunch: { name: "Rocket Punch", cd: 5, price: 0, text: "Fire your fist. It explodes, then you grow a new one." },
  laserBeam: { name: "Laser Beam", cd: 10, price: 0, text: "A sustained beam that melts through everything." },
  missileSalvo: { name: "Missile Salvo", cd: 12, price: 600, text: "Six homing missiles seek the healthiest parts." },
  drillRush: { name: "Drill Rush", cd: 9, price: 600, text: "Charge in with a giant drill and grind until something gives." },

  thousandFists: { name: "Thousand Fists", isSuper: true, text: "A blur of punches ending in one very big one." },
  worldbreaker: { name: "Worldbreaker", isSuper: true, text: "Leap up and hit the planet." },
  stormKing: { name: "Storm King", isSuper: true, text: "Become the thunderstorm." },
  thousandCuts: { name: "Thousand Cuts", isSuper: true, text: "The screen goes dark. Then it goes to pieces." },
  supernova: { name: "Supernova", isSuper: true, text: "Compress every flame, then let go." },
  orbitalStrike: { name: "Orbital Strike", isSuper: true, text: "Paint the target. Stand back." },
};
Object.entries(SKILLS).forEach(([id, skill]) => {
  skill.id = id;
});

export const LOADOUT_SIZE = 2;
