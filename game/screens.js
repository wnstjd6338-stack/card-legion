// 상점, 직업 고르기 화면. 그리고 아래 들판의 대기장소와 끌어다 놓기.
import { GEAR, FORGE, FORGE_MAX, ROWS, NODES, RULES, UNITS, JOBS, FUSIONS, fusionsWith, jobsOf, GRADES, starsOf, GRADE_COLORS, DEBUFFS } from './data.js';
import * as R from './rules.js';
import { W, FLOOR, SIDE } from './roulette.js';
import { portrait, bodyOf, SMALL } from './art.js';
import { save, keep } from './store.js';
import * as ui from './ui.js';

const { C, text, button, panel, rect, ctx, tone } = ui;
const CX = 320, MID = (SIDE + 640) / 2;                               // 화면 전체의 가운데, 전장의 가운데

// ---- 웨이브 표 ------------------------------------------------------------------------------------------------------
/** 지금 속한 10웨이브의 순서를 그린다 */
export function drawWaves(run, x, y) {
  const row = Math.max(0, run.row), from = Math.floor(row / 10) * 10; rect(x + 8, y + 8, 9 * 17, 2, C.ink);
  for (let i = 0; i < 10; i++) { const type = R.typeAt(from + i), T = NODES[type], a = x + i * 17, here = row === from + i; ctx.globalAlpha = row > from + i ? 0.4 : 1; if (here) rect(a - 2, y - 2, 20, 20, '#fff0b0'); panel(a, y, 16, 16, { fill: here ? '#8c4a2c' : '#2a2238', edge: T.color, alpha: 1 }); ui.icon(type, a + 1, y + 1); ctx.globalAlpha = 1; if (ui.inside(a, y - 2, 17, 20)) ui.tip(`${run.ch * ROWS + from + i + 1}웨이브: ${T.name}`, T.desc, a + 8, y + 62, T.color); }
}
// ---- 상점 -----------------------------------------------------------------------------------------------------
/** 상인이 펼친 물건. 산 칸 번호, 'restock', 'leave' 또는 null */
export function drawShop(run) {
  const x0 = SIDE + 8, w = 83, list = run.shop.list, busy = !!drag.it, dy = ui.touch ? 22 : 0; let out = null; panel(SIDE + 4, 50 + dy, 440, dy ? 182 : 178, { alpha: 0.95, edge: C.gold }); ui.banner('떠돌이 상인', MID, 42 + dy);
  list.forEach((s, i) => {
    const x = x0 + i * 87, y = 70 + dy, I = R.infoOf(s), col = GRADE_COLORS[s.g], can = !s.sold && run.gold >= s.price && R.fits(run, s) && !busy, over = ui.inside(x, y, w, 122), yy = y - (over && can ? 2 : 0);
    panel(x, yy, w, 122, { fill: s.sold ? '#181422' : over && can ? '#443560' : C.panel2, edge: s.sold ? '#3c3450' : tone(col, -0.15), alpha: 1, glow: over && can }); if (s.sold) { text('팔림', x + w / 2, y + 54, { align: 'center', color: '#5c5470' }); return; }
    rect(x + 6, yy + 7, 24, 24, C.ink); rect(x + 7, yy + 8, 22, 22, I.color); ui.icon(s.id, x + 11, yy + 12); text(s.t === 'debuff' ? '디버프' : '장비', x + w - 6, yy + 6, { size: 11, align: 'right', color: s.t === 'gear' ? C.good : '#d8a0e8' }); text(starsOf(s.g), x + w - 6, yy + 19, { size: 11, align: 'right', color: col });
    text(I.name, x + 7, yy + 36, { color: col }); ui.wrap(I.desc(I.v[s.g]), w - 13, 11).slice(0, 4).forEach((l, k) => text(l, x + 7, yy + 51 + k * 12, { size: 11 }));
    ui.icon('gold', x + 22, yy + 102); text(s.price, x + 40, yy + 104, { color: run.gold >= s.price ? C.gold : C.bad }); if (over && can) { ui.point(); if (ui.ptr.click) out = i; }
  });
  const q = R.restockPrice(run); if (button(q ? `진열 바꾸기 (${q})` : '진열 바꾸기 (무료)', MID - 146, 198 + dy, 140, dy ? 28 : 24, { off: busy || run.gold < q })) out = 'restock'; if (button('장사 끝, 전투 계속', MID + 6, 198 + dy, 140, dy ? 28 : 24, { fill: '#8c4a2c', off: busy })) out = 'leave';
  const full = [['gear', '장비 보관함'], ['debuff', '대기장소']].filter(([t]) => list.some((s) => s.t === t && !s.sold && !R.fits(run, s))).map(([, n]) => n);
  if (full.length) text(`${full.join('과 ')}이 가득 차서 더 살 수 없습니다`.replace('소이', '소가'), MID, 234 + dy, { align: 'center', size: 11, color: C.bad });
  return out;
}
/** 5성 유닛을 얻었을 때: 직업 고르기. 고른 직업 또는 null */
export function drawJobs(run, u, t) {
  ctx.globalAlpha = 0.72; rect(0, 0, 640, 360, C.ink); ctx.globalAlpha = 1; for (let i = 0; i < 12; i++) { const a = i * 0.5236 + t * 0.15; ctx.globalAlpha = 0.07; ctx.fillStyle = GRADE_COLORS[4]; ctx.beginPath(); ctx.moveTo(CX, 180); ctx.lineTo(CX + Math.cos(a) * 480, 180 + Math.sin(a) * 480); ctx.lineTo(CX + Math.cos(a + 0.2) * 480, 180 + Math.sin(a + 0.2) * 480); ctx.fill(); } ctx.globalAlpha = 1;
  ui.banner(`${UNITS[u.id].name} 전직! 새로운 길을 고르세요`, CX, 26); let out = null; const l = jobsOf(u.id), x0 = CX - (l.length * 152 - 12) / 2;
  l.forEach((id, i) => { if (ui.jobCard(id, JOBS[id], ...statPair(run, { ...u, job: id }), fusionsWith(id).map((f) => JOBS[f].name), u.id, x0 + i * 152, 66, i + 1, t)) out = id; });
  text('차고 있던 장비는 그대로 이어집니다', CX, 310, { align: 'center', size: 11, color: C.dim }); return out;
}
/** [지금 능력치, 장비·강화·유물·특성을 뺀 능력치] */
const statPair = (run, u) => [R.statsOf(run, u), R.statsOf({ ...run, relics: [], traits: {}, forge: null }, { ...u, gear: [] })];
// ---- 6성 조합 ------------------------------------------------------------------------------------------------------
/** 재료가 다 모인 조합을 전장 오른쪽 위에 알린다. 누르면 그 조합의 번호를 돌려준다 */
export function drawReady(run, t) {
  let out = null; R.fusable(run).slice(0, 3).forEach((id, i) => {
    const J = JOBS[id], w = 118, h = 38, x = READY[0], y = (ui.touch ? 92 : 73) + i * 42, over = !drag.it && ui.inside(x, y, w, h), k = 0.5 + 0.5 * Math.sin(t * 5), col = k > 0.5 ? '#ffa0b8' : GRADE_COLORS[5];
    panel(x, y, w, h, { fill: over ? '#6c2840' : '#48203a', edge: col, alpha: 1, glow: over || k > 0.75 }); ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 4, 34, h - 8); ctx.clip(); rect(x + 4, y + 4, 34, h - 8, '#281420'); portrait(ctx, id, 5, x + 19, y + 52, 1, { t }); ctx.restore();
    text('6성 조합 가능!', x + 42, y + 6, { size: 11, color: C.gold }); text(J.name, x + 42, y + 20, { size: 11, color: '#ffd0dc' }); if (over) { ui.point(); if (ui.ptr.click) out = id; }
  });
  return out;
}
export const READY = [516, 118, 38];
/** 조합표. pick = 팝업에서 눌러 연 조합. 조합할 번호, 'close' 또는 null */
export function drawBook(run, t, pick) {
  ctx.globalAlpha = 0.8; rect(0, 0, 640, 360, C.ink); ctx.globalAlpha = 1; ui.banner('6성 조합표', CX, 10); let out = null; const w = 122, h = 288, ready = R.fusable(run);
  Object.entries(FUSIONS).forEach(([id, F], i) => {
    const x = 7 + i * 126, y = 38, have = R.partsFor(run, id), on = ready.includes(id), over = ui.inside(x, y, w, h), col = on ? GRADE_COLORS[5] : '#7c6c94', mid = x + w / 2; panel(x, y, w, h, { fill: on ? '#48203a' : '#2a2238', edge: col, alpha: 1, glow: on && (id === pick || t % 1 < 0.5) });
    text(F.name, mid, y + 7, { align: 'center', color: on ? '#ffd0dc' : C.text }); text(F.role, mid, y + 21, { align: 'center', size: 11, color: C.gold }); ui.well(x + 7, y + 35, w - 14, 60, col); ui.thumb({ t: 'unit', id: F.base, job: id, g: 5 }, x + 7, y + 35, w - 14, 59, { swing: over || on ? (t * 1.1) % 1 : -1 });
    ui.wrap(F.desc, w - 15, 11).slice(0, 6).forEach((l, k) => text(l, x + 8, y + 99 + k * 12, { size: 11 }));
    const made = { id: F.base, job: id, g: 5, gear: [] }; ui.bars(...statPair(run, made), x + 8, y + 173, w - 16);
    F.parts.forEach((p, k) => { const a = x + 7 + k * 37, ok = !!have[k], n = JOBS[p].name; ui.well(a, y + 224, 34, 26, ok ? C.good : '#5c5070'); ctx.globalAlpha = ok ? 1 : 0.35; ui.thumb({ t: 'unit', id: JOBS[p].base, job: p, g: 4 }, a + 1, y + 225, 32, 24); ctx.globalAlpha = 1; if (ok) { rect(a + 25, y + 225, 8, 8, C.ink); rect(a + 26, y + 228, 2, 3, C.good); rect(a + 28, y + 230, 2, 2, C.good); rect(a + 30, y + 226, 2, 4, C.good); } if (ui.inside(a, y + 224, 34, 26)) ui.tip(n, `${ok ? '가지고 있다' : `${UNITS[JOBS[p].base].name} 5성을 이 직업으로 전직시키면 얻는다`}`, a + 17, y + 220, ok ? C.good : C.dim); });
    if (on) { if (button('조합하기', x + 14, y + (ui.touch ? 253 : 258), w - 28, ui.touch ? 31 : 24, { fill: '#a03058' })) out = id; } else ui.wrap(F.parts.map((p) => JOBS[p].name).join(' + '), w - 14, 11).forEach((l, k) => text(l, mid, y + 255 + k * 12, { align: 'center', size: 11, color: C.dim }));
  });
  if (ui.touch ? button('닫기', CX - 70, 329, 140, 29) : button('닫기', CX - 40, 332, 80, 22)) out = 'close'; return out;
}
/** 금화 강화 창. 올릴 등급대(0..2), 'close' 또는 null */
export function drawForge(run, t) {
  ctx.globalAlpha = 0.8; rect(0, 0, 640, 360, C.ink); ctx.globalAlpha = 1; ui.banner('유닛 강화', CX, 36); let out = null; const w = 176, h = 206;
  ui.icon('gold', CX - 26, 66); text(run.gold, CX - 8, 68, { color: C.gold });
  FORGE.forEach((F, k) => {
    const x = CX - 276 + k * 188, y = 88, mid = x + w / 2, col = GRADE_COLORS[[1, 3, 5][k]], n = R.forgeLevel(run, k), price = R.forgePrice(run, k), can = R.canForge(run, k), mine = [...run.board, ...run.bench].filter((u) => u.t === 'unit' && R.forgeOf(u.g) === k), now = Math.round(F.add * n * 100), next = Math.round(F.add * (n + 1) * 100);
    panel(x, y, w, h, { fill: '#2a2238', edge: col, alpha: 1 }); text(F.name, mid, y + 8, { align: 'center', color: col }); text(`${n} / ${FORGE_MAX}단계`, mid, y + 23, { align: 'center', size: 11, color: C.dim });
    ui.well(x + 8, y + 38, w - 16, 58, col); mine.slice(0, 5).forEach((u, i) => ui.thumb(u, mid - Math.min(5, mine.length) * 15 + i * 30, y + 39, 30, 56)); if (!mine.length) text('아직 유닛이 없습니다', mid, y + 62, { align: 'center', size: 11, color: C.dim }); if (mine.length > 5) text(`+${mine.length - 5}`, x + w - 12, y + 42, { size: 11, align: 'right', color: C.gold });
    text('모두의 공격력', mid, y + 104, { align: 'center', size: 11 }); for (let i = 0; i < FORGE_MAX; i++) { const a = mid - 74 + i * 15, soon = i === n && t % 0.8 < 0.4; rect(a, y + 119, 13, 11, C.ink); rect(a + 1, y + 120, 11, 9, i < n ? col : soon ? tone(col, -0.35) : '#3a3148'); if (i < n) rect(a + 1, y + 120, 11, 3, tone(col, 0.4)); }
    text(price === null ? `+${now}% (최대)` : `+${now}%  →  +${next}%`, mid, y + 137, { align: 'center', color: C.good });
    if (button(price === null ? '최대 단계' : `강화  금화 ${price}`, x + 18, y + (ui.touch ? 153 : 158), w - 36, ui.touch ? 32 : 26, { off: !can, fill: '#8c4a2c' })) out = k; text(price !== null && !can ? `금화 ${price - run.gold}개가 모자랍니다` : ui.touch ? '' : `숫자 ${k + 1} 키`, mid, y + 188, { align: 'center', size: 11, color: price !== null && !can ? C.bad : C.dim });
  });
  text('그 등급의 모든 유닛에게 적용되고, 나중에 얻은 유닛도 똑같이 강해집니다', CX, 302, { align: 'center', size: 11, color: C.dim }); if (ui.touch ? button('닫기', CX - 70, 320, 140, 32) : button('닫기', CX - 40, 322, 80, 24)) out = 'close'; return out;
}
/** 유닛 설명 */
export function unitTip(run, u, x, y) {
  const J = JOBS[u.job], into = fusionsWith(u.job); ui.tip(R.nameOf(u), `${J ? J.desc : UNITS[u.id].skill}\n장비 ${u.gear.length}/${RULES.gear}${u.gear.map((b) => `\n${starsOf(b.g)} ${GEAR[b.id].name}: ${GEAR[b.id].desc(GEAR[b.id].v[b.g])}`).join('')}${into.map((f) => `\n${JOBS[f].name} = ${JOBS[f].parts.map((p) => JOBS[p].name).join(' + ')}`).join('')}${u.g < 3 ? '\n같은 등급끼리 겹치면 등급이 오른다' : u.g === 3 ? `\n4성끼리 합치면 5성으로 전직: ${jobsOf(u.id).map((j) => JOBS[j].name).join(', ')}` : ''}`, x, y, GRADE_COLORS[u.g], statPair(run, u));
}

// ---- 들판의 대기장소와 끌어다 놓기 -------------------------------------------------------------------------------------
/** i번째 자리에 선 유닛의 발 위치. 조금씩 어긋나게 세워 줄 선 느낌을 없앤다 */
const spot = (i) => [212 + i * 31, 352 - (i % 2) * 7], SELL = [578, 306, 58, 50];
export const spots = (run) => (it) => spot(Math.max(0, run.bench.indexOf(it)));
export const drag = { it: null, from: null };
/** 장면이 그릴 대기 유닛 */
export const waiting = (run) => run.bench.flatMap((it, i) => (it.t === 'unit' && it !== drag.it && !W.hide.has(it.uid) ? [{ it, x: spot(i)[0], y: spot(i)[1] }] : []));
const near = (u, x, y) => Math.abs(x - u.x) < (ui.touch ? 18 : 11) && y > u.y - (ui.touch ? 34 : 28) && y < u.y + 6;
/** 전장에서 (x, y)에 있는 유닛. 싸우는 동안 움직이므로 전투 속 자리로 찾는다 */
const onField = (B) => (B ? B.units.filter((u) => u.src && !u.dead) : []), boardAt = (B, x, y, but) => onField(B).sort((a, b) => b.y - a.y).find((u) => u.src !== but && near(u, x, y));
/** 발밑의 등급 표시: 1성이면 점 하나, 5성이면 다섯 */
const pips = (g, x, y) => { for (let i = 0; i <= g; i++) { const a = Math.round(x - (g + 1) * 3 + i * 6); rect(a, y + 2, 5, 4, C.ink); rect(a + 1, y + 3, 3, 2, GRADE_COLORS[g]); } };
const mark = (x, y, top) => { const b = Math.round(Math.sin(performance.now() / 150)); rect(x - 10, y + 3, 20, 2, C.good); for (let i = 0; i < 4; i++) rect(x - 4 + i, y - top - 6 + i + b, 9 - i * 2, 1, C.good); };

/** 장비 아이콘 한 칸 (16x16): 테두리 색이 등급이다 */
function chip({ id, g }, a, b) { rect(a, b, 16, 16, C.ink); rect(a, b, 15, 15, GRADE_COLORS[g]); rect(a + 1, b + 1, 13, 13, GEAR[id].color); ui.icon(id, a + 1, b + 1); }
/** 머리 위의 장비 아이콘. u = 유닛, (x, y) = 발 위치, per = 한 줄에 놓는 수 */
const lift = (u, per = 3) => Math.ceil((u.gear ?? []).length / per) * 16;
function badges(u, x, y, per = 3) {
  const l = u.gear ?? [], top = y - bodyOf(u.job ?? u.id, u.g).size - 8;
  l.forEach((it, i) => {
    const row = Math.floor(i / per), w = Math.min(per, l.length - row * per), a = Math.round(x - w * 8 + (i % per) * 16), b = Math.round(top - 15 - row * 16); chip(it, a, b);
  });
}
/** 유닛에게 장비를 채운다 */
const wear = (run, it, u) => (R.equip(run, it, u) ? ['heal', `${u.job ? JOBS[u.job].name : UNITS[u.id].name}: ${GEAR[it.id].name} 장착 (${u.gear.length}/${RULES.gear})`] : ['lose', `장비는 유닛마다 ${RULES.gear}개까지 찰 수 있습니다`]);

// ---- 장비 보관함과 딜미터기 --------------------------------------------------------------------------------------------
/** 보관함 i번째 칸의 [x, y, 크기]. 길을 덜 가리게 왼쪽 위에서 계단처럼 쌓고, 상점이 열리면 그 아래에 한 줄로 놓는다 */
function slot(run, i) {
  const z = ui.touch ? 24 : 20; if (run.shop) return [SIDE + 8 + i * z, ui.touch ? 270 : 252, z];
  let row = 0, n = i; for (const c of ui.touch ? [4, 3, 2, 1] : [5, 3, 2]) { if (n < c) break; n -= c; row++; } return [SIDE + 4 + n * z, (ui.touch ? 90 : 72) + row * z, z];
}
/** 보관함을 그린다. 칸보다 많이 돌아온 장비는 마지막 칸에 수로 보이고, 앞의 것을 쓰면 나온다. 누른 장비를 돌려준다 */
function drawBag(run) {
  let out = null; run.gear.slice(0, RULES.bag).forEach((it, i) => {
    const [x, y, z] = slot(run, i), over = ui.inside(x, y, z, z), d = (z - 16) >> 1, on = drag.it && R.same(drag.it, it), more = i === RULES.bag - 1 ? run.gear.length - RULES.bag : 0;
    ctx.globalAlpha = 0.7; rect(x, y, z - 1, z - 1, C.ink); ctx.globalAlpha = 1; if (it === drag.it) return; if (on || (over && !drag.it)) rect(x, y, z - 1, z - 1, on ? C.good : '#fff0b0'); chip(it, x + d, y + d); if (more) text(`+${more}`, x + z - 1, y + z - 11, { size: 11, align: 'right', color: C.gold });
    if (over && !drag.it) { ui.point(true); ui.tip(R.nameOf(it), `${R.descOf(it)}\n유닛에게 끌어다 놓으면 찬다. 유닛마다 ${RULES.gear}개까지이고, 그 유닛을 팔기 전에는 뺄 수 없다${it.g < 3 ? '\n같은 장비, 같은 등급끼리 겹치면 등급이 오른다' : ''}`, x + z / 2, y - 4, GRADE_COLORS[it.g]); if (ui.ptr.click) out = it; }
  });
  return out;
}
/** 딜미터기: 이번 웨이브에 가장 많이 때린 다섯. 제목을 누르면 접힌다 */
const short = (v) => (v < 1e4 ? String(Math.round(v)) : v < 1e6 ? `${(v / 1e4).toFixed(1)}만` : `${Math.round(v / 1e4)}만`);
export function drawMeter(run, B) {
  const all = [...B.dmg].filter(([u]) => run.board.includes(u) || run.bench.includes(u)).sort((a, b) => b[1] - a[1]), l = save.meter ? all.slice(0, 5) : [], sum = all.reduce((a, [, v]) => a + v, 0), w = 92, h = 15 + l.length * 12, x = SIDE + 2, y = 293 - h, busy = !!drag.it;
  ctx.globalAlpha = 0.66; rect(x, y, w, h, C.ink); ctx.globalAlpha = 1; rect(x, y, w, 1, '#a07848'); const head = !busy && ui.inside(x, y - (ui.touch ? 6 : 0), w, ui.touch ? 22 : 14); text('딜미터기', x + 4, y + 3, { size: 11, color: head ? '#fff0b0' : C.gold }); text(save.meter ? '-' : '+', x + w - 5, y + 3, { size: 11, align: 'right', color: C.dim });
  l.forEach(([u, v], i) => {
    const yy = y + 14 + i * 12, col = UNITS[u.id].color; ctx.save(); ctx.beginPath(); ctx.rect(x + 2, yy, 14, 11); ctx.clip(); rect(x + 2, yy, 14, 11, ui.tone(col, -0.5)); portrait(ctx, u.job ?? u.id, u.g, x + 8, yy + 22, 1, { size: SMALL }); ctx.restore();
    rect(x + 18, yy + 1, 38, 9, C.ink); rect(x + 19, yy + 2, Math.max(1, Math.round((36 * v) / l[0][1])), 7, ui.tone(col, 0.25)); rect(x + 19, yy + 2, Math.max(1, Math.round((36 * v) / l[0][1])), 2, ui.tone(col, 0.55)); text(short(v), x + w - 3, yy, { size: 11, align: 'right' });
    if (!busy && ui.inside(x, yy, w, 12)) { ui.point(true); ui.tip(R.nameOf(u), `${i + 1}위 · 이번 웨이브 피해 ${short(v)} (${Math.round((v / sum) * 100)}%)\n초당 ${short(v / Math.max(1, B.span))}`, x + w / 2, yy - 4, GRADE_COLORS[u.g]); }
  });
  if (head) { ui.point(); if (ui.ptr.click) { save.meter = !save.meter; keep(); } }
}
/** 울타리 아래 들판에 유닛과 효과를 놓고, 끌어다 놓았을 때 벌어진 일을 [소리, 알림]으로 돌려준다 */
export function drawBench(run, B) {
  const { ptr } = ui, live = B && B.alive(1).length > 0, allies = onField(B).sort((a, b) => a.y - b.y);
  for (const u of allies) if (u.src !== drag.it && !run.shop) badges(u.src, u.x, u.y);          // 상점 창 위로는 비치지 않는다
  ctx.globalAlpha = 0.16; rect(0, FLOOR, 640, 60, C.ink); ctx.globalAlpha = 1;
  for (const [y, c] of [[299, '#8c6038'], [304, '#74502c']]) { rect(0, y + 2, 640, 1, C.ink); rect(0, y, 640, 2, c); } for (let x = 10; x < 640; x += 39) { rect(x - 1, 294, 6, 16, C.ink); rect(x, 295, 4, 14, '#a87444'); rect(x, 295, 1, 14, '#c8945c'); }
  const took = drawBag(run); if (took) { drag.it = took; drag.from = 'bag'; }
  run.bench.forEach((it, i) => {
    if (W.hide.has(it.uid) || it === drag.it) return; const [x, y] = spot(i), over = ui.inside(x - 15, 304, 31, 56), bob = Math.round(Math.sin(performance.now() / 380 + i * 1.7) * 2);
    if (it.t === 'unit') badges(it, x, y, 2);
    else { ctx.globalAlpha = 0.35; rect(x - 8, y - 1, 16, 3, C.ink); rect(x - 5, y - 2, 10, 5, C.ink); ctx.globalAlpha = 1; const c = ui.infoOf(it).color, yy = y - 30 + bob; rect(x - 10, yy + 1, 20, 18, C.ink); rect(x - 9, yy, 18, 20, C.ink); rect(x - 9, yy + 2, 18, 16, c); rect(x - 8, yy + 1, 16, 18, c); rect(x - 7, yy + 1, 14, 1, '#ffffff'); ui.icon(it.id, x - 7, yy + 3); }
    pips(it.g, x, y); if (drag.it && (R.same(drag.it, it) || R.canEquip(drag.it, it))) mark(x, y, it.t === 'unit' ? 28 + lift(it, 2) : 34);
    if (over && !drag.it) { ui.point(true); if (it.t === 'unit') unitTip(run, it, x, y - 32); else ui.tip(R.nameOf(it), `${R.descOf(it)}\n디버프: 전투 중 적에게 끌어다 놓으면 쓴다${it.g < 3 ? '\n같은 등급끼리 겹치면 등급이 오른다' : ''}`, x, y - 36, GRADE_COLORS[it.g]); if (ptr.click) { drag.it = it; drag.from = 'bench'; } }
  });
  if (!run.bench.length && !drag.it) text('돌림판에서 나온 유닛이 여기서 기다립니다', 385, 326, { align: 'center', size: 11 });
  const sellOver = ui.inside(...SELL); rect(605, 340, 5, 17, C.ink); rect(606, 340, 3, 16, '#74502c'); panel(582, 312, 52, 30, { fill: drag.it && sellOver ? '#a03030' : '#6c4828', edge: drag.it ? C.gold : '#a87444', alpha: 1 }); ui.icon('gold', 587, 320); text(drag.it ? `+${R.sellPrice(drag.it)}` : '판매', 617, 321, { align: 'center', color: C.gold }); if (sellOver && !drag.it) ui.tip('판매', '여기로 끌어다 놓으면 금화로 바뀐다. 유닛이 차고 있던 장비는 보관함으로 돌아온다', 600, 304);
  if (!run.shop) for (const u of allies) if (u.src !== drag.it) pips(u.st.g, u.x, u.y);
  if (!drag.it && ptr.y < FLOOR && ptr.x > SIDE && !(run.shop && ptr.y < (ui.touch ? 256 : 230))) { const u = boardAt(B, ptr.x, ptr.y); if (u) { ui.point(true); unitTip(run, u.src, u.x, u.y - 30); if (ptr.click) { drag.it = u.src; drag.from = 'board'; } } }
  if (!drag.it) return null;
  const it = drag.it, x = ptr.x, y = ptr.y, fy = y + 11, field = y > 60 && y < FLOOR && x > SIDE;
  if (!run.bench.includes(it) && !run.board.includes(it) && !run.gear.includes(it)) { drag.it = null; return null; }
  // 끄는 동안의 안내
  ctx.globalAlpha = 0.35;
  if (it.t === 'unit') { const Z = R.ZONE; ctx.beginPath(); ctx.ellipse(Z.x, Z.y, Z.rx + 6, Z.ry + 5, 0, 0, 7); ctx.strokeStyle = ctx.fillStyle = C.good; ctx.lineWidth = 2; ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 0.14; ctx.fill(); if (field) { const [zx, zy] = R.inZone(x, fy), range = R.statsOf(run, it).range; ctx.globalAlpha = 0.5; ctx.strokeStyle = C.gold; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(zx, zy, range, range / 1.3, 0, 0, 7); ctx.stroke(); } }
  ctx.globalAlpha = 1;
  const src = (u) => u.src;
  if (!run.shop) for (const u of allies) if (src(u) !== it && (R.same(it, src(u)) || R.canEquip(it, src(u)))) mark(Math.round(u.x), Math.round(u.y), 30 + lift(src(u)));
  if (it.t === 'debuff' && live && field) { ctx.strokeStyle = ui.infoOf(it).color; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, B.curseR, B.curseR / 1.3, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 0.2; ctx.fillStyle = ui.infoOf(it).color; ctx.fill(); ctx.globalAlpha = 1; }
  if (!ptr.up) return null; if (ptr.tap) { drag.it = null; return null; }                              // 끌지 않고 눌렀다 뗀 손가락: 설명만 보여준다
  // 놓기
  drag.it = null; const bi = run.bench.findIndex((o, i) => o !== it && ui.inside(spot(i)[0] - 15, FLOOR, 31, 60)), bt = run.bench[bi];
  if (sellOver) { const n = it.gear?.length; R.sell(run, it); return ['pick', `금화 +${R.sellPrice(it)}${n ? `, 장비 ${n}개를 돌려받았습니다` : ''}`]; }
  if (it.t === 'gear') {
    const o = run.gear.slice(0, RULES.bag).find((g, i) => { const [a, b, z] = slot(run, i); return g !== it && ui.inside(a, b, z, z); }); if (o) return R.merge(run, it, o) ? ['heal', `${R.nameOf(o)} 완성!`] : null;
    const u = bt?.t === 'unit' ? bt : run.shop ? null : [...allies].sort((a, b) => b.y - a.y).find((v) => near(v, x, y))?.src; return u ? wear(run, it, u) : null;
  }
  if (y >= FLOOR && x > SIDE) {
    if (bt && R.merge(run, it, bt)) return ['heal', `${R.nameOf(bt)} 완성!`];
    return R.toBench(run, it) ? null : ['lose', '대기장소가 가득 찼습니다'];
  }
  if (!field) return null;
  if (it.t === 'debuff') { if (!live) return ['lose', '디버프는 전투 중에 적에게 쓸 수 있습니다']; if (!B.debuff(it, x, y)) return ['lose', '범위 안에 적이 없습니다']; R.useItem(run, it); return ['magic', DEBUFFS[it.id].name]; }

  const on = boardAt(B, x, y, it)?.src;
  if (on && R.merge(run, it, on)) return ['heal', `${R.nameOf(on)} 완성!`];
  if (on && run.bench.includes(it) && run.board.length >= R.capOf(run)) { const i = run.bench.indexOf(it), k = run.board.indexOf(on); it.x = on.x; it.y = on.y; run.bench[i] = on; run.board[k] = it; B.put(it); return ['pick', '자리를 바꿨습니다']; }
  if (!R.place(run, it, x, fy)) return ['lose', `배치 한도 ${R.capOf(run)}명입니다. 합치거나 자리를 바꾸세요`];
  B.put(it); return ['pick', null];
}
export function drawDrag() { const it = drag.it, { x, y } = ui.ptr; if (!it) return; if (it.t === 'unit') { ctx.globalAlpha = 0.85; portrait(ctx, it.job ?? it.id, it.g, Math.round(x) - 1, Math.round(y + 11), 1, { size: SMALL }); ctx.globalAlpha = 1; } else ui.thumb(it, x - 16, y - 16, 32, 32); }
