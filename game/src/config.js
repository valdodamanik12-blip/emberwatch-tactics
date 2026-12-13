// Emberwatch Tactics — class, terrain and balance tables.
// One clear job: every number the rules read lives here, so combat, pathing
// and the AI all agree on what a knight is and what a forest does.

export const BOARD_W = 12;
export const BOARD_H = 9;
export const TILE = 68;
export const BOARD_X = 24;
export const BOARD_Y = 84;

/** Terrain: move cost (Infinity = impassable), evasion bonus for the defender
 *  standing on it, and whether it blocks line of sight for ranged attacks. */
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, evade: 0, blocksSight: false },
  'r': { name: 'Old Road', cost: 1, evade: 0, blocksSight: false },
  'f': { name: 'Pine Forest', cost: 2, evade: 20, blocksSight: false },
  'h': { name: 'High Ground', cost: 2, evade: 5, blocksSight: false, high: true },
  'u': { name: 'Ruins', cost: 2, evade: 15, blocksSight: false },
  '~': { name: 'River', cost: Infinity, evade: 0, blocksSight: false },
  '=': { name: 'Stone Bridge', cost: 1, evade: 0, blocksSight: false },
  '#': { name: 'Broken Wall', cost: Infinity, evade: 0, blocksSight: true },
  'g': { name: 'Gatehouse', cost: 1, evade: 10, blocksSight: false },
};

/** Unit classes. range is [min, max] in Manhattan tiles; magic ignores half
 *  of the defender's armour. ability names the special action in combat.js. */
export const CLASSES = {
  knight: {
    title: 'Knight', hp: 42, move: 4, atk: 12, def: 5, speed: 6, range: [1, 1],
    hit: 88, crit: 5, magic: false, ability: 'slam',
    blurb: 'Shieldwall: adjacent allies gain +3 armour. Slam stuns.',
    colors: { cloth: '#2e6f8e', trim: '#f2c14e', skin: '#e8b48c' },
  },
  archer: {
    title: 'Archer', hp: 26, move: 5, atk: 11, def: 2, speed: 9, range: [2, 3],
    hit: 86, crit: 15, magic: false, ability: 'volley',
    blurb: 'Longbow reaches 2–3 tiles. Volley rains on a 3×3 patch.',
    colors: { cloth: '#3f7d4e', trim: '#e8e3c8', skin: '#c98d5f' },
  },
  mage: {
    title: 'Embermage', hp: 24, move: 4, atk: 14, def: 1, speed: 7, range: [1, 2],
    hit: 84, crit: 10, magic: true, ability: 'nova',
    blurb: 'Ember magic melts half of armour. Nova burns a whole knot of foes.',
    colors: { cloth: '#7a3b8f', trim: '#ff9a3c', skin: '#f0c8a0' },
  },
  cleric: {
    title: 'Cleric', hp: 28, move: 4, atk: 9, def: 3, speed: 7, range: [1, 2],
    hit: 85, crit: 5, magic: true, ability: 'mend',
    blurb: 'Mend restores 13 HP to an ally. Smite never misses the unholy.',
    colors: { cloth: '#e8e0cc', trim: '#d9a441', skin: '#a06a42' },
  },
  scout: {
    title: 'Scout', hp: 28, move: 6, atk: 10, def: 2, speed: 12, range: [1, 1],
    hit: 90, crit: 25, magic: false, ability: 'smoke',
    blurb: 'Backstab: +80% damage when an ally pins the target. Smoke veils him.',
    colors: { cloth: '#4a4e69', trim: '#9ad1d4', skin: '#e8b48c' },
  },
  brute: {
    title: 'Brute', hp: 34, move: 4, atk: 11, def: 4, speed: 5, range: [1, 1],
    hit: 80, crit: 5, magic: false, ability: null,
    blurb: 'A wall of muscle with a maul.',
    colors: { cloth: '#8e3b34', trim: '#3a2a28', skin: '#b57a52' },
  },
  skirmisher: {
    title: 'Skirmisher', hp: 22, move: 6, atk: 8, def: 2, speed: 11, range: [1, 1],
    hit: 87, crit: 15, magic: false, ability: null,
    blurb: 'Fast knives, faster feet.',
    colors: { cloth: '#a34a3a', trim: '#e0c8a8', skin: '#c98d5f' },
  },
  crossbow: {
    title: 'Crossbowman', hp: 22, move: 4, atk: 9, def: 2, speed: 6, range: [2, 3],
    hit: 82, crit: 10, magic: false, ability: null,
    blurb: 'Bolts punch through cover: ignores half of terrain evasion.',
    colors: { cloth: '#6e4a3a', trim: '#c8b898', skin: '#e8b48c' },
  },
  hexer: {
    title: 'Hexer', hp: 21, move: 4, atk: 10, def: 1, speed: 8, range: [1, 2],
    hit: 83, crit: 8, magic: true, ability: 'hex',
    blurb: 'Her hex slows a unit and saps its aim.',
    colors: { cloth: '#4a2a4e', trim: '#b45fd9', skin: '#d8b8c8' },
  },
  warlord: {
    title: 'Warlord', hp: 52, move: 4, atk: 13, def: 5, speed: 8, range: [1, 1],
    hit: 86, crit: 12, magic: false, ability: 'rally',
    blurb: 'Rally heals and hastens every raider near him. End him, end the raid.',
    colors: { cloth: '#5e1f1f', trim: '#f2c14e', skin: '#a06a42' },
  },
};

/** The five heroes of the Emberwatch, in deployment order. */
export const HEROES = [
  { cls: 'knight', name: 'Bram' },
  { cls: 'archer', name: 'Wren' },
  { cls: 'mage', name: 'Sera' },
  { cls: 'cleric', name: 'Mira' },
  { cls: 'scout', name: 'Finn' },
];

export const ABILITIES = {
  slam: { name: 'Bulwark Slam', cooldown: 3, range: [1, 1], target: 'enemy',
    text: 'Strike for full damage and stun: the target loses its next turn.' },
  volley: { name: 'Arrow Volley', cooldown: 3, range: [2, 4], target: 'tile',
    text: 'Rain arrows on a 3×3 patch: 6 damage to every foe caught in it.' },
  nova: { name: 'Ember Nova', cooldown: 3, range: [1, 3], target: 'tile',
    text: 'Detonate embers in a cross: 8 magic damage and Burn for 2 rounds.' },
  mend: { name: 'Mend', cooldown: 2, range: [0, 3], target: 'ally',
    text: 'Restore 13 HP to an ally (or yourself).' },
  smoke: { name: 'Smoke Veil', cooldown: 3, range: [0, 0], target: 'self',
    text: 'Vanish in smoke: +40 evasion until your next turn.' },
  hex: { name: 'Withering Hex', cooldown: 3, range: [1, 3], target: 'enemy',
    text: 'Slow a foe (−2 move) and sap its aim (−20 hit) for 2 rounds.' },
  rally: { name: 'War Rally', cooldown: 4, range: [0, 0], target: 'self',
    text: 'Heal nearby raiders for 8 and hasten them (+2 move this round).' },
};

export const DIFFICULTIES = {
  story: { name: 'Story', enemyHp: 0.82, enemyAtk: 0.82, heroHp: 1.18 },
  normal: { name: 'Normal', enemyHp: 1.1, enemyAtk: 1.02, heroHp: 1 },
  hard: { name: 'Hard', enemyHp: 1.2, enemyAtk: 1.12, heroHp: 1 },
};

/** Deterministic RNG so staged screenshots and replays are stable. */
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
