// Emberline Tactics — all canvas drawing: the battlefield, terrain,
// unit tokens, turn-order strip, forecast panel, campaign map, codex
// and victory grade. Buttons register themselves into G.buttons so the
// input layer can hit-test exactly what was drawn.

import { CLASSES, MAPS, FEATS, OBJECTIVE_TEXT, skillsOf } from './data.js';
import { terrainAt, key, effStat } from './engine.js';

export const W = 1280, H = 800;
export const BOARD = { x: 24, y: 116, tile: 62 };
const INK = '#f3e9d2', DIM = '#b8a888', GOLD = '#e8b34b', PANEL = 'rgba(28,22,34,0.92)';
const BLUE = '#57b6ff', RED = '#ff6a5e';

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = PANEL) {
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, s, x, y, size = 15, color = INK, align = 'left', bold = false) {
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.font = `${bold ? '700 ' : ''}${size}px Georgia, 'Times New Roman', serif`;
  ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, size = 14, color = DIM, lh = 19) {
  ctx.font = `${size}px Georgia, serif`;
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) {
      text(ctx, line, x, yy, size, color); line = w; yy += lh;
    } else line = line ? line + ' ' + w : w;
  }
  if (line) text(ctx, line, x, yy, size, color);
  return yy + lh;
}
export function button(ctx, G, x, y, w, h, label, action, opts = {}) {
  const dis = opts.disabled;
  ctx.fillStyle = dis ? 'rgba(70,62,80,0.7)' : opts.hot ? '#8a4b1d' : 'rgba(74,52,34,0.95)';
  rr(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = dis ? '#554c66' : GOLD; ctx.lineWidth = opts.hot ? 2.5 : 1.2; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 15, dis ? '#8d84a0' : INK, 'center', true);
  if (!dis) G.buttons.push({ x, y, w, h, action });
}

function backdrop(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1b1426'); g.addColorStop(0.55, '#2a1a24'); g.addColorStop(1, '#171020');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // drifting embers
  for (let i = 0; i < 46; i++) {
    const x = (i * 173 + t * (6 + i % 5)) % W;
    const y = H - ((i * 97 + t * (14 + i % 7)) % H);
    ctx.fillStyle = `rgba(255,${140 + (i % 4) * 25},60,${0.25 + (i % 3) * 0.18})`;
    ctx.beginPath(); ctx.arc(x, y, 1.4 + (i % 3), 0, 7); ctx.fill();
  }
}

function drawTerrain(ctx, G, x, y, px, py, t) {
  const b = G.battle, s = BOARD.tile;
  const ch = b.grid[y][x], flooded = b.flood.has(key(x, y));
  const base = { '.': (x + y) % 2 ? '#4a5d3a' : '#52663f', '=': '#8a7350', f: '#33502f',
    h: '#7a6a4a', w: '#24506e', b: '#6e5136', r: '#4c4450', t: '#6b5a44', s: '#3d6e6a',
    l: '#7a2c14', x: '#3a3230' }[ch] || '#4a5d3a';
  ctx.fillStyle = flooded ? '#2a5d7e' : base;
  ctx.fillRect(px, py, s, s);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
  ctx.save(); ctx.translate(px + s / 2, py + s / 2);
  if (ch === 'f') {
    for (const [ox, oy, sc] of [[-14, 8, 1], [12, 10, 0.85], [0, -12, 1.1]]) {
      ctx.fillStyle = '#1f3d22';
      ctx.beginPath(); ctx.moveTo(ox, oy - 20 * sc); ctx.lineTo(ox - 12 * sc, oy + 10 * sc);
      ctx.lineTo(ox + 12 * sc, oy + 10 * sc); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e5c33';
      ctx.beginPath(); ctx.moveTo(ox, oy - 20 * sc); ctx.lineTo(ox - 7 * sc, oy + 2 * sc);
      ctx.lineTo(ox + 7 * sc, oy + 2 * sc); ctx.closePath(); ctx.fill();
    }
  } else if (ch === 'h') {
    ctx.fillStyle = '#97835c';
    ctx.beginPath(); ctx.moveTo(-22, 16); ctx.lineTo(0, -20); ctx.lineTo(22, 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9b183';
    ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(0, -20); ctx.lineTo(8, -6); ctx.lineTo(0, -1); ctx.closePath(); ctx.fill();
  } else if (ch === 'w' || flooded) {
    ctx.strokeStyle = 'rgba(160,220,255,0.75)'; ctx.lineWidth = 2.4;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      for (let px2 = -24; px2 <= 24; px2 += 6)
        ctx.lineTo(px2, i * 15 + Math.sin(px2 / 7 + t * 2.4 + i) * 3.4);
      ctx.stroke();
    }
  } else if (ch === 'b') {
    ctx.fillStyle = '#8a6a45';
    for (let i = -2; i <= 2; i++) ctx.fillRect(-28, i * 12 - 4, 56, 8);
    ctx.strokeStyle = '#5d452a'; ctx.strokeRect(-28, -28, 56, 56);
  } else if (ch === 'r') {
    ctx.fillStyle = '#655c6e';
    ctx.beginPath(); ctx.moveTo(-20, 18); ctx.lineTo(-10, -16); ctx.lineTo(6, -24);
    ctx.lineTo(21, 4); ctx.lineTo(16, 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#857b92';
    ctx.beginPath(); ctx.moveTo(-10, -16); ctx.lineTo(6, -24); ctx.lineTo(8, 0); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill();
  } else if (ch === 't') {
    ctx.fillStyle = '#8d7858'; ctx.fillRect(-20, -8, 40, 26);
    for (let i = -2; i <= 2; i++) ctx.fillRect(i * 9 - 4, -20, 8, 13);
    ctx.fillStyle = '#4a3826'; ctx.fillRect(-6, 2, 12, 16);
    text(ctx, '♜', 0, -26, 15, GOLD, 'center', true);
  } else if (ch === 's') {
    const pulse = 0.65 + Math.sin(t * 3) * 0.3;
    ctx.strokeStyle = `rgba(120,255,230,${pulse})`; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.stroke();
    text(ctx, '✦', 0, 1, 30, '#aef7e8', 'center', true);
  } else if (ch === 'l') {
    ctx.fillStyle = `rgba(255,${90 + Math.sin(t * 4 + x) * 40},30,0.85)`;
    ctx.beginPath(); ctx.ellipse(0, 4, 24, 15, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.ellipse(-6, 0, 11, 6, 0, 0, 7); ctx.fill();
  } else if (ch === '=') {
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath(); ctx.ellipse(-12, 8, 9, 4, 0, 0, 7); ctx.ellipse(14, -9, 8, 4, 0, 0, 7); ctx.fill();
  }
  if (ch === '.' || ch === 'x') {
    ctx.strokeStyle = ch === '.' ? 'rgba(150,190,110,0.5)' : 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const gx = -20 + ((x * 37 + y * 17 + i * 23) % 40);
      const gy = -14 + ((x * 13 + y * 29 + i * 19) % 30);
      ctx.beginPath(); ctx.moveTo(gx, gy + 6); ctx.lineTo(gx - 3, gy - 4);
      ctx.moveTo(gx + 4, gy + 6); ctx.lineTo(gx + 6, gy - 5); ctx.stroke();
    }
  }
  if (b.fire.has(key(x, y))) {
    ctx.fillStyle = 'rgba(255,110,30,0.28)';
    ctx.beginPath(); ctx.arc(0, 2, 29, 0, 7); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const fx = -17 + i * 17, fh = 40 + Math.sin(t * 9 + x * 3 + i * 2) * 11;
      const fg = ctx.createLinearGradient(0, 22, 0, 22 - fh);
      fg.addColorStop(0, 'rgba(255,80,20,0.95)'); fg.addColorStop(1, 'rgba(255,210,60,0.15)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.moveTo(fx - 9, 22);
      ctx.quadraticCurveTo(fx, 22 - fh, fx + 9, 22); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}

function drawUnit(ctx, G, u, t) {
  const s = BOARD.tile;
  const px = BOARD.x + u.rx * s + s / 2, py = BOARD.y + u.ry * s + s / 2;
  const cls = CLASSES[u.cls];
  const active = G.battle.active === u, acted = u.acted && !active;
  ctx.save();
  if (u.ghost) ctx.globalAlpha = 0.62 + Math.sin(t * 3) * 0.14;
  if (acted) ctx.globalAlpha *= 0.55;
  // shadow + side ring
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(px, py + 21, 19, 6, 0, 0, 7); ctx.fill();
  if (active) {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, 25 + Math.sin(t * 5) * 2.5, 0, 7); ctx.stroke();
  }
  const g = ctx.createRadialGradient(px - 7, py - 9, 4, px, py, 24);
  g.addColorStop(0, u.ghost ? '#cfe8ff' : cls.hue);
  g.addColorStop(1, u.side === 'player' ? '#274b73' : '#73272a');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(px, py, 22, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? BLUE : RED; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, cls.glyph, px, py + 1, u.cls === 'skyrider' ? 21 : 27, '#fff8e8', 'center', true);
  if (u.boss) text(ctx, '★', px + 19, py - 19, 19, GOLD, 'center', true);
  if (u.ghost) text(ctx, '👻', px - 19, py - 19, 15, '#dff2ff', 'center');
  if (u.stunned) text(ctx, '💫', px, py - 30, 15, '#ffe27a', 'center');
  // hp bar + numbers
  const w = 46, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; rr(ctx, px - w / 2, py + 24, w, 9, 4); ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#6fd66f' : frac > 0.25 ? '#e8c34b' : '#ff6a5e';
  if (frac > 0) { rr(ctx, px - w / 2 + 1, py + 25, (w - 2) * frac, 7, 3); ctx.fill(); }
  text(ctx, `${u.hp}`, px, py + 40, 12, INK, 'center', true);
  text(ctx, `Lv${u.level}`, px - 20, py - 27, 11, DIM, 'center', true);
  ctx.restore();
}

function drawBoard(ctx, G, t) {
  const b = G.battle, s = BOARD.tile;
  panel(ctx, BOARD.x - 8, BOARD.y - 8, b.w * s + 16, b.h * s + 16, 'rgba(20,16,28,0.9)');
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++)
    drawTerrain(ctx, G, x, y, BOARD.x + x * s, BOARD.y + y * s, t);
  // overlays: move (blue), attack range (red), skill (violet)
  const overlay = (cells, fill, stroke) => {
    for (const c of cells) {
      ctx.fillStyle = fill;
      ctx.fillRect(BOARD.x + c.x * s + 2, BOARD.y + c.y * s + 2, s - 4, s - 4);
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.6;
        ctx.strokeRect(BOARD.x + c.x * s + 3, BOARD.y + c.y * s + 3, s - 6, s - 6); }
    }
  };
  if (G.showThreat) {
    const threat = [];
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      const danger = b.units.some((u) => u.side === 'enemy' && u.hp > 0 &&
        Math.abs(x - u.x) + Math.abs(y - u.y) <= CLASSES[u.cls].mov + CLASSES[u.cls].range[1]);
      if (danger) threat.push({ x, y });
    }
    overlay(threat, 'rgba(255,60,80,0.13)', null);
  }
  if (G.reach) overlay([...G.reach.values()], 'rgba(87,182,255,0.20)', 'rgba(140,210,255,0.65)');
  if (G.mode === 'attack' && G.targetCells) overlay(G.targetCells, 'rgba(255,80,60,0.38)', 'rgba(255,150,130,0.95)');
  if (G.mode === 'skill' && G.targetCells) overlay(G.targetCells, 'rgba(190,120,255,0.34)', 'rgba(220,180,255,0.95)');
  if (G.path && G.path.length > 1) {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
    ctx.beginPath();
    G.path.forEach((c, i) => {
      const px = BOARD.x + c.x * s + s / 2, py = BOARD.y + c.y * s + s / 2;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // hover cursor + terrain tag
  if (G.hover && G.screen === 'battle') {
    const { x, y } = G.hover;
    ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 2.4;
    ctx.strokeRect(BOARD.x + x * s + 2, BOARD.y + y * s + 2, s - 4, s - 4);
  }
  const sorted = [...b.units].filter((u) => u.hp > 0).sort((a, c) => a.ry - c.ry);
  for (const u of sorted) drawUnit(ctx, G, u, t);
  if (b.map.weather === 'fog') {
    for (let i = 0; i < 5; i++) {
      const fy = BOARD.y + 40 + i * 118 + Math.sin(t * 0.5 + i * 2) * 14;
      const fg = ctx.createLinearGradient(BOARD.x, fy - 34, BOARD.x, fy + 34);
      fg.addColorStop(0, 'rgba(200,215,235,0)');
      fg.addColorStop(0.5, 'rgba(200,215,235,0.20)');
      fg.addColorStop(1, 'rgba(200,215,235,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(BOARD.x, fy - 34, b.w * s, 68);
    }
  }
  if (b.map.weather === 'ember') {
    for (let i = 0; i < 26; i++) {
      const ex = BOARD.x + ((i * 149 + t * 34) % (b.w * s));
      const ey = BOARD.y + ((i * 83 + t * (46 + (i % 4) * 13)) % (b.h * s));
      ctx.fillStyle = `rgba(255,${130 + (i % 3) * 40},50,0.75)`;
      ctx.beginPath(); ctx.arc(ex, ey, 2 + (i % 3), 0, 7); ctx.fill();
    }
  }
  // floating combat text
  for (const f of G.floats) {
    const a = Math.max(0, 1 - f.age / 1.25);
    ctx.globalAlpha = a;
    text(ctx, f.text, BOARD.x + f.x * s + s / 2, BOARD.y + f.y * s - 8 - f.age * 34,
      f.big ? 25 : 19, f.color, 'center', true);
    ctx.globalAlpha = 1;
  }
  if (G.banner) {
    ctx.fillStyle = 'rgba(16,10,24,0.78)';
    rr(ctx, BOARD.x + 90, BOARD.y + 210, b.w * s - 180, 74, 14); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, G.banner, BOARD.x + b.w * s / 2, BOARD.y + 247, 30, GOLD, 'center', true);
  }
}

function drawHeader(ctx, G) {
  const b = G.battle;
  text(ctx, '⚔ EMBERLINE TACTICS', 26, 30, 27, GOLD, 'left', true);
  text(ctx, '12 battlefields · 9 classes · 24 skills · fire & flood rewrite the map · the fallen return as ghosts',
    26, 56, 13.5, DIM);
  if (b) {
    const obj = b.map.objective === 'survive'
      ? `Survive — round ${Math.min(b.round, b.map.rounds)} of ${b.map.rounds}`
      : OBJECTIVE_TEXT[b.map.objective];
    panel(ctx, 640, 12, 400, 52);
    text(ctx, b.map.name, 656, 29, 16, INK, 'left', true);
    const weather = b.map.weather === 'ember' ? ' · 🌋 ember rain' : b.map.weather === 'fog' ? ' · 🌫 fog' : '';
    text(ctx, `🎯 ${obj} · Round ${b.round}${weather}`, 656, 50, 13.5, GOLD);
  }
  button(ctx, G, 1056, 14, 96, 44, G.muted ? '🔇 Muted' : '🔊 Sound', 'mute', { size: 14 });
  button(ctx, G, 1162, 14, 96, 44, '？ Help', 'help', { size: 14 });
}

function drawTurnOrder(ctx, G) {
  const b = G.battle;
  panel(ctx, 16, 72, 752, 38, 'rgba(24,18,34,0.88)');
  text(ctx, 'TURN ORDER', 28, 91, 12, DIM, 'left', true);
  const queue = b.queue.filter((u) => u.hp > 0);
  const chipW = Math.min(46, Math.floor(525 / Math.max(1, queue.length)));
  queue.slice(0, 16).forEach((u, i) => {
    const x = 118 + i * chipW;
    const isActive = b.active === u;
    ctx.fillStyle = isActive ? '#8a4b1d' : u.acted ? 'rgba(60,54,74,0.8)' : 'rgba(52,42,66,0.95)';
    rr(ctx, x, 77, chipW - 4, 28, 8); ctx.fill();
    ctx.strokeStyle = u.side === 'player' ? BLUE : RED; ctx.lineWidth = isActive ? 2.6 : 1.4; ctx.stroke();
    text(ctx, CLASSES[u.cls].glyph, x + chipW / 2 - 8, 92, 15, INK, 'center', true);
    text(ctx, `${u.hp}`, x + chipW / 2 + 9, 92, 11.5, u.hp <= u.maxHp * 0.3 ? RED : DIM, 'center', true);
    if (i === 0) text(ctx, '▶', x - 8, 91, 12, GOLD, 'center', true);
  });
  const foes = b.units.filter((u) => u.side === 'enemy' && u.hp > 0).length;
  const ours = b.units.filter((u) => u.side === 'player' && u.hp > 0).length;
  text(ctx, `🛡 ${ours}  vs  ⚔ ${foes}`, 756, 91, 15, INK, 'right', true);
}

function statLine(ctx, label, val, x, y, color = INK) {
  text(ctx, label, x, y, 13, DIM); text(ctx, String(val), x + 52, y, 14, color, 'left', true);
}

function drawSidePanel(ctx, G) {
  const b = G.battle, x = 784, w = 472;
  panel(ctx, x, 72, w, 716);
  const u = G.inspect || b.active;
  let y = 96;
  if (u) {
    const cls = CLASSES[u.cls];
    ctx.fillStyle = u.side === 'player' ? 'rgba(39,75,115,0.85)' : 'rgba(115,39,42,0.85)';
    rr(ctx, x + 14, y - 18, w - 28, 58, 10); ctx.fill();
    text(ctx, cls.glyph, x + 44, y + 11, 36, cls.hue, 'center', true);
    text(ctx, `${u.name}${u.boss ? ' ★ BOSS' : ''}${u.ghost ? ' 👻 ghost' : ''}`, x + 76, y - 2, 21, INK, 'left', true);
    text(ctx, `${cls.name} · ${cls.weapon} · Lv${u.level} · XP ${u.xp}/100`, x + 76, y + 24, 13.5, DIM);
    text(ctx, u.side === 'player' ? 'YOUR COMPANY' : 'ENEMY', x + w - 24, y + 10, 12,
      u.side === 'player' ? BLUE : RED, 'right', true);
    y += 50;
    // hp / energy bars
    const bar = (label, val, max, color, yy) => {
      text(ctx, label, x + 18, yy, 13, DIM, 'left', true);
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x + 62, yy - 8, 300, 16, 8); ctx.fill();
      ctx.fillStyle = color;
      if (val > 0) { rr(ctx, x + 63, yy - 7, 298 * Math.min(1, val / max), 14, 7); ctx.fill(); }
      text(ctx, `${val}/${max}`, x + 376, yy, 14, INK, 'left', true);
    };
    bar('HP', u.hp, u.maxHp, u.hp > u.maxHp * 0.3 ? '#6fd66f' : RED, y); y += 23;
    const terr = terrainAt(b, u.x, u.y);
    statLine(ctx, 'ATK', effStat(u, 'atk'), x + 18, y);
    statLine(ctx, 'DEF', effStat(u, 'def'), x + 118, y);
    statLine(ctx, 'RES', effStat(u, 'res'), x + 218, y);
    statLine(ctx, 'SPD', effStat(u, 'spd'), x + 318, y); y += 21;
    statLine(ctx, 'MOV', cls.mov - (u.slow || 0), x + 18, y);
    statLine(ctx, 'RANGE', `${cls.range[0]}–${cls.range[1] + (u._onHill ? 1 : 0)}`, x + 118, y);
    statLine(ctx, 'CRIT', cls.crit + '%', x + 218, y);
    text(ctx, `📍 ${terr.name}${terr.def ? ` +${terr.def}DEF` : ''}${terr.avoid ? ` +${terr.avoid} avo` : ''}`,
      x + 318, y, 13, GOLD); y += 24;
    if (u.buffs.length)
      text(ctx, '✨ ' + u.buffs.map((bf) => `${bf.stat.toUpperCase()} ${bf.amount > 0 ? '+' : ''}${bf.amount}`).join(' · '),
        x + 18, y, 13, '#aef7e8'), y += 22;
    // skills of inspected unit
    text(ctx, 'SKILLS', x + 18, y, 12, DIM, 'left', true); y += 17;
    for (const sk of skillsOf(u.cls)) {
      const cd = u.cooldowns[sk.id] || 0;
      text(ctx, `${cd ? '⏳' : '◆'} ${sk.name}${cd ? ` (${cd})` : ''}`, x + 18, y, 14.5, cd ? DIM : INK, 'left', true);
      text(ctx, sk.desc, x + 196, y, 12.5, DIM);
      y += 19;
    }
    y += 6;
  }
  // forecast / prompt
  ctx.strokeStyle = 'rgba(232,179,75,0.3)';
  ctx.beginPath(); ctx.moveTo(x + 14, y); ctx.lineTo(x + w - 14, y); ctx.stroke(); y += 18;
  if (G.forecast) {
    const f = G.forecast;
    panel(ctx, x + 14, y - 14, w - 28, 78, 'rgba(58,30,30,0.92)');
    text(ctx, `⚔ ${f.atk.name} → ${f.def.name}`, x + 28, y + 0, 17, INK, 'left', true);
    text(ctx, `Damage ${f.dmg}   Hit ${f.hit}%   Crit ${f.crit}%`, x + 28, y + 24, 16, GOLD, 'left', true);
    text(ctx, f.dmg >= f.def.hp ? '☠ This blow can kill!' :
      f.counter ? `Counter: ${f.counterDmg} dmg at ${f.counterHit}%` : 'No counter-attack possible',
      x + 28, y + 46, 14, f.dmg >= f.def.hp ? RED : DIM);
    y += 78;
  } else {
    y = wrap(ctx, G.prompt || '', x + 18, y + 4, w - 36, 15, INK, 21) + 4;
  }
  // action buttons for the active player unit
  const a = b.active;
  if (a && a.side === 'player' && !G.busy && !b.over) {
    const bw = (w - 44) / 2;
    const acts = G.actions();
    acts.forEach((act, i) => {
      button(ctx, G, x + 16 + (i % 2) * (bw + 12), y + Math.floor(i / 2) * 46, bw, 39,
        act.label, act.id, { hot: act.hot, disabled: act.disabled, size: 14.5 });
    });
    y += Math.ceil(acts.length / 2) * 46 + 6;
  } else if (a && a.side === 'enemy' && !b.over) {
    text(ctx, `⚔ Enemy turn — ${a.name} is moving…`, x + 18, y + 8, 15, RED, 'left', true);
    y += 40;
  }
  // objective progress + items + feats count
  ctx.strokeStyle = 'rgba(232,179,75,0.3)';
  ctx.beginPath(); ctx.moveTo(x + 14, y); ctx.lineTo(x + w - 14, y); ctx.stroke(); y += 20;
  const foesLeft = b.units.filter((u2) => u2.side === 'enemy' && u2.hp > 0).length;
  text(ctx, `🎯 ${OBJECTIVE_TEXT[b.map.objective]}`, x + 18, y, 13.5, GOLD); y += 22;
  text(ctx, `Enemies left ${foesLeft} · Potions 🧪×${G.potions} · Feats 🏆 ${G.save.feats.length}/${FEATS.length} · Par ${b.map.par} rounds`,
    x + 18, y, 13.5, DIM); y += 22;
  if (b.map.tide) { text(ctx, `🌊 Tide ${b.flood.size ? 'HIGH — low ground flooded' : 'rises every 3rd round'}`, x + 18, y, 13.5, '#8fd4ff'); y += 22; }
  if (b.fire.size) { text(ctx, `🔥 ${b.fire.size} tiles burning — fire spreads through pinewood`, x + 18, y, 13.5, '#ffb37a'); y += 22; }
  // company roster + terrain legend fill the panel and teach the map
  if (y < 648) {
    y += 4;
    ctx.strokeStyle = 'rgba(232,179,75,0.3)';
    ctx.beginPath(); ctx.moveTo(x + 14, y); ctx.lineTo(x + w - 14, y); ctx.stroke(); y += 18;
    text(ctx, 'YOUR COMPANY', x + 18, y, 12, DIM, 'left', true);
    text(ctx, 'TERRAIN', x + 258, y, 12, DIM, 'left', true); y += 20;
    const roster = b.units.filter((u2) => u2.side === 'player');
    roster.forEach((u2, i) => {
      const ry = y + i * 16;
      text(ctx, CLASSES[u2.cls].glyph, x + 30, ry, 14, INK, 'center');
      text(ctx, u2.name.replace('Ghost of ', '👻 '), x + 48, ry, 12.5,
        u2.hp <= 0 ? '#776f8a' : INK, 'left', b.active === u2);
      text(ctx, u2.hp <= 0 ? 'fallen' : `${u2.hp}/${u2.maxHp}`, x + 196, ry, 12,
        u2.hp <= u2.maxHp * 0.3 && u2.hp > 0 ? RED : DIM, 'left', true);
    });
    const legend = ['♣ Pinewood +2DEF +15avo', '▲ Hill +2ATK +1 range', '♜ Fort +3DEF +20avo',
      '✦ Shrine heals / seize', '≈ River & flood block', '🔥 Fire burns & spreads'];
    legend.forEach((line, i) => text(ctx, line, x + 258, y + i * 16, 12.5, DIM));
  }
  button(ctx, G, x + w - 196, 756, 180, 30, G.showThreat ? '⚠ Threat range ON' : '⚠ Threat range', 'threat', { size: 12.5, hot: G.showThreat });
  text(ctx, 'Blue move · red strike · Tab inspect · Esc cancel', x + 18, 772, 11.5, DIM);
}

function drawLog(ctx, G) {
  panel(ctx, 16, 684, 752, 104, 'rgba(22,17,32,0.92)');
  text(ctx, 'BATTLE LOG', 30, 702, 12, DIM, 'left', true);
  G.log.slice(-4).forEach((line, i) =>
    text(ctx, line, 30, 726 + i * 16, 13.5, i === G.log.slice(-4).length - 1 ? INK : DIM));
}

function drawCampaign(ctx, G, t) {
  text(ctx, '⚔ EMBERLINE TACTICS', 640, 52, 44, GOLD, 'center', true);
  text(ctx, '12 hand-built battlefields · 9 unit classes · 24 skills · terrain that burns and floods · the fallen return as ghosts',
    640, 88, 16.5, INK, 'center');
  text(ctx, 'A complete turn-based tactics campaign: initiative turn order, damage forecasts, counters, levels, grades and 16 feats.',
    640, 112, 14, DIM, 'center');
  // campaign path
  panel(ctx, 36, 140, 760, 560);
  text(ctx, 'THE CAMPAIGN — click a battlefield', 60, 166, 15, GOLD, 'left', true);
  const pts = MAPS.map((m, i) => ({
    x: 110 + (i % 4) * 205 + (Math.floor(i / 4) % 2) * 40,
    y: 250 + Math.floor(i / 4) * 165,
  }));
  ctx.strokeStyle = 'rgba(232,179,75,0.45)'; ctx.lineWidth = 3; ctx.setLineDash([7, 8]);
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.stroke(); ctx.setLineDash([]);
  MAPS.forEach((m, i) => {
    const p = pts[i], unlocked = i < G.save.unlocked, grade = G.save.grades[i];
    const sel = G.selectedMap === i;
    ctx.fillStyle = sel ? '#8a4b1d' : unlocked ? '#3d5a3a' : '#3a3444';
    ctx.beginPath(); ctx.arc(p.x, p.y, sel ? 42 : 37, 0, 7); ctx.fill();
    ctx.strokeStyle = sel ? GOLD : unlocked ? '#9ad97c' : '#665e78';
    ctx.lineWidth = sel ? 3.4 : 2; ctx.stroke();
    text(ctx, unlocked ? String(i + 1) : '🔒', p.x, p.y - 8, 24, INK, 'center', true);
    text(ctx, m.objective === 'boss' ? '★ BOSS' : m.objective.toUpperCase(), p.x, p.y + 16, 11.5,
      m.objective === 'boss' ? GOLD : DIM, 'center', true);
    if (grade) text(ctx, `Grade ${grade}`, p.x, p.y + 56, 14, GOLD, 'center', true);
    text(ctx, m.name.split('· ')[1], p.x, p.y + 74, 12.5, unlocked ? INK : DIM, 'center');
    if (unlocked) G.buttons.push({ x: p.x - 42, y: p.y - 42, w: 84, h: 84, action: 'map:' + i });
  });
  // right column: selected map + company + feats
  const m = MAPS[G.selectedMap];
  panel(ctx, 820, 140, 424, 560);
  let y = 168;
  text(ctx, m.name, 844, y, 21, INK, 'left', true); y += 30;
  text(ctx, `🎯 ${OBJECTIVE_TEXT[m.objective]}`, 844, y, 14, GOLD); y += 24;
  y = wrap(ctx, m.intro, 844, y, 376, 14, DIM, 20) + 6;
  text(ctx, `Enemies ${m.foes.length} · Par ${m.par} rounds${m.tide ? ' · 🌊 tide map' : ''} · Your company 6${G.save.fallen.length ? ` + 👻 ${Math.min(2, G.save.fallen.length)} ghosts` : ''}`,
    844, y, 13.5, DIM); y += 30;
  button(ctx, G, 844, y, 376, 52, '⚔  MARCH TO BATTLE', 'start', { hot: true, size: 19 }); y += 68;
  button(ctx, G, 844, y, 182, 44, '📖 Codex: 9 classes', 'codex', { size: 14 });
  button(ctx, G, 1038, y, 182, 44, `🏆 Feats ${G.save.feats.length}/${FEATS.length}`, 'feats', { size: 14 });
  y += 62;
  text(ctx, 'YOUR COMPANY', 844, y, 12, DIM, 'left', true); y += 22;
  G.companyPreview().forEach((c, i) => {
    const cx = 844 + (i % 3) * 128, cy = y + Math.floor(i / 3) * 44;
    text(ctx, CLASSES[c.cls].glyph, cx + 12, cy, 22, CLASSES[c.cls].hue, 'center', true);
    text(ctx, c.name, cx + 30, cy - 8, 13.5, INK, 'left', true);
    text(ctx, CLASSES[c.cls].name, cx + 30, cy + 10, 11.5, DIM);
  });
  y += 142;
  if (G.save.fallen.length) {
    text(ctx, `👻 Fallen who will return: ${G.save.fallen.slice(-2).join(', ')}`, 844, y, 13.5, '#aedcff');
    y += 24;
  }
  text(ctx, 'Keyboard + mouse · forecasts before every blow · M mute', 844, 678, 12.5, DIM);
  text(ctx, 'Progress, grades and feats save in your browser.', 640, 742, 13, DIM, 'center');
}

function drawCodex(ctx, G) {
  panel(ctx, 36, 36, 1208, 728);
  text(ctx, '📖 CODEX — 9 classes, 24 skills', 64, 72, 28, GOLD, 'left', true);
  button(ctx, G, 1080, 50, 140, 44, '← Back', 'back', { size: 15 });
  Object.entries(CLASSES).forEach(([id, c], i) => {
    const x = 64 + (i % 3) * 398, y = 104 + Math.floor(i / 3) * 212;
    panel(ctx, x, y, 382, 198, 'rgba(38,30,50,0.95)');
    text(ctx, c.glyph, x + 36, y + 38, 40, c.hue, 'center', true);
    text(ctx, c.name, x + 70, y + 28, 20, INK, 'left', true);
    text(ctx, `${c.weapon} · range ${c.range[0]}–${c.range[1]}${c.fly ? ' · flies' : ''}`, x + 70, y + 52, 13, DIM);
    text(ctx, `HP ${c.hp}  ATK ${c.atk}  DEF ${c.def}  RES ${c.res}  SPD ${c.spd}  MOV ${c.mov}  CRIT ${c.crit}%`,
      x + 18, y + 82, 13.5, GOLD, 'left', true);
    wrap(ctx, c.blurb, x + 18, y + 106, 346, 13, DIM, 18);
    skillsOf(id).forEach((sk, j) =>
      text(ctx, `◆ ${sk.name} — ${sk.desc}`, x + 18, y + 140 + j * 20, 12.5, INK));
  });
}

function drawFeats(ctx, G) {
  panel(ctx, 240, 60, 800, 680);
  text(ctx, `🏆 FEATS — ${G.save.feats.length} of ${FEATS.length}`, 640, 104, 28, GOLD, 'center', true);
  button(ctx, G, 880, 82, 130, 44, '← Back', 'back', { size: 15 });
  FEATS.forEach(([id, name, desc], i) => {
    const x = 290 + (i % 2) * 380, y = 152 + Math.floor(i / 2) * 70;
    const got = G.save.feats.includes(id);
    text(ctx, got ? '🏆' : '🔒', x, y, 22, got ? GOLD : DIM, 'center');
    text(ctx, name, x + 30, y - 10, 16, got ? INK : DIM, 'left', true);
    text(ctx, desc, x + 30, y + 12, 12.5, DIM);
  });
}

function drawEndOverlay(ctx, G) {
  const r = G.result;
  ctx.fillStyle = 'rgba(10,6,18,0.72)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 150, 600, 500);
  text(ctx, r.win ? '🏆 VICTORY' : '💀 DEFEAT', 640, 212, 46, r.win ? GOLD : RED, 'center', true);
  text(ctx, G.battle.map.name, 640, 252, 18, DIM, 'center');
  if (r.win) {
    ctx.fillStyle = '#8a4b1d'; ctx.beginPath(); ctx.arc(640, 330, 52, 0, 7); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, r.grade, 640, 332, 58, '#fff3cf', 'center', true);
    text(ctx, `Grade ${r.grade} · score ${r.score}`, 640, 402, 15, GOLD, 'center', true);
  }
  const lines = [
    `Rounds ${r.rounds} (par ${G.battle.map.par}) · Enemies defeated ${r.kills}`,
    `Company standing ${r.standing} · Fallen ${r.losses}${r.fallenNames.length ? ' — ' + r.fallenNames.join(', ') : ''}`,
    r.win && r.fallenNames.length ? '👻 The fallen will return as ghosts next battle.' : '',
    r.newFeats.length ? `🏆 New feats: ${r.newFeats.join(', ')}` : '',
  ].filter(Boolean);
  lines.forEach((l, i) => text(ctx, l, 640, 440 + i * 28, 15.5, INK, 'center'));
  if (r.win && G.mapIndex < MAPS.length - 1)
    button(ctx, G, 440, 566, 400, 52, '⚔  NEXT BATTLEFIELD →', 'next', { hot: true, size: 18 });
  else if (!r.win)
    button(ctx, G, 440, 566, 400, 52, '↻  RETRY THIS BATTLE', 'retry', { hot: true, size: 18 });
  else
    text(ctx, '👑 The Emberline is yours. Campaign complete!', 640, 592, 18, GOLD, 'center', true);
  button(ctx, G, 490, 630, 300, 44, '🗺 Campaign map', 'campaign', { size: 15 });
}

function drawHelp(ctx, G) {
  ctx.fillStyle = 'rgba(10,6,18,0.78)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 90, 700, 620);
  text(ctx, 'HOW TO PLAY', 640, 132, 30, GOLD, 'center', true);
  const rows = [
    ['Turn order', 'Units act one by one in SPD order — watch the strip up top.'],
    ['Move', 'Click a blue tile. Forest/hill/fort cost 2; fire costs +2.'],
    ['Attack', 'Click a red enemy. The forecast shows damage, hit %, crit'],
    ['', 'and the counter before you commit. Hills add +2 ATK, +1 range.'],
    ['Skills', 'Each class has named skills with cooldowns (buttons / 1–3).'],
    ['Terrain', 'Pinewood +2 DEF/+15 avoid · Fort +3/+20 · Shrine heals'],
    ['', 'and is seized by ending a turn on it.'],
    ['🔥 Wildfire', 'Fire spreads through pinewood each round, burns for 3,'],
    ['', 'then leaves scorched earth. Frostcaller douses it.'],
    ['🌊 Tide', 'On tide maps low ground floods every 3rd round.'],
    ['👻 Ghosts', 'Allies who fall return as ghost archers next battle.'],
    ['Keys', 'Arrows cursor · Enter select · Tab inspect · Esc cancel · M mute'],
  ];
  rows.forEach(([a, b], i) => {
    text(ctx, a, 340, 176 + i * 36, 15, GOLD, 'left', true);
    text(ctx, b, 500, 176 + i * 36, 15, INK);
  });
  button(ctx, G, 540, 632, 200, 48, 'Close', 'help', { hot: true, size: 16 });
}

export function drawAll(ctx, G, t) {
  G.buttons = [];
  backdrop(ctx, t);
  if (G.screen === 'campaign') { drawCampaign(ctx, G, t); }
  else if (G.screen === 'codex') { drawCodex(ctx, G); }
  else if (G.screen === 'feats') { drawFeats(ctx, G); }
  else {
    drawHeader(ctx, G);
    drawTurnOrder(ctx, G);
    drawBoard(ctx, G, t);
    drawSidePanel(ctx, G);
    drawLog(ctx, G);
    if (G.screen === 'end') drawEndOverlay(ctx, G);
  }
  if (G.showHelp) drawHelp(ctx, G);
}
