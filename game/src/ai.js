// Emberwatch Tactics — the raider AI.
// Each raider scores every tile it can reach by the best attack available
// from there (expected damage, kills, focus on the wounded), discounted by
// how much return fire the tile invites. Abilities fire when they pay off:
// hexes on the strongest hero, rallies when the band is hurt.

import { abilityArea, forecast } from './combat.js';
import { attackableFrom, manhattan, movementRange, ringTiles } from './pathing.js';
import { terrainAt, unitAt } from './state.js';

/** Expected value of attacking `target` for `unit`, from the forecast. */
function attackValue(state, unit, target) {
  const shot = forecast(state, unit, target);
  const expected = (shot.hit / 100) * (shot.damage + (shot.crit / 100) * (shot.critDamage - shot.damage));
  let value = expected;
  if (shot.damage >= target.hp) value += 14 + (shot.hit / 100) * 10; // secure the kill
  value += (1 - target.hp / target.maxHp) * 5; // focus the wounded
  if (target.cls === 'cleric' || target.cls === 'mage') value += 3; // hunt the soft targets
  if (shot.counter) value -= (shot.counter.hit / 100) * shot.counter.damage * 0.55;
  return value;
}

/** How dangerous standing on (x, y) is: heroes who could hit that tile next. */
function exposure(state, unit, x, y) {
  let danger = 0;
  for (const hero of state.units) {
    if (!hero.alive || hero.side === unit.side) continue;
    const reach = hero.move + hero.range[1];
    if (manhattan(hero.x, hero.y, x, y) <= reach) danger += hero.atk * 0.1;
  }
  const terrain = terrainAt(state, x, y);
  if (terrain) danger -= terrain.evade * 0.05;
  return danger;
}

/** Plan one raider activation: {moveTo: {x,y,path}|null, action} where action
 *  is {kind:'attack', targetId} | {kind:'ability', x, y} | {kind:'wait'}. */
export function planActivation(state, unit) {
  const heroes = state.units.filter((u) => u.alive && u.side !== unit.side);
  if (heroes.length === 0) return { moveTo: null, action: { kind: 'wait' } };

  // Ability first when it clearly pays.
  if (unit.ability === 'rally' && unit.cooldown === 0) {
    const hurt = state.units.filter((u) => u.alive && u.side === unit.side &&
      manhattan(unit.x, unit.y, u.x, u.y) <= 3 && u.hp < u.maxHp - 4);
    if (hurt.length >= 2) return { moveTo: null, action: { kind: 'ability', x: unit.x, y: unit.y } };
  }
  if (unit.ability === 'hex' && unit.cooldown === 0) {
    const inRange = heroes.filter((h) =>
      manhattan(unit.x, unit.y, h.x, h.y) >= 1 && manhattan(unit.x, unit.y, h.x, h.y) <= 3 &&
      !(h.status.slow > 0));
    if (inRange.length > 0) {
      const target = inRange.sort((a, b) => b.atk - a.atk)[0];
      return { moveTo: null, action: { kind: 'ability', x: target.x, y: target.y } };
    }
  }
  // Hero abilities (the same planner drives playtest simulations): mend the
  // most wounded ally, blast clustered foes, slam a reachable target, smoke
  // when hurt and exposed.
  if (unit.cooldown === 0 && unit.ability === 'mend') {
    const wounded = state.units
      .filter((u) => u.alive && u.side === unit.side && u.hp <= u.maxHp - 9 &&
        manhattan(unit.x, unit.y, u.x, u.y) <= 3)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    if (wounded.length > 0) {
      return { moveTo: null, action: { kind: 'ability', x: wounded[0].x, y: wounded[0].y } };
    }
  }
  if (unit.cooldown === 0 && (unit.ability === 'nova' || unit.ability === 'volley')) {
    const aimRange = unit.ability === 'nova' ? [1, 3] : [2, 4];
    let bestAim = null;
    for (const tile of ringTiles(unit.x, unit.y, aimRange)) {
      const caught = abilityArea(unit, tile.x, tile.y)
        .map((t) => unitAt(state, t.x, t.y))
        .filter((u) => u && u.side !== unit.side);
      const value = caught.length * 7 + caught.filter((u) => u.hp <= 8).length * 6;
      if (caught.length >= 2 && (!bestAim || value > bestAim.value)) {
        bestAim = { tile, value };
      }
    }
    if (bestAim) {
      return { moveTo: null, action: { kind: 'ability', x: bestAim.tile.x, y: bestAim.tile.y } };
    }
  }
  if (unit.cooldown === 0 && unit.ability === 'smoke' && unit.hp < unit.maxHp * 0.45 &&
      exposure(state, unit, unit.x, unit.y) > 2.2) {
    return { moveTo: null, action: { kind: 'ability', x: unit.x, y: unit.y } };
  }

  const range = movementRange(state, unit);
  let best = null;
  for (const tile of range.values()) {
    const targets = attackableFrom(state, unit, tile.x, tile.y);
    const ghost = { ...unit, x: tile.x, y: tile.y };
    let tileBest = null;
    for (const target of targets) {
      const value = attackValue(state, ghost, target);
      if (!tileBest || value > tileBest.value) tileBest = { target, value };
    }
    const terrain = terrainAt(state, tile.x, tile.y);
    let score;
    if (tileBest) {
      score = tileBest.value - exposure(state, unit, tile.x, tile.y) * 0.3;
      if (terrain && terrain.high) score += 1.5;
    } else {
      // No attack from here: close the distance to the nearest hero and
      // prefer cover. Closing in always beats hiding, so battles end.
      const nearest = Math.min(...heroes.map((h) => manhattan(tile.x, tile.y, h.x, h.y)));
      score = -nearest * 2.1 - exposure(state, unit, tile.x, tile.y) * 0.15 +
        (terrain ? terrain.evade * 0.04 : 0);
    }
    if (!best || score > best.score) {
      best = { score, tile, target: tileBest ? tileBest.target : null };
    }
  }

  const moveTo = best.tile.x === unit.x && best.tile.y === unit.y
    ? null
    : { x: best.tile.x, y: best.tile.y, path: best.tile.path };
  if (best.target) return { moveTo, action: { kind: 'attack', targetId: best.target.id } };
  return { moveTo, action: { kind: 'wait' } };
}
