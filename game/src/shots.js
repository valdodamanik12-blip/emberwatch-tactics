// Emberwatch Tactics — staged screenshot scenes (?shot=cover|nova|title|victory).
// Each scene plays the real rules forward into a mid-battle moment — units
// moved onto terrain, real attacks resolved through combat.js — then hands
// main.js a view state (mode, forecast target, cursor) to render. Nothing is
// composited: the frame is the game's own code drawing a real position.

import { forecast, resolveAttack } from './combat.js';
import { newGame, pushLog } from './state.js';

function place(state, name, x, y, hp = null) {
  const unit = state.units.find((u) => u.name === name);
  unit.x = x;
  unit.y = y;
  if (hp != null) unit.hp = hp;
  return unit;
}

function setTurnOrder(state, activeName, queueNames) {
  const byName = (name) => state.units.find((u) => u.name === name).id;
  state.activeId = byName(activeName);
  state.queue = queueNames.map(byName);
  const active = state.units.find((u) => u.id === state.activeId);
  active.moved = false;
  active.acted = false;
  return active;
}

/** Cover: the bridge fight at its hottest — Bram holding the span, Wren on
 *  the hill with a forecast on Ghor, move range and path preview showing. */
function stageCover() {
  const state = newGame(0, 'normal', 4242);
  state.round = 3;
  place(state, 'Bram', 6, 4, 29);
  place(state, 'Wren', 4, 2, 23);
  place(state, 'Sera', 4, 6, 18);
  place(state, 'Mira', 3, 4, 25);
  place(state, 'Finn', 7, 5, 21);
  place(state, 'Ghor', 7, 4, 24);
  place(state, 'Vex', 9, 3, 17);
  place(state, 'Pell', 10, 5, 22);
  place(state, 'Rook', 9, 6, 24);
  place(state, 'Mother Sable', 10, 2, 21);
  place(state, 'Udo', 10, 4, 38);
  const bram = state.units.find((u) => u.name === 'Bram');
  const ghor = state.units.find((u) => u.name === 'Ghor');
  resolveAttack(state, bram, ghor); // a real exchange for the log
  pushLog(state, 'Bram pins Ghor on the bridge — Finn circles behind…', 'info');
  const finn = setTurnOrder(state, 'Finn',
    ['Vex', 'Wren', 'Mother Sable', 'Sera', 'Ghor', 'Mira', 'Pell', 'Bram', 'Rook', 'Udo']);
  return {
    state, screen: 'battle', mode: 'move', active: finn,
    inspected: ghor, forecastAttacker: finn, forecastDefender: ghor,
    forecast: forecast(state, finn, ghor),
    cursor: { x: 7, y: 4 }, hover: { x: 8, y: 4 },
  };
}

/** Nova: the gatehouse assault — Sera aiming Ember Nova into Karg's knot of
 *  raiders, ability range and blast cross lit up. */
function stageNova() {
  const state = newGame(2, 'normal', 777);
  state.round = 4;
  place(state, 'Bram', 5, 5, 26);
  place(state, 'Wren', 3, 6, 19);
  place(state, 'Sera', 5, 4, 21);
  place(state, 'Mira', 4, 6, 22);
  place(state, 'Finn', 7, 5, 25);
  place(state, 'Warlord Karg', 6, 2, 44);
  place(state, 'Ghor', 5, 2, 30);
  place(state, 'Udo', 7, 2, 38);
  place(state, 'Pell', 4, 1, 22);
  place(state, 'Tarn', 8, 1, 15);
  place(state, 'Mother Sable', 6, 3, 21);
  place(state, 'Vex', 3, 4, 12);
  place(state, 'Rook', 9, 4, 24);
  pushLog(state, 'Sera gathers the embers — the gate knot is bunched tight.', 'ability');
  const sera = setTurnOrder(state, 'Sera',
    ['Vex', 'Finn', 'Warlord Karg', 'Wren', 'Mother Sable', 'Bram', 'Pell', 'Mira', 'Ghor', 'Tarn', 'Udo', 'Rook']);
  return {
    state, screen: 'battle', mode: 'ability', active: sera,
    inspected: sera, cursor: { x: 6, y: 2 }, hover: { x: 6, y: 2 },
    abilityAim: { x: 6, y: 2 },
  };
}

function stageTitle() {
  const state = newGame(0, 'normal', 99);
  return { state, screen: 'title', mode: 'move', active: null, cursor: { x: 4, y: 4 } };
}

/** Victory: the bridge held, stats on the panel, party standing. */
function stageVictory() {
  const state = newGame(0, 'normal', 31337);
  state.round = 6;
  place(state, 'Bram', 7, 4, 18);
  place(state, 'Wren', 6, 3, 23);
  place(state, 'Sera', 6, 6, 14);
  place(state, 'Mira', 5, 4, 25);
  place(state, 'Finn', 8, 5, 17);
  for (const raider of state.units.filter((u) => u.side === 'raider')) {
    raider.alive = false;
    raider.hp = 0;
  }
  state.stats = { rounds: 6, heroDamage: 148, heroKills: 6, heals: 26 };
  state.phase = 'victory';
  pushLog(state, 'The last raider breaks and runs for the pines.', 'good');
  pushLog(state, 'The field is yours. The Emberwatch holds!', 'good');
  return { state, screen: 'battle', mode: 'done', active: null, cursor: { x: 7, y: 4 } };
}

export function stageShot(name) {
  if (name === 'nova') return stageNova();
  if (name === 'title') return stageTitle();
  if (name === 'victory') return stageVictory();
  return stageCover();
}
