// 도는 다트판: 그리기, 던지기, 날아가 꽂히는 연출. 어디에 꽂힐지는 rules.js가 정하고, 여기서는 보여주기만 한다.
import { GRADE_COLORS, TRAPS, UNITS, RULES } from './data.js';
import { cellAt, chanceOf, ringsOf, throwDart } from './rules.js';
import { portrait } from './art.js';
import * as ui from './ui.js';

const { C, rect, ctx, ptr, tone, text } = ui;
export const CX = 142, CY = 210, R = 132, P = R - 10;                                // 판의 가운데, 전체 반지름, 다트가 꽂히는 곳의 반지름
const SPIN = 0.8, FLIGHT = 0.26, GAP = 0.09;                                                      // 1초에 도는 바퀴 수, 다트가 날아가는 시간, 일괄 투척의 간격(초)
const X2 = '#f0b838', X3 = '#e04a50';                                                  // 두 배 칸과 세 배 칸의 색
const TAU = Math.PI * 2, SLICES = 10, N = R * 2 + 1, disc = document.createElement('canvas'); disc.width = disc.height = N; const dx = disc.getContext('2d'), img = dx.createImageData(N, N), px = new Uint32Array(img.data.buffer);
const abgr = (hex) => { const n = parseInt(hex.slice(1), 16); return ((255 << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | (n >> 16)) >>> 0; };
/** view = 보고 있는 판, fly = 날아가는 다트들 (먼저 꽂힐 것부터), flash = 방금 꽂힌 다트들 { hits, t, board }, hold = 마지막 다트를 보여주는 남은 시간, turn = 다음 판으로 넘어가기까지.
 *  rot = 판이 돌아간 바퀴 수, v = 도는 빠르기(0..1), stop = 다트가 꽂혀 멈춰 있는 남은 시간. 제 빠르기로 돌 때만 던질 수 있다. press = 손가락으로 겨누는 중 */
export const D = {};
export const reset = () => Object.assign(D, { view: 'unit', fly: null, flash: null, hold: 0, turn: 0, press: false, rot: Math.random(), v: 1, stop: 0 });
reset();

// 돌 때마다 다시 칠하므로 점마다 달라지지 않는 값은 미리 구해 둔다. ZONE: 그 점의 부위, ANG: 각도(칸 단위), EDGE: 칸 경계선으로 칠할 폭
const ZONE = new Uint8Array(N * N), ANG = new Float32Array(N * N), EDGE = new Float32Array(N * N), INK = abgr(C.ink), WIRE = abgr('#c8ccd4'), FLAT = [0, INK, WIRE, abgr('#e8eef4'), abgr('#46465e')], NAMES = ['rim', 'lip', 'two', 'deep', 'body', 'three'];
for (let i = 0; i < N * N; i++) {
  const a = (i % N) - R, b = Math.floor(i / N) - R, q = Math.hypot(a, b); ANG[i] = (Math.atan2(a, -b) / TAU + 1) * SLICES + 0.5; EDGE[i] = ((q > P ? 1 : 0.7) * SLICES) / (TAU * Math.max(1, q));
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
/** 판의 바탕. 같은 판이 같은 만큼 돌아 있으면 다시 칠하지 않는다. 바깥 테두리의 색은 칸의 등급이다 */
function paint(cells, turn) {
  const k = cells.map((c) => c.id + c.g).join() + turn + sizes; if (k === key) return; key = k; const off = (1 - (turn % 1)) * SLICES;
  const T = cells.map((c, i) => { const b = tone((c.t === 'unit' ? UNITS : TRAPS)[c.id].color, i % 2 ? -0.22 : 0.12), z = { rim: GRADE_COLORS[c.g], lip: tone(GRADE_COLORS[c.g], -0.4), two: tone(X2, i % 2 ? -0.2 : 0.1), three: tone(X3, i % 2 ? -0.2 : 0.1), deep: tone(b, -0.18), body: b }; return NAMES.map((n) => abgr(z[n])); });
  for (let i = 0; i < N * N; i++) { const z = ZONE[i]; if (z < 5) { px[i] = FLAT[z]; continue; } const at = ANG[i] + off, w = Math.floor(at), e = at - w; px[i] = e < EDGE[i] || 1 - e < EDGE[i] ? (z < 7 ? INK : WIRE) : T[w % SLICES][z - 5]; }
  dx.putImageData(img, 0, 0);
}
/** 칸 가운데의 화면 자리. k = 가운데에서 떨어진 정도(0..1) */
const mid = (i, k, turn) => { const a = (i / SLICES + turn) * TAU; return [CX + Math.sin(a) * P * k, CY - Math.cos(a) * P * k]; };
const wedge = (i, turn) => { const a = ((i - 0.5) / SLICES + turn) * TAU - Math.PI / 2; ctx.beginPath(); ctx.moveTo(CX, CY); ctx.arc(CX, CY, P, a, a + TAU / SLICES); ctx.closePath(); };
/** 별 대신 쓰는 등급 점 */
export function pips(g, x, y) { for (let i = 0; i <= g; i++) { const a = Math.round(x - (g + 1) * 3 + i * 6); rect(a, y, 5, 4, C.ink); rect(a + 1, y + 1, 3, 2, GRADE_COLORS[g]); } }
/** 판 하나. glow = 밝힐 칸 { 번호: 색 }, darts = 꽂힌 다트, turn = 돌아간 바퀴 수, chance = 겨눈 곳의 두 배, 세 배 확률. 그림은 돌아도 늘 똑바로 선다 */
export function drawBoard(run, cells, t, glow = {}, darts = [], turn = 0, chance = null) {
  ctx.globalAlpha = 0.4; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(CX + 3, CY + 6, R + 1, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; divide(ringsOf(run)); paint(cells, turn); ctx.drawImage(disc, CX - R, CY - R);
  for (const [i, col] of Object.entries(glow)) { wedge(Number(i), turn); ctx.fillStyle = col; ctx.globalAlpha = 0.22 + 0.1 * Math.sin(t * 6); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); }
  cells.forEach((c, i) => {
    const [x, y] = mid(i, 0.72, turn).map(Math.round); if (c.t === 'unit') portrait(ctx, c.job ?? c.id, c.g, x - 1, y + 15, 1, { size: 0.75 }); else { rect(x - 16, y - 19, 32, 32, C.ink); rect(x - 15, y - 18, 30, 30, tone(TRAPS[c.id].color, -0.3)); ui.icon(c.id, x - 14, y - 17, 2); }
    pips(c.g, x, y + 17); if (c.up) { const s = `+${c.up}`, w = ui.wide(s, 11); rect(x + 15 - w / 2, y - 20, w, 12, C.ink); text(s, x + 15, y - 19, { size: 11, align: 'center', color: C.good }); }
  });
  const base = chanceOf(run), y = ui.touch ? 61 : 59; [['x2', X2, CX - 68], ['x3', X3, CX + 4]].forEach(([n, col, x]) => { const v = (chance ?? base)[n]; rect(x, y, 64, 15, C.ink); rect(x + 4, y + 4, 7, 7, col); text(`${n}  ${Math.round(v * 100)}%`, x + 15, y + 2, { color: !chance ? tone(col, 0.35) : v > base[n] ? C.good : C.dim }); });
  const c = Math.cos(turn * TAU), s = Math.sin(turn * TAU), at = (d) => [CX + (d.x * c - d.y * s) * P, CY + (d.x * s + d.y * c) * P]; for (const d of darts) stick(...at(d));
  if (D.flash?.board === cells[0].t) for (const d of D.flash.hits) if (d.n > 1) { const [a, b0] = at(d), b = Math.round(b0 - 22 - Math.min(1, D.flash.t * 4) * 6), col = d.n > 2 ? X3 : X2; rect(a - 15, b - 1, 30, 18, C.ink); rect(a - 14, b, 28, 16, col); text(`x${d.n}`, a, b + 2, { align: 'center', size: 14, bold: true, color: '#ffffff' }); }
}
/** 꽂힌 다트. 끝이 (x, y)다 */
function stick(x, y, s = 1) {
  const l = (a, b, w, c) => { const n = Math.ceil((b - a) * s); for (let i = 0; i <= n; i++) { const u = a * s + i; rect(x + u * 0.62 - w / 2, y + u * 0.78 - w / 2, w, w, c); } };
  l(1, 20, 4 * s, C.ink); l(0, 6, 1, '#e8eef4'); l(6, 13, 2 * s, '#c89c50'); l(13, 18, 2 * s, '#e8eef4'); l(15, 20, 5 * s, C.ink); l(16, 19, 3.4 * s, '#e04a40');
}
/** 판 위의 자리(반지름 1). 판 밖이면 null */
export function spotOf() { const x = (ptr.x - CX) / P, y = (ptr.y - CY) / P; return Math.hypot(x, y) <= 1.06 ? [x, y] : null; }
/** 마우스나 손가락 아래의 칸 (멈춘 판에서) */
export const cellUnder = (run) => { const s = spotOf(); return s ? cellAt(run, D.view, ...s) : -1; };

/** 던질 수 있나: 판이 제 빠르기로 돌고, 날아가는 다트가 없을 때 */
export const ready = (run) => run.phase === 'dart' && run.left[D.view] > 0 && !D.fly && D.v === 1;
/** 겨눈 자리. 마우스는 판 위에 있을 때, 손가락은 누르고 있을 때만 */
export function target(run) {
  const s = spotOf(); if (ptr.click) D.press = !!s; if (!s || run.phase !== 'dart' || !run.left[D.view] || (ui.touch && !D.press)) return null;
  const k = Math.min(1, 1 / (Math.hypot(...s) || 1)); return [s[0] * k, s[1] * k];
}
/** 겨눈 동그라미를 그린다. 마우스는 누를 때, 손가락은 뗄 때 한 발을 던진다. 던졌으면 true */
export function aim(run, t, at) {
  ui.point(); const go = ready(run), a = CX + at[0] * P, b = CY + at[1] * P, r = RULES.spread * P; ctx.save(); ctx.beginPath(); ctx.arc(CX, CY, P, 0, TAU); ctx.clip(); ctx.globalAlpha = go ? 0.2 : 0.08; ctx.fillStyle = '#fff4c0'; ctx.beginPath(); ctx.arc(a, b, r, 0, TAU); ctx.fill(); ctx.globalAlpha = go ? 1 : 0.4;
  for (const [w, c] of [[4, C.ink], [2, C.gold]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -t * 14; ctx.beginPath(); ctx.arc(a, b, r, 0, TAU); ctx.stroke(); } ctx.restore(); rect(a - 5, b, 11, 1, C.gold); rect(a, b - 5, 1, 11, C.gold);
  if (!(ui.touch ? ptr.up : ptr.click)) return false; D.press = false; if (!go) return false; toss(run, false, at); return true;
}
/** 보고 있는 판에 다트를 던진다. all = 남은 다트를 겨누지 않고 잇달아 모두, at = 겨눈 자리 */
export function toss(run, all, at = null) { D.flash = null; D.fly = Array.from({ length: all ? run.left[D.view] : 1 }, (_, i) => { const turn = D.rot + SPIN * (FLIGHT + i * GAP); return { ...throwDart(run, D.view, turn, at), turn, u: (-i * GAP) / FLIGHT }; }); }
/** 판을 돌리고 다트를 날린다. 꽂히면 판이 잠깐 멈췄다 다시 돈다. 방금 꽂힌 다트들을 돌려준다 */
export function fly(run, dt) {
  if (D.stop > 0) D.stop -= dt; else { D.v = Math.min(1, D.v + dt * 3); D.rot = (D.rot + SPIN * D.v * dt) % 1; }
  if (D.flash && (D.flash.t += dt) > 0.8) D.flash = null; if (D.hold > 0) D.hold -= dt; if (D.turn > 0 && (D.turn -= dt) <= 0 && run.phase === 'dart') D.view = run.left.unit ? 'unit' : 'trap'; if (!D.fly) return [];
  for (const f of D.fly) f.u += dt / FLIGHT; const hits = D.fly.filter((f) => f.u >= 1), rest = D.fly.filter((f) => f.u < 1); if (!hits.length) return hits; D.fly = rest.length ? rest : null; D.flash = { hits: [...(D.flash?.hits ?? []), ...hits], t: 0, board: D.view };
  if (!D.fly) { Object.assign(D, { rot: hits.at(-1).turn % 1, v: 0, stop: 0.6 }); if (run.phase === 'place') D.hold = D.stop = 1.3; else if (!run.left[D.view]) D.turn = 0.8; } return hits;
}
export function drawFly() { for (const f of D.fly ?? []) if (f.u > 0) { const u = f.u, k = 1 - (1 - u) ** 2; stick(320 + (CX + f.sx * P - 320) * k, 372 + (CY + f.sy * P - 372) * k - Math.sin(u * Math.PI) * 30, 2.4 - 1.4 * k); } }
