// 도전 중의 화면: 직업 선택, 유물 고르기, 스킬 바꾸기, 능력치와 스킬 칸, 딜미터기, 크게 알리기.
import { ROWS, NODES, RELICS, RANKS, UNITS, CLASSES, ENEMIES, SKILLS, STATS, SLOTS, GRADE_COLORS, gradeOf } from './data.js';
import * as R from './rules.js';
import { H, face, spring } from './cards.js';
import { portrait } from './art.js';
import { drawCat } from './cat.js';
import { save, keep } from './store.js';
import * as ui from './ui.js';

const { C, text, button, panel, rect, ctx, tone, ptr } = ui, W = 640;
const shade = (a) => { ctx.globalAlpha = a; rect(0, 0, 640, 360, C.ink); ctx.globalAlpha = 1; };
const pct = (v) => `${Number((v * 100).toFixed(1))}%`, short = (v) => (v < 1e4 ? String(Math.round(v)) : v < 1e6 ? `${(v / 1e4).toFixed(1)}만` : `${Math.round(v / 1e4)}만`);

// ---- 위쪽 줄 --------------------------------------------------------------------------------------------------------
/** 가진 유물. 테두리가 등급 색이다 */
export function drawRelics(run, x, y) {
  for (const id of Object.keys(run.relics)) {
    const T = RELICS[id], c = RANKS[T.rank]; rect(x - 1, y - 1, 20, 20, C.ink); rect(x, y, 18, 18, c); rect(x + 1, y + 1, 16, 16, tone(c, -0.72)); ui.icon(T.icon, x + 2, y + 2);
    if (ui.inside(x - 1, y - 3, 21, 24)) { ui.point(true); ui.tip(`${T.rank}급 ${T.name}`, T.desc, x + 60, y + 70, c); } x += 22;
  }
}
/** 지금 속한 10라운드의 순서 */
export function drawRounds(run, x, y) {
  rect(x + 8, y + 8, 9 * 17, 2, C.ink);
  for (let i = 0; i < ROWS; i++) { const type = R.typeAt(i), T = NODES[type], a = x + i * 17, here = run.row === i; ctx.globalAlpha = run.row > i ? 0.4 : 1; if (here) rect(a - 2, y - 2, 20, 20, '#fff0b0'); panel(a, y, 16, 16, { fill: here ? '#8c4a2c' : '#2a2238', edge: T.color, alpha: 1 }); ui.icon(type, a + 1, y + 1); ctx.globalAlpha = 1; if (ui.inside(a, y - 2, 17, 20)) ui.tip(`${run.ch * ROWS + i + 1}라운드: ${T.name}`, T.desc, a + 8, y + 62, T.color); }
}
/** 고양이의 도움말 */
export function cat(x, y, t, talk, w = 210) {
  drawCat(ctx, x, y, { look: [Math.max(-1, Math.min(1, (ptr.x - x) / 60)), ptr.y > y ? 1 : 0], eyes: H.squash.p > 0.02 ? 'joy' : t % 4 > 3.85 ? 'shut' : 'open', t });
  const l = ui.wrap(talk, w - 16, 11), h = l.length * 13 + 9, a = x + 34, b = y - h - 14; for (let i = 0; i < 8; i++) rect(a - i, b + h - 16 + (i >> 1), 1, 8 - i, '#fff4dc'); panel(a, b, w, h, { fill: '#fff4dc', edge: '#c89c50', alpha: 1 }); l.forEach((s, i) => text(s, a + 8, b + 6 + i * 13, { size: 11, color: '#3a2820', shadow: null }));
}

// ---- 직업 선택 -------------------------------------------------------------------------------------------------------
/** 고른 직업, 'back' 또는 null */
export function drawClasses(t) {
  shade(0.62); ui.banner('직업 선택', 320, 22); let out = null; if (button('뒤로', 14, 16, ui.touch ? 72 : 54, ui.touch ? 32 : 22)) out = 'back';
  CLASSES.forEach((id, i) => {
    const U = UNITS[id], x = 24 + i * 120, y = 62, over = U.ready && ui.inside(x, y, 112, 216), yy = y - (over ? 4 : 0); panel(x, yy, 112, 216, { fill: U.ready ? tone(U.color, -0.45) : '#1c1826', edge: U.ready ? C.gold : '#4a4260', alpha: 1, glow: over });
    text(U.name, x + 56, yy + 12, { align: 'center', size: 14, bold: true, color: U.ready ? C.gold : C.dim }); ui.well(x + 10, yy + 32, 92, 104); ctx.save(); ctx.beginPath(); ctx.rect(x + 11, yy + 33, 90, 102); ctx.clip(); if (!U.ready) ctx.globalAlpha = 0.35; portrait(ctx, id, 0, x + 50, yy + 130, 1, { size: 2, t: U.ready ? t : 0, swing: over ? (t * 1.4) % 1 : -1 }); ctx.restore();
    if (!U.ready) { ui.icon('lock', x + 42, yy + 66, 2); text('준비 중', x + 56, yy + 142, { align: 'center', color: C.dim }); }
    ui.wrap(U.desc, 96, 11).slice(0, U.ready ? 4 : 3).forEach((l, k) => text(l, x + 56, yy + (U.ready ? 142 : 160) + k * 13, { align: 'center', size: 11, color: U.ready ? C.text : '#6c6280' })); if (over) { ui.point(true); if (ptr.click) out = id; } if (U.ready && button('선택', x + 20, yy + 196 - 6, 72, 22, { fill: '#a04828' })) out = id;
  });
  text('카드로 익힐 수 있는 창병의 스킬', 320, 288, { align: 'center', color: C.dim, size: 11 }); const l = R.skillsOf('shield'); l.forEach((id, i) => { const x = 320 - l.length * 19 + i * 38, S = SKILLS[id]; rect(x, 303, 34, 34, C.ink); rect(x + 1, 304, 32, 32, tone(S.color, -0.3)); ui.icon(S.icon, x + 3, 306, 2); if (ui.inside(x, 303, 36, 36)) { ui.point(true); ui.tip(S.name, S.desc, x + 17, 300); } }); return out;
}

// ---- 능력치와 스킬 칸 ------------------------------------------------------------------------------------------------
const last = {};          // 방금 바뀐 줄을 잠깐 밝힌다: 이름 → [값, 바뀐 시각]
export function drawStats(run, x, y, t) {
  const s = R.statsOf(run), rows = [['체력', short(s.hp), 'hp'], ['공격력', String(Math.round(s.atk)), 'atk'], ['공격 속도', `${s.as.toFixed(2)}/초`, 'as'], ['치명타', `${pct(s.crit)}`, 'crit'], ['치명타 피해', pct(s.critd), 'critd'], ['스킬 피해', pct(s.skill), 'skill'], ['재사용 시간', pct(s.cool), 'cool'], ['범위', pct(s.area), 'area'], ['받는 피해', pct(1 - s.armor), 'armor'], ['흡혈', pct(s.steal), 'steal'], ['초당 회복', pct(s.regen), 'regen'], ['시작 보호막', pct(s.ward), 'ward']];
  panel(x, y, 126, 14 + rows.length * 12, { alpha: 0.86 });
  rows.forEach(([name, v, id], i) => { const yy = y + 7 + i * 12, w = (last[id] ??= [v, -9]); if (w[0] !== v) last[id] = [v, t]; const hot = t - last[id][1] < 1.2; ui.icon(STATS[id].icon, x + 6, yy - 1); text(name, x + 23, yy, { size: 11, color: C.dim }); text(v, x + 120, yy, { size: 11, align: 'right', color: hot ? C.good : C.text }); if (hot) { ctx.globalAlpha = 0.25 * (1 - (t - last[id][1]) / 1.2); rect(x + 3, yy - 1, 120, 12, '#a8f078'); ctx.globalAlpha = 1; } });
}
/** 스킬 두 칸. B가 있으면(전투 중) 남은 재사용 시간이 위에서 아래로 걷힌다 */
export function drawSkills(run, B, x, y, t) {
  const st = R.statsOf(run);
  for (let i = 0; i < SLOTS; i++) {
    const k = run.skills[i], a = x + i * 54, live = B?.hero.skills[i]; rect(a - 1, y - 1, 50, 50, C.ink); if (!k) { rect(a, y, 48, 48, '#4a4260'); rect(a + 2, y + 2, 44, 44, '#1c1826'); text('빈 칸', a + 24, y + 19, { align: 'center', size: 11, color: '#6c6280' }); if (ui.inside(a, y, 50, 48)) ui.tip('스킬 칸', '스킬 카드를 쓰면 여기에 들어가고, 전투에서 저절로 쓴다', a + 60, y - 4); continue; }
    const S = SKILLS[k.id], n = R.skillNow(run, k, st), ready = !live || live.t <= 0, g = GRADE_COLORS[gradeOf(k.lv)]; rect(a, y, 48, 48, ready && live ? '#fff0b0' : g); rect(a + 2, y + 2, 44, 44, tone(S.color, -0.25)); rect(a + 2, y + 2, 44, 14, tone(S.color, 0.1)); ui.icon(S.icon, a + 10, y + 9, 2);
    if (live && !ready) { const h = Math.round(44 * Math.min(1, live.t / live.cd)); ctx.globalAlpha = 0.5; rect(a + 2, y + 2, 44, 44, '#0c0a14'); rect(a + 2, y + 46 - h, 44, h, '#0c0a14'); ctx.globalAlpha = 1; rect(a + 2, y + 46 - h, 44, 1, '#c8e8ff'); text(live.t < 1 ? live.t.toFixed(1) : Math.ceil(live.t), a + 25, y + 16, { align: 'center', size: 14, bold: true, scale: 1 }); if (live.cd - live.t < 0.3) { ctx.globalAlpha = 1 - (live.cd - live.t) / 0.3; rect(a - 3, y - 3, 54, 54, '#ffffff'); ctx.globalAlpha = 1; } }
    text(`Lv.${k.lv}`, a + 45, y + 36, { align: 'right', size: 11, color: '#fff4c0' }); if (ui.inside(a, y, 50, 48)) { ui.point(true); ui.tip(`${S.name} Lv.${k.lv}`, `${S.desc}\n피해: 공격력의 ${Math.round(n.v * 100)}%\n재사용 시간 ${n.cd.toFixed(1)}초`, a + 60, y - 4); }
  }
}
/** 주인공의 체력. 보호막은 위에 겹친다 */
export function drawLife(B, x, y, w) { const h = B.hero, k = Math.max(0, h.hp / h.max); rect(x - 1, y - 1, w + 2, 18, C.ink); rect(x, y, w, 16, C.line); rect(x + 1, y + 1, w - 2, 14, '#3a1c24'); const col = k > 0.5 ? '#58b848' : k > 0.25 ? '#e0a030' : '#e04838'; rect(x + 1, y + 1, (w - 2) * k, 14, col); rect(x + 1, y + 1, (w - 2) * k, 4, tone(col, 0.35)); if (h.ward > 0) rect(x + 1, y + 11, (w - 2) * Math.min(1, h.ward / h.max), 4, '#a8d8fc'); text(`${short(Math.max(0, h.hp))} / ${short(h.max)}`, x + w / 2, y + 3, { align: 'center', size: 11 }); }
/** 이번 라운드의 적을 한 줄로 */
export function drawFoes(run, x, y) { const E = R.encounter(run), T = NODES[E.type], l = Object.entries(E.total).sort(([a], [b]) => ENEMIES[b].cost ? -1 : 1); const s = l.slice(0, 4).map(([k, n]) => `${ENEMIES[k].name}${n > 1 ? ` ${n}` : ''}`).join(', '), w = Math.max(ui.wide(s, 11), 90) + 18; panel(x - w, y, w, 34, { alpha: 0.82, edge: T.color }); text(`${R.roundOf(run)}라운드 ${T.name}`, x - 9, y + 6, { align: 'right', color: T.color }); text(s, x - 9, y + 20, { align: 'right', size: 11 }); }

// ---- 유물 고르기 -----------------------------------------------------------------------------------------------------
const deal = { of: null, l: [] };
/** 고른 번호, 'reroll' 또는 null */
export function drawRelicPick(run, t, dt) {
  shade(0.66); if (deal.of !== run.choices) { deal.of = run.choices; deal.l = run.choices.map((_, i) => ({ y: -220, s: 1, rot: (i - 1) * 0.3, wait: i * 0.09 })); } let out = null; ui.banner('유물 하나를 고르세요', 320, 64);
  run.choices.forEach((id, i) => {
    const T = RELICS[id], c = RANKS[T.rank], o = deal.l[i], n = run.choices.length, x = 320 + (i - (n - 1) / 2) * 172, over = o.wait <= 0 && ui.inside(x - 76, 98, 152, 190); if ((o.wait -= dt) <= 0) { spring(o, 'y', over ? 184 : 192, dt, 190, 15); spring(o, 'rot', 0, dt, 200, 12); spring(o, 's', over ? 1.05 : 1, dt, 300, 13); }
    if (T.rank === 'S') { ctx.save(); ctx.beginPath(); ctx.rect(x - 90, 60, 180, 260); ctx.clip(); rays(x, o.y, c, t * 0.5, 0.25); ctx.restore(); }
    ctx.save(); ctx.translate(x, o.y); ctx.rotate(Math.abs(o.rot) < 0.004 ? 0 : o.rot); if (Math.abs(o.s - 1) > 0.004) ctx.scale(o.s, o.s); panel(-76, -94, 152, 188, { fill: tone(c, -0.72), edge: c, alpha: 1, glow: over }); text(T.rank, -62, -84, { size: 14, bold: true, scale: 2, color: c }); text('급', -38, -70, { size: 11, color: c });
    rect(-36, -52, 72, 64, C.ink); rect(-35, -51, 70, 62, tone(c, -0.5)); rect(-35, -51, 70, 22, tone(c, -0.35)); ui.icon(T.icon, -28, -48, 4); text(T.name, 0, 20, { align: 'center', bold: true, color: tone(c, 0.35) }); ui.wrap(T.desc, 134, 11).forEach((l, k) => text(l, 0, 38 + k * 13, { align: 'center', size: 11 })); ctx.restore();
    if (over) { ui.point(true); if (ptr.click) { ptr.used = true; out = i; } }
  });
  if (run.rerolls > 0 && button(`다시 뽑기 (${run.rerolls})`, 265, 304, 110, 28)) out = 'reroll'; return out;
}
/** 고른 유물이 날아가기 시작하는 곳 */
export const relicAt = (i, n) => ({ x: 320 + (i - (n - 1) / 2) * 172, y: 170 });

// ---- 스킬 바꾸기 -----------------------------------------------------------------------------------------------------
/** 자리(0, 1), 'absorb', 'back' 또는 null */
export function drawSwap(run, c, t) {
  shade(0.72); ui.banner('어떤 스킬과 바꿀까요?', 320, 56); let out = null; ctx.save(); ctx.translate(122, 196 + Math.sin(t * 3) * 3); ctx.drawImage(face(c), -54, -74, 108, 148); ctx.restore(); text('→', 196, 186, { size: 14, bold: true, scale: 2, color: C.gold });
  run.skills.forEach((k, i) => { const x = 236 + i * 126, S = SKILLS[k.id], n = R.skillNow(run, k), over = ui.inside(x, 104, 118, 176); panel(x, 104 - (over ? 3 : 0), 118, 176, { fill: tone(S.color, -0.55), edge: over ? '#ffe08c' : C.line, alpha: 1, glow: over }); const y = 104 - (over ? 3 : 0); text(`${S.name} Lv.${k.lv}`, x + 59, y + 11, { align: 'center' }); rect(x + 35, y + 28, 48, 48, C.ink); rect(x + 36, y + 29, 46, 46, tone(S.color, -0.2)); ui.icon(S.icon, x + 38, y + 31, 3); ui.wrap(S.desc, 100, 11).slice(0, 4).forEach((l, j) => text(l, x + 59, y + 84 + j * 13, { align: 'center', size: 11 })); text(`피해 ${Math.round(n.v * 100)}%, ${n.cd.toFixed(1)}초`, x + 59, y + 138, { align: 'center', size: 11, color: C.dim }); text('이 스킬과 바꾸기', x + 59, y + 156, { align: 'center', size: 11, color: over ? '#ffe08c' : C.gold }); if (over) { ui.point(true); if (ptr.click) { ptr.used = true; out = i; } } });
  const a = R.absorbOf(c); panel(488, 104, 118, 176, { fill: '#30243c', alpha: 1 }); text('흡수하기', 547, 115, { align: 'center' }); rect(523, 132, 48, 48, C.ink); rect(524, 133, 46, 46, '#4c3478'); ui.icon('soul', 526, 135, 3); ui.wrap(`배우지 않고 ${R.descOf(a)}`, 100, 11).forEach((l, j) => text(l, 547, 188 + j * 13, { align: 'center', size: 11 })); if (button('흡수', 508, 246, 78, 26, { fill: '#6c44a8' })) out = 'absorb';
  text('바꾼 스킬은 카드가 되어 손으로 돌아옵니다', 361, 290, { align: 'center', size: 11, color: C.dim }); if (button('취소', 280, 312, 80, 28)) out = 'back'; return out;
}

// ---- 딜미터기 --------------------------------------------------------------------------------------------------------
const OWN = { atk: { name: '기본 공격', icon: 'atk', color: '#7c8ca0' } };
/** 이번 전투에서 무엇이 가장 많이 때렸나. 제목을 누르면 접힌다 */
export function drawMeter(B) {
  const all = [...B.dmg].sort((a, b) => b[1] - a[1]), l = save.meter ? all.slice(0, 5) : [], sum = all.reduce((a, [, v]) => a + v, 0), w = 112, h = 15 + l.length * 13, x = W - w - 4, y = 356 - h;
  ctx.globalAlpha = 0.66; rect(x, y, w, h, C.ink); ctx.globalAlpha = 1; rect(x, y, w, 1, '#a07848'); const head = ui.inside(x, y - (ui.touch ? 6 : 0), w, ui.touch ? 22 : 14); text('딜미터기', x + 4, y + 3, { size: 11, color: head ? '#fff0b0' : C.gold }); text(save.meter ? '-' : '+', x + w - 5, y + 3, { size: 11, align: 'right', color: C.dim });
  l.forEach(([id, v], i) => {
    const T = OWN[id] ?? SKILLS[id] ?? RELICS[id], col = T.color ?? RANKS[T.rank], yy = y + 14 + i * 13, bar = Math.max(1, Math.round((52 * v) / l[0][1])); ui.icon(T.icon, x + 3, yy - 1); rect(x + 20, yy + 1, 54, 9, C.ink); rect(x + 21, yy + 2, bar, 7, tone(col, 0.15)); rect(x + 21, yy + 2, bar, 2, tone(col, 0.5)); text(short(v), x + w - 3, yy, { size: 11, align: 'right' });
    if (ui.inside(x, yy, w, 13)) { ui.point(true); ui.tip(T.name, `이번 전투 피해 ${short(v)} (${Math.round((v / sum) * 100)}%)\n초당 ${short(v / Math.max(1, B.t))}`, x + w / 2, yy - 4); }
  });
  if (head) { ui.point(); if (ptr.click) { save.meter = !save.meter; keep(); } }
}

// ---- 크게 알리기 -----------------------------------------------------------------------------------------------------
const rays = (x, y, color, turn, a) => { ctx.globalAlpha = a; ctx.fillStyle = color; for (let i = 0; i < 12; i++) { const q = turn + (i * Math.PI) / 6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(q) * 420, y + Math.sin(q) * 420); ctx.lineTo(x + Math.cos(q + 0.24) * 420, y + Math.sin(q + 0.24) * 420); ctx.fill(); } ctx.globalAlpha = 1; };
export const SHOW = 1.7;
/** S급 유물을 얻으면: 번쩍이고, 글자가 내리꽂히고, 불꽃이 튄다. o = { title, color, line, t } */
export function drawCheer({ title, color, line, t }) {
  const a = Math.max(0, Math.min(1, t * 14, (SHOW - t) * 5)), y = 96, k = 1 + 2.4 * Math.max(0, 1 - t * 7) ** 2; ctx.globalAlpha = 0.5 * a; rect(0, 0, 640, 360, C.ink); rays(320, y + 34, color, t * 0.7, 0.2 * a); ctx.globalAlpha = 0.82 * a; rect(0, y, 640, 77, C.ink); ctx.globalAlpha = a; rect(0, y, 640, 2, color); rect(0, y + 75, 640, 2, color);
  for (let i = 0; i < 48; i++) { const q = i * 2.4, v = 130 + ((i * 53) % 170), s = i % 3 ? 3 : 5, u = Math.max(0, t - 0.12); ctx.globalAlpha = a * Math.max(0, 1 - u / 1.1); rect(320 + Math.cos(q) * v * u * 1.6, y + 30 + Math.sin(q) * v * u + 130 * u * u, s, s, i % 2 ? color : '#fff4c0'); }
  ctx.globalAlpha = a; ctx.save(); ctx.translate(320, y + 28); ctx.scale(k, k); text(title, 0, -21, { align: 'center', scale: 3, size: 14, color }); ctx.restore(); text(line, 320, y + 57, { align: 'center' }); if (t < 0.16) { ctx.globalAlpha = 0.75 * (1 - t / 0.16); rect(0, 0, 640, 360, '#ffffff'); } ctx.globalAlpha = 1;
}
