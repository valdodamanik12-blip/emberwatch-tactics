// Emberwatch Tactics — movement ranges, attack ranges and line of sight.
// Dijkstra over terrain costs for movement; Manhattan rings for attacks,
// with walls (and only walls) breaking a ranged shot's line.

import { BOARD_H, BOARD_W } from './config.js';
import { movePoints, terrainAt, unitAt } from './state.js';

export const key = (x, y) => `${x},${y}`;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

/** Every tile `unit` can reach this activation: Map "x,y" -> {x, y, cost, path}.
 *  Allies may be passed through but not stopped on; enemies block outright,
 *  which is what makes Bram on the bridge a wall. */
export function movementRange(state, unit) {
  const budget = movePoints(unit);
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [] };
  best.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length > 0) {
    frontier.sort((a, b) => a.cost - b.cost);
    const node = frontier.shift();
    if (node.cost > best.get(key(node.x, node.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = node.x + dx;
      const y = node.y + dy;
      if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) continue;
      const terrain = terrainAt(state, x, y);
      if (!terrain || terrain.cost === Infinity) continue;
      const occupant = unitAt(state, x, y);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = node.cost + terrain.cost;
      if (cost > budget) continue;
      const known = best.get(key(x, y));
      if (known && known.cost <= cost) continue;
      const entry = { x, y, cost, path: [...node.path, { x, y }] };
      best.set(key(x, y), entry);
      frontier.push(entry);
    }
  }
  // Cannot stop on an ally's tile (the start tile itself is fine).
  for (const [k, entry] of best) {
    const occupant = unitAt(state, entry.x, entry.y);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

/** Tiles inside a [min, max] Manhattan ring around (x, y), clipped to board. */
export function ringTiles(x, y, range) {
  const tiles = [];
  for (let ty = 0; ty < BOARD_H; ty += 1) {
    for (let tx = 0; tx < BOARD_W; tx += 1) {
      const d = manhattan(x, y, tx, ty);
      if (d >= range[0] && d <= range[1]) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

/** Bresenham line between tile centres; a wall strictly between the two
 *  tiles blocks the shot. Forest and ruins give cover instead (evasion). */
export function hasLineOfSight(state, ax, ay, bx, by) {
  let x = ax;
  let y = ay;
  const dx = Math.abs(bx - ax);
  const dy = Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1;
  const sy = ay < by ? 1 : -1;
  let err = dx - dy;
  for (let guard = 0; guard < 40; guard += 1) {
    if (x === bx && y === by) return true;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === bx && y === by) return true;
    const terrain = terrainAt(state, x, y);
    if (terrain && terrain.blocksSight) return false;
  }
  return true;
}

/** Effective attack range: standing on high ground stretches a ranged
 *  weapon by one tile — the hill is worth fighting for. */
export function effectiveRange(state, unit) {
  const [min, max] = unit.range;
  const terrain = terrainAt(state, unit.x, unit.y);
  if (max > 1 && terrain && terrain.high) return [min, max + 1];
  return [min, max];
}

/** Can `unit` attack `target` from where it stands right now? */
export function canAttack(state, unit, target) {
  if (!target.alive || target.side === unit.side) return false;
  const d = manhattan(unit.x, unit.y, target.x, target.y);
  const [min, max] = effectiveRange(state, unit);
  if (d < min || d > max) return false;
  if (d > 1 && !hasLineOfSight(state, unit.x, unit.y, target.x, target.y)) return false;
  return true;
}

/** Every enemy `unit` could attack after moving to (x, y) — used by the AI
 *  to score destinations and by the UI to tint danger tiles. */
export function attackableFrom(state, unit, x, y) {
  const ghost = { ...unit, x, y };
  return state.units.filter((other) => canAttack(state, ghost, other));
}
