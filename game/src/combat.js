// Emberwatch Tactics — combat forecasts, resolution and abilities.
// forecast() is the honest preview the player sees before committing:
// hit chance with every modifier named, damage, crit, and the counterattack.
// resolveAttack() rolls exactly what the forecast promised.

import { ABILITIES } from './config.js';
import { canAttack, manhattan, ringTiles } from './pathing.js';
import { killUnit, pushLog, terrainAt, unitAt } from './state.js';

/** Armour after Shieldwall and magic: Bram's adjacent allies gain +3, and
 *  ember magic melts half of whatever armour remains. */
export function effectiveDefence(state, defender, attacker) {
  let def = defender.def;
  const shielded = state.units.some((u) =>
    u.alive && u.cls === 'knight' && u.side === defender.side && u.id !== defender.id &&
    manhattan(u.x, u.y, defender.x, defender.y) === 1);
  if (shielded) def += 3;
  if (attacker && attacker.magic) def = Math.floor(def / 2);
  return { def, shielded };
}

/** Is the target pinned by one of the attacker's allies (Finn's backstab)? */
export function isPinned(state, attacker, defender) {
  return state.units.some((u) =>
    u.alive && u.side === attacker.side && u.id !== attacker.id &&
    manhattan(u.x, u.y, defender.x, defender.y) === 1);
}

export function forecast(state, attacker, defender) {
  const notes = [];
  let hit = attacker.hit;
  const defTerrain = terrainAt(state, defender.x, defender.y);
  const atkTerrain = terrainAt(state, attacker.x, attacker.y);
  let evade = defTerrain ? defTerrain.evade : 0;
  if (attacker.cls === 'crossbow' && evade > 0) {
    evade = Math.floor(evade / 2);
    notes.push('Bolts punch through cover');
  }
  if (evade > 0) notes.push(`${defTerrain.name} cover −${evade}% hit`);
  hit -= evade;
  if (atkTerrain && atkTerrain.high && manhattan(attacker.x, attacker.y, defender.x, defender.y) > 1) {
    hit += 10;
    notes.push('High ground +10% hit');
  }
  if (defender.status.smoke > 0) { hit -= 40; notes.push('Smoke veil −40% hit'); }
  if (attacker.status.slow > 0) { hit -= 20; notes.push('Hexed aim −20% hit'); }
  hit = Math.max(5, Math.min(100, hit));

  const { def, shielded } = effectiveDefence(state, defender, attacker);
  if (shielded) notes.push('Shieldwall +3 armour');
  if (attacker.magic) notes.push('Magic melts half of armour');
  let damage = Math.max(1, attacker.atk - def);
  let crit = attacker.crit;
  const backstab = attacker.cls === 'scout' && isPinned(state, attacker, defender);
  if (backstab) {
    damage = Math.round(damage * 1.8);
    crit += 20;
    notes.push('Backstab! Ally pins the target (+80% dmg)');
  }
  const critDamage = Math.round(damage * 1.6);

  let counter = null;
  if (canAttack(state, defender, attacker)) {
    const back = forecastNoCounter(state, defender, attacker);
    counter = { hit: back.hit, damage: back.damage, lethal: back.damage >= attacker.hp };
  }
  return { hit, damage, crit, critDamage, notes, counter, backstab,
    lethal: damage >= defender.hp };
}

function forecastNoCounter(state, attacker, defender) {
  const defTerrain = terrainAt(state, defender.x, defender.y);
  let hit = attacker.hit - (defTerrain ? defTerrain.evade : 0);
  if (defender.status.smoke > 0) hit -= 40;
  if (attacker.status.slow > 0) hit -= 20;
  const { def } = effectiveDefence(state, defender, attacker);
  return {
    hit: Math.max(5, Math.min(100, hit)),
    damage: Math.max(1, attacker.atk - def),
  };
}

/** Roll an attack. Returns an event list the renderer animates:
 *  {kind: 'hit'|'miss'|'crit'|'counter'|'death', unit, target, amount, text}. */
export function resolveAttack(state, attacker, defender, events = []) {
  const shot = forecast(state, attacker, defender);
  attacker.facing = defender.x >= attacker.x ? 1 : -1;
  const roll = state.rng() * 100;
  if (roll > shot.hit) {
    const why = shot.notes.find((n) => n.includes('cover') || n.includes('Smoke'));
    const text = why
      ? `${attacker.name}'s attack is turned aside — ${why.split(' −')[0].toLowerCase()}!`
      : `${attacker.name} misses ${defender.name} (${shot.hit}% to hit).`;
    pushLog(state, text, 'miss');
    events.push({ kind: 'miss', unit: attacker, target: defender, text: 'MISS' });
  } else {
    const isCrit = state.rng() * 100 < shot.crit;
    const amount = isCrit ? shot.critDamage : shot.damage;
    defender.hp -= amount;
    attacker.damageDealt += amount;
    if (attacker.side === 'hero') state.stats.heroDamage += amount;
    pushLog(state,
      `${attacker.name} ${isCrit ? 'CRITS' : 'hits'} ${defender.name} for ${amount}` +
      (shot.backstab ? ' (backstab!)' : '') + '.',
      isCrit ? 'crit' : 'hit');
    events.push({ kind: isCrit ? 'crit' : 'hit', unit: attacker, target: defender, amount,
      text: `${isCrit ? 'CRIT ' : ''}−${amount}` });
    if (defender.hp <= 0) {
      killUnit(state, defender, attacker);
      events.push({ kind: 'death', unit: defender, target: defender, text: 'FALLEN' });
      return events;
    }
  }
  // Counterattack: the defender answers if it can reach the attacker.
  if (defender.alive && canAttack(state, defender, attacker)) {
    const back = forecastNoCounter(state, defender, attacker);
    defender.facing = attacker.x >= defender.x ? 1 : -1;
    if (state.rng() * 100 <= back.hit) {
      attacker.hp -= back.damage;
      defender.damageDealt += back.damage;
      pushLog(state, `${defender.name} counters for ${back.damage}.`, 'counter');
      events.push({ kind: 'counter', unit: defender, target: attacker, amount: back.damage,
        text: `−${back.damage}` });
      if (attacker.hp <= 0) {
        killUnit(state, attacker, defender);
        events.push({ kind: 'death', unit: attacker, target: attacker, text: 'FALLEN' });
      }
    } else {
      pushLog(state, `${defender.name}'s counterattack misses.`, 'miss');
      events.push({ kind: 'miss', unit: defender, target: attacker, text: 'MISS' });
    }
  }
  return events;
}

/** Tiles an ability can be aimed at from the unit's current position. */
export function abilityTiles(state, unit) {
  const ability = ABILITIES[unit.ability];
  if (!ability || unit.cooldown > 0) return [];
  return ringTiles(unit.x, unit.y, ability.range);
}

/** Area an ability covers when aimed at (x, y): volley 3×3, nova a cross. */
export function abilityArea(unit, x, y) {
  if (unit.ability === 'volley') {
    const tiles = [];
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) tiles.push({ x: x + dx, y: y + dy });
    }
    return tiles;
  }
  if (unit.ability === 'nova') {
    return [{ x, y }, { x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }];
  }
  return [{ x, y }];
}

/** Use the unit's ability at (x, y). Returns animation events. */
export function useAbility(state, unit, x, y) {
  const ability = ABILITIES[unit.ability];
  const events = [];
  unit.cooldown = ability.cooldown;
  unit.facing = x >= unit.x ? 1 : -1;
  const target = unitAt(state, x, y);

  if (unit.ability === 'slam' && target) {
    resolveAttack(state, unit, target, events);
    if (target.alive) {
      target.status.stun = 1;
      pushLog(state, `${target.name} is stunned by the slam!`, 'status');
      events.push({ kind: 'status', unit, target, text: 'STUNNED' });
    }
  } else if (unit.ability === 'volley' || unit.ability === 'nova') {
    const isNova = unit.ability === 'nova';
    const baseDamage = isNova ? 8 : 6;
    pushLog(state, `${unit.name} unleashes ${ability.name}!`, 'ability');
    for (const tile of abilityArea(unit, x, y)) {
      const victim = unitAt(state, tile.x, tile.y);
      if (!victim || victim.side === unit.side) continue;
      const { def } = effectiveDefence(state, victim, isNova ? { magic: true } : unit);
      const amount = Math.max(1, baseDamage - (isNova ? def : Math.floor(def / 2)));
      victim.hp -= amount;
      unit.damageDealt += amount;
      if (unit.side === 'hero') state.stats.heroDamage += amount;
      if (isNova && victim.alive) victim.status.burn = 2;
      pushLog(state, `  ${victim.name} takes ${amount}${isNova ? ' and burns' : ''}.`, 'hit');
      events.push({ kind: isNova ? 'nova' : 'volley', unit, target: victim, amount,
        text: `−${amount}` });
      if (victim.hp <= 0) {
        killUnit(state, victim, unit);
        events.push({ kind: 'death', unit: victim, target: victim, text: 'FALLEN' });
      }
    }
    events.push({ kind: 'area', unit, target: null, x, y, text: ability.name });
  } else if (unit.ability === 'mend' && target) {
    const amount = Math.min(13, target.maxHp - target.hp);
    target.hp += amount;
    state.stats.heals += amount;
    pushLog(state, `${unit.name} mends ${target.name} for ${amount} HP.`, 'heal');
    events.push({ kind: 'heal', unit, target, amount, text: `+${amount}` });
  } else if (unit.ability === 'smoke') {
    unit.status.smoke = 2;
    pushLog(state, `${unit.name} vanishes in a smoke veil (+40 evasion).`, 'ability');
    events.push({ kind: 'status', unit, target: unit, text: 'VEILED' });
  } else if (unit.ability === 'hex' && target) {
    target.status.slow = 2;
    pushLog(state, `${unit.name} hexes ${target.name}: slowed, aim sapped.`, 'ability');
    events.push({ kind: 'status', unit, target, text: 'HEXED' });
  } else if (unit.ability === 'rally') {
    pushLog(state, `${unit.name} rallies the raiders!`, 'ability');
    for (const ally of state.units) {
      if (!ally.alive || ally.side !== unit.side) continue;
      if (manhattan(unit.x, unit.y, ally.x, ally.y) > 3) continue;
      const amount = Math.min(8, ally.maxHp - ally.hp);
      ally.hp += amount;
      ally.status.haste = 2;
      if (amount > 0) events.push({ kind: 'heal', unit, target: ally, amount, text: `+${amount}` });
    }
    events.push({ kind: 'status', unit, target: unit, text: 'RALLY!' });
  }
  return events;
}
