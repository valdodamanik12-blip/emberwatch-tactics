// Emberwatch Tactics — entry point: canvas, input, activation flow, AI turns.
// Rules live in state/combat/pathing/ai; drawing in render/ui. This file is
// the conductor: it turns clicks and keys into legal activations, animates
// the results, and hands the turn along the initiative queue.

import { planActivation } from './ai.js';
import { ensureAudio, isMuted, sfx, toggleMute } from './audio.js';
import { abilityArea, abilityTiles, forecast, resolveAttack, useAbility } from './combat.js';
import { ABILITIES, BOARD_H, BOARD_W, BOARD_X, BOARD_Y, TILE } from './config.js';
import { canAttack, key, movementRange, ringTiles } from './pathing.js';
import { drawBoard, tileCenter } from './render.js';
import { stageShot } from './shots.js';
import { activeUnit, advance, checkEnd, newGame, pushLog, unitAt, unitById } from './state.js';
import { VIEW_H, VIEW_W, drawActionBar, drawBackdrop, drawEndScreen, drawHelp, drawSidePanel, drawTitleScreen, drawTopBar } from './ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const view = {
  state: null, screen: 'title', mode: 'move', time: 0,
  active: null, inspected: null, cursor: { x: 4, y: 4 }, hover: null,
  moveTiles: null, attackTiles: null, abilityTiles: null, areaTiles: null,
  pathPreview: null, forecast: null, forecastAttacker: null, forecastDefender: null,
  effects: [], flashes: new Map(), animPos: new Map(), buttons: [],
  busy: false, help: false, difficultyKey: 'normal', mapIndex: 0,
  pendingTargetId: null, abilityAim: null,
};

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ---------- game flow ----------

function startCampaign(difficultyKey) {
  view.difficultyKey = difficultyKey;
  view.mapIndex = 0;
  startMap(0);
}

function startMap(mapIndex) {
  view.mapIndex = mapIndex;
  view.state = newGame(mapIndex, view.difficultyKey);
  view.screen = 'battle';
  view.effects = [];
  view.busy = false;
  beginActivation();
  announce(`${view.state.map.name}. ${view.state.map.objective}`);
}

function refreshOverlays() {
  const { state, active } = view;
  view.moveTiles = null;
  view.attackTiles = null;
  view.abilityTiles = null;
  view.areaTiles = null;
  view.pathPreview = null;
  if (!active || active.side !== 'hero' || state.phase !== 'battle' || view.busy) return;
  if (view.mode === 'move' && !active.moved) {
    view.moveTiles = movementRange(state, active);
    if (view.hover) {
      const tile = view.moveTiles.get(key(view.hover.x, view.hover.y));
      if (tile) view.pathPreview = tile.path;
    }
  } else if (view.mode === 'attack' && !active.acted) {
    view.attackTiles = ringTiles(active.x, active.y,
      [active.range[0], active.range[1] + (active.range[1] > 1 ? 1 : 0)])
      .filter((t) => {
        const target = unitAt(state, t.x, t.y);
        return target && target.side === 'raider';
      });
    view.moveTiles = active.moved ? null : movementRange(state, active);
  } else if (view.mode === 'ability' && !active.acted) {
    view.abilityTiles = abilityTiles(state, active);
    const aim = view.abilityAim || view.hover;
    if (aim && (active.ability === 'volley' || active.ability === 'nova')) {
      view.areaTiles = abilityArea(active, aim.x, aim.y);
    }
  }
}

function updateForecast() {
  view.forecast = null;
  view.forecastAttacker = null;
  view.forecastDefender = null;
  const { state, active, hover } = view;
  if (!active || active.side !== 'hero' || active.acted || !hover) return;
  const target = unitAt(state, hover.x, hover.y);
  if (target && target.side === 'raider' && canAttack(state, active, target)) {
    view.forecast = forecast(state, active, target);
    view.forecastAttacker = active;
    view.forecastDefender = target;
  }
}

function beginActivation() {
  const { state } = view;
  view.active = activeUnit(state);
  view.mode = 'move';
  view.pendingTargetId = null;
  view.abilityAim = null;
  view.inspected = view.active;
  if (view.active) view.cursor = { x: view.active.x, y: view.active.y };
  refreshOverlays();
  updateForecast();
  if (state.phase !== 'battle') return;
  if (view.active && view.active.side === 'raider') {
    view.busy = true;
    setTimeout(runRaiderTurn, 650);
  } else if (view.active) {
    sfx.turn();
    announce(`${view.active.name}'s turn.`);
  }
}

function endActivation() {
  const { state } = view;
  checkEnd(state);
  if (state.phase !== 'battle') {
    view.active = null;
    view.busy = false;
    if (state.phase === 'victory') sfx.victory(); else sfx.defeat();
    announce(state.phase === 'victory' ? 'Victory!' : 'Defeat.');
    return;
  }
  advance(state);
  beginActivation();
}

function maybeAutoEnd() {
  const { active } = view;
  if (active && active.moved && active.acted) {
    view.busy = true;
    setTimeout(() => { view.busy = false; endActivation(); }, 420);
  } else {
    view.mode = active && !active.moved ? 'move' : 'attack';
    refreshOverlays();
    updateForecast();
  }
}

// ---------- effects ----------

function spawnEffects(events) {
  for (const event of events) {
    const target = event.target;
    if (event.kind === 'area') {
      const c = tileCenter(event.x, event.y);
      view.effects.push({ kind: 'ring', x: c.px, y: c.py + 8, radius: 110,
        color: '#ffb347', born: view.time, life: 620 });
      continue;
    }
    if (!target) continue;
    const c = tileCenter(target.x, target.y);
    const colors = {
      hit: '#ffffff', crit: '#ffb347', miss: '#9ab8d4', counter: '#ff9a8a',
      heal: '#8ef0b0', death: '#ff6b5e', status: '#ffd166',
      nova: '#ff9a3c', volley: '#ffe9a8',
    };
    view.effects.push({
      kind: 'text', x: c.px, y: c.py - 34, text: event.text,
      color: colors[event.kind] || '#ffffff',
      size: event.kind === 'crit' || event.kind === 'death' ? 24 : 19,
      born: view.time, life: 1150,
    });
    if (['hit', 'crit', 'counter', 'nova', 'volley', 'death'].includes(event.kind)) {
      view.flashes.set(target.id, view.time + 180);
      const palette = event.kind === 'nova' ? ['#ff9a3c', '#ffb347', '#ff6b35']
        : event.kind === 'heal' ? ['#8ef0b0', '#d8ffd8']
        : ['#ffd9a0', '#ffffff', '#e85447'];
      view.effects.push({
        kind: 'burst', x: c.px, y: c.py - 8, born: view.time, life: 560,
        particles: Array.from({ length: 16 }, (_, i) => {
          const angle = (i / 16) * Math.PI * 2 + Math.random() * 0.5;
          const speed = 0.7 + Math.random() * 1.5;
          return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.8,
            r: 2 + Math.random() * 3, color: palette[i % palette.length] };
        }),
      });
    }
    if (event.kind === 'heal') {
      view.effects.push({ kind: 'ring', x: c.px, y: c.py + 10, radius: 44,
        color: '#8ef0b0', born: view.time, life: 700 });
    }
  }
}

function playEventSounds(events, attacker) {
  for (const event of events) {
    if (event.kind === 'miss') sfx.miss();
    else if (event.kind === 'crit') sfx.crit();
    else if (event.kind === 'death') sfx.death();
    else if (event.kind === 'heal') sfx.heal();
    else if (event.kind === 'nova') sfx.magic();
    else if (event.kind === 'volley') sfx.bow();
    else if (event.kind === 'hit' || event.kind === 'counter') {
      if (attacker && attacker.range[1] > 1) sfx.bow();
      else if (attacker && attacker.magic) sfx.magic();
      else sfx.sword();
    }
  }
}

/** Animate a unit gliding along its path, then call done(). */
function animateMove(unit, path, done) {
  if (!path || path.length === 0) { done(); return; }
  sfx.move();
  const points = [{ x: unit.x, y: unit.y }, ...path];
  const started = performance.now();
  const perTile = 150;
  const step = () => {
    const elapsed = performance.now() - started;
    const index = Math.min(points.length - 2, Math.floor(elapsed / perTile));
    const frac = Math.min(1, (elapsed - index * perTile) / perTile);
    const a = tileCenter(points[index].x, points[index].y);
    const b = tileCenter(points[index + 1].x, points[index + 1].y);
    view.animPos.set(unit.id, {
      px: a.px + (b.px - a.px) * frac,
      py: a.py + (b.py - a.py) * frac - Math.sin(frac * Math.PI) * 5,
    });
    if (elapsed < perTile * (points.length - 1)) requestAnimationFrame(step);
    else {
      view.animPos.delete(unit.id);
      done();
    }
  };
  requestAnimationFrame(step);
}

// ---------- hero actions ----------

function heroMove(tile) {
  const { active } = view;
  view.busy = true;
  refreshOverlays();
  animateMove(active, tile.path, () => {
    active.x = tile.x;
    active.y = tile.y;
    active.moved = true;
    view.cursor = { x: tile.x, y: tile.y };
    view.busy = false;
    view.mode = active.acted ? 'move' : 'attack';
    refreshOverlays();
    updateForecast();
    maybeAutoEnd();
  });
}

function heroAttack(target) {
  const { state, active } = view;
  active.acted = true;
  view.pendingTargetId = null;
  if (active.range[1] > 1 || active.magic) {
    const from = tileCenter(active.x, active.y);
    const to = tileCenter(target.x, target.y);
    view.effects.push({ kind: 'projectile', x: from.px, y: from.py - 22,
      tx: to.px, ty: to.py - 18, color: active.magic ? '#ffb347' : '#ffe9a8',
      born: view.time, life: 300 });
  }
  const events = resolveAttack(state, active, target);
  spawnEffects(events);
  playEventSounds(events, active);
  view.inspected = target.alive ? target : active;
  refreshOverlays();
  updateForecast();
  maybeAutoEnd();
}

function heroAbility(x, y) {
  const { state, active } = view;
  active.acted = true;
  const events = useAbility(state, active, x, y);
  spawnEffects(events);
  playEventSounds(events, active);
  if (active.ability === 'nova') sfx.magic();
  if (active.ability === 'volley') sfx.bow();
  if (active.ability === 'mend') sfx.heal();
  if (active.ability === 'slam') sfx.sword();
  refreshOverlays();
  updateForecast();
  maybeAutoEnd();
}

// ---------- raider AI turn ----------

function runRaiderTurn() {
  const { state } = view;
  const unit = view.active;
  if (!unit || state.phase !== 'battle') { view.busy = false; return; }
  const plan = planActivation(state, unit);
  const afterMove = () => {
    if (plan.moveTo) {
      unit.x = plan.moveTo.x;
      unit.y = plan.moveTo.y;
      unit.moved = true;
    }
    setTimeout(() => {
      if (state.phase === 'battle' && unit.alive) {
        if (plan.action.kind === 'attack') {
          const target = unitById(state, plan.action.targetId);
          if (target && target.alive && canAttack(state, unit, target)) {
            unit.acted = true;
            const events = resolveAttack(state, unit, target);
            spawnEffects(events);
            playEventSounds(events, unit);
          }
        } else if (plan.action.kind === 'ability') {
          unit.acted = true;
          const events = useAbility(state, unit, plan.action.x, plan.action.y);
          spawnEffects(events);
          playEventSounds(events, unit);
        } else {
          pushLog(state, `${unit.name} prowls, watching for an opening.`, 'info');
        }
      }
      setTimeout(() => { view.busy = false; endActivation(); }, 620);
    }, 320);
  };
  if (plan.moveTo) animateMove(unit, plan.moveTo.path, afterMove);
  else afterMove();
}

// ---------- input ----------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW_W / rect.width),
    y: (event.clientY - rect.top) * (VIEW_H / rect.height),
  };
}

function tileAtPoint(point) {
  const x = Math.floor((point.x - BOARD_X) / TILE);
  const y = Math.floor((point.y - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return null;
  return { x, y };
}

function pressButton(id) {
  ensureAudio();
  if (id.startsWith('start-')) { sfx.select(); startCampaign(id.slice(6)); return; }
  if (id === 'next-map') { sfx.select(); startMap(view.mapIndex + 1); return; }
  if (id === 'restart') { sfx.select(); startCampaign(view.difficultyKey); return; }
  const { active } = view;
  if (!active || active.side !== 'hero' || view.busy) return;
  if (id === 'attack' && !active.acted) { view.mode = 'attack'; sfx.select(); }
  if (id === 'ability' && !active.acted && active.cooldown === 0) {
    const ability = ABILITIES[active.ability];
    if (ability.target === 'self') { heroAbility(active.x, active.y); return; }
    view.mode = 'ability';
    sfx.select();
  }
  if (id === 'wait') { sfx.select(); endActivation(); return; }
  refreshOverlays();
  updateForecast();
}

function clickTile(tile) {
  const { state, active } = view;
  if (!active || active.side !== 'hero' || view.busy || state.phase !== 'battle') return;
  const occupant = unitAt(state, tile.x, tile.y);
  if (occupant) view.inspected = occupant;

  if (view.mode === 'ability' && !active.acted) {
    const ability = ABILITIES[active.ability];
    const aimable = (view.abilityTiles || []).some((t) => t.x === tile.x && t.y === tile.y);
    if (aimable) {
      if (ability.target === 'enemy' && occupant && occupant.side === 'raider') {
        heroAbility(tile.x, tile.y); return;
      }
      if (ability.target === 'ally' && occupant && occupant.side === 'hero') {
        heroAbility(tile.x, tile.y); return;
      }
      if (ability.target === 'tile') { heroAbility(tile.x, tile.y); return; }
    }
    view.mode = 'move';
    refreshOverlays();
    return;
  }

  // Attack: first click on a reachable foe shows the forecast, second commits.
  if (occupant && occupant.side === 'raider' && !active.acted && canAttack(state, active, occupant)) {
    if (view.pendingTargetId === occupant.id) { heroAttack(occupant); return; }
    view.pendingTargetId = occupant.id;
    view.hover = tile;
    view.mode = 'attack';
    sfx.select();
    refreshOverlays();
    updateForecast();
    return;
  }

  if (!active.moved) {
    const range = movementRange(state, active);
    const destination = range.get(key(tile.x, tile.y));
    if (destination && (tile.x !== active.x || tile.y !== active.y)) {
      view.pendingTargetId = null;
      heroMove(destination);
      return;
    }
  }
  view.pendingTargetId = null;
  refreshOverlays();
  updateForecast();
}

canvas.addEventListener('mousemove', (event) => {
  const tile = tileAtPoint(canvasPoint(event));
  view.hover = tile;
  if (tile) {
    view.cursor = tile;
    const occupant = view.state ? unitAt(view.state, tile.x, tile.y) : null;
    if (occupant) view.inspected = occupant;
    else if (view.active) view.inspected = view.active;
    if (view.mode === 'ability') view.abilityAim = tile;
  }
  refreshOverlays();
  updateForecast();
});

canvas.addEventListener('click', (event) => {
  ensureAudio();
  const point = canvasPoint(event);
  for (const button of view.buttons) {
    if (button.enabled && point.x >= button.x && point.x <= button.x + button.w &&
        point.y >= button.y && point.y <= button.y + button.h) {
      pressButton(button.id);
      return;
    }
  }
  if (view.screen !== 'battle' || view.help) return;
  const tile = tileAtPoint(point);
  if (tile) clickTile(tile);
});

window.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (k === 'h') { view.help = !view.help; return; }
  if (k === 'm') { ensureAudio(); announce(toggleMute() ? 'Muted.' : 'Sound on.'); return; }
  if (k === 'escape') {
    if (view.help) view.help = false;
    else { view.mode = 'move'; view.pendingTargetId = null; refreshOverlays(); updateForecast(); }
    return;
  }
  ensureAudio();
  if (view.screen === 'title') {
    if (k === 'enter' || k === ' ') startCampaign('normal');
    return;
  }
  if (view.state && view.state.phase !== 'battle') {
    if (k === 'enter' || k === ' ') {
      if (view.state.phase === 'victory' && view.mapIndex < 2) startMap(view.mapIndex + 1);
      else startCampaign(view.difficultyKey);
    }
    return;
  }
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    event.preventDefault();
    const [dx, dy] = moves[k];
    view.cursor = {
      x: Math.max(0, Math.min(BOARD_W - 1, view.cursor.x + dx)),
      y: Math.max(0, Math.min(BOARD_H - 1, view.cursor.y + dy)),
    };
    view.hover = view.cursor;
    if (view.mode === 'ability') view.abilityAim = view.cursor;
    const occupant = unitAt(view.state, view.cursor.x, view.cursor.y);
    if (occupant) view.inspected = occupant;
    refreshOverlays();
    updateForecast();
    return;
  }
  if (k === 'enter') { clickTile(view.cursor); return; }
  if (k === ' ') {
    event.preventDefault();
    if (view.active && view.active.side === 'hero' && !view.busy) endActivation();
    return;
  }
  if (k === '1') pressButton('attack');
  if (k === '2') pressButton('ability');
  if (k === 'tab') {
    event.preventDefault();
    const units = view.state.units.filter((u) => u.alive);
    const index = units.findIndex((u) => view.inspected && u.id === view.inspected.id);
    view.inspected = units[(index + 1) % units.length];
    view.cursor = { x: view.inspected.x, y: view.inspected.y };
  }
});

// ---------- render loop ----------

function draw(now) {
  view.time = now;
  view.buttons = [];
  view.effects = view.effects.filter((fx) => now - fx.born < fx.life);
  drawBackdrop(ctx, now);
  if (view.state) {
    drawBoard(ctx, view);
    drawTopBar(ctx, view);
    drawSidePanel(ctx, view);
    drawActionBar(ctx, view);
    if (view.screen === 'title') drawTitleScreen(ctx, view);
    else if (view.state.phase !== 'battle') drawEndScreen(ctx, view);
  }
  if (view.help) drawHelp(ctx);
  requestAnimationFrame(draw);
}

// ---------- boot (or staged screenshot) ----------

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot);
  Object.assign(view, staged);
  view.busy = false;
  refreshOverlays();
  if (staged.forecast) {
    view.forecast = staged.forecast;
    view.forecastAttacker = staged.forecastAttacker;
    view.forecastDefender = staged.forecastDefender;
  }
  if (staged.abilityAim) {
    view.abilityAim = staged.abilityAim;
    refreshOverlays();
  }
} else {
  view.state = newGame(0, 'normal');
  view.screen = 'title';
  view.active = activeUnit(view.state);
  refreshOverlays();
}
void isMuted;
requestAnimationFrame(draw);

// Test hook: lets a headless driver verify a full battle resolves.
window.__emberwatch = { view, startCampaign, startMap, endActivation };
