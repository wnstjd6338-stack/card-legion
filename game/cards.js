// 손에 든 카드: 용수철처럼 움직이는 부채꼴 손패, 끌어서 쓰기, 쓴 카드가 빙글빙글 돌며 주인공에게 빨려 들어가는 연출.
// 규칙은 rules.js에 있고, 여기서는 보이는 것과 손짓만 다룬다.
import { GRADE_COLORS, RANKS, RELICS, SKILLS, gradeOf } from './data.js';
import * as R from './rules.js';
import * as ui from './ui.js';

const { C, ptr, tone, text, rect } = ui, CW = 100, CH = 140, PAD = 4, REST = 0.8, MID = 338, LINE = 262;          // LINE보다 위로 끌어 올려 놓으면 쓴다
/** list = 손에 든 카드의 움직임, held = 잡은 카드, up = 손가락으로 한 번 눌러 올려 둔 카드, gone = 주인공에게 날아가는 카드, squash = 주인공이 꿀꺽하는 출렁임 */
export const H = { list: [], held: null, up: null, hot: null, gone: [], bits: [], words: [], squash: { p: 0, v: 0 } };
export function reset() { Object.assign(H, { list: [], held: null, up: null, hot: null, gone: [], bits: [], words: [], squash: { p: 0, v: 0 } }); }

/** 용수철 한 걸음. k가 크면 빠르고, c가 작으면 더 출렁인다 */
export function spring(o, key, to, dt, k = 230, c = 17) { const v = key + 'v'; o[v] = (o[v] ?? 0) + ((to - o[key]) * k - (o[v] ?? 0) * c) * dt; o[key] += o[v] * dt; }

// ---- 카드 그림 -------------------------------------------------------------------------------------------------------
const faces = new Map();
/** 카드 앞면. 한 번 그려 두고 돌리고 늘려 쓴다 */
export function face(c) {
  const key = c.id + c.lv; let f = faces.get(key); if (f) return f; const T = R.infoOf(c), skill = R.isSkill(c), g = GRADE_COLORS[gradeOf(c.lv)];
  f = ui.bake(CW + PAD * 2, CH + PAD * 2, () => {
    const x = PAD, y = PAD; ui.panel(x, y, CW, CH, { fill: tone(T.color, -0.5), edge: g, alpha: 1 }); text(T.name, x + CW / 2, y + 8, { align: 'center', bold: true, color: '#fff4d8' });
    rect(x + 9, y + 23, 82, 48, C.ink); for (let i = 0; i < 6; i++) rect(x + 10, y + 24 + i * 8, 80, 8, tone(T.color, 0.2 - i * 0.1)); for (let i = 0; i < 10; i++) { ui.ctx.globalAlpha = 0.14; rect(x + 10 + ((i * 37) % 76), y + 25 + ((i * 23) % 42), 3, 3, '#ffffff'); } ui.ctx.globalAlpha = 1;
    if (skill) { rect(x + 28, y + 25, 44, 44, C.ink); rect(x + 29, y + 26, 42, 42, tone(T.color, -0.3)); } ui.icon(T.icon, x + 29, y + 26, 3); const label = skill ? '스킬' : '강화', name = R.gradeName(c), w = ui.wide(`${label} ${name}`, 11) + 12; rect(x + (CW - w) / 2, y + 73, w, 14, C.ink); rect(x + (CW - w) / 2 + 1, y + 74, w - 2, 12, tone(g, -0.55)); text(`${label} ${name}`, x + CW / 2, y + 75, { align: 'center', size: 11, color: g });
    ui.wrap(R.descOf(c), 88, 11).slice(0, 4).forEach((l, i, a) => text(l, x + CW / 2, y + 92 + (a.length < 3 ? 7 : 0) + i * (a.length > 3 ? 11 : 13), { align: 'center', size: 11 }));
  }); faces.set(key, f); return f;
}
const relicFace = (id) => faces.get(id) ?? faces.set(id, ui.bake(44, 44, () => { ui.panel(3, 3, 38, 38, { fill: tone(RANKS[RELICS[id].rank], -0.6), edge: RANKS[RELICS[id].rank], alpha: 1 }); ui.icon(RELICS[id].icon, 8, 8, 2); })).get(id);
/** 가운데가 (x, y)인 그림. 움직이는 쪽으로 늘어난다 */
function put(img, x, y, rot, sx, sy = sx) { const c = ui.ctx, w = img.width / ui.K, h = img.height / ui.K, still = Math.abs(rot) < 0.004 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01; c.save(); c.translate(still ? Math.round(x) : x, still ? Math.round(y) : y); if (!still) { c.rotate(rot); c.scale(sx, sy); c.imageSmoothingEnabled = true; } c.drawImage(img, -w / 2, -h / 2, w, h); c.restore(); }

// ---- 움직임 ----------------------------------------------------------------------------------------------------------
/** 카드가 있을 자리 */
function seat(i, n, hot) { const gap = Math.min(68, 364 / Math.max(1, n)), off = i - (n - 1) / 2, push = hot >= 0 && hot !== i ? (Math.sign(i - hot) * Math.max(0, 30 - Math.abs(i - hot) * 8) * Math.min(1, 1.3 - gap / 90)) : 0; return { x: MID + off * gap + push, y: 344 + Math.min(16, off * off * 1.3), rot: off * Math.min(0.075, 0.32 / n) }; }
/** 새 카드가 나타날 곳을 정해 손패를 규칙과 맞춘다. from = [x, y] */
export function sync(run, from = [470, 190]) { let k = 0; H.list = run.hand.map((c) => H.list.find((o) => o.uid === c.uid) ?? { uid: c.uid, c, x: from[0] + ((k * 47) % 90) - 45, y: from[1], rot: -2.4, s: 0.12, wait: 0.12 + k++ * 0.15, born: true }); }
export function update(run, dt, open, sound) {
  if (open && H.list.length !== run.hand.length) sync(run); const n = H.list.length, hot = H.list.findIndex((o) => o.uid === H.hot), q = H.squash; q.v += (-q.p * 420 - q.v * 13) * dt; q.p += q.v * dt;
  H.list.forEach((o, i) => {
    if (o.wait > 0) { if ((o.wait -= dt) <= 0) { o.yv = -520; o.xv = (MID - o.x) * 0.6; sound('flick'); if (o.c.lv > 2) sound('bell'); burst(o.x, o.y, 12, GRADE_COLORS[gradeOf(o.c.lv)]); } return; }
    const p = seat(i, n, hot), mine = H.held?.uid === o.uid;
    if (mine) { spring(o, 'x', ptr.x - H.held.dx, dt, 620, 27); spring(o, 'y', ptr.y - H.held.dy, dt, 620, 27); spring(o, 's', o.y < LINE ? 1.1 : 1.02, dt, 300, 14); spring(o, 'rot', Math.max(-0.5, Math.min(0.5, (o.xv ?? 0) * 0.0011)), dt, 260, 15); return; }
    const lift = i === hot && open; spring(o, 'x', p.x, dt, 210, 18); spring(o, 'y', open ? (lift ? 286 : p.y) : 452, dt, lift ? 330 : 210, lift ? 21 : 18); spring(o, 'rot', lift ? 0 : p.rot, dt, 240, 15); spring(o, 's', lift ? 1 : REST, dt, 320, 17);
    if (lift && Math.abs(o.y - 286) < 0.4 && Math.abs(o.yv) < 6 && Math.abs(o.s - 1) < 0.006 && Math.abs(o.x - p.x) < 0.5) Object.assign(o, { y: 286, yv: 0, s: 1, sv: 0, rot: 0, rotv: 0 });          // 다 올라오면 글자가 또렷하게 멈춘다
  });
  for (const g of H.gone) {
    g.t += dt; const POP = 0.2, FLY = 0.62; if (g.t < POP) { const u = g.t / POP, b = 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2; g.x = g.x0; g.y = g.y0 - g.up * b; g.s = g.s0 + (1.18 - g.s0) * b; g.rot = g.r0 * (1 - u) - 0.16 * u; continue; }
    const u = Math.min(1, (g.t - POP) / FLY), k = u ** 2.4, a = k * Math.PI * 1.5, bx = g.x0 + (g.tx - g.x0) * k, by = g.y0 - g.up + (g.ty - g.y0 + g.up) * k, w = (1 - k) * Math.sin(u * Math.PI) * 64; g.px = g.x; g.py = g.y; g.x = bx + Math.sin(a) * w; g.y = by - Math.cos(a) * w * (g.y0 < 230 ? -0.6 : 1); g.rot = -0.16 + u * u * Math.PI * 7; g.s = 1.18 * (1 - k) ** 1.05 + 0.05;
    if (Math.random() < dt * 90) H.bits.push({ x: g.x + (Math.random() - 0.5) * 50 * g.s, y: g.y + (Math.random() - 0.5) * 60 * g.s, vx: 0, vy: -20, t: 0, life: 0.45, c: Math.random() < 0.4 ? '#ffffff' : g.color, s: 3 });
    if (u >= 1) { g.done = true; q.v += 7.5; burst(g.tx, g.ty, 26, g.color); H.words.push({ s: g.say, x: Math.max(g.tx, 142 + ui.wide(g.say) / 2), y: g.ty - 52 - H.words.length * 14, t: 0, c: g.color }); sound('gulp'); sound('up1'); g.then?.(); }
  }
  H.gone = H.gone.filter((g) => !g.done); for (const b of H.bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 3 * dt; b.vy += 160 * dt; } H.bits = H.bits.filter((b) => b.t < b.life); for (const w of H.words) w.t += dt; H.words = H.words.filter((w) => w.t < 1.5);
}
const burst = (x, y, n, c) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 40 + Math.random() * 130; H.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, t: 0, life: 0.35 + Math.random() * 0.4, c: i % 3 ? c : '#ffffff', s: i % 4 ? 2 : 4 }); } };
/** 그림을 주인공에게 날려 보낸다. say = 빨려 들어간 뒤 떠오르는 말 */
export function send(img, o, to, color, say, sound, then) { H.gone.push({ img, up: Math.max(0, Math.min(40, o.y - 100)), x0: o.x, y0: o.y, r0: o.rot ?? 0, s0: o.s ?? 1, x: o.x, y: o.y, rot: o.rot ?? 0, s: o.s ?? 1, t: 0, tx: to[0], ty: to[1], color, say, then }); sound('whirr'); }
export const sendRelic = (id, from, to, sound, then) => send(relicFace(id), { ...from, s: 2 }, to, RANKS[RELICS[id].rank], RELICS[id].name, sound, then);

// ---- 손짓과 그리기 ---------------------------------------------------------------------------------------------------
/** 손패를 그린다. 쓰려고 놓은 카드의 uid 또는 null. open = 지금 카드를 쓸 수 있다 */
export function draw(open, sound) {
  let out = null; const n = H.list.length, was = H.hot; H.hot = null;
  if (open && !H.held) {                                                          // 올라온 카드 위에 있으면 그대로, 아니면 부채꼴에서 가장 가까운 카드
    const on = H.list.find((o) => o.uid === was), inCard = on && Math.abs(ptr.x - on.x) < 52 && ptr.y > 214, gap = Math.min(68, 364 / Math.max(1, n));
    if (inCard && !(ptr.y > 296 && Math.abs(ptr.x - on.x) > gap * 0.62)) H.hot = was; else if (ptr.y > 296) { let best = null, bd = Math.max(38, gap * 0.6); H.list.forEach((o, i) => { const d = Math.abs(ptr.x - seat(i, n, -1).x); if (d < bd && !(o.wait > 0)) { bd = d; best = o.uid; } }); H.hot = best; }
    if (ui.touch && H.hot === null && !(ptr.click || ptr.held)) H.hot = H.up;
    if (H.hot !== was && H.hot !== null) sound('flick'); if (H.hot !== null && !ui.touch) ui.point(true);
    if (ptr.click && H.hot !== null) { const o = H.list.find((q) => q.uid === H.hot); ptr.used = true; H.held = { uid: o.uid, dx: ptr.x - o.x, dy: ptr.y - o.y, x: ptr.x, y: ptr.y, far: false, again: H.up === o.uid }; } else if (ptr.click) H.up = null;
  } else if (H.held) {
    H.hot = H.held.uid; const o = H.list.find((q) => q.uid === H.held.uid); if (Math.hypot(ptr.x - H.held.x, ptr.y - H.held.y) > 7) H.held.far = true;
    if (!o || !open) H.held = null; else if (ptr.up || !ptr.held) { const { far, again } = H.held; H.held = null; if (far ? ptr.y < LINE && ptr.x >= 0 : !ui.touch || again) { out = o.uid; H.up = null; } else H.up = far ? null : o.uid; }
  }
  const one = (o) => { if (o.wait > 0) return; const hot = o.uid === H.hot, st = Math.max(-0.16, Math.min(0.16, (o.yv ?? 0) / 3200)) * (hot && Math.abs(o.yv) < 8 ? 0 : 1), x = o.x, y = o.y; if (y > 430) return;
    if (hot || o.c.lv > 2) { const c = ui.ctx, g = hot ? '#fff0b0' : GRADE_COLORS[2]; c.save(); c.translate(x, y); c.rotate(o.rot); c.scale(o.s * (1 - Math.abs(st)), o.s * (1 + Math.abs(st))); c.globalAlpha = hot ? 0.5 : 0.28; c.fillStyle = g; c.fillRect(-CW / 2 - 4, -CH / 2 - 4, CW + 8, CH + 8); c.restore(); }
    put(face(o.c), x, y, o.rot, o.s * (1 - Math.abs(st)), o.s * (1 + Math.abs(st))); };
  for (const o of H.list) if (o.uid !== H.hot) one(o); if (H.held) { const c = ui.ctx; c.globalAlpha = 0.5; for (let x = 150; x < 540; x += 12) rect(x, LINE - 8, 7, 2, ptr.y < LINE ? C.good : C.gold); c.globalAlpha = 1; text(ptr.y < LINE ? '놓으면 사용합니다' : '이 선 위에 놓으면 사용합니다', MID, LINE - 24, { align: 'center', size: 11, color: ptr.y < LINE ? C.good : C.gold }); }
  const top = H.list.find((o) => o.uid === H.hot); if (top) one(top); return out;
}
/** 날아가는 카드, 불티, 떠오르는 말: 손패보다 위에 그린다 */
export function drawGone() {
  const c = ui.ctx; for (const g of H.gone) { if (g.px !== undefined) for (let i = 3; i > 0; i--) { c.globalAlpha = 0.16; put(g.img, g.x - (g.x - g.px) * i * 1.6, g.y - (g.y - g.py) * i * 1.6, g.rot - i * 0.3, g.s * 0.96); } c.globalAlpha = 1; put(g.img, g.x, g.y, g.rot, g.s); }
  for (const b of H.bits) { c.globalAlpha = Math.min(1, (1 - b.t / b.life) * 2); rect(b.x - b.s / 2, b.y - b.s / 2, b.s, b.s, b.c); } c.globalAlpha = 1;
  for (const w of H.words) { const k = 1 + 0.7 * Math.exp(-w.t * 9) * Math.cos(w.t * 26); c.save(); c.globalAlpha = Math.min(1, (1.5 - w.t) * 3); c.translate(w.x, w.y - 16 * (1 - Math.exp(-w.t * 4))); c.scale(k, k); text(w.s, 0, -7, { align: 'center', bold: true, color: tone(w.c, 0.55) }); c.restore(); } c.globalAlpha = 1;
}
