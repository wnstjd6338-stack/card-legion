// 다트판: 그리기, 겨누기, 날아가 꽂히는 연출. 어디에 꽂힐지는 rules.js가 정하고, 여기서는 보여주기만 한다.
import { GRADE_COLORS, TRAPS, UNITS, RULES } from './data.js';
import { aimAt, cellAt, throwDart } from './rules.js';
import { portrait } from './art.js';
import * as ui from './ui.js';

const { C, rect, ctx, ptr, tone, text } = ui;
export const CX = 142, CY = 210, R = 132, P = R - 10;                                // 판의 가운데, 전체 반지름, 다트가 꽂히는 곳의 반지름
const TAU = Math.PI * 2, N = R * 2 + 1, disc = document.createElement('canvas'); disc.width = disc.height = N; const dx = disc.getContext('2d'), img = dx.createImageData(N, N), px = new Uint32Array(img.data.buffer);
const abgr = (hex) => { const n = parseInt(hex.slice(1), 16); return ((255 << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | (n >> 16)) >>> 0; };
/** view = 보고 있는 판, fly = 날아가는 다트, flash = 방금 꽂힌 칸 { cell, t }, hold = 마지막 다트를 보여주는 남은 시간, turn = 다음 판으로 넘어가기까지 */
export const D = { view: 'unit', fly: null, flash: null, hold: 0, turn: 0, press: false };
export const reset = () => Object.assign(D, { view: 'unit', fly: null, flash: null, hold: 0, turn: 0, press: false });

let key = '';
/** 판의 바탕. 같은 판이면 다시 칠하지 않는다. 바깥 테두리의 색은 칸의 등급이다 */
function paint(cells) {
  const k = cells.map((c) => c.id + c.g).join(); if (k === key) return; key = k; const n = cells.length, col = (c) => (c.t === 'unit' ? UNITS : TRAPS)[c.id].color;
  const T = cells.map((c, i) => { const b = tone(col(c), i % 2 ? -0.22 : 0.12), z = i % 2 ? '#b83c34' : '#3c8c4c'; return { body: abgr(b), deep: abgr(tone(b, -0.18)), ring: abgr(z), rim: abgr(GRADE_COLORS[c.g]), lip: abgr(tone(GRADE_COLORS[c.g], -0.4)) }; }), INK = abgr(C.ink), WIRE = abgr('#c8ccd4'), RED = abgr('#b83c34'), GREEN = abgr('#3c8c4c');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = x - R, b = y - R, q = Math.hypot(a, b), at = ((Math.atan2(a, -b) / TAU + 1 + 0.5 / n) % 1) * n, i = Math.floor(at), side = (Math.min(at - i, i + 1 - at) / n) * TAU * q, c = T[i], wire = [P, P - 9, 62, 54, 15, 7].some((r) => Math.abs(q - r) < 0.6); let v;
    if (q > R) v = 0; else if (q > R - 1.5) v = INK; else if (q > P + 2) v = side < 1 ? INK : q > R - 4 ? c.lip : c.rim; else if (q > P + 0.6) v = INK; else if (wire) v = WIRE; else if (q < 7) v = RED; else if (q < 15) v = GREEN; else if (side < 0.7) v = WIRE; else if (q > P - 9 || (q > 54 && q < 62)) v = c.ring; else v = q < 54 ? c.deep : c.body;
    px[y * N + x] = v;
  } dx.putImageData(img, 0, 0);
}
/** 칸 가운데의 화면 자리. k = 가운데에서 떨어진 정도(0..1) */
const mid = (i, n, k) => { const a = (i / n) * TAU; return [CX + Math.sin(a) * P * k, CY - Math.cos(a) * P * k]; };
const wedge = (i, n) => { const a = ((i - 0.5) / n) * TAU - Math.PI / 2; ctx.beginPath(); ctx.moveTo(CX, CY); ctx.arc(CX, CY, P, a, a + TAU / n); ctx.closePath(); };
/** 별 대신 쓰는 등급 점 */
export function pips(g, x, y) { for (let i = 0; i <= g; i++) { const a = Math.round(x - (g + 1) * 3 + i * 6); rect(a, y, 5, 4, C.ink); rect(a + 1, y + 1, 3, 2, GRADE_COLORS[g]); } }
/** 판 하나. glow = 밝힐 칸 { 번호: 색 }, darts = 꽂힌 다트 */
export function drawBoard(cells, t, glow = {}, darts = []) {
  ctx.globalAlpha = 0.4; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(CX + 3, CY + 6, R + 1, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; paint(cells); ctx.drawImage(disc, CX - R, CY - R); const n = cells.length;
  for (const [i, col] of Object.entries(glow)) { wedge(Number(i), n); ctx.fillStyle = col; ctx.globalAlpha = 0.22 + 0.1 * Math.sin(t * 6); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); }
  cells.forEach((c, i) => {
    const [x, y] = mid(i, n, 0.72).map(Math.round); if (c.t === 'unit') portrait(ctx, c.job ?? c.id, c.g, x - 1, y + 15, 1, { size: 0.75 }); else { rect(x - 16, y - 19, 32, 32, C.ink); rect(x - 15, y - 18, 30, 30, tone(TRAPS[c.id].color, -0.3)); ui.icon(c.id, x - 14, y - 17, 2); }
    pips(c.g, x, y + 17); if (c.up) { const s = `+${c.up}`, w = ui.wide(s, 11); rect(x + 15 - w / 2, y - 20, w, 12, C.ink); text(s, x + 15, y - 19, { size: 11, align: 'center', color: C.good }); }
  });
  for (const d of darts) stick(CX + d.x * P, CY + d.y * P);
}
/** 꽂힌 다트. 끝이 (x, y)다 */
function stick(x, y, s = 1) {
  const l = (a, b, w, c) => { const n = Math.ceil((b - a) * s); for (let i = 0; i <= n; i++) { const u = a * s + i; rect(x + u * 0.62 - w / 2, y + u * 0.78 - w / 2, w, w, c); } };
  l(1, 20, 4 * s, C.ink); l(0, 6, 1, '#e8eef4'); l(6, 13, 2 * s, '#c89c50'); l(13, 18, 2 * s, '#e8eef4'); l(15, 20, 5 * s, C.ink); l(16, 19, 3.4 * s, '#e04a40');
}
/** 판 위의 자리(반지름 1). 판 밖이면 null */
export function spotOf() { const x = (ptr.x - CX) / P, y = (ptr.y - CY) / P; return Math.hypot(x, y) <= 1.06 ? [x, y] : null; }
/** 마우스나 손가락 아래의 칸 */
export const cellUnder = (run) => { const s = spotOf(); return s ? cellAt(run, D.view, ...s) : -1; };

/** 겨누고 던진다. 마우스는 누를 때, 손가락은 뗄 때 던진다. 던졌으면 true */
export function aim(run, t) {
  const s = spotOf(), can = run.phase === 'dart' && run.left[D.view] > 0 && !D.fly; if (ptr.click) D.press = !!s && can; if (!s || !can || (ui.touch && !D.press)) return false; ui.point();
  const [x, y] = aimAt(...s), a = CX + x * P, b = CY + y * P, r = RULES.spread * P * (1 + 0.02 * Math.sin(t * 7)); ctx.globalAlpha = 0.18; ctx.fillStyle = '#fff4c0'; ctx.beginPath(); ctx.arc(a, b, r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  for (const [w, c] of [[4, C.ink], [2, C.gold]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -t * 14; ctx.beginPath(); ctx.arc(a, b, r, 0, TAU); ctx.stroke(); } ctx.setLineDash([]); rect(a - 6, b, 13, 1, C.gold); rect(a, b - 6, 1, 13, C.gold);
  if (!(ui.touch ? ptr.up : ptr.click)) return false; D.press = false; const res = throwDart(run, D.view, ...s); if (!res) return false; D.fly = { ...res, u: 0 }; if (ui.touch) ptr.x = ptr.y = -1; return true;
}
/** 다트를 날린다. 꽂힌 순간 나온 것을 돌려준다 */
export function fly(run, dt) {
  if (D.flash && (D.flash.t += dt) > 0.8) D.flash = null; if (D.hold > 0) D.hold -= dt; if (D.turn > 0 && (D.turn -= dt) <= 0 && run.phase === 'dart') D.view = run.left.unit ? 'unit' : 'trap'; if (!D.fly || (D.fly.u += dt / 0.26) < 1) return null; const f = D.fly; D.fly = null; D.flash = { cell: f.cell, t: 0, board: f.t };
  if (run.phase === 'place') D.hold = 1.3; else if (!run.left[D.view]) D.turn = 0.8; return f.item;
}
export function drawFly() { const f = D.fly; if (!f || f.t !== D.view) return; const u = f.u, k = 1 - (1 - u) ** 2; stick(320 + (CX + f.x * P - 320) * k, 372 + (CY + f.y * P - 372) * k - Math.sin(u * Math.PI) * 30, 2.4 - 1.4 * k); }
