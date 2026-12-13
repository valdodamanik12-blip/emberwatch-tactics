// Emberwatch Tactics — game state: units, the initiative turn order, rounds.
// Pure rules, no drawing: main.js owns the canvas, this owns the truth.

import { BOARD_H, BOARD_W, CLASSES, DIFFICULTIES, HEROES, TERRAIN, makeRng } from './config.js';
import { MAPS } from './maps.js';

let nextId = 1;

export function makeUnit(cls, name, side, x, y, difficulty) {
  const base = CLASSES[cls];
  const hpScale = side === 'hero' ? difficulty.heroHp : difficulty.enemyHp;
  const hp = Math.round(base.hp * hpScale);
  return {
    id: nextId++, cls, name, side, x, y,
    hp, maxHp: hp,
    move: base.move, atk: Math.round(base.atk * (side === 'raider' ? difficulty.enemyAtk : 1)),
    def: base.def, speed: base.speed, range: base.range, hit: base.hit,
    crit: base.crit, magic: base.magic, ability: base.ability,
    cooldown: 0, status: {}, // burn / slow / smoke / stun / haste -> rounds left
    moved: false, acted: false, alive: true, facing: side === 'hero' ? 1 : -1,
    kills: 0, damageDealt: 0,
  };
}

export function newGame(mapIndex = 0, difficultyKey = 'normal', seed = 20261213) {
  const difficulty = DIFFICULTIES[difficultyKey];
  const map = MAPS[mapIndex];
  const rng = makeRng(seed + mapIndex * 7919);
  const units = [];
  HEROES.forEach((hero, i) => {
    const [x, y] = map.heroes[i];
    units.push(makeUnit(hero.cls, hero.name, 'hero', x, y, difficulty));
  });
  for (const raider of map.raiders) {
    units.push(makeUnit(raider.cls, raider.name, 'raider', raider.x, raider.y, difficulty));
  }
  const state = {
    mapIndex, map, difficultyKey, difficulty, rng, units,
    round: 1, queue: [], activeId: null,
    phase: 'battle', // battle | victory | defeat
    log: [], stats: { rounds: 1, heroDamage: 0, heroKills: 0, heals: 0 },
    selectedId: null, cursor: { x: 4, y: 4 },
  };
  pushLog(state, map.intro, 'story');
  pushLog(state, `Objective: ${map.objective}`, 'story');
  startRound(state);
  return state;
}

/** Initiative: speed plus a small roll, heroes winning ties. The queue is the
 *  visible turn order — fast scouts act before slow brutes, both sides mixed. */
export function startRound(state) {
  const order = state.units
    .filter((u) => u.alive)
    .map((u) => ({ u, roll: u.speed * 10 + state.rng() * 18 + (u.side === 'hero' ? 2 : 0) }))
    .sort((a, b) => b.roll - a.roll)
    .map((entry) => entry.u.id);
  state.queue = order;
  advance(state);
}

export function unitById(state, id) {
  return state.units.find((u) => u.id === id) || null;
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function activeUnit(state) {
  return unitById(state, state.activeId);
}

export function terrainAt(state, x, y) {
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return TERRAIN[state.map.rows[y][x]];
}

export function terrainGlyph(state, x, y) {
  return state.map.rows[y][x];
}

export function pushLog(state, text, kind = 'info') {
  state.log.push({ text, kind });
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}

/** Move to the next living unit in the queue, ticking status effects at the
 *  start of its activation. Returns the unit whose turn begins, or null when
 *  a new round starts (the caller re-reads activeUnit). */
export function advance(state) {
  while (state.queue.length > 0) {
    const id = state.queue.shift();
    const unit = unitById(state, id);
    if (!unit || !unit.alive) continue;
    state.activeId = id;
    unit.moved = false;
    unit.acted = false;
    if (unit.cooldown > 0) unit.cooldown -= 1;
    tickStatus(state, unit);
    if (!unit.alive) { checkEnd(state); continue; }
    if (unit.status.stun > 0) {
      unit.status.stun = 0;
      pushLog(state, `${unit.name} is stunned and loses the turn!`, 'status');
      continue;
    }
    return unit;
  }
  state.round += 1;
  state.stats.rounds = state.round;
  pushLog(state, `— Round ${state.round} —`, 'round');
  startRound(state);
  return activeUnit(state);
}

function tickStatus(state, unit) {
  if (unit.status.burn > 0) {
    unit.status.burn -= 1;
    unit.hp -= 3;
    pushLog(state, `${unit.name} burns for 3.`, 'status');
    if (unit.hp <= 0) killUnit(state, unit, null);
  }
  for (const key of ['slow', 'smoke', 'haste']) {
    if (unit.status[key] > 0) unit.status[key] -= 1;
  }
}

export function killUnit(state, unit, killer) {
  unit.hp = 0;
  unit.alive = false;
  unit.status = {};
  pushLog(state, `${unit.name} falls!`, unit.side === 'hero' ? 'bad' : 'good');
  if (killer) {
    killer.kills += 1;
    if (killer.side === 'hero') state.stats.heroKills += 1;
  }
  checkEnd(state);
}

export function checkEnd(state) {
  if (state.phase !== 'battle') return state.phase;
  const heroesAlive = state.units.some((u) => u.alive && u.side === 'hero');
  const raidersAlive = state.units.some((u) => u.alive && u.side === 'raider');
  if (!raidersAlive) {
    state.phase = 'victory';
    pushLog(state, 'The field is yours. The Emberwatch holds!', 'good');
  } else if (!heroesAlive) {
    state.phase = 'defeat';
    pushLog(state, 'The watch has fallen…', 'bad');
  }
  return state.phase;
}

/** Effective move points after slow/haste. */
export function movePoints(unit) {
  let move = unit.move;
  if (unit.status.slow > 0) move -= 2;
  if (unit.status.haste > 0) move += 2;
  return Math.max(1, move);
}
