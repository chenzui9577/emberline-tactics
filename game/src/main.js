// Emberline Tactics — game state, turn flow, input and campaign save.
// Battle maths lives in engine.js, drawing in render.js, data in
// data.js; this file wires them into a playable campaign.

import { CLASSES, MAPS, COMPANY, ENEMY_NAMES, FEATS, OBJECTIVE_TEXT, skillsOf } from './data.js';
import { makeRng, reachable, pathTo, forecast, strike, aiPlan, spreadFire,
  tideTurn, gradeFor, unitAt, key, dist, attackRange } from './engine.js';
import { drawAll, BOARD, W, H } from './render.js';
import { sfx, toggleMute, isMuted, startMusic } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || 7);

function loadSave() {
  const fresh = { unlocked: 1, grades: {}, feats: [], fallen: [],
    stats: { kills: 0, healed: 0, ignited: 0, skills: 0, wins: 0 } };
  try {
    if (SHOT) return { ...fresh, unlocked: 9, grades: { 0: 'S', 1: 'A', 2: 'A', 3: 'B', 4: 'S', 5: 'A', 6: 'B', 7: 'A' },
      feats: FEATS.slice(0, 9).map((f) => f[0]), fallen: ['Tobin'] };
    return { ...fresh, ...JSON.parse(localStorage.getItem('emberline-save') || '{}') };
  } catch { return fresh; }
}

const G = {
  screen: 'campaign', save: loadSave(), selectedMap: 0, mapIndex: 0,
  battle: null, mode: 'idle', reach: null, targetCells: null, path: null,
  hover: null, inspect: null, forecast: null, prompt: '', log: [], floats: [],
  banner: null, busy: false, potions: 3, muted: false, showHelp: false,
  result: null, pendingSkill: null, movedFrom: null, buttons: [], showThreat: false,
  companyPreview: () => COMPANY,
  actions: () => actionList(),
};
window.__ember = G;

function persist() {
  if (!SHOT) try { localStorage.setItem('emberline-save', JSON.stringify(G.save)); } catch {}
}
function logLine(s) { G.log.push(s); if (G.log.length > 30) G.log.shift(); }
function floatAt(x, y, text, color = '#ffe9b0', big = false) {
  G.floats.push({ x, y, text, color, big, age: 0 });
}
function showBanner(s, ms = 1400) {
  G.banner = s;
  setTimeout(() => { if (G.banner === s) G.banner = null; }, ms);
}
function award(id) {
  if (G.save.feats.includes(id)) return;
  G.save.feats.push(id);
  const feat = FEATS.find((f) => f[0] === id);
  logLine(`🏆 Feat unlocked: ${feat[1]}`);
  if (G.battle) G.battle.newFeats.push(feat[1]);
  persist();
}

let uid = 1;
function makeUnit(name, cls, side, x, y, level = 1, opts = {}) {
  const c = CLASSES[cls];
  const grow = level - 1;
  return { id: uid++, name, cls, side, x, y, rx: x, ry: y, level,
    maxHp: c.hp + grow * 3 + (opts.boss ? 10 : 0) + (side === 'player' ? 4 : 0),
    hp: c.hp + grow * 3 + (opts.boss ? 10 : 0) + (side === 'player' ? 4 : 0),
    atk: c.atk + Math.floor(grow * 0.8) + (opts.boss ? 3 : 0) - (side === 'enemy' ? 1 : 0),
    def: c.def + Math.floor(grow * 0.5), res: c.res + Math.floor(grow * 0.5),
    spd: c.spd, xp: 0, acted: false, buffs: [], cooldowns: {},
    slow: 0, stunned: false, boss: !!opts.boss, ghost: !!opts.ghost,
    _onHill: false };
}

function squadFor(mapIndex) {
  // Six of the nine company members march, rotating so every class
  // sees battle across the campaign.
  return Array.from({ length: 6 }, (_, i) => COMPANY[(mapIndex + i) % COMPANY.length]);
}

export function startBattle(mapIndex) {
  const map = MAPS[mapIndex];
  G.mapIndex = mapIndex; G.selectedMap = mapIndex;
  const grid = map.grid.map((row) => row.split(''));
  const units = [];
  squadFor(mapIndex).forEach((member, i) => {
    const [x, y] = map.deploy[i];
    units.push(makeUnit(member.name, member.cls, 'player', x, y, 1 + Math.floor(mapIndex / 3)));
  });
  // The hook: fallen allies return as ghost archers.
  const ghosts = G.save.fallen.slice(-2);
  ghosts.forEach((name, i) => {
    const spot = [[0, 1], [0, 7], [1, 0], [1, 8]].find(([x, y]) =>
      !units.some((u) => u.x === x && u.y === y) && !'wr l'.includes(grid[y][x]));
    if (spot) {
      const g = makeUnit('Ghost of ' + name, 'archer', 'player', spot[0], spot[1], 2, { ghost: true });
      g.maxHp = g.hp = 18; units.push(g);
      award('ghost');
    }
  });
  const foeLevel = 1 + Math.floor(mapIndex / 2);
  map.foes.forEach(([cls, x, y, tag], i) => {
    const boss = tag === 'boss';
    const name = boss ? (mapIndex === 11 ? 'Kestrel, Queen of Cinders' : 'Morvain the Ashfang')
      : ENEMY_NAMES[(mapIndex * 3 + i) % ENEMY_NAMES.length];
    units.push(makeUnit(name, cls, 'enemy', x, y, foeLevel + (boss ? 2 : 0), { boss }));
  });
  G.battle = { map, grid, w: 12, h: 9, units, round: 1, queue: [], turnIdx: 0,
    active: null, fire: new Map(), flood: new Set(), rng: makeRng(SEED + mapIndex * 131),
    over: false, kills: 0, losses: 0, fallenNames: [], newFeats: [], startedRound: 1 };
  G.screen = 'battle'; G.potions = 3; G.log = []; G.floats = [];
  G.result = null; G.busy = false;
  for (const u of units) {
    u._onHill = grid[u.y][u.x] === 'h';
    u.fogged = map.weather === 'fog';
  }
  logLine(`⚔ ${map.name} — ${OBJECTIVE_TEXT[map.objective]}`);
  if (map.weather === 'ember') logLine('🌋 Ember rain: a random tile ignites every round.');
  if (map.weather === 'fog') logLine('🌫 Fog: long-range weapons lose 1 range.');
  logLine(map.intro);
  if (ghosts.length) logLine(`👻 ${ghosts.join(' and ')} ${ghosts.length > 1 ? 'return as ghost archers' : 'returns as a ghost archer'}.`);
  showBanner(map.name);
  sfx.ghost();
  startRound();
}

function startRound() {
  const b = G.battle;
  for (const u of b.units) { u.acted = false; u._onHill = b.grid[u.y][u.x] === 'h'; }
  b.queue = b.units.filter((u) => u.hp > 0)
    .sort((a, c) => (c.spd - (c.slow || 0)) - (a.spd - (a.slow || 0)) || (a.side === 'player' ? -1 : 1));
  b.turnIdx = 0;
  nextUnit();
}

function nextUnit() {
  const b = G.battle;
  if (b.over) return;
  while (b.turnIdx < b.queue.length) {
    const u = b.queue[b.turnIdx];
    if (u.hp <= 0) { b.turnIdx++; continue; }
    b.active = u; G.inspect = u; G.forecast = null; G.path = null;
    G.movedFrom = null; G.pendingSkill = null;
    u._onHill = b.grid[u.y][u.x] === 'h';
    if (u.stunned) {
      u.stunned = false; u.acted = true;
      logLine(`💫 ${u.name} is stunned and loses the turn.`);
      floatAt(u.x, u.y, 'STUNNED', '#ffe27a');
      b.turnIdx++;
      setTimeout(nextUnit, SHOT ? 0 : 420);
      return;
    }
    if (u.side === 'player') {
      G.busy = false; G.mode = 'move';
      G.reach = reachable(b, u); G.targetCells = null;
      G.prompt = `${u.name}'s turn (SPD ${u.spd}). Click a blue tile to move — or Attack / Skill / Wait without moving.`;
      G.hover = { x: u.x, y: u.y };
    } else {
      G.busy = true; G.mode = 'idle'; G.reach = null; G.targetCells = null;
      G.prompt = `Enemy turn — ${u.name} (${CLASSES[u.cls].name}) is on the move…`;
      setTimeout(() => enemyAct(u), SHOT ? 0 : 520);
    }
    return;
  }
  endRound();
}

function endRound() {
  const b = G.battle;
  // Shrine healing, buff/cooldown decay.
  for (const u of b.units) {
    if (u.hp <= 0) continue;
    if (b.grid[u.y][u.x] === 's' && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + 6);
      floatAt(u.x, u.y, '✦ +6', '#aef7e8');
    }
    u.buffs = u.buffs.filter((bf) => --bf.ttl > 0);
    for (const k of Object.keys(u.cooldowns)) if (u.cooldowns[k] > 0) u.cooldowns[k]--;
    if (u.slow) u.slow = 0;
  }
  for (const e of spreadFire(b)) applyEvent(e);
  if (b.map.weather === 'ember') {
    const candidates = [];
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++)
      if (['f', '.'].includes(b.grid[y][x]) && !b.fire.has(key(x, y))) candidates.push([x, y]);
    if (candidates.length) {
      const [x, y] = candidates[Math.floor(b.rng() * candidates.length)];
      b.fire.set(key(x, y), 2);
      floatAt(x, y, '🌋 EMBER RAIN', '#ffb37a', true);
      logLine('🌋 Ember rain ignites a new tile!');
    }
  }
  if (checkEnd()) return;
  b.round++;
  for (const e of tideTurn(b)) { logLine(e.text); showBanner(e.text); sfx.tide(); }
  if (b.map.objective === 'survive' && b.round > b.map.rounds) return finishBattle(true);
  if (b.map.objective === 'survive' && (b.round === 3 || b.round === 5)) {
    // Reinforcement waves keep a defence honest.
    const wave = b.round === 3 ? [['rogue', 0, 0], ['rider', 11, 8]] : [['pyromancer', 11, 0], ['lancer', 0, 8]];
    for (const [cls, x, y] of wave) {
      if (unitAt(b, x, y)) continue;
      const foe = makeUnit(ENEMY_NAMES[(b.round * 2 + x) % ENEMY_NAMES.length], cls, 'enemy', x, y,
        1 + Math.floor(G.mapIndex / 2));
      foe.acted = true;
      b.units.push(foe);
      floatAt(x, y, '⚔ REINFORCEMENTS', '#ff8a7a', true);
    }
    logLine('⚔ Enemy reinforcements arrive at the map edge!');
    showBanner('⚔ Reinforcements!');
  }
  if (checkEnd()) return;
  showBanner(`— Round ${b.round} —`, 900);
  logLine(`— Round ${b.round} —`);
  startRound();
}

function applyEvent(e) {
  if (e.unit) floatAt(e.unit.x, e.unit.y, e.text, e.type === 'burn' ? '#ffb37a' : '#ffd0c8');
  if (e.type === 'fall') onFall(e.unit);
}

function onFall(u) {
  const b = G.battle;
  logLine(`☠ ${u.name} falls!`);
  floatAt(u.x, u.y, '☠ FALLEN', '#ff8a7a', true);
  sfx.fall();
  if (u.side === 'enemy') {
    b.kills++; G.save.stats.kills++;
    if (G.save.stats.kills === 1) award('first-blood');
    if (u.boss) award('boss-slayer');
  } else if (!u.ghost) {
    b.losses++;
    const base = u.name.replace('Ghost of ', '');
    if (!b.fallenNames.includes(base)) b.fallenNames.push(base);
  }
  persist();
}

function gainXp(u, amount) {
  if (u.side !== 'player' || u.hp <= 0) return;
  u.xp += amount;
  while (u.xp >= 100) {
    u.xp -= 100; u.level++;
    u.maxHp += 3; u.hp = Math.min(u.maxHp, u.hp + 6);
    u.atk += 1; if (u.level % 2 === 0) u.def += 1; else u.res += 1;
    floatAt(u.x, u.y, `⭐ Lv${u.level}!`, GOLD_TEXT, true);
    logLine(`⭐ ${u.name} reaches level ${u.level}!`);
    sfx.level(); award('level-up');
  }
}
const GOLD_TEXT = '#ffd76a';

function resolveStrike(atk, def, opts = {}) {
  const b = G.battle;
  const res = strike(b, atk, def, opts);
  for (const e of res.events) {
    if (e.type === 'miss') { floatAt(def.x, def.y, 'MISS', '#cfd8ff'); logLine(`💨 ${atk.name} misses — ${e.why}.`); sfx.miss(); }
    if (e.type === 'hit' || e.type === 'crit') {
      floatAt(def.x, def.y, e.text, e.type === 'crit' ? '#ffd76a' : '#ffe9b0', e.type === 'crit');
      logLine(`${e.type === 'crit' ? '💥 CRIT! ' : '⚔ '}${atk.name} hits ${def.name} for ${e.dmg}.`);
      if (e.type === 'crit') { sfx.crit(); if (atk.side === 'player') award('crit'); }
      else if (['archer', 'skyrider'].includes(atk.cls)) sfx.bow(); else sfx.sword();
    }
    if (e.type === 'fall') onFall(def);
  }
  if (res.hit) { gainXp(atk, res.killed ? 34 : 14); gainXp(def, 8); }
  if (def.boss && !def.enraged && def.hp > 0 && def.hp <= def.maxHp / 2) {
    def.enraged = true; def.atk += 3; def.spd += 2;
    floatAt(def.x, def.y, '😡 ENRAGED! +3 ATK +2 SPD', '#ff8a7a', true);
    logLine(`😡 ${def.name} is enraged — ATK and SPD surge!`);
    showBanner('😡 The boss is enraged!');
    sfx.crit();
  }
  // Counter-attack on a basic strike.
  if (!opts.noCounter && def.hp > 0 && atk.hp > 0) {
    const r = CLASSES[def.cls].range;
    const d = dist(def, atk);
    if (d >= r[0] && d <= r[1] + (def._onHill ? 1 : 0)) {
      logLine(`↩ ${def.name} counters!`);
      const counter = strike(b, def, atk, {});
      for (const e of counter.events) {
        if (e.type === 'miss') { floatAt(atk.x, atk.y, 'MISS', '#cfd8ff'); logLine(`💨 ${def.name}'s counter misses.`); }
        if (e.type === 'hit' || e.type === 'crit') {
          floatAt(atk.x, atk.y, e.text, '#ffb0a0', e.type === 'crit');
          logLine(`↩ ${def.name} counters ${atk.name} for ${e.dmg}.`);
        }
        if (e.type === 'fall') onFall(atk);
      }
      if (counter.hit) gainXp(def, counter.killed ? 34 : 12);
    }
  }
  return res;
}

function endActivation(u) {
  const b = G.battle;
  u.acted = true;
  G.mode = 'idle'; G.reach = null; G.targetCells = null; G.forecast = null; G.path = null;
  if (u.side === 'player' && b.grid[u.y][u.x] === 's' && b.map.objective === 'seize') {
    award('seize');
    return finishBattle(true);
  }
  if (checkEnd()) return;
  b.turnIdx++;
  nextUnit();
}

function checkEnd() {
  const b = G.battle;
  if (b.over) return true;
  const foes = b.units.filter((u) => u.side === 'enemy' && u.hp > 0);
  const ours = b.units.filter((u) => u.side === 'player' && u.hp > 0);
  if (!ours.length) { finishBattle(false); return true; }
  if (b.map.objective === 'boss' && !foes.some((u) => u.boss)) { finishBattle(true); return true; }
  if (!foes.length) { finishBattle(true); return true; }
  return false;
}

function finishBattle(win) {
  const b = G.battle;
  if (b.over) return;
  b.over = true; G.busy = false; G.mode = 'idle';
  const standing = b.units.filter((u) => u.side === 'player' && u.hp > 0);
  const hpLeft = standing.reduce((s, u) => s + u.hp, 0);
  const { grade, score } = gradeFor(b.map, b.round, b.losses, hpLeft);
  if (win) {
    G.save.stats.wins++;
    G.save.unlocked = Math.max(G.save.unlocked, Math.min(MAPS.length, G.mapIndex + 2));
    const order = ['C', 'B', 'A', 'S'];
    if (!G.save.grades[G.mapIndex] || order.indexOf(grade) > order.indexOf(G.save.grades[G.mapIndex]))
      G.save.grades[G.mapIndex] = grade;
    // Fallen join the ghost roster; survivors of earlier falls rest.
    G.save.fallen = [...new Set([...G.save.fallen.filter((n) =>
      !standing.some((u) => u.name === 'Ghost of ' + n)), ...b.fallenNames])].slice(-4);
    if (G.mapIndex === 0) award('dawn');
    if (G.save.stats.wins >= 6) award('halfway');
    if (Object.keys(G.save.grades).length >= 12) award('emberline');
    if (b.losses === 0) award('untouched');
    if (grade === 'S') award('s-grade');
    if (b.map.objective === 'survive') award('holdout');
    if (b.round <= b.map.par) award('swift');
    sfx.victory();
  } else sfx.defeat();
  persist();
  G.result = { win, grade, score, rounds: b.round, kills: b.kills,
    losses: b.losses, standing: standing.length,
    fallenNames: b.fallenNames, newFeats: b.newFeats };
  G.screen = 'end';
  logLine(win ? `🏆 Victory on ${b.map.name} — grade ${grade}!` : `💀 Defeat on ${b.map.name}.`);
}

function actionList() {
  const b = G.battle, u = b.active;
  if (!u || u.side !== 'player') return [];
  const foesInRange = b.units.some((f) => f.side === 'enemy' && f.hp > 0 &&
    dist(u, f) >= attackRange(u)[0] && dist(u, f) <= attackRange(u)[1]);
  const acts = [
    { id: 'act:attack', label: `⚔ Attack (${CLASSES[u.cls].range[0]}–${attackRange(u)[1]})`, hot: G.mode === 'attack', disabled: !foesInRange },
  ];
  skillsOf(u.cls).forEach((sk, i) => {
    const cd = u.cooldowns[sk.id] || 0;
    acts.push({ id: 'act:skill:' + i, label: `◆ ${sk.name}${cd ? ` ⏳${cd}` : ''}`,
      hot: G.pendingSkill === sk, disabled: cd > 0 });
  });
  acts.push({ id: 'act:potion', label: `🧪 Potion ×${G.potions} (+12)`, disabled: G.potions <= 0 || u.hp >= u.maxHp });
  if (G.movedFrom) acts.push({ id: 'act:undo', label: '↩ Undo move' });
  acts.push({ id: 'act:wait', label: b.grid[u.y][u.x] === 's' && b.map.objective === 'seize' ? '✦ SEIZE SHRINE' : '⏭ Wait / End turn', hot: b.grid[u.y][u.x] === 's' });
  return acts;
}

function cellsInRange(u, range, filter) {
  const cells = [];
  for (let y = 0; y < 9; y++) for (let x = 0; x < 12; x++) {
    const d = Math.abs(x - u.x) + Math.abs(y - u.y);
    if (d >= range[0] && d <= range[1] && (!filter || filter(x, y))) cells.push({ x, y });
  }
  return cells;
}

function useSkill(u, sk, target) {
  const b = G.battle;
  u.cooldowns[sk.id] = sk.cd;
  if (u.side === 'player') {
    G.save.stats.skills++;
    if (G.save.stats.skills >= 10) award('arsenal');
  }
  logLine(`◆ ${u.name} uses ${sk.name}!`);
  const ignite = (x, y) => {
    if (x < 0 || y < 0 || x >= 12 || y >= 9) return;
    if (['f', '.', '='].includes(b.grid[y][x]) && !b.fire.has(key(x, y))) {
      b.fire.set(key(x, y), 2);
      if (u.side === 'player') {
        G.save.stats.ignited++;
        if (G.save.stats.ignited >= 8) award('wildfire');
      }
    }
  };
  if (sk.kind === 'self') {
    if (sk.healSelf) { healUnit(u, sk.power); }
    else if (sk.ghost) {
      const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [u.x + dx, u.y + dy])
        .find(([x, y]) => x >= 0 && y >= 0 && x < 12 && y < 9 && !unitAt(b, x, y) && !'wrl'.includes(b.grid[y][x]));
      if (spot) {
        const name = b.fallenNames[0] || G.save.fallen[0] || 'Ember Wisp';
        const g = makeUnit(name === 'Ember Wisp' ? name : 'Ghost of ' + name, 'archer', u.side, spot[0], spot[1], 2, { ghost: true });
        g.maxHp = g.hp = 18; g.acted = true;
        b.units.push(g); b.queue.push(g);
        floatAt(spot[0], spot[1], '👻 RISES', '#aedcff', true);
        award('ghost'); sfx.ghost();
      }
    } else if (sk.avoid) { u.buffs.push({ stat: 'avoid', amount: 40, ttl: 2 }); floatAt(u.x, u.y, '💨 +40 AVO', '#d8c8ff'); }
    else { u.buffs.push({ stat: 'def', amount: sk.power, ttl: 2 }); floatAt(u.x, u.y, `🛡 +${sk.power} DEF`, '#aef7e8'); }
  } else if (sk.kind === 'buff') {
    for (const a of b.units.filter((a) => a.side === u.side && a.hp > 0 && dist(u, a) <= 2)) {
      a.buffs.push({ stat: sk.stat, amount: sk.power, ttl: 2 });
      floatAt(a.x, a.y, `✨ +${sk.power} ${sk.stat.toUpperCase()}`, '#aef7e8');
    }
    if (sk.douse) {
      for (const k of [...b.fire.keys()]) {
        const [x, y] = k.split(',').map(Number);
        if (Math.abs(x - u.x) + Math.abs(y - u.y) <= 2) b.fire.delete(k);
      }
      sfx.frost();
    } else sfx.heal();
  } else if (sk.kind === 'heal') {
    healUnit(target, sk.power);
  } else if (sk.kind === 'aoe' || sk.kind === 'aoeSelf') {
    const cx = sk.kind === 'aoeSelf' ? u.x : target.x;
    const cy = sk.kind === 'aoeSelf' ? u.y : target.y;
    if (sk.ignite) sfx.fire(); else sfx.bow();
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (sk.kind === 'aoeSelf' && dx === 0 && dy === 0) continue;
      if (sk.ignite) ignite(cx + dx, cy + dy);
      const victim = unitAt(b, cx + dx, cy + dy);
      if (victim && victim.side !== u.side)
        resolveStrike(u, victim, { power: sk.power, noCounter: true, pierce: sk.pierce });
    }
    floatAt(cx, cy, sk.name.toUpperCase(), '#ffb37a', true);
  } else { // single-target damage
    const res = resolveStrike(u, target, { power: sk.power, noCounter: true,
      pierce: sk.pierce, sure: sk.sure, critBonus: sk.critBonus });
    if (res.hit && target.hp > 0) {
      if (sk.stun) { target.stunned = true; floatAt(target.x, target.y, '💫 STUNNED', '#ffe27a'); }
      if (sk.slow) { target.slow = sk.slow; floatAt(target.x, target.y, `❄ -${sk.slow} MOV`, '#aedcff'); sfx.frost(); }
    }
  }
  persist();
  endActivation(u);
}

function healUnit(u, amount) {
  const healed = Math.min(amount, u.maxHp - u.hp);
  u.hp += healed;
  floatAt(u.x, u.y, `✚ +${healed}`, '#9df09d', true);
  logLine(`✚ ${u.name} recovers ${healed} HP.`);
  G.save.stats.healed += healed;
  if (G.save.stats.healed >= 40) award('mender');
  sfx.heal(); persist();
}

function enemyAct(u) {
  const b = G.battle;
  if (b.over || u.hp <= 0) { endActivation(u); return; }
  const plan = aiPlan(b, u);
  const from = { x: u.x, y: u.y };
  u.x = plan.move.x; u.y = plan.move.y;
  u._onHill = b.grid[u.y][u.x] === 'h';
  if (from.x !== u.x || from.y !== u.y) { sfx.move(); logLine(`⚔ ${u.name} moves to ${'ABCDEFGHIJKL'[u.x]}${u.y + 1}.`); }
  setTimeout(() => {
    if (b.over) return;
    // Enemy skill use: AoE into a cluster, or a finisher on the wounded.
    const ready = skillsOf(u.cls).filter((sk) => !(u.cooldowns[sk.id] > 0));
    const foes = b.units.filter((f) => f.side === 'player' && f.hp > 0);
    for (const sk of ready) {
      if (sk.kind === 'aoe') {
        const cell = foes.map((f) => ({ x: f.x, y: f.y,
          n: foes.filter((g) => Math.abs(g.x - f.x) <= 1 && Math.abs(g.y - f.y) <= 1).length }))
          .filter((c) => c.n >= 2 && dist(u, c) >= sk.range[0] && dist(u, c) <= sk.range[1])
          .sort((a, c) => c.n - a.n)[0];
        if (cell) { G.busy = false; useSkill(u, sk, cell); return; }
      }
      if (sk.kind === 'damage' && plan.target && plan.target.hp <= 9 &&
          dist(u, plan.target) >= sk.range[0] && dist(u, plan.target) <= sk.range[1]) {
        G.busy = false; useSkill(u, sk, plan.target); return;
      }
    }
    if (plan.heal && plan.heal.hp > 0) { logLine(`✚ ${u.name} mends ${plan.heal.name}.`); healUnit(plan.heal, 12); }
    else if (plan.target && plan.target.hp > 0) {
      G.forecast = { atk: u, def: plan.target, ...forecast(b, u, plan.target) };
      resolveStrike(u, plan.target, {});
    } else logLine(`⏭ ${u.name} holds position.`);
    G.busy = false;
    setTimeout(() => endActivation(u), SHOT ? 0 : 380);
  }, SHOT ? 0 : 480);
}

function playerAction(id) {
  const b = G.battle, u = b.active;
  if (!u || u.side !== 'player' || G.busy || b.over) return;
  startMusic();
  if (id === 'act:attack') {
    G.mode = 'attack'; G.pendingSkill = null;
    G.targetCells = cellsInRange(u, attackRange(u),
      (x, y) => { const t = unitAt(b, x, y); return t && t.side === 'enemy'; });
    G.prompt = `Choose a red target for ${u.name}. Hover shows the forecast — damage, hit %, crit, counter.`;
    sfx.select();
  } else if (id.startsWith('act:skill:')) {
    const sk = skillsOf(u.cls)[Number(id.split(':')[2])];
    if (sk.kind === 'self' || sk.kind === 'buff' || sk.kind === 'aoeSelf') { useSkill(u, sk, u); return; }
    G.mode = 'skill'; G.pendingSkill = sk;
    const range = [sk.range[0], sk.range[1] + (u._onHill ? 1 : 0)];
    G.targetCells = cellsInRange(u, range, (x, y) => {
      if (sk.kind === 'aoe') return true;
      const t = unitAt(b, x, y);
      return t && (sk.kind === 'heal' ? t.side === 'player' : t.side === 'enemy');
    });
    G.prompt = `◆ ${sk.name}: ${sk.desc}. Click a violet target.`;
    sfx.select();
  } else if (id === 'act:potion') {
    G.potions--; healUnit(u, 12); endActivation(u);
  } else if (id === 'act:undo' && G.movedFrom) {
    u.x = G.movedFrom.x; u.y = G.movedFrom.y; u.rx = u.x; u.ry = u.y;
    G.movedFrom = null; G.mode = 'move'; G.reach = reachable(b, u);
    G.prompt = `${u.name} steps back. Choose another tile.`;
  } else if (id === 'act:wait') {
    logLine(`⏭ ${u.name} waits${b.grid[u.y][u.x] === 's' ? ' on the shrine' : ''}.`);
    endActivation(u);
  }
}

function boardClick(x, y) {
  const b = G.battle, u = b.active;
  const clicked = unitAt(b, x, y);
  if (clicked) G.inspect = clicked;
  if (!u || u.side !== 'player' || G.busy || b.over) return;
  if (G.mode === 'move' && G.reach && G.reach.has(key(x, y)) && !(x === u.x && y === u.y)) {
    G.movedFrom = { x: u.x, y: u.y };
    u.x = x; u.y = y; u._onHill = b.grid[y][x] === 'h';
    G.mode = 'action'; G.reach = null; G.path = null;
    G.prompt = `${u.name} moved. Now Attack, use a Skill, drink a Potion — or Wait. Undo is free.`;
    sfx.move(); startMusic();
    return;
  }
  if (G.mode === 'attack' && clicked && clicked.side === 'enemy' &&
      G.targetCells.some((c) => c.x === x && c.y === y)) {
    G.forecast = null;
    resolveStrike(u, clicked, {});
    endActivation(u);
    return;
  }
  if (G.mode === 'skill' && G.pendingSkill &&
      G.targetCells.some((c) => c.x === x && c.y === y)) {
    const sk = G.pendingSkill;
    G.pendingSkill = null;
    useSkill(u, sk, clicked || { x, y });
  }
}

function handleAction(action) {
  if (action === 'mute') { G.muted = toggleMute(); return; }
  if (action === 'threat') { G.showThreat = !G.showThreat; sfx.select(); return; }
  if (action === 'help') { G.showHelp = !G.showHelp; return; }
  if (G.showHelp) return;
  if (action.startsWith('map:')) { G.selectedMap = Number(action.slice(4)); sfx.select(); return; }
  if (action === 'start') { startMusic(); startBattle(G.selectedMap); return; }
  if (action === 'codex') { G.screen = 'codex'; return; }
  if (action === 'feats') { G.screen = 'feats'; return; }
  if (action === 'back' || action === 'campaign') { G.screen = 'campaign'; return; }
  if (action === 'next') { startBattle(Math.min(MAPS.length - 1, G.mapIndex + 1)); return; }
  if (action === 'retry') { startBattle(G.mapIndex); return; }
  if (action.startsWith('act:')) playerAction(action);
}

function canvasPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return { x: (ev.clientX - rect.left) * W / rect.width,
           y: (ev.clientY - rect.top) * H / rect.height };
}
canvas.addEventListener('mousemove', (ev) => {
  const p = canvasPos(ev);
  const bx = Math.floor((p.x - BOARD.x) / BOARD.tile);
  const by = Math.floor((p.y - BOARD.y) / BOARD.tile);
  if (G.screen === 'battle' && bx >= 0 && bx < 12 && by >= 0 && by < 9) {
    G.hover = { x: bx, y: by };
    const b = G.battle, u = b.active;
    const hovered = unitAt(b, bx, by);
    if (hovered) G.inspect = hovered;
    G.path = (G.mode === 'move' && G.reach && G.reach.has(key(bx, by)))
      ? pathTo(G.reach, bx, by) : null;
    if (u && u.side === 'player' && hovered && hovered.side === 'enemy' &&
        (G.mode === 'attack' || G.mode === 'move' || G.mode === 'action')) {
      const d = dist(u, hovered);
      G.forecast = (d >= attackRange(u)[0] && d <= attackRange(u)[1])
        ? { atk: u, def: hovered, ...forecast(b, u, hovered) } : null;
    } else if (G.mode !== 'attack') G.forecast = null;
  } else G.hover = null;
});
canvas.addEventListener('click', (ev) => {
  const p = canvasPos(ev);
  const btn = [...G.buttons].reverse().find((b) =>
    p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) { handleAction(btn.action); return; }
  if (G.screen === 'battle' && G.hover) boardClick(G.hover.x, G.hover.y);
});
window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { G.muted = toggleMute(); return; }
  if (G.screen !== 'battle' || !G.battle) {
    if (k === 'enter' && G.screen === 'campaign') startBattle(G.selectedMap);
    if (k === 'escape') G.screen = 'campaign';
    return;
  }
  const b = G.battle;
  if (k === 'escape') {
    if (G.showHelp) G.showHelp = false;
    else if (G.mode === 'attack' || G.mode === 'skill') {
      G.mode = G.movedFrom ? 'action' : 'move';
      G.targetCells = null; G.pendingSkill = null; G.forecast = null;
      if (G.mode === 'move') G.reach = reachable(b, b.active);
    }
    return;
  }
  if (!G.hover) G.hover = { x: b.active?.x || 0, y: b.active?.y || 0 };
  if (k === 'arrowleft') G.hover.x = Math.max(0, G.hover.x - 1);
  else if (k === 'arrowright') G.hover.x = Math.min(11, G.hover.x + 1);
  else if (k === 'arrowup') G.hover.y = Math.max(0, G.hover.y - 1);
  else if (k === 'arrowdown') G.hover.y = Math.min(8, G.hover.y + 1);
  else if (k === 'enter' || k === ' ') { boardClick(G.hover.x, G.hover.y); ev.preventDefault(); }
  else if (k === 'tab') {
    ev.preventDefault();
    const alive = b.units.filter((u) => u.hp > 0);
    const i = alive.indexOf(G.inspect);
    G.inspect = alive[(i + 1) % alive.length];
    G.hover = { x: G.inspect.x, y: G.inspect.y };
  }
  else if (k === 'a') playerAction('act:attack');
  else if (['1', '2', '3'].includes(k)) playerAction('act:skill:' + (Number(k) - 1));
  else if (k === 'w') playerAction('act:wait');
  const hovered = unitAt(b, G.hover.x, G.hover.y);
  if (hovered) G.inspect = hovered;
});

// ---- deterministic screenshot staging (?shot=battle|campaign|codex|victory)
function stageShot() {
  if (!SHOT) return;
  if (SHOT === 'campaign') { G.selectedMap = 8; return; }
  if (SHOT === 'codex') { G.screen = 'codex'; return; }
  startBattle(8); // The Ember Road, boss map
  const b = G.battle;
  // Mid-battle tableau: company advanced, fire burning, wounds taken.
  const spots = [[4, 4], [5, 2], [4, 6], [6, 5], [3, 1], [6, 7]];
  b.units.filter((u) => u.side === 'player' && !u.ghost)
    .forEach((u, i) => { if (spots[i]) { u.x = u.rx = spots[i][0]; u.y = u.ry = spots[i][1]; } });
  const ghost = b.units.find((u) => u.ghost);
  if (ghost) { ghost.x = ghost.rx = 3; ghost.y = ghost.ry = 3; }
  b.units.filter((u) => u.side === 'enemy').forEach((u, i) => { u.hp = Math.max(4, u.hp - [6, 9, 4, 11, 7, 5][i % 6]); });
  b.units.filter((u) => u.side === 'player').forEach((u, i) => { u.hp = Math.max(6, u.hp - [3, 8, 0, 5, 2, 6, 0][i % 7]); });
  b.fire.set(key(8, 1), 2); b.fire.set(key(9, 1), 2); b.fire.set(key(2, 7), 2); b.fire.set(key(3, 7), 2);
  b.round = 4;
  logLine('🔥 Wildfire spreads through the pinewood!');
  logLine('💥 CRIT! Vex hits Rook for 17.');
  logLine('👻 Ghost of Tobin looses a spectral arrow.');
  if (SHOT === 'victory') {
    b.kills = 6; b.losses = 1; b.fallenNames = ['Pell'];
    b.newFeats = ['Boss Slayer'];
    finishBattle(true);
    return;
  }
  // Active archer with move overlay + forecast on the boss's guard.
  const archer = b.units.find((u) => u.cls === 'archer' && u.side === 'player' && !u.ghost)
    || b.units.find((u) => u.side === 'player');
  b.queue = [...b.units.filter((u) => u.hp > 0)]
    .sort((a, c) => c.spd - a.spd);
  b.active = archer; G.inspect = archer; G.busy = false;
  archer.acted = false;
  b.queue.forEach((u) => { u.acted = u.spd > archer.spd; });
  G.mode = 'attack'; G.reach = reachable(b, archer);
  G.hover = { x: 8, y: 5 };
  G.targetCells = cellsInRange(archer, attackRange(archer),
    (x, y) => { const t = unitAt(b, x, y); return t && t.side === 'enemy'; });
  const foe = b.units.filter((u) => u.side === 'enemy' &&
    dist(archer, u) >= attackRange(archer)[0] && dist(archer, u) <= attackRange(archer)[1])
    .sort((a, c) => dist(archer, a) - dist(archer, c))[0];
  if (foe) G.forecast = { atk: archer, def: foe, ...forecast(b, archer, foe) };
  G.floats.push({ x: 8, y: 3, text: 'CRIT -17', color: '#ffd76a', big: true, age: 0.35 });
  G.floats.push({ x: 5, y: 2, text: '✚ +12', color: '#9df09d', big: false, age: 0.5 });
  G.prompt = `${archer.name}'s turn. Blue tiles are movement, red tiles are bow range; the forecast prices the shot before you loose it.`;
  G.banner = null;
}
stageShot();

let last = performance.now();
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (G.battle) for (const u of G.battle.units) {
    u.rx += (u.x - u.rx) * Math.min(1, dt * 7);
    u.ry += (u.y - u.ry) * Math.min(1, dt * 7);
    if (Math.abs(u.x - u.rx) < 0.01) u.rx = u.x;
    if (Math.abs(u.y - u.ry) < 0.01) u.ry = u.y;
  }
  for (const f of G.floats) f.age += dt;
  G.floats = G.floats.filter((f) => f.age < 1.3);
  drawAll(ctx, G, now / 1000);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
