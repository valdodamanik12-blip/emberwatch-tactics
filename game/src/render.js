// Emberwatch Tactics — board and unit rendering.
// Everything is drawn with canvas vector shapes: painted dusk tiles, pine
// forests, a river under a stone bridge, and ten unit classes each with its
// own silhouette. Range overlays are translucent washes with bright rims so
// they never hide the board beneath.

import { BOARD_H, BOARD_W, BOARD_X, BOARD_Y, CLASSES, TILE } from './config.js';
import { terrainGlyph } from './state.js';

export const tileCenter = (x, y) => ({
  px: BOARD_X + x * TILE + TILE / 2,
  py: BOARD_Y + y * TILE + TILE / 2,
});

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Stable per-tile pseudo-random in [0,1) for painted variation. */
function hash(x, y, salt = 0) {
  let n = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  n = (n ^ (n >> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

const TILE_COLORS = {
  '.': ['#5d7a45', '#54703f'],
  'r': ['#9a8560', '#8f7a56'],
  'f': ['#47663c', '#3f5c36'],
  'h': ['#7d8455', '#727a4c'],
  'u': ['#7a7568', '#6e695e'],
  '~': ['#2e5f7a', '#29566e'],
  '=': ['#8d8578', '#7f776a'],
  '#': ['#5d5a55', '#524f4a'],
  'g': ['#968a72', '#887c64'],
};

function drawTile(ctx, state, x, y, time) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const glyph = terrainGlyph(state, x, y);
  const [base, alt] = TILE_COLORS[glyph] || TILE_COLORS['.'];
  const checker = (x + y) % 2 === 0;
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  grad.addColorStop(0, checker ? base : alt);
  grad.addColorStop(1, alt);
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);

  // Painted speckle so no two tiles match.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 5; i += 1) {
    const sx = px + hash(x, y, i) * TILE;
    const sy = py + hash(x, y, i + 9) * TILE;
    ctx.fillRect(sx, sy, 3, 2);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 4; i += 1) {
    ctx.fillRect(px + hash(x, y, i + 20) * TILE, py + hash(x, y, i + 30) * TILE, 4, 2);
  }

  if (glyph === '~') drawWater(ctx, px, py, x, y, time);
  if (glyph === 'f') drawPines(ctx, px, py, x, y);
  if (glyph === 'h') drawHill(ctx, px, py, x, y);
  if (glyph === 'u') drawRuins(ctx, px, py, x, y);
  if (glyph === '#') drawWall(ctx, px, py, x, y);
  if (glyph === '=') drawBridge(ctx, px, py);
  if (glyph === 'g') drawGate(ctx, px, py);
  if (glyph === 'r') drawRoad(ctx, px, py, x, y);
  if (glyph === '.') drawMeadow(ctx, px, py, x, y);

  ctx.strokeStyle = 'rgba(20,26,18,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

function drawWater(ctx, px, py, x, y, time) {
  ctx.strokeStyle = 'rgba(170,220,240,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const wy = py + 14 + i * 20 + Math.sin(time / 700 + x + i) * 2;
    const off = (hash(x, y, i) * 20 + (time / 60 + i * 13) % 24) - 12;
    ctx.beginPath();
    ctx.moveTo(px + 8 + off, wy);
    ctx.quadraticCurveTo(px + TILE / 2 + off, wy - 5, px + TILE - 8 + off, wy);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,190,110,0.16)'; // dusk light on the river
  ctx.fillRect(px, py, TILE, 10);
}

function drawPines(ctx, px, py, x, y) {
  const trees = [[0.28, 0.62, 1], [0.62, 0.5, 1.25], [0.45, 0.8, 0.85], [0.78, 0.78, 0.9]];
  for (const [fx, fy, scale] of trees) {
    const cx = px + fx * TILE + (hash(x, y, fx * 10) - 0.5) * 6;
    const baseY = py + fy * TILE + 14 * scale;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(cx, baseY, 13 * scale, 4 * scale, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4a3421';
    ctx.fillRect(cx - 2, baseY - 8 * scale, 4, 8 * scale);
    for (let tier = 0; tier < 3; tier += 1) {
      const w = (22 - tier * 5.5) * scale;
      const ty = baseY - 6 * scale - tier * 11 * scale;
      ctx.fillStyle = ['#2c4f33', '#35603d', '#40734a'][tier];
      ctx.beginPath();
      ctx.moveTo(cx - w / 2, ty);
      ctx.lineTo(cx + w / 2, ty);
      ctx.lineTo(cx, ty - 15 * scale);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,200,120,0.35)';
    ctx.beginPath(); ctx.arc(cx, baseY - 38 * scale, 1.8, 0, Math.PI * 2); ctx.fill();
  }
}

function drawHill(ctx, px, py, x, y) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(px + TILE / 2, py + TILE - 12, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
  const grad = ctx.createLinearGradient(px, py + 8, px, py + TILE);
  grad.addColorStop(0, '#a8ad72');
  grad.addColorStop(1, '#767c4e');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(px + 6, py + TILE - 8);
  ctx.quadraticCurveTo(px + TILE / 2, py + 2, px + TILE - 6, py + TILE - 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,76,44,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px + 16, py + TILE - 16);
  ctx.quadraticCurveTo(px + TILE / 2, py + 16, px + TILE - 16, py + TILE - 16);
  ctx.stroke();
  ctx.fillStyle = '#e8e4c8';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('▲', px + TILE / 2, py + 22);
  void x; void y;
}

function drawRuins(ctx, px, py, x, y) {
  ctx.fillStyle = '#8d877a';
  const blocks = [[10, 40, 20, 14], [38, 46, 18, 10], [16, 18, 12, 22], [44, 22, 10, 16]];
  for (const [bx, by, bw, bh] of blocks) {
    ctx.fillRect(px + bx, py + by, bw, bh);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(px + bx, py + by, bw, 3);
    ctx.fillStyle = '#8d877a';
  }
  ctx.strokeStyle = 'rgba(40,38,32,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 10.5, py + 40.5, 20, 14);
  ctx.strokeRect(px + 16.5, py + 18.5, 12, 22);
  ctx.fillStyle = 'rgba(90,120,70,0.7)';
  for (let i = 0; i < 6; i += 1) {
    ctx.fillRect(px + hash(x, y, i + 40) * TILE, py + 50 + hash(x, y, i + 50) * 14, 5, 3);
  }
}

function drawWall(ctx, px, py, x, y) {
  ctx.fillStyle = '#6b675f';
  ctx.fillRect(px + 2, py + 10, TILE - 4, TILE - 16);
  ctx.fillStyle = '#7d786e';
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const bx = px + 5 + col * 21 + (row % 2) * 8;
      ctx.fillRect(bx, py + 14 + row * 16, 18, 13);
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(px + 2, py + TILE - 10, TILE - 4, 6);
  ctx.fillStyle = '#57534c';
  for (let i = 0; i < 4; i += 1) ctx.fillRect(px + 4 + i * 17, py + 4, 12, 8);
  void x; void y;
}

function drawBridge(ctx, px, py) {
  ctx.fillStyle = '#2e5f7a';
  ctx.fillRect(px, py, TILE, 8);
  ctx.fillRect(px, py + TILE - 8, TILE, 8);
  ctx.fillStyle = '#9b9282';
  ctx.fillRect(px, py + 8, TILE, TILE - 16);
  ctx.strokeStyle = 'rgba(60,54,44,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 4; i += 1) {
    ctx.beginPath(); ctx.moveTo(px + i * (TILE / 4), py + 8); ctx.lineTo(px + i * (TILE / 4), py + TILE - 8); ctx.stroke();
  }
  ctx.fillStyle = '#6e675a';
  ctx.fillRect(px, py + 6, TILE, 5);
  ctx.fillRect(px, py + TILE - 11, TILE, 5);
}

function drawGate(ctx, px, py) {
  ctx.fillStyle = '#a99a7c';
  ctx.fillRect(px + 4, py + 4, TILE - 8, TILE - 8);
  ctx.strokeStyle = 'rgba(80,70,50,0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 8, py + 8, TILE - 16, TILE - 16);
  ctx.fillStyle = '#d9a441';
  ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 5, 0, Math.PI * 2); ctx.fill();
}

function drawRoad(ctx, px, py, x, y) {
  ctx.fillStyle = 'rgba(120,100,70,0.5)';
  for (let i = 0; i < 7; i += 1) {
    ctx.beginPath();
    ctx.ellipse(px + hash(x, y, i + 60) * TILE, py + hash(x, y, i + 70) * TILE,
      4 + hash(x, y, i) * 4, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMeadow(ctx, px, py, x, y) {
  ctx.strokeStyle = 'rgba(140,170,90,0.8)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 8; i += 1) {
    const gx = px + 6 + hash(x, y, i + 80) * (TILE - 12);
    const gy = py + 10 + hash(x, y, i + 90) * (TILE - 16);
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 6);
    ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 7); ctx.stroke();
  }
  if (hash(x, y, 99) > 0.55) {
    ctx.fillStyle = '#f2d06b';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(px + 12 + hash(x, y, i + 100) * 44, py + 14 + hash(x, y, i + 110) * 40, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Translucent overlay wash + bright rim: readable, never hiding the tile. */
function overlayTile(ctx, x, y, fill, rim) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  ctx.fillStyle = fill;
  ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  ctx.strokeStyle = rim;
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
}

export function drawBoard(ctx, view) {
  const { state, time } = view;
  // Board frame with a dusk glow.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#1d2436';
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, BOARD_W * TILE + 16, BOARD_H * TILE + 16, 12);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#c9a45c';
  ctx.lineWidth = 2;
  roundRect(ctx, BOARD_X - 8, BOARD_Y - 8, BOARD_W * TILE + 16, BOARD_H * TILE + 16, 12);
  ctx.stroke();

  for (let y = 0; y < BOARD_H; y += 1) {
    for (let x = 0; x < BOARD_W; x += 1) drawTile(ctx, state, x, y, time);
  }

  if (view.moveTiles) {
    for (const tile of view.moveTiles.values()) {
      if (tile.x === view.active?.x && tile.y === view.active?.y) continue;
      overlayTile(ctx, tile.x, tile.y, 'rgba(80,170,255,0.17)', 'rgba(140,210,255,0.65)');
      const { px, py } = tileCenter(tile.x, tile.y);
      ctx.fillStyle = 'rgba(220,242,255,0.75)';
      ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (view.attackTiles) {
    for (const tile of view.attackTiles) {
      overlayTile(ctx, tile.x, tile.y, 'rgba(255,80,60,0.22)', 'rgba(255,140,110,0.95)');
    }
  }
  if (view.abilityTiles) {
    for (const tile of view.abilityTiles) {
      overlayTile(ctx, tile.x, tile.y, 'rgba(190,110,255,0.16)', 'rgba(220,170,255,0.75)');
    }
  }
  if (view.areaTiles) {
    for (const tile of view.areaTiles) {
      if (tile.x < 0 || tile.y < 0 || tile.x >= BOARD_W || tile.y >= BOARD_H) continue;
      overlayTile(ctx, tile.x, tile.y, 'rgba(255,170,60,0.38)', 'rgba(255,210,120,1)');
    }
  }
  if (view.pathPreview && view.pathPreview.length > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([2, 7]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    const start = tileCenter(view.active.x, view.active.y);
    ctx.moveTo(start.px, start.py);
    for (const step of view.pathPreview) {
      const c = tileCenter(step.x, step.y);
      ctx.lineTo(c.px, c.py);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Units sorted by row so southern units overlap northern ones.
  const units = state.units.filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const unit of units) {
    const anim = view.animPos && view.animPos.get(unit.id);
    drawUnit(ctx, view, unit, anim ? { at: anim } : {});
  }

  if (view.cursor) {
    const px = BOARD_X + view.cursor.x * TILE;
    const py = BOARD_Y + view.cursor.y * TILE;
    ctx.strokeStyle = 'rgba(255,240,190,0.95)';
    ctx.lineWidth = 2.5;
    const c = 13;
    for (const [cx, cy, dx, dy] of [[px + 3, py + 3, 1, 1], [px + TILE - 3, py + 3, -1, 1],
      [px + 3, py + TILE - 3, 1, -1], [px + TILE - 3, py + TILE - 3, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * c, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * c);
      ctx.stroke();
    }
  }
  drawEffects(ctx, view);
}

/** One unit sprite. Silhouette carries the class: shield, bow, staff orb,
 *  sun-disc, twin daggers, maul, crossbow, hex hat, horned warlord helm. */
export function drawUnit(ctx, view, unit, opts = {}) {
  const scale = opts.scale || 1;
  const center = opts.at || tileCenter(unit.x, unit.y);
  const bob = opts.still ? 0 : Math.sin(view.time / 420 + unit.id * 1.7) * 1.6;
  const cx = center.px;
  const cy = center.py + 8 * scale + bob;
  const colors = CLASSES[unit.cls].colors;
  const hero = unit.side === 'hero';
  const flash = view.flashes && view.flashes.get(unit.id) > view.time;

  // Team ring + active pulse.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  if (view.active && view.active.id === unit.id && !opts.at) {
    const pulse = 1 + Math.sin(view.time / 220) * 0.07;
    ctx.strokeStyle = hero ? 'rgba(120,230,255,0.95)' : 'rgba(255,110,90,0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 14, 24 * pulse, 9 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = hero ? 'rgba(46,140,160,0.85)' : 'rgba(160,50,44,0.85)';
  ctx.beginPath(); ctx.ellipse(0, 14, 20, 7.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = hero ? '#9ad1d4' : '#e08a7a';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, 14, 20, 7.5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 15, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();

  const f = unit.facing || 1;
  ctx.scale(f, 1);
  const cloth = flash ? '#ffffff' : colors.cloth;
  const trim = flash ? '#ffe9a8' : colors.trim;

  // Cloak / robe body: a tapered shape, wider for brutes and the warlord.
  const bulk = unit.cls === 'brute' || unit.cls === 'warlord' || unit.cls === 'knight' ? 1.25 : 1;
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(-11 * bulk, 14);
  ctx.quadraticCurveTo(-13 * bulk, -8, -6 * bulk, -18);
  ctx.lineTo(6 * bulk, -18);
  ctx.quadraticCurveTo(13 * bulk, -8, 11 * bulk, 14);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.moveTo(0, -18); ctx.lineTo(6 * bulk, -18);
  ctx.quadraticCurveTo(13 * bulk, -8, 11 * bulk, 14); ctx.lineTo(0, 14);
  ctx.closePath(); ctx.fill();
  // Belt and trim.
  ctx.fillStyle = trim;
  ctx.fillRect(-9 * bulk, 2, 18 * bulk, 3.4);
  ctx.fillRect(-1.6, -18, 3.2, 20);

  // Head.
  ctx.fillStyle = flash ? '#ffffff' : colors.skin;
  ctx.beginPath(); ctx.arc(0, -25, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.beginPath(); ctx.arc(3, -25, 1.4, 0, Math.PI * 2); ctx.fill();

  drawClassGear(ctx, unit, cloth, trim, view.time);
  ctx.restore();

  if (!opts.at) drawUnitBars(ctx, view, unit, cx, cy - 44 * scale);
}

function drawClassGear(ctx, unit, cloth, trim, time) {
  ctx.lineCap = 'round';
  switch (unit.cls) {
    case 'knight': {
      // Plumed helm, tower shield, sword.
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath(); ctx.arc(0, -27, 8.6, Math.PI, 0); ctx.fill();
      ctx.fillRect(-8.6, -27, 17.2, 3);
      ctx.strokeStyle = '#d94f4f'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(-2, -35); ctx.quadraticCurveTo(-10, -38, -13, -30); ctx.stroke();
      ctx.fillStyle = '#2e6f8e';
      roundRect(ctx, 7, -16, 15, 27, 4); ctx.fill();
      ctx.strokeStyle = trim; ctx.lineWidth = 2.2;
      roundRect(ctx, 7, -16, 15, 27, 4); ctx.stroke();
      ctx.fillStyle = trim;
      ctx.beginPath(); ctx.arc(14.5, -2, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-11, -4); ctx.lineTo(-19, -18); ctx.stroke();
      break;
    }
    case 'archer': {
      // Hood, tall bow, quiver.
      ctx.fillStyle = '#2f5c3a';
      ctx.beginPath(); ctx.arc(0, -26, 9.4, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-9, -26); ctx.lineTo(0, -39); ctx.lineTo(9, -26); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(13, -8, 17, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,240,230,0.9)'; ctx.lineWidth = 1.2;
      const bowTop = { x: 13 + 17 * Math.cos(-1.25), y: -8 + 17 * Math.sin(-1.25) };
      const bowBot = { x: 13 + 17 * Math.cos(1.25), y: -8 + 17 * Math.sin(1.25) };
      ctx.beginPath(); ctx.moveTo(bowTop.x, bowTop.y); ctx.lineTo(bowBot.x, bowBot.y); ctx.stroke();
      ctx.strokeStyle = '#c8b898'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(-13, -26); ctx.stroke();
      ctx.fillStyle = '#8e3b34';
      ctx.beginPath(); ctx.moveTo(-13, -26); ctx.lineTo(-10, -30); ctx.lineTo(-15, -30); ctx.closePath(); ctx.fill();
      break;
    }
    case 'mage': {
      // Wide hat, ember orb staff.
      ctx.fillStyle = '#5a2a72';
      ctx.beginPath(); ctx.ellipse(0, -30, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-8, -30); ctx.quadraticCurveTo(-2, -48, 7, -44);
      ctx.quadraticCurveTo(4, -36, 8, -30); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(13, 12); ctx.lineTo(15, -26); ctx.stroke();
      const glow = 0.75 + Math.sin(time / 240) * 0.25;
      ctx.fillStyle = `rgba(255,140,50,${0.35 * glow})`;
      ctx.beginPath(); ctx.arc(15, -31, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.arc(15, -31, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff0c8';
      ctx.beginPath(); ctx.arc(13.5, -33, 1.8, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'cleric': {
      // Sun disc halo, mace, white-gold robes already in cloth.
      ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, -38, 6.5, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2 + time / 2400;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 8, -38 + Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * 11, -38 + Math.sin(a) * 11);
        ctx.stroke();
      }
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(12, 4); ctx.lineTo(17, -12); ctx.stroke();
      ctx.fillStyle = '#d9d9e2';
      ctx.beginPath(); ctx.arc(18, -15, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = trim;
      ctx.beginPath(); ctx.arc(18, -15, 2.4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'scout': {
      // Cowl, twin daggers, scarf.
      ctx.fillStyle = '#34384f';
      ctx.beginPath(); ctx.arc(0, -26, 9.6, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
      ctx.fillStyle = '#9ad1d4';
      ctx.fillRect(-7, -19, 14, 4);
      ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(10, -2); ctx.lineTo(19, -12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(-18, -8); ctx.stroke();
      break;
    }
    case 'brute': {
      // Bare arms, huge maul, topknot.
      ctx.fillStyle = '#2a1c14';
      ctx.beginPath(); ctx.arc(0, -34, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(12, 2); ctx.lineTo(20, -20); ctx.stroke();
      ctx.fillStyle = '#7d786e';
      roundRect(ctx, 13, -32, 15, 13, 3); ctx.fill();
      ctx.strokeStyle = '#4c4842'; ctx.lineWidth = 2;
      roundRect(ctx, 13, -32, 15, 13, 3); ctx.stroke();
      break;
    }
    case 'skirmisher': {
      // Bandana, curved blade.
      ctx.fillStyle = '#c23b2e';
      ctx.beginPath(); ctx.arc(0, -28, 8.6, Math.PI, 0); ctx.fill();
      ctx.fillRect(-8.6, -28, 17.2, 4);
      ctx.beginPath(); ctx.moveTo(-8, -26); ctx.lineTo(-15, -18); ctx.lineTo(-9, -17); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(11, -2); ctx.quadraticCurveTo(21, -8, 20, -20); ctx.stroke();
      break;
    }
    case 'crossbow': {
      // Crossbow held level, bolt loaded.
      ctx.fillStyle = '#4c3a2a';
      ctx.beginPath(); ctx.arc(0, -28, 8.6, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(2, -10); ctx.lineTo(20, -10); ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(17, -19); ctx.lineTo(17, -1); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,240,230,0.85)'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(17, -19); ctx.lineTo(11, -10); ctx.lineTo(17, -1); ctx.stroke();
      break;
    }
    case 'hexer': {
      // Tall crooked hat, violet orb.
      ctx.fillStyle = '#33193d';
      ctx.beginPath(); ctx.ellipse(0, -30, 13, 3.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-7, -30); ctx.quadraticCurveTo(-4, -52, 8, -50);
      ctx.quadraticCurveTo(3, -40, 7, -30); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#4a3421'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(12, 10); ctx.lineTo(14, -22); ctx.stroke();
      const glow = 0.75 + Math.sin(time / 300 + 2) * 0.25;
      ctx.fillStyle = `rgba(190,110,255,${0.35 * glow})`;
      ctx.beginPath(); ctx.arc(14, -27, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c77dff';
      ctx.beginPath(); ctx.arc(14, -27, 4.4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'warlord': {
      // Horned helm, great axe, gold-trimmed crimson.
      ctx.fillStyle = '#3a3f4a';
      ctx.beginPath(); ctx.arc(0, -27, 9.4, Math.PI, 0); ctx.fill();
      ctx.fillRect(-9.4, -27, 18.8, 4);
      ctx.strokeStyle = '#e8e0cc'; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(-8, -31); ctx.quadraticCurveTo(-17, -34, -17, -43); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, -31); ctx.quadraticCurveTo(17, -34, 17, -43); ctx.stroke();
      ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(13, 10); ctx.lineTo(18, -24); ctx.stroke();
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath();
      ctx.moveTo(18, -30); ctx.quadraticCurveTo(30, -24, 28, -12);
      ctx.quadraticCurveTo(22, -18, 17, -16); ctx.closePath(); ctx.fill();
      break;
    }
    default: break;
  }
  void cloth;
}

function drawUnitBars(ctx, view, unit, cx, topY) {
  const w = 46;
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(10,12,20,0.72)';
  roundRect(ctx, cx - w / 2 - 1, topY - 1, w + 2, 9, 3); ctx.fill();
  ctx.fillStyle = unit.side === 'hero' ? '#57d977' : '#e85447';
  if (frac < 0.35) ctx.fillStyle = '#f2a03c';
  roundRect(ctx, cx - w / 2, topY, w * frac, 7, 3); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9.5px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${unit.hp}`, cx, topY + 7.5);
  // Status pips.
  const pips = [];
  if (unit.status.burn > 0) pips.push(['🔥', '#ff8c42']);
  if (unit.status.stun > 0) pips.push(['✦', '#ffe066']);
  if (unit.status.slow > 0) pips.push(['❄', '#9ad1d4']);
  if (unit.status.smoke > 0) pips.push(['◌', '#cfd8dc']);
  if (unit.status.haste > 0) pips.push(['»', '#a7f3a0']);
  pips.forEach(([glyph, color], i) => {
    ctx.fillStyle = color;
    ctx.font = '11px Verdana, sans-serif';
    ctx.fillText(glyph, cx - w / 2 + 6 + i * 13, topY - 4);
  });
  void view;
}

/** Floating combat text, projectiles and particle bursts. */
function drawEffects(ctx, view) {
  for (const fx of view.effects || []) {
    const age = (view.time - fx.born) / fx.life;
    if (age < 0 || age > 1) continue;
    if (fx.kind === 'text') {
      ctx.save();
      ctx.globalAlpha = age < 0.7 ? 1 : 1 - (age - 0.7) / 0.3;
      ctx.font = `bold ${fx.size || 19}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10,10,18,0.85)';
      const y = fx.y - age * 44;
      ctx.strokeText(fx.text, fx.x, y);
      ctx.fillStyle = fx.color;
      ctx.fillText(fx.text, fx.x, y);
      ctx.restore();
    } else if (fx.kind === 'projectile') {
      const x = fx.x + (fx.tx - fx.x) * age;
      const y = fx.y + (fx.ty - fx.y) * age - Math.sin(age * Math.PI) * 34;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - (fx.tx - fx.x) * 0.04, y + 4);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = fx.color;
      ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
    } else if (fx.kind === 'burst') {
      for (const p of fx.particles) {
        const x = fx.x + p.vx * age * 60;
        const y = fx.y + p.vy * age * 60 + age * age * 30;
        ctx.save();
        ctx.globalAlpha = 1 - age;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(x, y, p.r * (1 - age * 0.6), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    } else if (fx.kind === 'ring') {
      ctx.save();
      ctx.globalAlpha = 1 - age;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 4 * (1 - age) + 1;
      ctx.beginPath();
      ctx.ellipse(fx.x, fx.y, 10 + age * fx.radius, (10 + age * fx.radius) * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}
