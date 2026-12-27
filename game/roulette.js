// 왼쪽 돌림판 자리: 화면의 30%를 늘 차지한다. 전투가 이어지는 동안에도 돌릴 수 있고, 유물을 고를 때는 유물 돌림판으로 바뀐다.
import { RELICS, RULES, UNITS, GRADES, starsOf, GRADE_COLORS, GRADE_ODDS } from './data.js';
import { oddsOf, canSpin, spinPrice, room, yieldOf, infoOf, has, relicsLeft, sliceOf, statsOf } from './rules.js';
import { portrait } from './art.js';
import { drawCat } from './cat.js';
import { save } from './store.js';
import * as ui from './ui.js';

const { C, text, button, panel, rect, ctx, ptr } = ui;
const plain = (run, id) => { const s = statsOf(run, { id, g: 0, buffs: [] }); return [s, UNITS[id]]; };
export const SIDE = 192, FLOOR = 300;                                              // 돌림판 자리의 폭, 들판(대기장소)이 시작되는 높이
const CX = SIDE / 2, CY = 112, LIST = 206, R = 72, N = R * 2 + 1, HUB = 17, TAU = Math.PI * 2, PINK = '#e078f0';
const disc = document.createElement('canvas'); disc.width = disc.height = N; const dx = disc.getContext('2d'), img = dx.createImageData(N, N), px = new Uint32Array(img.data.buffer);
const ANG = new Float32Array(N * N), RAD = new Float32Array(N * N);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = Math.atan2(x - R, R - y) / TAU; ANG[y * N + x] = a < 0 ? a + 1 : a; RAD[y * N + x] = Math.hypot(x - R, y - R); }
const abgr = (hex, k = 1) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.min(255, Math.round(v * k)); return (255 << 24) | (f(n & 255) << 16) | (f((n >> 8) & 255) << 8) | f(n >> 16); };
const INK = abgr('#14101c'), GOLD = abgr('#f0c050'), SILVER = abgr('#98a4b4'), wrap1 = (a) => ((a % 1) + 1) % 1;

/** 원판 하나. rot = 돌아간 바퀴 수, 위쪽 화살표가 가리키는 자리는 -rot. glow = 밝힐 칸(들) */
function paint(cards, odds, rot, glow, cx, cy) {
  const n = cards.length, ends = []; let s = 0; for (const p of odds) ends.push((s += p)); ends[n - 1] = 1.0001;
  const col = (c) => c.color ?? infoOf(c).color, lit = (i) => (i === glow || glow?.includes?.(i) ? 1.5 : c2(i)), c2 = (i) => (i % 2 ? 0.84 : 1.08), body = cards.map((c, i) => abgr(col(c), lit(i))), deep = cards.map((c, i) => abgr(col(c), lit(i) * 0.8)), rim = cards.map((c) => (c.t !== 'unit' ? GOLD : SILVER)), r = wrap1(rot);
  for (let k = 0; k < N * N; k++) {
    const q = RAD[k]; if (q > R) { px[k] = 0; continue; } if (q > R - 2 || (q > R - 9 && q < R - 7) || q < HUB) { px[k] = INK; continue; }
    let a = ANG[k] - r; if (a < 0) a += 1; let i = 0; while (a > ends[i]) i++;
    const from = i ? ends[i - 1] : 0, edge = Math.min(a - from, Math.min(1, ends[i]) - a) * TAU * q;
    px[k] = n > 1 && edge < 1 ? INK : q > R - 9 ? rim[i] : q < HUB + 8 ? deep[i] : body[i];
  }
  dx.putImageData(img, 0, 0); ctx.drawImage(disc, cx - R, cy - R);
  cards.forEach((c, i) => {
    const p = odds[i], mid = ((i ? ends[i - 1] : 0) + p / 2 + r) * TAU, d = 46, x = Math.round(cx + Math.sin(mid) * d), y = Math.round(cy - Math.cos(mid) * d);
    if (c.t === 'unit') portrait(ctx, c.id, 0, x - 2, y + 20, 1);
    else { const k = p > 0.12 ? 2 : 1, q = k > 1 ? d : 54; ui.icon(c.icon, Math.round(cx + Math.sin(mid) * q) - 7 * k, Math.round(cy - Math.cos(mid) * q) - 7 * k, k); }
  });
}

// ---- 상태와 움직임 ---------------------------------------------------------------------------------------------------
/** level = 지금 돌림판의 강화 단계 0..3, shout = 단계가 오를 때의 외침, all = 연달아 돌리는 중이면 남은 횟수 */
export const W = { rot: { unit: 0, relic: 0 }, speed: 0, kick: 0, spin: null, all: 0, hide: new Set(), t: 0, key: '', enter: 0, shake: 0, flash: 0, punch: 0, level: 0, shout: null, rings: [], bits: [], mood: null };
export function resetWheel() { Object.assign(W, { mood: null, spin: null, all: 0, key: '', enter: 0, speed: 0, kick: 0, rings: [], bits: [], flash: 0, shake: 0, punch: 0, level: 0, shout: null }); W.hide.clear(); }
const bit = (x, y, sp, c, up = 0, life = 0.7, g = 260) => { if (W.bits.length > 380) return; const a = Math.random() * TAU, v = sp * (0.35 + Math.random() * 0.65); W.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, c, t: 0, life: life * (0.6 + Math.random() * 0.6), g, s: Math.random() < 0.4 ? 3 : 2 }); };
const around = (n, sp, colors, up, life) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU; bit(CX + Math.cos(a) * R * 0.95, CY + Math.sin(a) * R * 0.95, sp, colors[i % colors.length], up, life); } };

/** 강화 단계의 모습: 테두리 [어두운, 밝은], 둘레에 돋는 수정의 수와 길이 */
const LV = [
  { rim: ['#7c4c24', '#b87c38'], n: 0, len: 0 },
  { rim: ['#24508c', '#5aa8f0'], n: 10, len: 6, c: ['#5aa8f0', '#d0ecff'], name: '1단 강화!' },
  { rim: ['#582c88', '#b878f0'], n: 14, len: 8, c: ['#b878f0', '#f0d8ff'], name: '2단 강화!!' },
  { rim: ['#a05c10', '#ffd860'], n: 18, len: 10, c: ['#ffb030', '#fff8c8'], name: '3단 강화!!!' },
];
/** 3성부터 한 단계씩: 3성 1단, 4성 2단, 5성 3단 */
export const tierOf = (g) => Math.max(0, g - 1);
const FIRST = 0.55, GAP = 0.62;                                                     // 첫 강화까지의 시간, 강화 사이의 간격

/** 규칙이 이미 정한 결과로 돌린다. at = 위쪽 화살표가 멈출 자리, tier = 도는 동안 오를 강화 단계 */
function launch(s, key, at, laps, dur, tier) {
  const fast = W.all ? 0.5 : 1, wind = W.all ? 0.24 : 0.5, from = wrap1(W.rot[key]);
  W.mood = null; W.level = 0; W.shout = null; W.spin = { ...s, key, tier, fast, wind, t: -wind, dur: (dur + tier * GAP) * fast, from, to: Math.ceil(from) + laps + tier * 2 - at, tick: -1, last: 0, show: W.all ? 0.45 : 0.9, fly: s.items.length ? 0.45 : 0 };
  for (const it of s.items) W.hide.add(it.uid);
}
export function startSpin(res) { launch({ items: res.items, picks: res.picks, top: res.g, color: GRADE_COLORS[res.g] }, 'unit', res.at, 5, 1.9, tierOf(res.g)); }
/** 돌림판이 고장 났다: 불꽃이 튀고 멈춰 선다 */
export function jam(sound) { W.shake = save.shake ? 1 : 0; W.flash = 0.8; W.mood = { top: 2, until: W.t + 2 }; around(70, 170, ['#fff4c0', '#78c0f0', '#f0c050', '#f07040'], 60, 0.9); for (let i = 0; i < 2; i++) W.rings.push({ t: -0.1 * i, life: 0.6, c: i ? '#f07040' : '#fff4c0' }); sound.play('boom'); sound.play('up2'); }
export function startPrize(run, res) { const T = RELICS[run.won]; launch({ items: [], picks: [res.i], top: 2, color: T.color, prize: { T, icon: T.icon ?? run.won } }, 'relic', res.at, 6, 2.6, 0); }

export function updateWheel(dt, sound) {
  W.t += dt; W.enter = Math.min(1, W.enter + dt * 3); W.shake = Math.max(0, W.shake - dt * 2.6); W.flash = Math.max(0, W.flash - dt * 2.8); W.punch = Math.max(0, W.punch - dt * 4.5); W.kick = Math.max(0, W.kick - dt * 9);
  for (const b of W.bits) { b.t += dt; b.vy += b.g * dt; b.vx *= 1 - dt; b.x += b.vx * dt; b.y += b.vy * dt; } W.bits = W.bits.filter((b) => b.t < b.life);
  for (const r of W.rings) r.t += dt; W.rings = W.rings.filter((r) => r.t < r.life);
  const s = W.spin; if (!s) { W.speed = 0; return; }
  s.t += dt; if (s.t < 0) return;                                                   // 고양이가 버튼을 누를 때까지 판은 돌지 않는다
  if (!s.slap) { s.slap = true; sound.play('hit'); for (let i = 0; i < 8; i++) bit(CAT - BTN, BASE - 22, 50, i % 2 ? '#fff4d0' : '#f07060', 20, 0.35); }
  // 딴! 딴! 딴! 한 단계씩 강화된다
  if (W.level < s.tier && s.t >= (FIRST + W.level * GAP) * s.fast) {
    const L = LV[++W.level]; W.punch = 1; W.flash = 0.35 + W.level * 0.15; W.shake = save.shake ? 0.35 + W.level * 0.25 : 0; W.shout = { level: W.level, t: W.t }; sound.play(`up${W.level}`);
    for (let i = 0; i < W.level; i++) W.rings.push({ t: -0.09 * i, life: 0.45, c: L.c[i % 2] }); around(26 + W.level * 20, 90 + W.level * 40, [...L.c, '#ffffff'], 50, 0.8);
  }
  if (W.level && Math.random() < dt * W.level * 26) around(1, 30, LV[W.level].c, 60, 0.7);
  const u = Math.min(1, s.t / s.dur), old = W.rot[s.key]; W.rot[s.key] = s.from + (s.to - s.from) * (1 - (1 - u) ** 3) - 0.03 * Math.sin(Math.min(1, u * 9) * Math.PI); W.speed = Math.max(0, (W.rot[s.key] - old) / Math.max(dt, 1e-3));
  const k = Math.floor(W.rot[s.key] * 12); if (k !== s.tick && u < 1) { s.tick = k; W.kick = 1; if (W.t - s.last > 0.05) { s.last = W.t; sound.play('arrow'); } bit(CX, CY - R - 2, 60, '#fff0b0', 30, 0.3); }
  if (u >= 1 && !s.rang) {                                                          // 멈추는 순간. 등급이 높을수록 크게 터진다
    s.rang = true; W.speed = 0; W.mood = { top: s.top, until: W.t + (W.all ? 0.5 : 1.9) }; W.flash = 0.5 + s.top * 0.15; W.shake = save.shake ? 0.3 + s.top * 0.25 : 0; sound.play(s.top > 1 ? 'boom' : 'hit'); sound.play('win'); if (s.top > 2) { sound.play('heal'); sound.play('meow'); }
    for (let i = 0; i < 1 + s.top; i++) W.rings.push({ t: -0.12 * i, life: 0.6, c: i % 2 ? '#fff0b0' : s.color }); around((W.all ? 0.5 : 1) * (24 + s.top * 34), 150, ['#fff4d0', s.color, '#f0c050', s.color], 80, 1);
  }
  const f = s.t - s.dur - s.show; if (s.fly && f > 0 && !s.gone) { s.gone = true; sound.play('leap'); }
  if (f > s.fly) { for (const it of s.items) { W.hide.delete(it.uid); const p = s.spot?.(it); if (p) for (let i = 0; i < 12; i++) bit(p[0], p[1], 46, ['#c8b48c', '#e8dcb8', '#90a858'][i % 3], 22, 0.45, 120); } if (s.items.length) sound.play('hit'); W.spin = null; W.level = 0; }
}

// ---- 그리기 ---------------------------------------------------------------------------------------------------------
const out3 = (u) => 1 - (1 - u) ** 3, back = (u) => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2, circle = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
/** 둘레의 a 자리(0..1)에서 d0부터 d1까지: 안쪽이 넓은 뿔(+)이나 안쪽을 향한 화살표(-) */
function thorn(cx, cy, a, d0, d1, half, c, inward) { const s = Math.sin(a * TAU), k = Math.cos(a * TAU); for (let d = d0; d <= d1; d++) { const u = (d - d0) / (d1 - d0), h = half * (inward ? u : 1 - u); for (let w = -h; w <= h; w++) rect(cx + s * d + k * w - 1, cy - k * d + s * w - 1, 2, 2, c); } }
function spike(cx, cy, a, c, alpha = 1) { ctx.globalAlpha = alpha; thorn(cx, cy, a, R - 7, R + 15, 8, '#14101c', true); thorn(cx, cy, a, R - 4, R + 13, 6, c, true); ctx.globalAlpha = 1; }
const angle = () => wrap1(Math.atan2(ptr.x - CX, CY - ptr.y) / TAU), reach = () => Math.hypot(ptr.x - CX, ptr.y - CY);
const sliceAt = (v) => { const q = reach(); return W.enter < 0.9 || q > R || q < HUB ? -1 : sliceOf(v.odds, angle() - W.rot[v.key]); };

/** v = { key, cards, odds, glow?, pin? } */
function stage(v, hue, off) {
  const s = W.spin, won = !!s?.rang, L = LV[W.level], fast = Math.min(1, W.speed / 2.2), jolt = () => (W.shake ? Math.round((Math.random() - 0.5) * 7 * W.shake) : 0), cx = CX + jolt(), cy = CY + jolt() + Math.round((back(W.enter) - 1) * 210), shine = won ? s.color : W.level ? L.c[0] : hue;
  rect(0, 0, SIDE, 360, '#171224'); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, SIDE - 3, 360); ctx.clip();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + W.t * (won ? 0.9 : 0.16 + fast * 1.2), b = a + 0.24; ctx.globalAlpha = won ? 0.2 + s.top * 0.05 : 0.1 + fast * 0.06 + W.level * 0.08; ctx.fillStyle = shine; ctx.beginPath(); ctx.moveTo(CX, CY); ctx.lineTo(CX + Math.cos(a) * 300, CY + Math.sin(a) * 300); ctx.lineTo(CX + Math.cos(b) * 300, CY + Math.sin(b) * 300); ctx.fill(); } ctx.globalAlpha = 1;
  for (const r of W.rings) if (r.t > 0) { const u = r.t / r.life, q = R + u * 70; ctx.globalAlpha = 1 - u; for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU; rect(CX + Math.cos(a) * q - 1, CY + Math.sin(a) * q - 1, 4, 4, r.c); } } ctx.globalAlpha = 1;
  ctx.save(); if (W.punch) { const z = 1 + Math.sin(W.punch * Math.PI) * 0.09; ctx.translate(cx, cy); ctx.scale(z, z); ctx.translate(-cx, -cy); }
  if (L.n) for (let i = 0; i < L.n; i++) { const a = i / L.n + W.t * 0.05, len = L.len + (Math.floor(W.t * 8 + i * 3) % 3) * 2; thorn(cx, cy, a, R + 7, R + 11 + len, 5, '#14101c'); thorn(cx, cy, a, R + 7, R + 8 + len, 3, L.c[i % 2]); }
  circle(cx, cy + 2, R + 11, '#14101c'); circle(cx, cy, R + 9, L.rim[0]); circle(cx, cy - 1, R + 8, L.rim[1]);
  paint(v.cards, v.odds, W.rot[v.key], won ? (Math.floor(s.t * 9) % 2 ? s.picks : -1) : v.glow, cx, cy);
  if (W.level && !won) { ctx.globalAlpha = 0.1 + W.level * 0.05 + W.punch * 0.35; circle(cx, cy, R, L.c[1]); ctx.globalAlpha = 1; }
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, on = won ? Math.floor(W.t * 10) % 2 === i % 2 : (i + Math.floor(W.t * (s ? 6 + fast * 26 : 3))) % 4 === 0, x = Math.round(cx + Math.sin(a) * (R + 4)), y = Math.round(cy - Math.cos(a) * (R + 4)); rect(x - 2, y - 2, 5, 5, '#2c1810'); rect(x - 1, y - 1, 3, 3, on ? '#fff4c0' : W.level ? L.c[0] : '#c88c40'); }
  if (fast > 0.12) for (let i = 0; i < 3; i++) for (let q = 0; q < 22; q++) { const a = (W.rot[v.key] + i / 3) * TAU - q * 0.05, d = 34 + i * 13; ctx.globalAlpha = fast * 0.5 * (1 - q / 22); rect(cx + Math.sin(a) * d, cy - Math.cos(a) * d, 2, 2, W.level ? L.c[1] : '#fff8e0'); } ctx.globalAlpha = 1;
  if (v.pin !== undefined && v.pin !== null) spike(cx, cy, v.pin, won ? '#fff4c0' : PINK);
  const px0 = cx + Math.round(W.kick * 3), py = cy - R - 14; for (let i = 0; i < 13; i++) rect(px0 - 9 + Math.floor(i * 0.7), py + i, 19 - Math.floor(i * 0.7) * 2, 1, '#14101c'); for (let i = 0; i < 10; i++) rect(px0 - 7 + Math.floor(i * 0.7), py + 1 + i, 15 - Math.floor(i * 0.7) * 2, 1, won ? '#fff4c0' : i < 3 ? '#fce48c' : '#f0b040');
  circle(cx, cy, HUB - 3, won ? '#f0c050' : L.rim[1]); circle(cx, cy, HUB - 6, L.rim[0]); circle(cx, cy, 6, won ? '#fff4c0' : W.level ? L.c[1] : '#f0c050');
  ctx.restore();
  rect(0, BASE, SIDE, 60, C.ink); rect(0, BASE + 1, SIDE, 3, '#8c6038'); rect(0, BASE + 4, SIDE, 40, '#5c3c24'); for (let x = 20; x < SIDE; x += 46) rect(x, BASE + 4, 1, 30, C.ink); cat(off); ctx.restore();
  rect(SIDE - 4, 0, 4, 360, C.ink); rect(SIDE - 3, 0, 2, 360, '#a07848');
}
/** 고양이가 앉은 바닥, 고양이 머리의 자리, 거기서 왼쪽으로 버튼까지 */
const BASE = 344, CAT = 108, BTN = 42, onBtn = () => (ui.touch ? Math.abs(ptr.x - CAT + 14) < 58 && ptr.y > BASE - 40 : Math.abs(ptr.x - CAT + BTN) < 25 && ptr.y > BASE - 32 && ptr.y < BASE + 6);      // 손가락으로는 고양이를 눌러도 된다
function pushButton(x, y, down, off, over) {
  const cap = off ? ['#6c6280', '#544a68'] : over ? ['#ff8068', '#d84848'] : ['#f06050', '#b83038'], top = y - 23 + down;
  rect(x - 15, top + 1, 30, 9, C.ink); rect(x - 13, top - 1, 26, 3, C.ink); rect(x - 13, top + 3, 26, 7, cap[1]); rect(x - 13, top + 1, 26, 4, cap[0]); if (!off) rect(x - 10, top + 2, 8, 1, '#ffc8b0');
  rect(x - 23, y - 16, 46, 16, C.ink); rect(x - 21, y - 14, 42, 13, '#7c4c24'); rect(x - 21, y - 14, 42, 2, '#b87c38'); text('돌리기', x + 1, y - 13, { size: 11, align: 'center', color: off ? '#b09880' : '#fff4d0' });
}
/** 마스코트 고양이: 식빵 자세로 앉아 있다가 앞발만 내밀어 버튼을 누른다. 도는 동안과 결과가 나온 뒤에는 눈만 움직인다 */
function cat(off) {
  const s = W.spin, x = CAT, y = BASE, t = W.t, REST = [2, 13], UP = [-12, 1], ON = [-12, 5], mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  let paw = null, down = 0, eyes = t % 4.3 < 0.14 ? 'shut' : 'open', look = ptr.x < 0 ? [0, 0] : [Math.max(-1, Math.min(1, (ptr.x - x) / 60)), (ptr.y - y + 30) / 60];
  if (s) {
    const w = 1 + s.t / s.wind, a = W.rot[s.key] * TAU; look = s.t < 0.35 ? [-1, 1] : [Math.sin(a), -1];
    if (w < 0.65) paw = mix(REST, UP, out3(Math.max(0, w) / 0.65)); else if (w < 1) { const u = (w - 0.65) / 0.35; paw = mix(UP, ON, u * u); down = Math.max(0, Math.round(paw[1]) - 3) * 2; }
    else if (s.t < 0.2) { paw = ON; down = 4; } else if (s.t < 0.55) paw = mix(ON, REST, (s.t - 0.2) / 0.35);
  }
  const m = W.mood && t < W.mood.until ? W.mood : null; if (m) eyes = m.top >= 2 ? 'joy' : 'sleepy';
  pushButton(x - BTN, y, down, off && !s, !off && !s && onBtn()); drawCat(ctx, x, y, { paw, eyes, look, t });
}
/** 버튼을 눌렀는가. 판 한가운데를 눌러도 같다 */
const pressed = (off) => { const over = !off && W.enter > 0.9 && (onBtn() || reach() < HUB); if (over) ui.point(); return over && ptr.click; };
const pinOf = (run) => (has(run, 'double') ? run.pin : null), pct = (v) => `${(v * 100).toFixed(v * 100 % 1 > 0.05 ? 1 : 0)}%`;

/** 불꽃, 번쩍임, 당첨 결과: 대기장소보다 위에 그린다 */
export function drawWheelTop(spots) {
  for (const b of W.bits) { ctx.globalAlpha = Math.min(1, (b.life - b.t) * 4); rect(b.x, b.y, b.s, b.s, b.c); } ctx.globalAlpha = 1;
  if (W.flash) { ctx.globalAlpha = Math.min(0.6, W.flash * 0.45); rect(0, 0, SIDE, 360, W.level ? LV[W.level].c[1] : '#fff8e0'); ctx.globalAlpha = 1; }
  const s = W.spin; if (s && !s.rang && W.shout) { const q = W.t - W.shout.t, L = LV[W.shout.level], pop = q < 0.09 ? 6 : 0; plate(LIST + 6 - pop, 40, L.c[0]); text(L.name, CX, LIST + 16 - pop, { align: 'center', scale: 2, size: 14, color: q < 0.12 ? '#ffffff' : L.c[1] }); for (let i = 0; i < 3; i++) rect(CX - 20 + i * 15, LIST + 52, 10, 6, i < W.shout.level ? L.c[0] : '#3c3450'); }
  if (!s?.rang) return; s.spot = spots;
  const show = Math.min(1, (s.t - s.dur) / 0.22), f = Math.max(0, Math.min(1, (s.t - s.dur - s.show) / (s.fly || 1))), n = s.items.length;
  if (f < 0.25) {
    const lines = s.prize ? [[s.prize.T.name, C.gold]] : s.items.map((it) => [`${starsOf(it.g)} ${UNITS[it.id].name}`, GRADE_COLORS[it.g]]); ctx.globalAlpha = show; plate(LIST, 12 + lines.length * 17, s.color); ctx.globalAlpha = 1;
    lines.forEach(([l, c], i) => text(l, CX, LIST + 8 + i * 17, { align: 'center', size: 14, color: c, bold: true }));
  }
  if (s.prize) { rect(CX - 32, CY - 32, 64, 64, '#14101c'); rect(CX - 30, CY - 30, 60, 60, ui.tone(s.color, -0.35)); ui.icon(s.prize.icon, CX - 28, CY - 28, 4); return; }
  s.items.forEach((it, i) => { const x0 = CX + (i - (n - 1) / 2) * 54, y0 = CY + 40, [tx, ty] = spots(it), z = f > 0.66 ? 1 : f > 0.33 ? 1.5 : show < 0.5 ? 1 : 2; portrait(ctx, it.id, it.g, Math.round(x0 + (tx - x0) * f), Math.round(y0 + (ty - y0) * f - Math.sin(f * Math.PI) * 60 - Math.sin(show * Math.PI) * 12), z); });
}
const plate = (y, h, c) => { rect(10, y, SIDE - 23, h, '#14101c'); rect(10, y, SIDE - 23, 2, c); rect(10, y + h - 2, SIDE - 23, 2, c); };

/**
 * 돌림판 자리 전체. pick = '두 배의 축복' 화살표를 꽂는 중이면 'double', 돌림판이 고장 났으면 저절로 'broken'
 * @returns {{ spin?: true, all?: true, prize?: true, take?: true, pin?: number, slot?: number } | null}
 */
export function drawSide(run, { busy = false, pick = null } = {}) {
  if (run.broken && !W.spin) pick = 'broken'; const s = W.spin, key = s ? s.key : !pick && run.phase === 'relic' ? 'relic' : 'unit'; if (W.key !== key) { W.key = key; W.enter = 0; }
  if (key === 'relic') return drawPrize(run, s, busy);
  const v = { key, cards: run.wheel, odds: oddsOf(run.wheel), pin: pick ? null : pinOf(run) }, off = busy || !!pick || !canSpin(run); let out = null; if (!s && !busy && pick !== 'double') v.glow = sliceAt(v);
  if (pick === 'broken') { W.rot.unit += Math.sin(W.t * 40) * 0.0006; if (Math.random() < 0.25) around(1, 90, ['#fff4c0', '#78c0f0', '#f07040'], 40, 0.5); }
  stage(v, pick === 'broken' ? '#f07040' : pick ? '#d0a040' : '#5c78d0', off); if (s) return null;
  if (pick) {
    text(pick === 'broken' ? '고장! 원하는 칸을 누르세요' : '화살표 꽂을 곳을 누르세요', CX, 6, { align: 'center', size: 11, color: pick === 'broken' && W.t % 0.6 < 0.3 ? '#ffffff' : C.gold });
    if (pick === 'broken') {
      const full = room(run) < yieldOf(run), on = v.glow >= 0 && !busy; plate(LIST, 46, '#f07040'); text(on ? `${UNITS[run.wheel[v.glow].id].name}에 멈추기` : '돌림판이 고장 났습니다', CX, LIST + 8, { align: 'center', color: C.gold }); text(full ? '대기장소 자리를 비우세요' : '원하는 직업에 멈출 수 있습니다', CX, LIST + 26, { align: 'center', size: 11, color: full ? C.bad : C.text });
      if (!on || full) return null; ui.point(); return ptr.click ? { slot: v.glow } : null;
    }
    const q = reach(); if (W.enter < 0.9 || q < 24 || q > 108 || ptr.x > SIDE) return null; ui.point(); spike(CX, CY, angle(), PINK, 0.9); return ptr.click ? { slot: angle() } : null;
  }
  const price = spinPrice(run), poor = run.gold < price; ui.icon('gold', CX - 48, 4); text(price ? `한 번에 ${price}원` : '이번엔 무료!', CX + 9, 6, { align: 'center', color: poor ? C.bad : C.gold });
  [4, 3, 2, 1, 0].forEach((g, i) => { const y = LIST + i * 12; text(starsOf(g), 18, y, { size: 11, color: GRADE_COLORS[g] }); text(GRADES[g], 92, y, { size: 11, color: C.dim }); text(pct(GRADE_ODDS[g]), SIDE - 22, y, { size: 11, align: 'right', color: C.text }); });
  if (pressed(off)) out = { spin: true };
  if (v.glow >= 0) { const c = run.wheel[v.glow], U = UNITS[c.id]; ui.tip(U.name, `${U.desc}\n확률 ${pct(v.odds[v.glow])}`, ptr.x, ptr.y - 6, C.gold, plain(run, c.id)); }
  if (v.pin !== null && !busy) { const q = reach(); if (q > R + 1 && q < R + 18) { ui.point(); spike(CX, CY, angle(), PINK, 0.45); ui.tip('두 배의 축복', '누른 곳으로 분홍 화살표를 옮긴다', ptr.x, ptr.y - 6, PINK); if (ptr.click) out = { pin: angle() }; } }
  if (!poor && room(run) < yieldOf(run)) { panel(10, 270, SIDE - 23, 32, { alpha: 1 }); text('대기장소가 가득 찼습니다', CX, 274, { align: 'center', size: 11, color: C.bad }); text('배치하거나 합치세요', CX, 287, { align: 'center', size: 11 }); }
  else if (poor && !run.practice) text(`금화 ${price - run.gold}원이 모자랍니다`, CX, 280, { align: 'center', size: 11, color: C.bad });
  else if (run.gold >= price * 2 + 1 && (ui.touch ? button('5번 돌리기', CX - 62, 268, 124, 32, { off }) : button('5번 돌리기', CX - 44, 274, 88, 22, { off }))) out = { all: true };
  return out;
}
/** 유물 돌림판: 아직 없는 유물이 모두 들어 있다 */
function drawPrize(run, s, busy) {
  const T = RELICS, l = relicsLeft(run), key = 'relic', won = s ? null : run.won, at = won ? l.indexOf(won) : -1; let out = null;
  if (at >= 0 && Math.floor(wrap1(-W.rot[key]) * l.length) !== at) W.rot[key] = 1 - (at + 0.5) / l.length;                       // 이어하기: 나온 칸에 맞춘다
  const v = { key, cards: l.map((id) => ({ t: 'prize', id, color: ui.tone(T[id].color, -0.35), icon: T[id].icon ?? id })), odds: l.map(() => 1 / l.length) }, hover = !s && !won && !busy ? sliceAt(v) : -1; v.glow = at >= 0 ? at : hover;
  stage(v, '#c07040', !!won || busy); if (s) return null;
  text(`${run.row < 0 ? '새로운 도전!' : '보스 격파!'} 유물 돌림판 ${run.relics.length + 1}/${RULES.relics}`, CX, 5, { align: 'center', size: 11, color: C.gold });
  const show = won ?? (hover >= 0 ? l[hover] : null);
  if (show) { plate(LIST, 62, C.gold); text(T[show].name, CX, LIST + 7, { align: 'center', color: C.gold }); T[show].desc.split('\n').forEach((d, i) => text(d, CX, LIST + 22 + i * 12, { align: 'center', size: 11 })); }
  else { text('버튼을 누르면', CX, LIST + 14, { align: 'center', size: 11, color: C.dim }); text('유물 하나를 얻습니다', CX, LIST + 28, { align: 'center', size: 11, color: C.dim }); }
  if (won) { if (button(won === 'double' ? '화살표 꽂기' : '유물 받기', CX - 56, ui.touch ? 270 : 274, 112, ui.touch ? 32 : 26, { fill: '#8c4a2c', off: busy })) out = { take: true }; } else if (pressed(busy)) out = { prize: true };
  return out;
}