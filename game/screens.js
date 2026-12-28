// 전투 밖의 화면: 다트 던지기, 배치, 타일 고르기, 상점. 그리고 위쪽의 유물 줄과 딜미터기.
import { ROWS, NODES, RULES, RELICS, UNITS, JOBS, TRAPS, GRADES, GRADE_COLORS, ENEMIES, SETS, SET_IDS, HANDS } from './data.js';
import * as R from './rules.js';
import { D, CX, CY, drawBoard, drawFly, ready, toss, spotOf, cellUnder, dartUnder, pips } from './darts.js';
import { portrait } from './art.js';
import { drawCat } from './cat.js';
import { drawMerchant } from './merchant.js';
import { save, keep } from './store.js';
import * as ui from './ui.js';

const { C, text, button, panel, rect, ctx, tone, ptr } = ui;
const PX = 288, PW = 346;                                                    // 다트판 오른쪽 칸의 왼쪽 끝과 폭
const shade = (a) => { ctx.globalAlpha = a; rect(0, 0, 640, 360, C.ink); ctx.globalAlpha = 1; };
const colorOf = (c) => (c.t === 'trap' ? tone(TRAPS[c.id].color, 0.45) : GRADE_COLORS[c.g]), up = () => (ui.touch ? 60 : 50);       // up = 위쪽 줄 아래, 화면이 시작되는 높이

// ---- 위쪽 줄 --------------------------------------------------------------------------------------------------------
/** 가진 유물. 겹친 수를 옆에 적는다 */
export function drawRelics(run, x, y) {
  for (const [id, n] of Object.entries(run.relics)) {
    const T = RELICS[id], w = 19; ctx.globalAlpha = 0.75; rect(x - 1, y - 1, w + 1, 20, C.ink); ctx.globalAlpha = 1; rect(x, y, 18, 18, T.legend ? '#ff6088' : C.gold); rect(x + 1, y + 1, 16, 16, T.color); ui.icon(id, x + 2, y + 2); if (n > 1) { rect(x + 10, y + 8, 10, 11, C.ink); text(`${n}`, x + 15, y + 8, { size: 11, align: 'center', color: C.gold }); }
    if (ui.inside(x - 1, y - 3, w + 1, 24)) { ui.point(true); ui.tip(`${T.name}${n > 1 ? ` x${n}` : ''}`, `${T.legend ? '전설 유물. ' : ''}${T.desc}${T.max ? ` (최대 ${T.max}개)` : ''}`, x + 60, y + 70); } x += w + 3;
  }
}
/** 지금 속한 10라운드의 순서 */
export function drawRounds(run, x, y) {
  const from = Math.floor(run.row / 10) * 10; rect(x + 8, y + 8, 9 * 17, 2, C.ink);
  for (let i = 0; i < 10; i++) { const type = R.typeAt(from + i), T = NODES[type], a = x + i * 17, here = run.row === from + i, shop = type !== 'fight'; ctx.globalAlpha = run.row > from + i ? 0.4 : 1; if (here) rect(a - 2, y - 2, 20, 20, '#fff0b0'); panel(a, y, 16, 16, { fill: here ? '#8c4a2c' : '#2a2238', edge: T.color, alpha: 1 }); ui.icon(type, a + 1, y + 1); if (shop) rect(a + 12, y - 2, 5, 5, C.gold); ctx.globalAlpha = 1; if (ui.inside(a, y - 2, 17, 20)) ui.tip(`${run.ch * ROWS + from + i + 1}라운드: ${T.name}`, `${T.desc}${shop ? '\n마치면 상점이 열린다' : ''}`, a + 8, y + 62, T.color); }
}

const tipOf = (c, run) => `${R.descOf(c, run)}${c.plus ? `\n${R.whyOf(c)}` : ''}`;

// ---- 함께 쓰는 조각 ----------------------------------------------------------------------------------------------------
/** 타일 설명 칸. was = 지금 그 칸에 있는 타일 (있으면 달라지는 능력치를 보여준다), n = 이어진 세트 칸 수 */
function info(run, c, x, y, w, was, n = c.set ? R.setCount(run.board, c.set) : 0) {
  text(R.titleOf(c), x, y, { color: colorOf(c) }); if (c.plus) text(R.whyOf(c), x + w, y - (ui.wide(R.titleOf(c)) + ui.wide(R.whyOf(c), 11) > w - 6 ? 11 : 0), { size: 11, align: 'right', color: '#ffffff' }); const l = ui.wrap(R.descOf(c, run), w, 11).slice(0, c.set ? 2 : 3); l.forEach((s, i) => text(s, x, y + 16 + i * 12, { size: 11 }));
  if (c.set) { const T = SETS[c.set]; let a = x + text(`${T.name} 세트 ${n}칸`, x, y + 40, { size: 11, color: T.color }) + 8; T.tier.forEach((s, i) => { a += text(`${i ? 4 : 2}칸: ${s}`, a, y + 40, { size: 11, color: n >= (i ? 4 : 2) ? C.good : C.dim }) + 8; }); }
  ui.bars(R.statsOf(run, c), was ? R.statsOf(run, was) : null, x, y + 54, w);
}
function card(run, c, x, y, w, h, on) {
  const over = ui.inside(x, y, w, h), yy = y - (on ? 3 : 0); panel(x, yy, w, h, { fill: on ? '#4a3a68' : over ? '#3c3054' : C.panel2, edge: c.set ? SETS[c.set].color : colorOf(c), alpha: 1, glow: on }); text(c.set ? `${SETS[c.set].name}${w > 100 ? ' 세트' : ''}` : '유닛', x + 7, yy + 6, { size: 11, color: c.set ? SETS[c.set].color : C.blue }); text(GRADES[c.g], x + w - 7, yy + 6, { size: 11, align: 'right', color: colorOf(c) });
  ui.well(x + 6, yy + 20, w - 12, 50, colorOf(c)); if (c.set) { rect(x + 7, yy + 21, w - 14, 48, tone(SETS[c.set].color, -0.72)); ui.emblem(c.set, x + 8, yy + 27, 2); } ui.thumb(c, x + (c.set ? 26 : 6), yy + 20, w - (c.set ? 32 : 12), 49); text(R.nameOf(c), x + w / 2, yy + 75, { align: 'center', color: colorOf(c), size: ui.wide(R.nameOf(c)) > w - 8 ? 11 : 12 }); pips(c, x + w / 2, yy + 90);   if (over) ui.point();
}
/** 고양이. talk = 말풍선 (도움말이 켜진 첫 라운드에만) */
function cat(x, y, t, talk, w = 250) {
  const joy = D.flash && D.flash.t < 0.7; drawCat(ctx, x, y, { look: [Math.max(-1, Math.min(1, (ptr.x - x) / 60)), ptr.y > y ? 1 : 0], eyes: joy ? 'joy' : t % 4 > 3.85 ? 'shut' : 'open', t }); if (!talk) return;
  const l = ui.wrap(talk, w - 16, 11), h = l.length * 13 + 9, a = x + 54, b = y - h - 1; for (let i = 0; i < 8; i++) rect(a - i, b + h - 16 + (i >> 1), 1, 8 - i, '#fff4dc'); ui.panel(a, b, w, h, { fill: '#fff4dc', edge: '#c89c50', alpha: 1 }); l.forEach((s, i) => text(s, a + 8, b + 6 + i * 13, { size: 11, color: '#3a2820', shadow: null }));
}
/** 모은 세트. 다트판의 위쪽 두 귀퉁이에 적는다 */
function sets(run) {
  const top = ui.touch ? 62 : 58; SET_IDS.map((id) => [id, R.setCount(run.board, id)]).filter(([, n]) => n).forEach(([id, n], i) => {
    const T = SETS[id], on = n >= 2, x = i < 3 ? 3 : 238, y = top + (i % 3) * 21; rect(x, y, 47, 20, C.ink); if (on) { rect(x + 1, y + 1, 45, 18, T.color); rect(x + 2, y + 2, 43, 16, '#2a2238'); } ctx.globalAlpha = on ? 1 : 0.6; ui.emblem(id, x + 3, y + 1); ctx.globalAlpha = 1; text(`${Math.min(4, n)}/${n < 2 ? 2 : 4}`, x + 44, y + 5, { size: 11, align: 'right', color: on ? T.color : C.dim });
    if (ui.inside(x - 1, y - 1, 49, 21)) { ui.point(true); ui.tip(`${T.name} 세트: ${n}칸 이어짐`, T.desc, x + 80, y + 20, T.color); }
  });
}
/** 다트판 아래 두 귀퉁이의 족보. odds가 없으면 이번 라운드에 모은 다트를, 있으면 한 라운드에 뜰 확률을 적는다. was = 바뀌기 전의 확률 */
function hands(run, odds, was = odds) {
  const step = R.handSteps(run), pct = (p) => `${p > 0 && p < 0.01 ? 1 : Math.min(99, Math.round(p * 100))}%`;
  [['pair', 3, 308, 66], ['triple', 3, 325, 66], ['straight', 3, 342, 90], ['four', 218, 308, 66], ['house', 209, 325, 75], ['five', 196, 342, 88]].forEach(([id, x, y, w]) => {
    const T = HANDS[id], [a, b] = step[id], p = odds?.[id], on = !odds && a >= b, col = on ? C.ink : odds ? (p > was[id] + 0.004 ? C.good : p < was[id] - 0.004 ? C.bad : C.text) : a === b - 1 ? T.color : C.dim;
    rect(x, y, w, 17, C.ink); rect(x + 1, y + 1, w - 2, 15, on ? T.color : '#2a2238'); if (!on) rect(x + 1, y + 14, Math.round((w - 2) * (odds ? p : a / b)), 2, T.color); const o = { size: 11, color: col, ...(on && { shadow: null }) }; text(T.name, x + 4, y + 3, o); text(odds ? pct(p) : `${a}/${b}`, x + w - 3, y + 3, { ...o, align: 'right' });
    if (ui.inside(x, y - 1, w, 19)) { ui.point(true); ui.tip(`족보: ${T.name}`, `${T.desc}\n지금 판에서 뜰 확률 ${pct(R.handOdds(run.board)[id])}`, x + 100, y - 2, T.color); }
  });
}
/** 켜진 족보. 배치와 전투에서 유물 아래에 적는다 */
export function drawHands(run, x, y) {
  for (const [id, c] of R.handsOf(run)) { const T = HANDS[id], s = `${c ? `${UNITS[c].name} ` : ''}${T.name}`, w = ui.wide(s, 11) + 10; rect(x, y, w, 17, C.ink); rect(x + 1, y + 1, w - 2, 15, T.color); text(s, x + 5, y + 3, { size: 11, color: C.ink, shadow: null }); if (ui.inside(x, y, w, 17)) { ui.point(true); ui.tip(s, T.desc, x + 90, y + 70, T.color); } x += w + 3; }
}
/** 뒤에서 도는 빛줄기 */
const rays = (x, y, color, turn, a) => { ctx.globalAlpha = a; ctx.fillStyle = color; for (let i = 0; i < 12; i++) { const q = turn + (i * Math.PI) / 6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(q) * 420, y + Math.sin(q) * 420); ctx.lineTo(x + Math.cos(q + 0.24) * 420, y + Math.sin(q + 0.24) * 420); ctx.fill(); } ctx.globalAlpha = 1; };
/** 멈추는 시간과 모두 보여주는 시간(초) */
export const FREEZE = 0.45, SHOW = 1.8;
/** 족보와 전설 유물을 크게 알린다: 번쩍이고, 글자가 내리꽂히고, 불꽃이 튄다 */
export function drawHand() {
  const { title, color, lines, t } = D.hand, a = Math.max(0, Math.min(1, t * 14, (SHOW - t) * 5)), h = 62 + lines.length * 15, y = 96, k = 1 + 2.4 * Math.max(0, 1 - t * 7) ** 2; ctx.globalAlpha = 0.5 * a; rect(0, 0, 640, 360, C.ink); rays(320, y + 34, color, t * 0.7, 0.2 * a);
  ctx.globalAlpha = 0.82 * a; rect(0, y, 640, h, C.ink); ctx.globalAlpha = a; rect(0, y, 640, 2, color); rect(0, y + h - 2, 640, 2, color);
  for (let i = 0; i < 48; i++) { const q = i * 2.4, v = 130 + ((i * 53) % 170), s = i % 3 ? 3 : 5, u = Math.max(0, t - 0.12); ctx.globalAlpha = a * Math.max(0, 1 - u / 1.1); rect(320 + Math.cos(q) * v * u * 1.6, y + 30 + Math.sin(q) * v * u + 130 * u * u, s, s, i % 2 ? color : '#fff4c0'); }
  ctx.globalAlpha = a; ctx.save(); ctx.translate(320, y + 28); ctx.scale(k, k); text(title, 0, -21, { align: 'center', scale: 3, size: 14, color }); ctx.restore(); lines.forEach((l, i) => text(l, 320, y + 57 + i * 15, { align: 'center' }));
  if (t < 0.16) { ctx.globalAlpha = 0.75 * (1 - t / 0.16); rect(0, 0, 640, 360, '#ffffff'); } ctx.globalAlpha = 1;
}
/** 보스가 남긴 전설 유물 고르기. 고른 번호, 'skip' 또는 null */
export function drawLegend(run, t) {
  shade(0.72); rays(320, 170, '#ff6088', t * 0.25, 0.1); const l = run.legends, y = ui.touch ? 92 : 86; let out = null; ui.banner('보스가 남긴 전설 유물', 320, y - 24);
  l.forEach((id, i) => {
    const I = RELICS[id], x = 320 - l.length * 82 + 7 + i * 164, over = ui.inside(x, y, 150, 168), yy = y - (over ? 4 : 0) + Math.round(Math.sin(t * 2 + i) * 1.4); panel(x, yy, 150, 168, { fill: over ? '#54305c' : '#34243f', edge: '#ff6088', alpha: 1, glow: over });
    ctx.save(); ctx.beginPath(); ctx.rect(x + 4, yy + 4, 142, 72); ctx.clip(); rays(x + 75, yy + 40, '#fce078', t * 0.5, 0.18); ctx.restore(); rect(x + 50, yy + 15, 50, 50, C.ink); rect(x + 51, yy + 16, 48, 48, '#fce078'); rect(x + 53, yy + 18, 44, 44, I.color); ui.icon(id, x + 54, yy + 19, 3);
    text(I.name, x + 75, yy + 82, { align: 'center', color: '#ff98b0', size: 14, bold: true }); ui.wrap(I.desc, 130, 11).slice(0, 4).forEach((s, k) => text(s, x + 75, yy + 104 + k * 14, { size: 11, align: 'center' })); if (over) { ui.point(); if (ptr.click) out = i; }
  });
  text(`한 도전에 ${RULES.legends}개까지 가질 수 있습니다`, 320, y + 178, { size: 11, align: 'center', color: C.dim }); if (button('받지 않기', 260, y + 194, 120, ui.touch ? 30 : 24)) out = 'skip'; return out;
}
// ---- 다트 ----------------------------------------------------------------------------------------------------------
/** 던졌으면 'throw' */
export function drawDarts(run, t) {
  shade(0.5); const y = up(), l = R.liveBoard(run), hits = D.flash?.hits ?? [], soon = D.fly?.[0].uid ?? Infinity, again = R.canRedraw(run) && !D.fly && !D.hand, aim = again ? dartUnder(run) : -1; let out = null; drawBoard(run, l, t, Object.fromEntries((again ? run.stuck.filter((_, i) => i === aim) : hits.flatMap((d) => [d, ...d.also])).map((d) => [d.cell, '#fff4c0'])), run.stuck.filter((d) => d.uid < soon), D.rot);
  sets(run); hands(run); if (ready(run) && spotOf()) { ui.point(); if (ptr.click) { toss(run); out = 'throw'; } } if (aim >= 0) { ui.point(); if (ptr.click) { R.redraw(run, aim); D.flash = null; out = 'throw'; } } drawFly();
  // 이번 라운드의 부대: 두 줄로 놓고, 많으면 겹친다
  const at = hits.at(-1)?.cell ?? -1, list = run.units.filter((it) => it.uid < soon), per = Math.max(11, Math.ceil(list.length / 2)), step = Math.min(30, 300 / (per - 1)); panel(PX, y, PW, 96, { alpha: 0.92 });
  if (!list.length) text('다트가 꽂힌 칸의 유닛이 여기에 모입니다', PX + PW / 2, y + 42, { size: 11, align: 'center', color: C.dim });
  list.forEach((c, i) => {
    const x = PX + 9 + Math.round((i % per) * step), a = y + 10 + Math.floor(i / per) * 42; ui.well(x, a, 28, 34, c.giant ? '#ff5c70' : colorOf(c)); if (D.hand && D.hand.t < SHOW) { ctx.globalAlpha = 0.5; rect(x + 1, a + 1, 26, 32, C.gold); ctx.globalAlpha = 1; } ui.thumb(c, x + 1, a + 1, 26, 32); if (c.giant) { rect(x + 1, a + 1, 26, 11, '#8c2030'); text('거대', x + 14, a + 1, { size: 11, align: 'center' }); }
    if (ui.inside(x, a, i % per < per - 1 && i < list.length - 1 ? step : 28, 34)) { ui.point(true); ui.tip(R.titleOf(c), tipOf(c, run), x + 14, a - 4, colorOf(c), [R.statsOf(run, c), null]); }
  });
  panel(PX, y + 102, PW, 136, { alpha: 0.92 }); if (at >= 0) info(run, l[at], PX + 12, y + 115, PW - 24, null, R.chainOf(l, l[at])); else foes(run, PX + 12, y + 115);
  // 남은 다트: 던질 때마다 하나씩 사라진다
  const n = run.left, b = y + 244; ctx.globalAlpha = 0.55; rect(PX + 62, b, 180, 30, C.ink); ctx.globalAlpha = 1; for (let i = 0; i < n; i++) ui.icon('dart', Math.round(PX + 66 + i * Math.min(30, 144 / Math.max(1, n - 1))), b + 1, 2);
  if (again) { text('다시 던질 다트를 고르세요', PX + 70, b + 9, { size: 11, color: C.gold }); if (button('이대로 간다', PX + PW - 98, b, 98, 30, { fill: '#34683c' })) { R.stand(run); out = 'throw'; } }
  else if (button('일괄 투척', PX + PW - 98, b, 98, 30, { off: !ready(run), fill: '#a04828' })) { toss(run, true); out = 'throw'; }
  cat(PX + 22, 356, t, again ? '도박사의 손! 다트 하나를 뽑아 다시 던질 수 있어.' : save.guide && '판을 눌러 던져! 같은 직업에 모이면 족보야.', 268); return out;
}
const foeTip = (k, x, y) => ui.tip(ENEMIES[k].name, ENEMIES[k].boss ? '보스' : ENEMIES[k].elite ? '정예' : '일반 몬스터', x, y);
/** 이번 라운드의 적 */
function foes(run, x, y) {
  const E = R.encounter(run), T = NODES[E.type]; text(`${R.roundOf(run)}라운드 ${T.name}: 기다리는 적`, x, y, { color: T.color });
  Object.entries(E.total).sort(([a], [b]) => (ENEMIES[b].boss ? 1 : 0) - (ENEMIES[a].boss ? 1 : 0)).slice(0, 7).forEach(([k, n], i) => { const a = x + i * 46; ui.well(a, y + 18, 42, 46, ENEMIES[k].boss ? C.bad : ENEMIES[k].elite ? '#f0a050' : C.line); ctx.save(); ctx.beginPath(); ctx.rect(a + 1, y + 19, 40, 44); ctx.clip(); portrait(ctx, k, 0, a + 21, y + 62, 1, { size: ENEMIES[k].boss ? 0.6 : 0.8, face: -1 }); ctx.restore(); text(`x${n}`, a + 21, y + 67, { align: 'center', size: 11 }); if (ui.inside(a, y + 18, 42, 60)) foeTip(k, a + 21, y + 14); });
}

// ---- 배치 ----------------------------------------------------------------------------------------------------------
export const drag = { it: null, off: [0, 0] };
/** 유닛과 함정을 끌어 옮긴다. 'start'면 전투 시작 */
export function drawPlace(run, t) {
  const it = drag.it, Z = it?.t === 'trap' ? R.LAND : R.ZONE, near = (o) => Math.abs(ptr.x - o.x) < (ui.touch ? 20 : 16) * (o.giant ? 1.6 : 1) && ptr.y > o.y - (o.t === 'trap' ? 14 : o.giant ? 92 : 46) && ptr.y < o.y + (o.t === 'trap' ? 12 : 6);
  if (it) { ctx.globalAlpha = 0.14; rect(Z.x0 - 8, Z.y0 - 6, Z.x1 - Z.x0 + 16, Z.y1 - Z.y0 + 12, C.good); ctx.globalAlpha = 0.7; ctx.strokeStyle = C.good; ctx.lineWidth = 2; ctx.strokeRect(Z.x0 - 8, Z.y0 - 6, Z.x1 - Z.x0 + 16, Z.y1 - Z.y0 + 12); ctx.globalAlpha = 1; }
  if (it) { R.place(run, it, ptr.x - drag.off[0], ptr.y - drag.off[1]); const r = it.t === 'trap' ? TRAPS[it.id].r : R.statsOf(run, it).range; ctx.globalAlpha = 0.6; ctx.strokeStyle = it.t === 'trap' ? '#e0a860' : C.gold; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(it.x, it.y, r, r / 1.3, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; if (ptr.up || !ptr.held) drag.it = null; }
  else { const o = [...run.units, ...run.traps].sort((a, b) => b.y - a.y).find(near); if (o) { ui.point(true); ui.tip(R.titleOf(o), tipOf(o, run), o.x, o.y - (o.t === 'trap' ? 16 : o.giant ? 96 : 50), colorOf(o), o.t === 'unit' ? [R.statsOf(run, o), null] : null); if (ptr.click) { drag.it = o; drag.off = [ptr.x - o.x, ptr.y - o.y]; } }
    else { const e = R.encounter(run).foes.find((u) => { const b = ENEMIES[u.kind].boss ? 26 : 14; return Math.abs(ptr.x - u.x) < b && ptr.y > u.y - b * 3 && ptr.y < u.y + 4; }); if (e) foeTip(e.kind, e.x, e.y - 50); } }
  for (const o of run.units) pips(o, o.x, o.y + 2);
  panel(0, 312, 640, 48, { alpha: 0.9 }); cat(34, 356, t, save.guide && '유닛을 끌어서 자리를 바꿀 수 있어. 창병은 앞에, 궁수와 마법사는 뒤에! 준비되면 전투 시작이야.', 380); if (!save.guide) { text('유닛을 끌어서 옮길 수 있습니다', 90, 322, { size: 12 }); text('유물로 얻은 함정은 저절로 깔리고, 원하면 옮길 수도 있습니다', 90, 338, { size: 11, color: C.dim }); }
  return button('전투 시작', 500, 319, 128, 34, { fill: '#a04828', off: !!it }) ? 'start' : null;
}

// ---- 타일 고르기 ------------------------------------------------------------------------------------------------------
/** at = 고른 타일, drag = 그 타일을 끌고 있는가 */
export const T = { at: 0, drag: false };
/** 카드를 끌어 판의 칸에 놓는다. 놓은 [타일, 칸], 'reroll', 'skip' 또는 null */
export function drawTiles(run, t) {
  shade(0.6); const l = run.offer, y = up(), w = l.length > 3 ? 84 : 112, spot = (i) => [PX + i * (w + 3.4), y + 18, w, 100]; let out = null; if (ptr.click) l.forEach((_, i) => { if (ui.inside(...spot(i))) { T.at = i; T.drag = true; } });
  const tile = l[T.at], cells = R.liveBoard(run), at = cellUnder(run), glow = {}; cells.forEach((_, i) => { if (R.effectAt(run, tile, i) !== 'swap') glow[i] = C.good; }); if (at >= 0) glow[at] = '#fff4c0'; drawBoard(run, cells, t, glow); sets(run); hands(run, R.handOdds(at >= 0 ? R.laid(run, tile, at) : run.board), R.handOdds(run.board));
  text(run.last.win ? `승리! 금화 +${run.last.gold + run.last.stolen}` : '패배... 목숨을 하나 잃었습니다', PX + 2, y, { color: run.last.win ? C.gold : C.bad }); const what = at >= 0 && R.effectAt(run, tile, at); text(what ? { up: `모든 ${R.infoOf(tile).name}의 능력치 +20%`, rise: `모든 ${R.infoOf(tile).name}${tile.g === run.board[at].g ? ' 승급' : ''}: ${GRADES[R.laid(run, tile, at)[at].g]}!`, swap: `${R.infoOf(cells[at]).name} 칸이 ${R.infoOf(tile).name} 칸으로` }[what] : T.drag ? '칸 위에서 놓으면 바뀝니다' : '같은 등급을 겹치면 한 단계 승급합니다', PX + PW - 2, y, { align: 'right', size: 11, color: !what ? C.dim : what === 'swap' ? '#f0b070' : C.good });
  l.forEach((c, i) => { ctx.globalAlpha = T.drag && i === T.at ? 0.4 : 1; card(run, c, ...spot(i), i === T.at); ctx.globalAlpha = 1; });
  const py = y + 124; panel(PX, py, PW, 118, { alpha: 0.95 });
  if (at >= 0) { const c = cells[at], next = R.laid(run, tile, at), now = R.liveOf(run, next, next[at]); info(run, now, PX + 12, py + 12, PW - 24, c, R.chainOf(next, next[at])); } else info(run, tile, PX + 12, py + 12, PW - 24);
  const b = py + 121, h = ui.touch ? 28 : 25, left = run.rerolls; if (button(`다시 뽑기 (${left})`, PX + PW - 200, b, 112, h, { off: T.drag || !left, fill: '#2c6478' })) out = 'reroll'; if (button('건너뛰기', PX + PW - 82, b, 82, h, { off: T.drag })) out = 'skip';
  cat(PX + 22, 356, t, save.guide && (l.some((c) => c.set) ? '그림 타일은 나란히 붙여야 세트가 돼!' : '마음에 안 들면 다시 뽑을 수도 있어!'), 268);
  if (T.drag) { ui.point(true); const x = Math.round(ptr.x) - 24, yy = Math.round(ptr.y) - (ui.touch ? 62 : 26); panel(x, yy, 48, 52, { fill: C.panel2, edge: colorOf(tile), alpha: 0.95, glow: true }); ui.thumb(tile, x + 3, yy + 3, 42, 46); if (ptr.up || !ptr.held) { T.drag = false; if (ptr.up && at >= 0) out = [T.at, at]; } }
  if (out) T.at = 0; return out;
}

// ---- 상점 -----------------------------------------------------------------------------------------------------------
/** at = 고른 물건: 유물 번호, 'drop', 'copy', 'restock' 또는 null */
export const shelf = { at: null };
/** 왼쪽은 큼직한 그림의 진열대, 오른쪽은 고른 물건을 설명해 주는 상인. 살 유물 번호, 'drop', 'copy', 'restock', 'leave' 또는 null */
export function drawShop(run, t) {
  shade(0.45); const y0 = ui.touch ? 68 : 60, W = 130, q = R.restockPrice(run), cut = run.shop.cut, one = '\n삭제와 복사 중 하나를, 상점마다 한 번만 할 수 있다네.'; let out = null, over = null;
  const goods = run.shop.list.map((s, i) => { const I = RELICS[s.id], n = R.count(run, s.id), price = R.priceOf(run, s.id); return { at: i, id: s.id, name: I.name, color: I.color, price, off: s.sold, gone: '팔림', can: R.open(run, s.id) && run.gold >= price, say: `${I.desc}${n || I.max ? `\n가진 수 ${n}${I.max ? ` / 최대 ${I.max}` : ''}` : ''}`, act: '사기' }; });
  for (const [at, id, name, color, say] of [['drop', 'celldrop', '칸 삭제', '#5c2430', '다트판에서 칸 하나를 지운다. 남은 칸에 꽂힐 확률이 오른다.'], ['copy', 'cellcopy', '칸 복사', '#24482c', '다트판의 칸 하나를 똑같이 하나 더 만든다.']]) goods.push({ at, id, name, color, price: RULES.edit[at], off: cut, gone: '완료', can: R.canEdit(run, at), say: say + one, act: '칸 고르기' });
  goods.push({ at: 'restock', id: 'restock', name: '진열 바꾸기', color: '#2c3c68', price: q, can: run.gold >= q, say: '유물 셋을 새것으로 바꾼다. 바꿀 때마다 10씩 비싸진다네.', act: '' });
  panel(8, y0, 424, 278, { alpha: 0.97, edge: C.gold, fill: '#3a2820' });
  for (let i = 0; i < 24; i++) { const x = 8 + Math.round((i * 424) / 24), w = Math.round(((i + 1) * 424) / 24) - Math.round((i * 424) / 24), col = i % 2 ? '#f0e8d8' : '#b83c38'; rect(x - 1, y0 - 7, w + 2, 18, C.ink); rect(x, y0 - 6, w, 14, col); rect(x + 2, y0 + 8, w - 4, 2, col); rect(x, y0 - 6, w, 3, tone(col, 0.25)); }          // 차양
  ui.banner('떠돌이 상인의 가게', 220, y0 - 9);
  goods.forEach((g, i) => {
    const big = i < 3, x = 18 + (i % 3) * 137, y = y0 + (big ? 17 : 146), h = big ? 121 : 86, k = big ? 4 : 3, s = 14 * k + 8, on = shelf.at === g.at, hot = ui.inside(x, y, W, h); if (hot) { over = g; ui.point(); if (ptr.click) shelf.at = g.at; }
    panel(x, y, W, h, { fill: on ? '#54407c' : hot ? '#443560' : C.panel2, edge: on ? '#fff0b0' : C.line, alpha: 1, glow: on }); const a = x + (big ? (W - s) / 2 : 9), b = y + (big ? 9 : 9);
    ctx.globalAlpha = g.off ? 0.3 : 1; rect(a, b, s, s, C.ink); rect(a + 1, b + 1, s - 2, s - 2, big ? C.gold : '#c8945c'); rect(a + 3, b + 3, s - 6, s - 6, g.color); ui.icon(g.id, a + 4, b + 4, k); ctx.globalAlpha = 1;
    const price = (cx, yy) => { if (g.off) return text(g.gone, cx, yy, { size: 14, align: 'center', color: C.dim }); const v = g.price ? String(g.price) : '무료', w = ui.wide(v, 14) + 20, l = Math.round(cx - w / 2); ui.icon('gold', l, yy); text(v, l + 18, yy, { size: 14, bold: true, color: g.can ? C.gold : C.bad }); };
    if (big) { text(g.name, x + W / 2, y + 79, { align: 'center', color: g.off ? C.dim : C.text }); price(x + W / 2, y + 97); } else { price(x + 94, y + 24); text(g.name, x + W / 2, y + 66, { align: 'center', color: g.off ? C.dim : C.text }); }
  });
  const pick = goods.find((o) => o.at === shelf.at), full = pick && R.count(run, pick.id) && !R.open(run, pick.id);
  if (button(!pick ? '살 물건을 고르세요' : pick.off ? `${pick.name}: ${pick.gone}` : full ? '더 가질 수 없습니다' : pick.can ? `${pick.name}${pick.act && ` ${pick.act}`} (${pick.price || '무료'})` : '금화가 모자랍니다', 18, y0 + 240, 404, 30, { off: !pick || pick.off || !pick.can, fill: '#34683c' })) out = pick.at; if (button('다음 라운드로', 442, 316, 190, 30)) out = 'leave';
  // 상인과 말풍선
  ctx.save(); ctx.scale(2, 2); drawMerchant(ctx, 253, 151, { t }); ctx.restore();
  const g = over ?? pick, bx = 442, by = y0 - 8, bw = 190, bh = 116, ink = '#3a2820'; for (let i = 0; i < 12; i++) rect(500 - (i >> 1), by + bh + 1 + i, 14 - i, 1, '#c89c50');
  ui.panel(bx, by, bw, bh, { fill: '#fff4dc', edge: '#c89c50', alpha: 1 }); const say = (s, y, o = {}) => ui.wrap(s, bw - 24, 11).forEach((l, i) => text(l, bx + 12, y + i * 14, { size: 11, color: ink, shadow: null, ...o }));
  if (!g) { say('어서 오게나!', by + 14, { size: 14, color: '#a03428' }); say('그림을 누르면 무엇인지 알려 주지. 천천히 골라 보게.', by + 40); } else {
    text(g.name, bx + 12, by + 12, { size: 14, color: '#a03428', shadow: null }); say(g.off ? (g.gone === '팔림' ? '이미 자네 것이라네. 고맙네!' : '이번에는 다 고쳤다네. 다음 상점에서 또 보세.') : g.say, by + 34);
  } return out;
}

// ---- 딜미터기 --------------------------------------------------------------------------------------------------------
const short = (v) => (v < 1e4 ? String(Math.round(v)) : v < 1e6 ? `${(v / 1e4).toFixed(1)}만` : `${Math.round(v / 1e4)}만`);
/** 이번 전투에 가장 많이 때린 다섯. 제목을 누르면 접힌다 */
export function drawMeter(B) {
  const all = [...B.dmg].sort((a, b) => b[1] - a[1]), l = save.meter ? all.slice(0, 5) : [], sum = all.reduce((a, [, v]) => a + v, 0), w = 104, h = 15 + l.length * 12, x = 4, y = 355 - h;
  ctx.globalAlpha = 0.66; rect(x, y, w, h, C.ink); ctx.globalAlpha = 1; rect(x, y, w, 1, '#a07848'); const head = ui.inside(x, y - (ui.touch ? 6 : 0), w, ui.touch ? 22 : 14); text('딜미터기', x + 4, y + 3, { size: 11, color: head ? '#fff0b0' : C.gold }); text(save.meter ? '-' : '+', x + w - 5, y + 3, { size: 11, align: 'right', color: C.dim });
  l.forEach(([u, v], i) => {
    const yy = y + 14 + i * 12, col = R.infoOf(u).color, bar = Math.max(1, Math.round((48 * v) / l[0][1])); ctx.save(); ctx.beginPath(); ctx.rect(x + 2, yy, 14, 11); ctx.clip(); rect(x + 2, yy, 14, 11, tone(col, -0.5)); if (u.t === 'unit') portrait(ctx, u.job ?? u.id, u.g, x + 8, yy + 22, 1, { size: 0.6 }); else ui.icon(u.id, x + 2, yy - 1); ctx.restore();
    rect(x + 18, yy + 1, 50, 9, C.ink); rect(x + 19, yy + 2, bar, 7, tone(col, 0.25)); rect(x + 19, yy + 2, bar, 2, tone(col, 0.55)); text(short(v), x + w - 3, yy, { size: 11, align: 'right' });
    if (ui.inside(x, yy, w, 12)) { ui.point(true); ui.tip(R.titleOf(u), `${i + 1}위 · 이번 전투 피해 ${short(v)} (${Math.round((v / sum) * 100)}%)\n초당 ${short(v / Math.max(1, B.t))}`, x + w / 2, yy - 4, colorOf(u)); }
  });
  if (head) { ui.point(); if (ptr.click) { save.meter = !save.meter; keep(); } }
}

/** 지우거나 복사할 칸 고르기. 칸 번호면 확정, 'back'이면 돌아가기 */
export function drawCut(run, t) {
  const Q = D.cut, drop = Q.how === 'drop', y = up(), h = ui.touch ? 30 : 26; shade(0.6);
  const cells = R.liveBoard(run), n = cells.length, m = n + (drop ? -1 : 1), over = cellUnder(run), glow = {}, room = R.roomFor(run, Q.how), pc = (v) => `${Math.round(1000 / v) / 10}%`; if (over >= 0) { ui.point(); glow[over] = '#fff4c0'; if (ptr.click) Q.at = over; } if (Q.at >= 0) glow[Q.at] = drop ? C.bad : C.good; drawBoard(run, cells, t, glow); sets(run); const u = run.board; hands(run, R.handOdds(room && cells[Q.at] ? (drop ? u.toSpliced(Q.at, 1) : u.toSpliced(Q.at, 0, u[Q.at])) : u), R.handOdds(u));
  const c = cells[Q.at] ?? cells[over], a = y; panel(PX, a, PW, 196, { alpha: 0.95 }); text(drop ? '지울 칸을 고르세요' : '복사할 칸을 고르세요', PX + 12, a + 9, { color: drop ? '#ff98a0' : C.good });
  text(room ? `${n}칸에서 ${m}칸으로 · 칸마다 나올 확률 ${pc(n)}에서 ${pc(m)}로` : drop ? `판에 ${RULES.cells[0]}칸은 남겨야 합니다` : `판에 ${RULES.cells[1]}칸까지만 둘 수 있습니다`, PX + 12, a + 27, { size: 11, color: room ? C.dim : C.bad }); if (c) info(run, c, PX + 12, a + 50, PW - 24, null, R.chainOf(cells, c));
  if (button(`${drop ? '삭제하기' : '복사하기'} (${RULES.edit[Q.how]})`, PX, a + 204, 200, h, { off: !cells[Q.at] || !room, fill: drop ? '#8c2c34' : '#34683c' })) return Q.at; return button('돌아가기', PX + 208, a + 204, PW - 208, h) ? 'back' : null;
}
