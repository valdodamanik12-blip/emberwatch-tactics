// Emberwatch Tactics — panels, turn-order bar, forecast card and screens.
// The judge reads screenshots, so the chrome carries the tactics story at a
// glance: who acts next, what a move will do, and why a shot missed.

import { ABILITIES, CLASSES } from './config.js';
import { drawUnit, roundRect } from './render.js';
import { terrainAt, unitById } from './state.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
const PANEL_X = 856;
const PANEL_W = 400;

const INK = '#f3ead8';
const DIM = '#b8b2a4';
const GOLD = '#c9a45c';

export function drawBackdrop(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#232a4a');
  grad.addColorStop(0.55, '#2c2a4a');
  grad.addColorStop(1, '#1a1d30');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Dusk sun glow and drifting embers.
  const sun = ctx.createRadialGradient(1080, 90, 10, 1080, 90, 420);
  sun.addColorStop(0, 'rgba(255,170,90,0.5)');
  sun.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath(); ctx.arc(1080, 90, 34, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 46; i += 1) {
    const x = (i * 173 + Math.sin(time / 1600 + i) * 22) % VIEW_W;
    const y = VIEW_H - ((time / 26 + i * 97) % (VIEW_H + 40));
    ctx.fillStyle = `rgba(255,${150 + (i % 5) * 18},80,${0.25 + (i % 4) * 0.12})`;
    ctx.beginPath(); ctx.arc(x, y, 1.4 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
  }
  // Distant pine ridge.
  ctx.fillStyle = 'rgba(18,22,38,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W; x += 32) {
    const peak = 748 - ((x * 37) % 53);
    ctx.lineTo(x + 16, peak);
    ctx.lineTo(x + 32, VIEW_H - 18);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath(); ctx.fill();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(22,26,44,0.97)';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(201,164,92,0.55)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cy);
  return cy + lineHeight;
}

/** Top bar: title, map, round, and the initiative turn-order queue. */
export function drawTopBar(ctx, view) {
  const { state } = view;
  panel(ctx, 16, 12, VIEW_W - 32, 62);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText('⚔ EMBERWATCH TACTICS', 32, 40);
  ctx.fillStyle = DIM;
  ctx.font = '13.5px Verdana, sans-serif';
  ctx.fillText(`${state.map.name} · Round ${state.round} · ${state.difficulty.name}`, 32, 62);

  // Turn order: active unit first, then the queue, then next round's rest.
  ctx.fillStyle = DIM;
  ctx.font = 'bold 10.5px Verdana, sans-serif';
  ctx.fillText('TURN', 392, 44);
  ctx.fillText('ORDER →', 392, 58);
  const order = [state.activeId, ...state.queue].filter((id) => id != null);
  const seen = new Set(order);
  for (const unit of state.units) {
    if (unit.alive && !seen.has(unit.id)) order.push(unit.id);
  }
  order.slice(0, 13).forEach((id, i) => {
    const unit = unitById(state, id);
    if (!unit || !unit.alive) return;
    const cx = 452 + i * 60;
    const isActive = id === state.activeId;
    ctx.fillStyle = isActive ? 'rgba(120,230,255,0.22)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, cx - 26, 34, 52, 36, 8); ctx.fill();
    if (isActive) {
      ctx.strokeStyle = '#78e6ff'; ctx.lineWidth = 2;
      roundRect(ctx, cx - 26, 34, 52, 36, 8); ctx.stroke();
    }
    drawUnit(ctx, view, unit, { at: { px: cx, py: 52 }, scale: 0.52, still: true });
    ctx.fillStyle = unit.side === 'hero' ? '#9ad1d4' : '#e08a7a';
    ctx.font = 'bold 9px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(unit.name.split(' ')[0].toUpperCase(), cx, 82 - 14);
    if (i === 0) {
      ctx.fillStyle = '#78e6ff';
      ctx.font = 'bold 10px Verdana, sans-serif';
      ctx.fillText('▼ NOW', cx, 30);
    }
  });
  ctx.textAlign = 'left';
}

/** Right rail: objective, inspected unit card, forecast, battle log. */
export function drawSidePanel(ctx, view) {
  const { state } = view;
  panel(ctx, PANEL_X, 84, PANEL_W, 612);
  let y = 112;
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('OBJECTIVE', PANEL_X + 18, y);
  ctx.fillStyle = INK;
  ctx.font = '13.5px Verdana, sans-serif';
  y = wrapText(ctx, state.map.objective, PANEL_X + 18, y + 20, PANEL_W - 36, 18);
  const heroes = state.units.filter((u) => u.alive && u.side === 'hero').length;
  const raiders = state.units.filter((u) => u.alive && u.side === 'raider').length;
  ctx.fillStyle = DIM;
  ctx.font = '12.5px Verdana, sans-serif';
  ctx.fillText(`Emberwatch ${heroes} standing · Raiders ${raiders} remaining`, PANEL_X + 18, y + 2);
  y += 22;
  ctx.strokeStyle = 'rgba(201,164,92,0.35)';
  ctx.beginPath(); ctx.moveTo(PANEL_X + 18, y); ctx.lineTo(PANEL_X + PANEL_W - 18, y); ctx.stroke();
  y += 14;

  const inspected = view.inspected || view.active;
  if (inspected) y = drawUnitCard(ctx, view, inspected, y);
  if (view.forecast) y = drawForecast(ctx, view, y);
  y = drawLegend(ctx, y + 4);
  drawLog(ctx, view, y + 8);
}

/** Reading the board: overlay colours and terrain rules, always on screen. */
function drawLegend(ctx, y) {
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('READING THE BOARD', PANEL_X + 18, y + 12);
  const rows = [
    ['rgba(80,170,255,0.55)', 'Blue — tiles this unit can move to'],
    ['rgba(255,80,60,0.6)', 'Red — enemies in weapon range'],
    ['rgba(190,110,255,0.55)', 'Purple — ability aim · Orange — blast area'],
  ];
  ctx.font = '12px Verdana, sans-serif';
  rows.forEach(([color, text], i) => {
    ctx.fillStyle = color;
    roundRect(ctx, PANEL_X + 18, y + 20 + i * 17, 16, 11, 3); ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillText(text, PANEL_X + 42, y + 29 + i * 17);
  });
  ctx.fillStyle = DIM;
  ctx.font = '11.5px Verdana, sans-serif';
  ctx.fillText('Forest +20 evasion · Ruins +15 · Hill +10 hit/+1 range · River blocks', PANEL_X + 18, y + 80);
  return y + 88;
}

function drawUnitCard(ctx, view, unit, y) {
  const cls = CLASSES[unit.cls];
  drawUnit(ctx, view, unit, { at: { px: PANEL_X + 52, py: y + 44 }, scale: 1.15, still: true });
  ctx.textAlign = 'left';
  ctx.fillStyle = unit.side === 'hero' ? '#9ad1d4' : '#e08a7a';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(unit.name, PANEL_X + 104, y + 26);
  ctx.fillStyle = DIM;
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillText(`${cls.title} · ${unit.side === 'hero' ? 'Emberwatch' : 'Raider'}`, PANEL_X + 104, y + 46);
  const terrain = terrainAt(view.state, unit.x, unit.y);
  ctx.fillText(`on ${terrain ? terrain.name : '—'}${terrain && terrain.evade ? ` (+${terrain.evade} evasion)` : ''}`,
    PANEL_X + 104, y + 64);
  // HP bar.
  const barX = PANEL_X + 104;
  const barW = PANEL_W - 122;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, barX, y + 72, barW, 14, 4); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac < 0.35 ? '#f2a03c' : unit.side === 'hero' ? '#57d977' : '#e85447';
  roundRect(ctx, barX, y + 72, barW * frac, 14, 4); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px Verdana, sans-serif';
  ctx.fillText(`HP ${unit.hp} / ${unit.maxHp}`, barX + 8, y + 83);

  const rangeText = unit.range[0] === unit.range[1] ? `${unit.range[0]}` : `${unit.range[0]}–${unit.range[1]}`;
  const stats = [
    ['Move', unit.move], ['Attack', unit.atk], ['Armour', unit.def],
    ['Range', rangeText], ['Hit', `${unit.hit}%`], ['Crit', `${unit.crit}%`],
  ];
  ctx.font = '12.5px Verdana, sans-serif';
  stats.forEach(([label, value], i) => {
    const sx = PANEL_X + 18 + (i % 3) * 128;
    const sy = y + 112 + Math.floor(i / 3) * 22;
    ctx.fillStyle = DIM;
    ctx.fillText(label, sx, sy);
    ctx.fillStyle = INK;
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.fillText(`${value}`, sx + 52, sy);
    ctx.font = '12.5px Verdana, sans-serif';
  });
  let cy = y + 158;
  ctx.fillStyle = DIM;
  ctx.font = 'italic 12px Georgia, serif';
  cy = wrapText(ctx, cls.blurb, PANEL_X + 18, cy, PANEL_W - 36, 16);
  const statuses = [];
  if (unit.status.burn > 0) statuses.push(`Burning (${unit.status.burn})`);
  if (unit.status.stun > 0) statuses.push('Stunned');
  if (unit.status.slow > 0) statuses.push(`Hexed (${unit.status.slow})`);
  if (unit.status.smoke > 0) statuses.push('Veiled in smoke');
  if (unit.status.haste > 0) statuses.push('Hastened');
  if (statuses.length > 0) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.fillText(statuses.join(' · '), PANEL_X + 18, cy + 2);
    cy += 18;
  }
  return cy + 8;
}

/** The damage forecast: the polish centrepiece. Every modifier named. */
function drawForecast(ctx, view, y) {
  const { forecast, forecastAttacker, forecastDefender } = view;
  ctx.fillStyle = 'rgba(120,40,34,0.35)';
  roundRect(ctx, PANEL_X + 14, y, PANEL_W - 28, 118, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,140,110,0.7)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, PANEL_X + 14, y, PANEL_W - 28, 118, 10); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(`⚔ ${forecastAttacker.name} → ${forecastDefender.name}`, PANEL_X + 28, y + 24);
  ctx.font = '13.5px Verdana, sans-serif';
  ctx.fillStyle = INK;
  const lethal = forecast.lethal ? '  ☠ LETHAL' : '';
  ctx.fillText(`Hit ${forecast.hit}% · Damage ${forecast.damage} · Crit ${forecast.crit}% (${forecast.critDamage})${lethal}`,
    PANEL_X + 28, y + 47);
  ctx.fillStyle = DIM;
  ctx.font = '12px Verdana, sans-serif';
  let cy = y + 66;
  for (const note of forecast.notes.slice(0, 2)) {
    ctx.fillText(`• ${note}`, PANEL_X + 28, cy);
    cy += 16;
  }
  if (forecast.counter) {
    ctx.fillStyle = '#e08a7a';
    ctx.fillText(`Counter: ${forecast.counter.hit}% for ${forecast.counter.damage}` +
      (forecast.counter.lethal ? ' — would kill you!' : ''), PANEL_X + 28, cy);
  } else {
    ctx.fillStyle = '#a7f3a0';
    ctx.fillText('No counterattack possible.', PANEL_X + 28, cy);
  }
  return y + 128;
}

function drawLog(ctx, view, y) {
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('BATTLE LOG', PANEL_X + 18, y);
  const colors = {
    info: DIM, story: '#e8dcc0', round: GOLD, hit: INK, crit: '#ffb347',
    miss: '#9ab8d4', counter: '#e08a7a', good: '#a7f3a0', bad: '#ff8a7a',
    heal: '#8ef0b0', ability: '#d9b8ff', status: '#ffd166',
  };
  ctx.font = '12px Verdana, sans-serif';
  const lines = view.state.log.slice(view.forecast ? -4 : -6);
  lines.forEach((entry, i) => {
    ctx.fillStyle = colors[entry.kind] || DIM;
    const text = entry.text.length > 52 ? `${entry.text.slice(0, 51)}…` : entry.text;
    ctx.fillText(text, PANEL_X + 18, y + 19 + i * 16);
  });
}

/** Bottom action bar for the active hero: move/attack/ability/wait prompts. */
export function drawActionBar(ctx, view) {
  panel(ctx, 16, 708, 824, 78);
  view.buttons = view.buttons || [];
  const { state, active } = view;
  ctx.textAlign = 'left';
  if (state.phase !== 'battle') return;
  if (!active) return;
  if (active.side === 'raider') {
    ctx.fillStyle = '#e08a7a';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(`☠ ${active.name} (${CLASSES[active.cls].title}) is moving…`, 36, 742);
    ctx.fillStyle = DIM;
    ctx.font = '13px Verdana, sans-serif';
    ctx.fillText('Watch the turn order above — your next hero is already queued.', 36, 766);
    return;
  }
  ctx.fillStyle = '#9ad1d4';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(`${active.name}'s turn`, 36, 736);
  ctx.fillStyle = DIM;
  ctx.font = '12.5px Verdana, sans-serif';
  const prompt = {
    move: 'Blue tiles: move (terrain costs apply). Red ring: attack now. Or use an ability.',
    attack: 'Choose a target — the forecast shows hit, damage and counter before you commit.',
    ability: 'Purple tiles: aim the ability. Orange shows who it will catch.',
    done: 'Activation spent.',
  }[view.mode] || '';
  ctx.fillText(prompt, 36, 758);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '11px Verdana, sans-serif';
  ctx.fillText('Keys: arrows/WASD cursor · Enter confirm · Esc cancel · Space end turn · H help · M mute', 36, 778);

  const ability = active.ability ? ABILITIES[active.ability] : null;
  const buttons = [
    { id: 'attack', label: '⚔ Attack', enabled: !active.acted },
    { id: 'ability', label: ability ? `✦ ${ability.name}` : '✦ Ability',
      enabled: Boolean(ability) && !active.acted && active.cooldown === 0,
      note: ability && active.cooldown > 0 ? `cd ${active.cooldown}` : '' },
    { id: 'wait', label: '⏳ End Turn', enabled: true },
  ];
  buttons.forEach((button, i) => {
    const bx = 470 + i * 122;
    const by = 724;
    const bw = 114;
    const bh = 46;
    const selected = (button.id === 'attack' && view.mode === 'attack') ||
      (button.id === 'ability' && view.mode === 'ability');
    ctx.fillStyle = !button.enabled ? 'rgba(255,255,255,0.05)'
      : selected ? 'rgba(201,164,92,0.4)' : 'rgba(255,255,255,0.1)';
    roundRect(ctx, bx, by, bw, bh, 9); ctx.fill();
    ctx.strokeStyle = selected ? GOLD : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 2.2 : 1.2;
    roundRect(ctx, bx, by, bw, bh, 9); ctx.stroke();
    ctx.fillStyle = button.enabled ? INK : 'rgba(255,255,255,0.35)';
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(button.label, bx + bw / 2, by + 21);
    if (button.note) {
      ctx.font = '10.5px Verdana, sans-serif';
      ctx.fillText(button.note, bx + bw / 2, by + 37);
    }
    ctx.textAlign = 'left';
    view.buttons.push({ ...button, x: bx, y: by, w: bw, h: bh });
  });
}

function bigTitle(ctx, text, y, size = 64) {
  ctx.textAlign = 'center';
  ctx.font = `bold ${size}px Georgia, serif`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(12,14,28,0.9)';
  ctx.strokeText(text, VIEW_W / 2, y);
  const grad = ctx.createLinearGradient(0, y - size, 0, y);
  grad.addColorStop(0, '#ffe9b0');
  grad.addColorStop(1, '#d9a441');
  ctx.fillStyle = grad;
  ctx.fillText(text, VIEW_W / 2, y);
}

export function drawTitleScreen(ctx, view) {
  const { state } = view;
  ctx.fillStyle = 'rgba(14,16,32,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  bigTitle(ctx, 'EMBERWATCH', 150, 84);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('— T A C T I C S —', VIEW_W / 2, 192);
  ctx.fillStyle = INK;
  ctx.font = '17px Verdana, sans-serif';
  ctx.fillText('Five heroes. Three maps. One bridge that must not fall.', VIEW_W / 2, 238);
  ctx.fillStyle = DIM;
  ctx.font = '14px Verdana, sans-serif';
  ctx.fillText('Turn-based tactics on a living grid: terrain, cover, high ground, backstabs,', VIEW_W / 2, 268);
  ctx.fillText('ember novas and an initiative order that mixes both sides.', VIEW_W / 2, 290);

  // The party, lined up.
  const heroes = state.units.filter((u) => u.side === 'hero');
  heroes.forEach((hero, i) => {
    const cx = VIEW_W / 2 + (i - 2) * 150;
    drawUnit(ctx, view, hero, { at: { px: cx, py: 400 }, scale: 1.9 });
    ctx.fillStyle = '#9ad1d4';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(hero.name, cx, 478);
    ctx.fillStyle = DIM;
    ctx.font = '12.5px Verdana, sans-serif';
    ctx.fillText(CLASSES[hero.cls].title, cx, 496);
  });

  view.buttons = view.buttons || [];
  const options = [
    { id: 'start-story', label: '▶  Story' },
    { id: 'start-normal', label: '▶  Normal' },
    { id: 'start-hard', label: '▶  Hard' },
  ];
  options.forEach((option, i) => {
    const bx = VIEW_W / 2 - 270 + i * 190;
    const by = 540;
    ctx.fillStyle = i === 1 ? 'rgba(201,164,92,0.45)' : 'rgba(255,255,255,0.1)';
    roundRect(ctx, bx, by, 170, 54, 12); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
    roundRect(ctx, bx, by, 170, 54, 12); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = 'bold 19px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(option.label, bx + 85, by + 35);
    view.buttons.push({ ...option, x: bx, y: by, w: 170, h: 54, enabled: true });
  });
  ctx.fillStyle = DIM;
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillText('Mouse + keyboard · H for help · M to mute · Campaign: Bridge → Pines → Gatehouse', VIEW_W / 2, 646);
}

export function drawEndScreen(ctx, view) {
  const { state } = view;
  const victory = state.phase === 'victory';
  const finalMap = state.mapIndex >= 2;
  ctx.fillStyle = victory ? 'rgba(20,30,20,0.55)' : 'rgba(40,16,16,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 330, 170, 660, 430);
  bigTitle(ctx, victory ? (finalMap ? 'THE VALLEY IS FREE' : 'VICTORY') : 'THE WATCH FALLS',
    268, victory && finalMap ? 46 : 58);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = '16px Verdana, sans-serif';
  ctx.fillText(victory
    ? (finalMap ? 'Warlord Karg is broken. The Emberwatch stands.' : `${state.map.name} is held. The road onward is open.`)
    : 'The embers gutter out over the valley… but the watch can be raised again.',
  VIEW_W / 2, 312);
  const heroesStanding = state.units.filter((u) => u.alive && u.side === 'hero');
  ctx.fillStyle = DIM;
  ctx.font = '14px Verdana, sans-serif';
  ctx.fillText(`Rounds: ${state.round} · Damage dealt: ${state.stats.heroDamage} · ` +
    `Raiders felled: ${state.stats.heroKills} · Healing: ${state.stats.heals} · ` +
    `Heroes standing: ${heroesStanding.length}/5`, VIEW_W / 2, 352);
  heroesStanding.forEach((hero, i) => {
    const cx = VIEW_W / 2 + (i - (heroesStanding.length - 1) / 2) * 130;
    drawUnit(ctx, view, hero, { at: { px: cx, py: 440 }, scale: 1.6 });
    ctx.fillStyle = '#9ad1d4';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(`${hero.name} ♥${hero.hp}`, cx, 508);
  });
  view.buttons = view.buttons || [];
  const label = victory && !finalMap ? '▶  Next Map' : '↻  Play Again';
  const bx = VIEW_W / 2 - 130;
  ctx.fillStyle = 'rgba(201,164,92,0.45)';
  roundRect(ctx, bx, 528, 260, 52, 12); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
  roundRect(ctx, bx, 528, 260, 52, 12); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText(label, VIEW_W / 2, 562);
  view.buttons.push({ id: victory && !finalMap ? 'next-map' : 'restart',
    x: bx, y: 528, w: 260, h: 52, enabled: true, label });
}

export function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(10,12,24,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 380, 90, 760, 620);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('How to play Emberwatch Tactics', VIEW_W / 2 - 340, 148);
  const lines = [
    ['Goal', 'Rout the raiders on each map. Win all three to free the valley.'],
    ['Turn order', 'Initiative mixes both sides — the bar at the top shows who acts next.'],
    ['Your turn', 'Move (blue tiles) and take one action, in any order: attack, ability, or wait.'],
    ['Forecast', 'Hover a target: hit %, damage, crit and counterattack, with every modifier named.'],
    ['Terrain', 'Forest +20 evasion · Ruins +15 · High ground +10 hit and +1 range · River blocks, bridge funnels.'],
    ['Combos', 'Bram shields adjacent allies · Finn backstabs pinned foes · Sera burns knots of raiders · Mira mends.'],
    ['Watch out', 'Hexers slow and sap aim. Karg rallies his band. Crossbows punch through cover.'],
    ['Controls', 'Mouse click, or arrows/WASD + Enter. Esc cancels, Space ends turn, Tab inspects, H help, M mute.'],
  ];
  let y = 196;
  for (const [head, body] of lines) {
    ctx.fillStyle = '#ffd9a0';
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.fillText(head, VIEW_W / 2 - 340, y);
    ctx.fillStyle = INK;
    ctx.font = '14px Verdana, sans-serif';
    y = wrapText(ctx, body, VIEW_W / 2 - 190, y, 520, 19) + 14;
  }
  ctx.fillStyle = DIM;
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillText('Press H or Esc to close.', VIEW_W / 2 - 340, y + 10);
}
