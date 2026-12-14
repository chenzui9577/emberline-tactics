// Emberline Tactics — pure battle logic: movement, forecasts, combat
// maths and the enemy AI's choices. No DOM in here, so the same code
// drives the player preview, the AI and the headless play-test.

import { TILE, CLASSES } from './data.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const key = (x, y) => x + ',' + y;

export function terrainAt(battle, x, y) {
  if (x < 0 || y < 0 || x >= battle.w || y >= battle.h) return TILE.r;
  if (battle.flood.has(key(x, y))) return { name: 'Floodwater', cost: 99, def: 0, avoid: 0, glyph: '≈' };
  return TILE[battle.grid[y][x]] || TILE['.'];
}
export function unitAt(battle, x, y) {
  return battle.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}
export function effStat(unit, stat) {
  let v = unit[stat];
  for (const b of unit.buffs) if (b.stat === stat) v += b.amount;
  return v;
}
export function movePoints(unit) {
  return Math.max(1, CLASSES[unit.cls].mov - (unit.slow || 0));
}

// Dijkstra over terrain costs; enemies block, allies can be passed.
export function reachable(battle, unit) {
  const cls = CLASSES[unit.cls];
  const budget = movePoints(unit);
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (x < 0 || y < 0 || x >= battle.w || y >= battle.h) continue;
      const occ = unitAt(battle, x, y);
      if (occ && occ.side !== unit.side) continue;
      let step = cls.fly ? 1 : terrainAt(battle, x, y).cost;
      if (battle.fire.has(key(x, y)) && !cls.fly) step += 2;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const k = key(x, y);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { x, y, cost, from: key(cur.x, cur.y) });
        frontier.push({ x, y, cost });
      }
    }
  }
  // Cannot stop on an ally's tile.
  for (const [k, cell] of [...best]) {
    const occ = unitAt(battle, cell.x, cell.y);
    if (occ && occ !== unit) best.delete(k);
  }
  return best;
}
export function pathTo(reach, x, y) {
  const path = [];
  let k = key(x, y);
  while (k) { const c = reach.get(k); if (!c) break; path.unshift({ x: c.x, y: c.y }); k = c.from; }
  return path;
}
export function inRange(unit, target, range) {
  const d = dist(unit, target);
  const bonus = unit._onHill ? 1 : 0;
  return d >= range[0] && d <= range[1] + bonus;
}
export function attackRange(unit) {
  const r = CLASSES[unit.cls].range;
  const fog = unit.fogged && r[1] >= 3 ? 1 : 0; // fog swallows long shots
  return [r[0], Math.max(r[0], r[1] + (unit._onHill ? 1 : 0) - fog)];
}
// Bonds: allies standing shoulder to shoulder steady each other.
export function bondBonus(battle, unit) {
  return battle.units.filter((u) => u.hp > 0 && u !== unit && u.side === unit.side &&
    Math.abs(u.x - unit.x) + Math.abs(u.y - unit.y) === 1).length;
}

// The forecast both sides see before committing: damage, hit, crit,
// and whether the defender can counter.
export function forecast(battle, atk, def, opts = {}) {
  const aCls = CLASSES[atk.cls], dCls = CLASSES[def.cls];
  const magic = ['pyromancer', 'frostcaller', 'cleric'].includes(atk.cls);
  const guard = magic ? effStat(def, 'res') : effStat(def, 'def');
  const terr = (opts.pierce ? 0 : terrainAt(battle, def.x, def.y).def) +
    Math.min(2, bondBonus(battle, def)); // bonded defenders brace
  const hill = battle.grid[atk.y][atk.x] === 'h' ? 2 : 0;
  const power = opts.power ?? 1;
  const dmg = Math.max(2, Math.round((effStat(atk, 'atk') + 5 + hill) * power) - guard - terr);
  let hit = 88 + (effStat(atk, 'spd') - effStat(def, 'spd')) * 3 -
    terrainAt(battle, def.x, def.y).avoid + Math.min(12, bondBonus(battle, atk) * 4);
  if (def.buffs.some((b) => b.stat === 'avoid')) hit -= 40;
  if (opts.sure) hit = 100;
  hit = Math.max(5, Math.min(100, hit));
  const crit = Math.max(0, Math.min(80, aCls.crit + (opts.critBonus || 0) - Math.floor(effStat(def, 'spd') / 2)));
  const counter = !opts.noCounter && def.hp > 0 && inRange(def, atk, dCls.range);
  let counterDmg = 0, counterHit = 0;
  if (counter) {
    const f = forecast(battle, def, atk, { noCounter: true });
    counterDmg = f.dmg; counterHit = f.hit;
  }
  return { dmg, hit, crit, counter, counterDmg, counterHit, magic };
}

// Resolve one strike. Returns events for the log / floating text.
export function strike(battle, atk, def, opts = {}) {
  const rng = battle.rng;
  const f = forecast(battle, atk, def, opts);
  const events = [];
  if (rng() * 100 >= f.hit) {
    events.push({ type: 'miss', unit: def, text: 'MISS', why: `${def.name} dodged — ${terrainAt(battle, def.x, def.y).name} cover` });
    return { events, hit: false, killed: false, dmg: 0 };
  }
  const crit = rng() * 100 < f.crit;
  const dmg = crit ? Math.round(f.dmg * 1.8) : f.dmg;
  def.hp = Math.max(0, def.hp - dmg);
  events.push({ type: crit ? 'crit' : 'hit', unit: def, text: (crit ? 'CRIT ' : '') + '-' + dmg, dmg });
  if (def.hp <= 0) events.push({ type: 'fall', unit: def, text: def.name + ' falls' });
  return { events, hit: true, crit, killed: def.hp <= 0, dmg };
}

// Enemy AI: score every reachable tile × target, prefer kills, then
// damage, then good terrain; healers mend, bosses hold their ground.
export function aiPlan(battle, unit) {
  const cls = CLASSES[unit.cls];
  const reach = reachable(battle, unit);
  const foes = battle.units.filter((u) => u.hp > 0 && u.side !== unit.side);
  const allies = battle.units.filter((u) => u.hp > 0 && u.side === unit.side);
  let best = null;
  const consider = (score, plan) => { if (!best || score > best.score) best = { score, ...plan }; };

  if (unit.cls === 'cleric') {
    const hurt = allies.filter((a) => a !== unit && a.hp < a.maxHp * 0.75)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt) {
      for (const cell of reach.values()) {
        const d = Math.abs(cell.x - hurt.x) + Math.abs(cell.y - hurt.y);
        if (d >= 1 && d <= 2) consider(500 - hurt.hp, { move: cell, heal: hurt });
      }
      if (best) return best;
    }
  }
  for (const cell of reach.values()) {
    const ghost = { ...unit, x: cell.x, y: cell.y, _onHill: battle.grid[cell.y][cell.x] === 'h' };
    const terrBonus = terrainAt(battle, cell.x, cell.y).def * 6 + terrainAt(battle, cell.x, cell.y).avoid * 0.2;
    const firePenalty = battle.fire.has(key(cell.x, cell.y)) ? 60 : 0;
    for (const foe of foes) {
      if (!inRange(ghost, foe, cls.range)) continue;
      const f = forecast(battle, ghost, foe);
      const expected = f.dmg * f.hit / 100;
      const kill = f.dmg >= foe.hp ? 220 : 0;
      const focus = (1 - foe.hp / foe.maxHp) * 40; // focus fire on the wounded
      const counterRisk = f.counter ? f.counterDmg * f.counterHit / 100 * 0.7 : 0;
      consider(expected * 10 + kill + focus + terrBonus - counterRisk - firePenalty,
        { move: cell, target: foe });
    }
    // No target from here: value closing distance + terrain.
    const nearest = Math.min(...foes.map((f) => Math.abs(cell.x - f.x) + Math.abs(cell.y - f.y)), 99);
    const holdBonus = unit.boss ? (cell.x === unit.x && cell.y === unit.y ? 30 : -40) : 0;
    consider(60 - nearest * 7 + terrBonus - firePenalty + holdBonus, { move: cell, target: null });
  }
  return best || { move: { x: unit.x, y: unit.y }, target: null };
}

// Wildfire: burns units, spreads through pinewood, then scorches.
export function spreadFire(battle) {
  const events = [];
  const next = new Map();
  for (const [k, ttl] of battle.fire) {
    const [x, y] = k.split(',').map(Number);
    const u = unitAt(battle, x, y);
    if (u && !CLASSES[u.cls].fly) {
      u.hp = Math.max(0, u.hp - 3);
      events.push({ type: 'burn', unit: u, text: '🔥 -3' });
      if (u.hp <= 0) events.push({ type: 'fall', unit: u, text: u.name + ' burns' });
    }
    if (ttl > 1) next.set(k, ttl - 1);
    else if (battle.grid[y][x] === 'f') battle.grid[y][x] = 'x';
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= battle.w || ny >= battle.h) continue;
      if (battle.grid[ny][nx] === 'f' && battle.rng() < 0.55) next.set(key(nx, ny), 2);
    }
  }
  battle.fire = next;
  return events;
}

// Tide: low ground beside water floods for two rounds, then recedes.
export function tideTurn(battle) {
  const events = [];
  if (!battle.map.tide) return events;
  if (battle.flood.size && battle.round % 3 === 2) {
    battle.flood.clear();
    events.push({ type: 'tide', text: '🌊 The tide recedes' });
  } else if (battle.round % 3 === 0) {
    for (let y = 0; y < battle.h; y++) for (let x = 0; x < battle.w; x++) {
      if (!['.', '='].includes(battle.grid[y][x])) continue;
      const nearWater = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
        battle.grid[y + dy] && battle.grid[y + dy][x + dx] === 'w');
      if (nearWater && !unitAt(battle, x, y)) battle.flood.add(key(x, y));
    }
    if (battle.flood.size) events.push({ type: 'tide', text: '🌊 The tide rises — low ground floods!' });
  }
  return events;
}

export function gradeFor(map, rounds, losses, hpLeft) {
  let score = 100 - Math.max(0, rounds - map.par) * 8 - losses * 18 + Math.min(10, hpLeft / 10);
  const grade = score >= 92 ? 'S' : score >= 78 ? 'A' : score >= 60 ? 'B' : 'C';
  return { grade, score: Math.round(score) };
}
