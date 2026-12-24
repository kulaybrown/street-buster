export const UPGRADES = {
  power: { name: "Power", text: "+7% damage per level", per: 0.07 },
  speed: { name: "Speed", text: "+5% attack and move speed per level", per: 0.05 },
  focus: { name: "Focus", text: "Skills recharge 6% faster per level", per: 0.06 },
  rage: { name: "Rage", text: "Super meter fills 10% faster per level", per: 0.1 },
  clock: { name: "Overtime", text: "+3 seconds on the clock per level", per: 3 },
};
export const MAX_LEVEL = 5;
export const upgradeCost = (level) => 150 + level * 150;
