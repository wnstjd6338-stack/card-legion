// 도는 다트판: 그리기, 던지기, 날아가 꽂히는 연출. 어디에 꽂힐지는 rules.js가 정하고, 여기서는 보여주기만 한다.
import { GRADE_COLORS, UNITS, SETS } from './data.js';
import { canRedraw, cellAt, chainOf, chanceOf, ringsOf, throwDart } from './rules.js';
import { portrait } from './art.js';
import * as ui from './ui.js';

const { C, rect, ctx, ptr, tone, text } = ui;
export const CX = 142, CY = 210, R = 132, P = R - 10;                                // 판의 가운데, 전체 반지름, 다트가 꽂히는 곳의 반지름
const SPIN = 0.8, FLIGHT = 0.26, GAP = 0.09;                                                      // 1초에 도는 바퀴 수, 다트가 날아가는 시간, 일괄 투척의 간격(초)
const X2 = '#f0b838', X3 = '#e04a50';                                                  // 두 배 칸과 세 배 칸의 색
const TAU = Math.PI * 2, N = R * 2 + 1, disc = document.createElement('canvas'); disc.width = disc.height = N; const dx = disc.getContext('2d'), img = dx.createImageData(N, N), px = new Uint32Array(img.data.buffer);
let slices = 10;                                                                    // 지금 그리는 판의 칸 수. 상점에서 바뀐다
const abgr = (hex) => { const n = parseInt(hex.slice(1), 16); return ((255 << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | (n >> 16)) >>> 0; };
/** fly = 날아가는 다트들 (먼저 꽂힐 것부터), flash = 방금 꽂힌 다트들 { hits, t }, hold = 마지막 다트를 보여주는 남은 시간.
 *  rot = 판이 돌아간 바퀴 수, v = 도는 빠르기(0..1), stop = 다트가 꽂혀 멈춰 있는 남은 시간. 제 빠르기로 돌 때만 던질 수 있다. cut = 상점에서 칸을 고르는 중 { how, at }.
 *  hand = 크게 알리는 중인 족보나 전설 유물 { title, color, lines, t }. 그동안은 던질 수 없다 */
export const D = {};
export const reset = () => Object.assign(D, { fly: null, flash: null, hold: 0, cut: null, hand: null, rot: Math.random(), v: 1, stop: 0 });
reset();

// 돌 때마다 다시 칠하므로 점마다 달라지지 않는 값은 미리 구해 둔다. ZONE: 그 점의 부위, ANG: 각도(바퀴), EDGE: 칸 경계선으로 칠할 폭(바퀴)
const ZONE = new Uint8Array(N * N), ANG = new Float32Array(N * N), EDGE = new Float32Array(N * N), INK = abgr(C.ink), WIRE = abgr('#c8ccd4'), FLAT = [0, INK, WIRE, abgr('#e8eef4'), abgr('#46465e')], NAMES = ['rim', 'lip', 'two', 'deep', 'body', 'three'];
for (let i = 0; i < N * N; i++) {
  const a = (i % N) - R, b = Math.floor(i / N) - R, q = Math.hypot(a, b); ANG[i] = Math.atan2(a, -b) / TAU + 1; EDGE[i] = (q > P ? 1 : 0.7) / (TAU * Math.max(1, q));
}
let sizes = '';
/** 두 배, 세 배 칸은 유물을 얻으면 넓어진다: 넓이가 바뀔 때만 다시 나눈다 */
function divide({ two, from, to }) {
  const k = `${two} ${to}`; if (k === sizes) return; sizes = k; const wires = [P, P * two, P * to, P * from, 15, 7];
  for (let i = 0; i < N * N; i++) {
    const q = Math.hypot((i % N) - R, Math.floor(i / N) - R);
    ZONE[i] = q > R ? 0 : q > R - 1.5 ? 1 : q > P + 2 ? (q > R - 4 ? 6 : 5) : q > P + 0.6 ? 1 : wires.some((r) => Math.abs(q - r) < 0.6) ? 2 : q < 7 ? 3 : q < 15 ? 4 : q > P * two ? 7 : q < P * from ? 8 : q < P * to ? 10 : 9;
  }
}
let key = '';
/** 판의 바탕. 같은 판이 같은 만큼 돌아 있으면 다시 칠하지 않는다. 바깥 테두리의 색은 칸의 원래 등급이다 */
function paint(cells, turn) {
  const k = cells.map((c) => c.id + (c.base ?? c.g) + (c.set ?? '')).join() + turn + sizes; if (k === key) return; key = k; const off = 1 - (turn % 1), n = cells.length;
  const T = cells.map((c, i) => { const b = tone(UNITS[c.id].color, i % 2 ? -0.22 : 0.12), z = { rim: GRADE_COLORS[c.base ?? c.g], lip: tone(GRADE_COLORS[c.base ?? c.g], -0.4), two: tone(X2, i % 2 ? -0.2 : 0.1), three: tone(X3, i % 2 ? -0.2 : 0.1), deep: c.set ? tone(SETS[c.set].color, -0.62) : tone(b, -0.18), body: b }; return NAMES.map((n) => abgr(z[n])); });
  for (let i = 0; i < N * N; i++) { const z = ZONE[i]; if (z < 5) { px[i] = FLAT[z]; continue; } const at = (ANG[i] + off) * n + 0.5, w = Math.floor(at), e = at - w, line = EDGE[i] * n; px[i] = e < line || 1 - e < line ? (z < 7 ? INK : WIRE) : T[w % n][z - 5]; }
  dx.putImageData(img, 0, 0);
}
/** 칸 가운데의 화면 자리. k = 가운데에서 떨어진 정도(0..1) */
const mid = (i, k, turn) => { const a = (i / slices + turn) * TAU; return [CX + Math.sin(a) * P * k, CY - Math.cos(a) * P * k]; };
const wedge = (i, turn) => { const a = ((i - 0.5) / slices + turn) * TAU - Math.PI / 2; ctx.beginPath(); ctx.moveTo(CX, CY); ctx.arc(CX, CY, P, a, a + TAU / slices); ctx.closePath(); };
/** 세트의 테두리와 그림. 나란히 붙은 같은 세트는 사이의 선이 없어져 한 덩어리가 된다. 혼자 있으면 흐리다 */
function frame(cells, i, turn, r) {
  const c = cells[i], n = cells.length, on = chainOf(cells, c) > 1, a = ((i - 0.5) / n + turn) * TAU - Math.PI / 2, b = a + TAU / n, same = (d) => on && cells[(i + d + n) % n].set === c.set, side = (q, s) => { const x = -Math.sin(q) * s * 3, y = Math.cos(q) * s * 3; ctx.moveTo(CX + x + Math.cos(q) * 16, CY + y + Math.sin(q) * 16); ctx.lineTo(CX + x + Math.cos(q) * r, CY + y + Math.sin(q) * r); };
  ctx.globalAlpha = on ? 1 : 0.5; for (const [w, col] of [[7, C.ink], [4, SETS[c.set].color]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(CX, CY, r, a, b + 0.005); if (!same(-1)) side(a, 1); if (!same(1)) side(b, -1); ctx.stroke(); }
  const [x, y] = mid(i, 0.34, turn); ui.emblem(c.set, Math.round(x) - 9, Math.round(y) - 9); ctx.globalAlpha = 1;
}
/** 별 대신 쓰는 등급 점. 효과로 오른 별은 흰 십자로 구분한다 */
export function pips({ g, base = g }, x, y) { for (let i = 0; i <= g; i++) { const a = Math.round(x - (g + 1) * 3 + i * 6); if (i > base) { rect(a, y - 1, 5, 6, C.ink); rect(a, y + 1, 5, 2, '#ffffff'); rect(a + 1, y - 1, 3, 6, C.ink); rect(a + 2, y - 1, 1, 6, '#ffffff'); rect(a + 1, y + 1, 3, 2, '#ffffff'); } else { rect(a, y, 5, 4, C.ink); rect(a + 1, y + 1, 3, 2, GRADE_COLORS[base]); } } }
/** 판 하나. glow = 밝힐 칸 { 번호: 색 }, darts = 꽂힌 다트, turn = 돌아간 바퀴 수. 그림은 돌아도 늘 똑바로 선다 */
export function drawBoard(run, cells, t, glow = {}, darts = [], turn = 0) {
  slices = cells.length;
  ctx.globalAlpha = 0.4; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(CX + 3, CY + 6, R + 1, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; divide(ringsOf(run)); paint(cells, turn); ctx.drawImage(disc, CX - R, CY - R);
  cells.forEach((c, i) => { if (c.set) frame(cells, i, turn, P * ringsOf(run).two - 3); });
  for (const [i, col] of Object.entries(glow)) { wedge(Number(i), turn); ctx.fillStyle = col; ctx.globalAlpha = 0.22 + 0.1 * Math.sin(t * 6); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); }
  cells.forEach((c, i) => {
    const [x, y] = mid(i, 0.72, turn).map(Math.round); portrait(ctx, c.job ?? c.id, c.g, x - 1, y + 15, 1, { size: 0.75 });
    pips(c, x, y + 17); if (c.up) { const s = `+${c.up}`, w = ui.wide(s, 11); rect(x + 15 - w / 2, y - 20, w, 12, C.ink); text(s, x + 15, y - 19, { size: 11, align: 'center', color: C.good }); }
  });
  const base = chanceOf(run), y = ui.touch ? 61 : 59; [['x2', X2, CX - 68], ['x3', X3, CX + 4]].forEach(([n, col, x]) => { rect(x, y, 64, 15, C.ink); rect(x + 4, y + 4, 7, 7, col); text(`${n}  ${Math.round(base[n] * 100)}%`, x + 15, y + 2, { color: tone(col, 0.35) }); });
  const c = Math.cos(turn * TAU), s = Math.sin(turn * TAU), at = (d) => [CX + (d.x * c - d.y * s) * P, CY + (d.x * s + d.y * c) * P]; for (const d of darts) stick(...at(d));
  for (const d of D.flash?.hits ?? []) for (const { cell } of d.also) {                       // 연쇄: 꽂힌 자리에서 옆 칸으로 번개가 튄다
    const [a, b] = at(d), [e, f] = mid(cell, 0.72, turn); for (const [w, col] of [[6, '#1c3c90'], [3, '#78b8ff'], [1, '#ffffff']]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a, b); for (let k = 1; k < 7; k++) { const j = Math.sin(k * 5.3 + Math.floor(t * 18) * 2.1) * 7; ctx.lineTo(a + ((e - a) * k) / 7 + j, b + ((f - b) * k) / 7 - j); } ctx.lineTo(e, f); ctx.stroke(); }
  }
  for (const d of D.flash?.hits ?? []) if (d.n > 1) { const [a, b0] = at(d), b = Math.round(b0 - 22 - Math.min(1, D.flash.t * 4) * 6), col = d.n > 3 ? '#9444d4' : d.n > 2 ? X3 : X2; rect(a - 15, b - 1, 30, 18, C.ink); rect(a - 14, b, 28, 16, col); text(`x${d.n}`, a, b + 2, { align: 'center', size: 14, bold: true, color: '#ffffff' }); }
}
/** 꽂힌 다트. 끝이 (x, y)다 */
function stick(x, y, s = 1) {
  const l = (a, b, w, c) => { const n = Math.ceil((b - a) * s); for (let i = 0; i <= n; i++) { const u = a * s + i; rect(x + u * 0.62 - w / 2, y + u * 0.78 - w / 2, w, w, c); } };
  l(1, 20, 4 * s, C.ink); l(0, 6, 1, '#e8eef4'); l(6, 13, 2 * s, '#c89c50'); l(13, 18, 2 * s, '#e8eef4'); l(15, 20, 5 * s, C.ink); l(16, 19, 3.4 * s, '#e04a40');
}
/** 판 위의 자리(반지름 1). 판 밖이면 null */
export function spotOf() { const x = (ptr.x - CX) / P, y = (ptr.y - CY) / P; return Math.hypot(x, y) <= 1.06 ? [x, y] : null; }
/** 마우스나 손가락 아래의 칸 (멈춘 판에서) */
export const cellUnder = (run) => { const s = spotOf(); return s ? cellAt(run, ...s) : -1; };

/** 마우스나 손가락에 가장 가까운 꽂힌 다트의 번호 (멈춘 판에서) */
export function dartUnder(run) { const c = Math.cos(D.rot * TAU), s = Math.sin(D.rot * TAU); let best = -1, near = ui.touch ? 34 : 24; run.stuck.forEach((d, i) => { const q = Math.hypot(CX + (d.x * c - d.y * s) * P + 6 - ptr.x, CY + (d.x * s + d.y * c) * P + 8 - ptr.y); if (q < near) { near = q; best = i; } }); return best; }
/** 던질 수 있나: 판이 제 빠르기로 돌고, 날아가는 다트가 없을 때 */
export const ready = (run) => run.phase === 'dart' && run.left > 0 && !D.fly && !D.hand && D.v === 1;
/** 다트를 던진다. all = 남은 다트를 잇달아 모두 */
export function toss(run, all) { D.flash = null; D.fly = []; do { const i = D.fly.length, turn = D.rot + SPIN * (FLIGHT + i * GAP); D.fly.push({ ...throwDart(run, turn), turn, u: (-i * GAP) / FLIGHT }); } while (all && run.left); }
/** 판을 돌리고 다트를 날린다. 꽂히면 판이 잠깐 멈췄다 다시 돈다. 방금 꽂힌 다트들을 돌려준다 */
export function fly(run, dt) {
  if (D.stop > 0) D.stop -= dt; else if (D.fly || !canRedraw(run)) { D.v = Math.min(1, D.v + dt * 3); D.rot = (D.rot + SPIN * D.v * dt) % 1; }
  if (D.flash && (D.flash.t += dt) > 0.8) D.flash = null; if (D.hold > 0) D.hold -= dt; if (!D.fly) return [];
  for (const f of D.fly) f.u += dt / FLIGHT; const hits = D.fly.filter((f) => f.u >= 1), rest = D.fly.filter((f) => f.u < 1); if (!hits.length) return hits; D.fly = rest.length ? rest : null; D.flash = { hits: [...(D.flash?.hits ?? []), ...hits], t: 0 };
  if (!D.fly) { Object.assign(D, { rot: hits.at(-1).turn % 1, v: 0, stop: 0.6 }); if (run.phase === 'place') D.hold = D.stop = 1.3; } return hits;
}
export function drawFly() { for (const f of D.fly ?? []) if (f.u > 0) { const u = f.u, k = 1 - (1 - u) ** 2; stick(320 + (CX + f.sx * P - 320) * k, 372 + (CY + f.sy * P - 372) * k - Math.sin(u * Math.PI) * 30, 2.4 - 1.4 * k); } }
