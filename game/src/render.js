// Dense full-screen renderer: board, panels, forecast, log, tide gauge.
import { BATTLES, CLASSES, COLS, ROWS } from './data.js';
import { tileAt, unitAt, alive, moveRange, attackTargets, forecast, turnOrder } from './engine.js';

export const W = 1280, H = 720;
export const BOARD = { x: 202, y: 60, tile: 62 };
export const END_BTN = { x: 982, y: 566, w: 272, h: 44 };

function hash(x, y, s) { let n = (x * 374761393 + y * 668265263 + s * 974634) >>> 0; n = (n ^ (n >> 13)) * 1274126177 >>> 0; return ((n ^ (n >> 16)) >>> 0) / 4294967295; }
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(ctx, s, x, y, size, color, align = 'left', weight = '700') {
  ctx.font = `${weight} ${size}px Verdana, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function drawTerrain(ctx, state, x, y) {
  const ch = BATTLES[state.battle].map[y][x];
  const t = tileAt(state, x, y);
  const px = BOARD.x + x * BOARD.tile, py = BOARD.y + y * BOARD.tile, s = BOARD.tile;
  const submerged = t.height <= state.waterLevel && state.waterLevel > 0;
  ctx.fillStyle = submerged ? '#1d7fa8' : t.color;
  ctx.fillRect(px, py, s, s);
  ctx.fillStyle = submerged ? 'rgba(255,255,255,0.18)' : t.dark;
  ctx.fillRect(px, py + s - 7, s, 7);
  for (let i = 0; i < 7; i++) {
    const hx = px + 5 + hash(x, y, i) * (s - 10), hy = py + 5 + hash(y, x, i + 9) * (s - 14);
    ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.20)';
    ctx.beginPath(); ctx.arc(hx, hy, 2 + hash(x, y, i + 3) * 3, 0, 7); ctx.fill();
  }
  if (ch === '~' || submerged) {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18;
      ctx.beginPath();
      for (let k = 0; k <= 4; k++) ctx.lineTo(px + 6 + k * 13, wy + Math.sin(k * 1.7 + x + i) * 3);
      ctx.stroke();
    }
  }
  if (ch === 'c') {
    ctx.strokeStyle = '#a63d2a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const bx = px + 12 + i * 13;
      ctx.beginPath(); ctx.moveTo(bx, py + s - 6);
      ctx.lineTo(bx + (hash(x, y, i) - 0.5) * 14, py + 16 + hash(y, x, i) * 12); ctx.stroke();
      ctx.fillStyle = '#ffb4a2'; ctx.beginPath(); ctx.arc(bx, py + 14 + hash(y, x, i) * 12, 4, 0, 7); ctx.fill();
    }
  }
  if (ch === 'p') {
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(px + 30, py + 54); ctx.quadraticCurveTo(px + 34, py + 30, px + 40, py + 18); ctx.stroke();
    ctx.strokeStyle = '#2f7d3c'; ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const a = -0.4 - i * 0.5;
      ctx.beginPath(); ctx.moveTo(px + 40, py + 18);
      ctx.quadraticCurveTo(px + 40 + Math.cos(a) * 20, py + 18 + Math.sin(a) * 14 - 6, px + 40 + Math.cos(a) * 27, py + 18 + Math.sin(a) * 20 + 6);
      ctx.stroke();
    }
  }
  if (ch === 'r') {
    ctx.fillStyle = '#6f675a';
    ctx.beginPath(); ctx.moveTo(px + 10, py + 56); ctx.lineTo(px + 26, py + 10); ctx.lineTo(px + 40, py + 30); ctx.lineTo(px + 52, py + 56); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a79c8a';
    ctx.beginPath(); ctx.moveTo(px + 26, py + 10); ctx.lineTo(px + 40, py + 30); ctx.lineTo(px + 30, py + 56); ctx.lineTo(px + 18, py + 56); ctx.closePath(); ctx.fill();
  }
  if (ch === 'w') {
    ctx.fillStyle = '#8a5a33'; ctx.fillRect(px + 8, py + 14, 46, 34);
    ctx.fillStyle = '#c98d54'; for (let i = 0; i < 4; i++) ctx.fillRect(px + 10, py + 17 + i * 8, 42, 4);
    ctx.fillStyle = '#6e4525'; ctx.fillRect(px + 12, py + 48, 6, 12); ctx.fillRect(px + 44, py + 48, 6, 12);
  }
  if (t.height >= 2) text(ctx, '▲'.repeat(t.height - 1), px + s - 4, py + 9, 10, 'rgba(60,40,10,0.75)', 'right');
  ctx.strokeStyle = 'rgba(40,60,70,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
}

function drawUnit(ctx, state, u, time) {
  const c = CLASSES[u.cls];
  const px = BOARD.x + u.x * BOARD.tile + BOARD.tile / 2;
  const py = BOARD.y + u.y * BOARD.tile + BOARD.tile / 2 + Math.sin(time / 350 + u.id * 1.7) * 1.6;
  const spent = u.side === 'hero' && u.acted && state.phase === 'player';
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(px, py + 20, 19, 6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = spent ? '#8b93a1' : c.color;
  ctx.strokeStyle = u.side === 'hero' ? '#0b3d5c' : '#5c0b16';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(px, py, 20, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = u.side === 'hero' ? '#0b3d5c' : '#5c0b16';
  ctx.beginPath(); ctx.moveTo(px - 20, py + 12); ctx.lineTo(px + 20, py + 12); ctx.lineTo(px, py + 26); ctx.closePath(); ctx.fill();
  text(ctx, c.glyph, px, py - 2, 21, '#ffffff', 'center', '900');
  text(ctx, u.name, px, py - 27, 11, '#ffffff', 'center', '900');
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, px - 21, py + 23, 42, 8, 4); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#51e07a' : frac > 0.25 ? '#ffc93c' : '#ff5252';
  rr(ctx, px - 20, py + 24, 40 * frac, 6, 3); ctx.fill();
  text(ctx, `${Math.max(0, u.hp)}`, px, py + 27, 9, '#06222e', 'center', '900');
  if (u.hurt > 0) { ctx.strokeStyle = `rgba(255,60,60,${u.hurt})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(px, py, 24, 0, 7); ctx.stroke(); }
}

export function draw(ctx, state, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#07304a'); grad.addColorStop(1, '#0a4a63');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.05 + hash(i, 3, 1) * 0.12})`;
    ctx.beginPath(); ctx.arc(hash(i, 1, 2) * W, hash(i, 2, 3) * H, 1.5 + hash(i, 4, 5) * 3, 0, 7); ctx.fill();
  }
  // top bar
  ctx.fillStyle = 'rgba(3,25,40,0.92)'; ctx.fillRect(0, 0, W, 52);
  text(ctx, 'THE NINTH TIDE', 16, 20, 25, '#ffe45e', 'left', '900');
  text(ctx, 'reef tactics — the sea rises every 3rd round', 16, 41, 12, '#bfe9ff');
  const b = BATTLES[state.battle];
  text(ctx, b.name, 640, 17, 18, '#ffffff', 'center', '900');
  text(ctx, `Objective: ${b.objective}   •   Heroes ${alive(state, 'hero').length} vs Foes ${alive(state, 'foe').length}`, 640, 38, 13, '#bfe9ff', 'center');
  text(ctx, `ROUND ${state.round}`, 1264, 17, 19, '#ffe45e', 'right', '900');
  text(ctx, state.phase === 'player' ? 'YOUR TURN' : 'ENEMY TURN', 1264, 38, 13, state.phase === 'player' ? '#7bf1a8' : '#ff8fa3', 'right', '900');

  // left campaign panel
  ctx.fillStyle = 'rgba(4,34,54,0.95)'; rr(ctx, 8, 60, 186, 558, 10); ctx.fill();
  ctx.strokeStyle = '#2b7ea6'; ctx.lineWidth = 2; rr(ctx, 8, 60, 186, 558, 10); ctx.stroke();
  text(ctx, 'CAMPAIGN', 101, 80, 15, '#ffe45e', 'center', '900');
  BATTLES.forEach((bt, i) => {
    const y = 98 + i * 92;
    ctx.fillStyle = i === state.battle ? '#14607f' : i < state.battle ? '#0d4d33' : '#0a2c42';
    rr(ctx, 16, y, 170, 84, 8); ctx.fill();
    ctx.strokeStyle = i === state.battle ? '#ffe45e' : '#2b7ea6'; rr(ctx, 16, y, 170, 84, 8); ctx.stroke();
    text(ctx, ['I', 'II', 'III'][i] + (i < state.battle ? '  ✓ cleared' : i === state.battle ? '  ▶ now' : '  locked'), 24, y + 15, 12, '#bfe9ff');
    const words = bt.name.split('—')[1].trim().split(' ');
    text(ctx, words.slice(0, 2).join(' '), 24, y + 36, 15, '#ffffff', 'left', '900');
    text(ctx, words.slice(2).join(' ') || bt.objective, 24, y + 56, 12, '#d9f3ff');
    text(ctx, `${bt.foes.length} foes • tide x3`, 24, y + 72, 11, '#8fd3f4');
  });
  text(ctx, 'TIDE GAUGE', 101, 392, 15, '#7ae0ff', 'center', '900');
  for (let i = 0; i < 3; i++) {
    const filled = i < 3 - state.tideIn;
    ctx.fillStyle = filled ? '#22b8e6' : '#0a2c42';
    rr(ctx, 24 + i * 54, 408, 46, 34, 7); ctx.fill();
    ctx.strokeStyle = '#7ae0ff'; rr(ctx, 24 + i * 54, 408, 46, 34, 7); ctx.stroke();
    text(ctx, '≈', 47 + i * 54, 426, 24, filled ? '#ffffff' : '#2b7ea6', 'center', '900');
  }
  text(ctx, state.tideIn === 1 ? 'WATER RISES NEXT ROUND!' : `water rises in ${state.tideIn} rounds`, 101, 460, 12, state.tideIn === 1 ? '#ff8fa3' : '#bfe9ff', 'center', '900');
  text(ctx, 'low ground: -6 HP', 101, 478, 12, '#bfe9ff', 'center');
  text(ctx, 'LEGEND', 101, 508, 14, '#ffe45e', 'center', '900');
  const legend = [['#3fa7c4', 'shallows = slow'], ['#4d9e57', 'palms = 25% cover'], ['#e2725b', 'coral = wall'], ['#f2dd9b', 'high reef = +dmg'], ['#22b8e6', 'lit tile = can move'], ['#ff5252', 'red ring = can hit']];
  legend.forEach(([col, s], i) => {
    ctx.fillStyle = col; rr(ctx, 22, 524 + i * 16, 14, 11, 3); ctx.fill();
    text(ctx, s, 42, 530 + i * 16, 11.5, '#d9f3ff');
  });

  // board
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrain(ctx, state, x, y);
  const sel = state.selected;
  if (sel && sel.hp > 0 && state.phase === 'player' && !state.over) {
    if (!sel.moved) for (const key of moveRange(state, sel).keys()) {
      const [x, y] = key.split(',').map(Number);
      ctx.fillStyle = 'rgba(34,200,255,0.38)';
      ctx.fillRect(BOARD.x + x * BOARD.tile + 3, BOARD.y + y * BOARD.tile + 3, BOARD.tile - 6, BOARD.tile - 6);
      ctx.strokeStyle = '#aee9ff'; ctx.lineWidth = 2;
      ctx.strokeRect(BOARD.x + x * BOARD.tile + 3, BOARD.y + y * BOARD.tile + 3, BOARD.tile - 6, BOARD.tile - 6);
    }
    if (!sel.acted) for (const t of attackTargets(state, sel)) {
      const px = BOARD.x + t.x * BOARD.tile + 31, py = BOARD.y + t.y * BOARD.tile + 31;
      ctx.strokeStyle = sel.cls === 'mender' ? '#51e07a' : '#ff2e4d'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(px, py, 27 + Math.sin(time / 160) * 2, 0, 7); ctx.stroke();
      const f = forecast(state, sel, t);
      text(ctx, sel.cls === 'mender' ? '+10' : `${f.dmg} dmg ${f.hit}%`, px, py - 38, 12, '#ffffff', 'center', '900');
    }
    ctx.strokeStyle = '#ffe45e'; ctx.lineWidth = 4;
    ctx.strokeRect(BOARD.x + sel.x * BOARD.tile + 2, BOARD.y + sel.y * BOARD.tile + 2, BOARD.tile - 4, BOARD.tile - 4);
  }
  for (const a of state.arrows) {
    const x1 = BOARD.x + a.x1 * BOARD.tile + 31, y1 = BOARD.y + a.y1 * BOARD.tile + 31;
    const x2 = BOARD.x + a.x2 * BOARD.tile + 31, y2 = BOARD.y + a.y2 * BOARD.tile + 31;
    ctx.strokeStyle = a.side === 'hero' ? '#ffe45e' : '#ff8fa3'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) / 2, Math.min(y1, y2) - 46, x2, y2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x2, y2, 6, 0, 7); ctx.fill();
  }
  [...state.units].filter(u => u.hp > 0).sort((a, b) => a.y - b.y).forEach(u => drawUnit(ctx, state, u, time));
  for (const f of state.floats) {
    text(ctx, f.text, BOARD.x + f.x * BOARD.tile + 31, BOARD.y + f.y * BOARD.tile + 6 - (1 - f.t) * 26, 17, f.color, 'center', '900');
  }
  ctx.strokeStyle = '#ffe45e'; ctx.lineWidth = 3;
  ctx.strokeRect(BOARD.x, BOARD.y, COLS * BOARD.tile, ROWS * BOARD.tile);

  // right panel
  ctx.fillStyle = 'rgba(4,34,54,0.95)'; rr(ctx, 954, 60, 318, 558, 10); ctx.fill();
  ctx.strokeStyle = '#2b7ea6'; ctx.lineWidth = 2; rr(ctx, 954, 60, 318, 558, 10); ctx.stroke();
  const focus = sel || state.hover || alive(state, 'hero')[0];
  if (focus) {
    const c = CLASSES[focus.cls];
    ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(992, 98, 24, 0, 7); ctx.fill();
    ctx.strokeStyle = focus.side === 'hero' ? '#0b3d5c' : '#5c0b16'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, c.glyph, 992, 99, 24, '#ffffff', 'center', '900');
    text(ctx, `${focus.name} — ${c.label}`, 1026, 88, 17, '#ffffff', 'left', '900');
    text(ctx, focus.side === 'hero' ? 'YOUR HERO' : 'ENEMY', 1026, 110, 12, focus.side === 'hero' ? '#7bf1a8' : '#ff8fa3', 'left', '900');
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, 970, 130, 286, 16, 8); ctx.fill();
    ctx.fillStyle = '#51e07a'; rr(ctx, 971, 131, 284 * Math.max(0, focus.hp / focus.maxHp), 14, 7); ctx.fill();
    text(ctx, `HP ${Math.max(0, focus.hp)} / ${focus.maxHp}`, 1113, 138, 12, '#06222e', 'center', '900');
    const stats = [['MOVE', c.move], ['RANGE', c.range], ['DAMAGE', c.dmg], ['HIT', c.hit + '%'], ['SPEED', c.speed], ['HEIGHT', tileAt(state, focus.x, focus.y).height]];
    stats.forEach(([k, v], i) => {
      const x = 970 + (i % 3) * 97, y = 158 + Math.floor(i / 3) * 52;
      ctx.fillStyle = '#0a2c42'; rr(ctx, x, y, 90, 46, 8); ctx.fill();
      text(ctx, k, x + 45, y + 13, 11, '#8fd3f4', 'center', '900');
      text(ctx, String(v), x + 45, y + 33, 19, '#ffffff', 'center', '900');
    });
    ctx.fillStyle = '#123f2a'; rr(ctx, 970, 268, 286, 44, 8); ctx.fill();
    text(ctx, 'ABILITY', 982, 281, 11, '#7bf1a8', 'left', '900');
    const ab = c.ability;
    text(ctx, ab.length > 42 ? ab.slice(0, 42) : ab, 982, 299, 12.5, '#eafff1');
    if (ab.length > 42) text(ctx, ab.slice(42), 982, 313, 12.5, '#eafff1');
  }
  // forecast box
  const target = sel && state.hover && state.hover.side !== sel.side ? state.hover : (sel ? attackTargets(state, sel)[0] : null);
  ctx.fillStyle = '#3a1020'; rr(ctx, 970, 322, 286, 76, 8); ctx.fill();
  ctx.strokeStyle = '#ff8fa3'; rr(ctx, 970, 322, 286, 76, 8); ctx.stroke();
  text(ctx, 'COMBAT FORECAST', 982, 338, 12, '#ff8fa3', 'left', '900');
  if (sel && target) {
    const f = forecast(state, sel, target);
    text(ctx, `${sel.name} → ${target.name}`, 982, 358, 15, '#ffffff', 'left', '900');
    text(ctx, sel.cls === 'mender' ? 'Mend +10 HP' : `${f.dmg} damage • ${f.hit}% hit • cover ${f.cover}%`, 982, 380, 13.5, '#ffe45e');
  } else {
    text(ctx, 'Select a hero, hover a foe', 982, 360, 14, '#d9f3ff');
    text(ctx, 'to preview damage and hit chance.', 982, 380, 13, '#8fd3f4');
  }
  text(ctx, 'BATTLE LOG', 970, 416, 13, '#ffe45e', 'left', '900');
  state.log.slice(-6).forEach((line, i) => {
    text(ctx, line.length > 44 ? line.slice(0, 44) + '…' : line, 970, 436 + i * 19, 12.5, i === 5 ? '#ffffff' : '#bfe9ff');
  });
  ctx.fillStyle = state.phase === 'player' && !state.over ? '#ffb703' : '#5b6b7a';
  rr(ctx, END_BTN.x, END_BTN.y, END_BTN.w, END_BTN.h, 10); ctx.fill();
  text(ctx, 'END TURN  (Space)', END_BTN.x + END_BTN.w / 2, END_BTN.y + 22, 18, '#231300', 'center', '900');

  // bottom turn order
  ctx.fillStyle = 'rgba(3,25,40,0.95)'; ctx.fillRect(0, 626, W, 94);
  text(ctx, 'TURN ORDER', 16, 646, 13, '#ffe45e', 'left', '900');
  text(ctx, 'click hero → lit tile = move → red ring = attack • R restart • N next battle', 16, 668, 12.5, '#bfe9ff');
  text(ctx, `kills ${state.kills} • losses ${state.losses} • damage dealt ${state.damageDealt}`, 16, 690, 12.5, '#8fd3f4');
  turnOrder(state).slice(0, 14).forEach((u, i) => {
    const x = 330 + i * 66, y = 638;
    const c = CLASSES[u.cls];
    ctx.fillStyle = u.side === 'hero' ? '#0d4d6e' : '#5c1622';
    rr(ctx, x, y, 60, 68, 9); ctx.fill();
    ctx.strokeStyle = sel === u ? '#ffe45e' : c.color; ctx.lineWidth = sel === u ? 3.5 : 2;
    rr(ctx, x, y, 60, 68, 9); ctx.stroke();
    ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(x + 30, y + 22, 15, 0, 7); ctx.fill();
    text(ctx, c.glyph, x + 30, y + 23, 16, '#ffffff', 'center', '900');
    text(ctx, u.name, x + 30, y + 46, 11, '#ffffff', 'center', '900');
    text(ctx, `${Math.max(0, u.hp)} HP`, x + 30, y + 60, 10.5, '#bfe9ff', 'center');
  });

  if (state.over) {
    ctx.fillStyle = 'rgba(2,18,30,0.72)'; ctx.fillRect(BOARD.x, BOARD.y, COLS * BOARD.tile, ROWS * BOARD.tile);
    const win = state.over === 'win';
    text(ctx, win ? 'REEF HELD!' : 'THE TIDE WINS', 574, 300, 54, win ? '#ffe45e' : '#ff8fa3', 'center', '900');
    text(ctx, win ? `${b.name} cleared in ${state.round} rounds` : 'Your heroes were swept away', 574, 348, 20, '#ffffff', 'center', '900');
    text(ctx, `kills ${state.kills} • losses ${state.losses} • damage ${state.damageDealt}`, 574, 382, 17, '#bfe9ff', 'center');
    text(ctx, win && state.battle < 2 ? 'Press N for the next battle' : 'Press R to play again', 574, 420, 18, '#7bf1a8', 'center', '900');
  }
}
