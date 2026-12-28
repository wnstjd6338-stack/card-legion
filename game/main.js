// 카드 군단: 화면 흐름 (대기화면 → 다트 → 배치 → 전투 → 타일 → 상점 → 다음 라운드) 과 그리기.
import { createApp, setFrame } from '../engine/pixelcore.js';
import * as font from '../engine/ui/font.js';
import { act } from './stageart.js';
import { pose, bodyOf, warmUp, GROUND } from './art.js';
import { save, keep } from './store.js';
import { CAMP, drawFire, drawLobby, drawTraits, drawSettings } from './lobby.js';
import { createFx, createSound } from './fx.js';
import * as R from './rules.js';
import { createBattle } from './battle.js';
import { GRADES, CHAPTERS, TOTAL, SOULS, NODES, TRAPS, HANDS, UNITS, RELICS } from './data.js';
import { D, fly, reset } from './darts.js';
import * as S from './screens.js';
import * as bot from './bot.js';
import * as ui from './ui.js';
import { mountTurn, turning } from './mobile.js';

const { C, text, button, panel, rect, W, H, ctx } = ui;
setFrame(W, H);
const sound = createSound(), Q = new URLSearchParams(location.search), MID = W / 2;

/** view = 'title' | 'traits' | 'settings' | 'run'. battle은 전투 중에만 있다. call = 라운드 이름을 크게 보여주는 남은 시간 */
const G = { view: 'title', run: save.run, battle: null, paused: false, fx: createFx(), t: 0, act: -1, note: '', noteT: 0, gained: 0, botT: 0, call: 0 };
const say = (m) => { G.note = m; G.noteT = 2.2; };
const ended = () => G.run.phase === 'over' || G.run.phase === 'clear', where = () => (G.view !== 'run' ? G.view : G.run.phase), halted = () => G.paused || turning();
const persist = () => { save.run = G.run && !ended() ? G.run : null; keep(); };
/** 다트 화면을 보여주는 중인가: 마지막 다트가 꽂힌 것을 잠깐 보여주고 배치로 넘어간다 */
const throwing = () => G.run.phase === 'dart' || (G.run.phase === 'place' && (!!D.fly || D.hold > 0 || !!D.hand));
function setAct(app, i) {
  if (G.act === i) return;
  G.act = i; GROUND.shade = GROUND.of[i]; const A = act(i);
  app.renderer.setEnvironment(A.env); app.renderer.preloadPalette(A.palette); app.setLayers(A.baked);
}
function newRun() { G.run = R.createRun(Number(Q.get('seed')) || (Date.now() & 0x7fffffff), save.traits); G.gained = 0; enterRun(); }
/** 도전으로 들어간다. 싸우다 나간 전투는 배치부터 다시 */
function enterRun() { const r = G.run; if (r.phase === 'wave') r.phase = 'place'; for (const o of [...r.units, ...r.traps]) R.place(r, o, o.x, o.y); G.paused = false; S.drag.it = null; G.fx = createFx(); reset(); G.battle = null; G.view = 'run'; sound.play('pick'); persist(); }
function toLobby() { persist(); G.battle = null; G.view = 'title'; if (G.run && ended()) G.run = null; sound.play('pick'); }
function startWave() { const r = G.run, enc = R.startWave(r); if (!enc) return; S.drag.it = null; G.fx = createFx(); G.battle = createBattle(r, r.seed + R.roundOf(r) * 31 + r.tries * 7, enc); G.call = 1.6; sound.play(enc.type === 'boss' ? 'boom' : 'bell'); persist(); }
function settle() {
  const r = G.run, B = G.battle, { win } = B.over, type = R.typeOf(r), round = R.roundOf(r), hearts = r.hearts; R.settle(r, win, B.kills, B.gold); G.battle = null; reset(); sound.play(win ? 'win' : 'lose');
  if (win) { const s = SOULS[type] ?? 0; save.souls += s; G.gained += s; save.best = Math.max(save.best, round); if (r.hearts > hearts) say('보스 격파! 목숨을 하나 되찾았습니다'); if (r.phase === 'clear') save.clears++; } persist();
}
/** 크게 알린다. 소리는 낮은 울림에서 높은 음으로 올라간다 */
function cheer(title, color, lines) { D.hand = { title, color, lines, t: 0 }; ['boom', 'up1', 'up2', 'up3', 'win'].forEach((s, i) => setTimeout(() => sound.play(s), i * 90)); }
function legendAct(o) { const r = G.run, id = r.legends[o]; if (!R.takeLegend(r, o === 'skip' ? null : o)) return; if (id) cheer(RELICS[id].name, '#ff6088', [RELICS[id].desc]); else sound.play('pick'); persist(); }
function tileAct(o) {
  const r = G.run; if (o === 'reroll') { if (R.reroll(r)) sound.play('leap'); return persist(); } if (o === 'skip') { R.skipTile(r); sound.play('pick'); } else { const tile = r.offer[o[0]], was = r.board[o[1]], what = R.putTile(r, ...o), kind = R.infoOf(tile).name; if (!what) return; sound.play(what === 'swap' ? 'pick' : 'heal'); say(what === 'up' ? `모든 ${kind}의 능력치 +20%!` : what === 'rise' ? `모든 ${kind} 승급: ${GRADES[r.board[o[1]].g]}!` : `${R.infoOf(was).name} 칸이 ${kind} 칸으로 바뀌었습니다`); }
  save.guide = false; if (r.phase === 'shop') { S.shelf.at = null; sound.play('bell'); } reset(); persist();
}
function shopAct(o) { const r = G.run; if (o === 'leave') { R.leaveShop(r); reset(); sound.play('pick'); } else if (o === 'restock') { if (R.restock(r)) sound.play('leap'); } else if (o === 'drop' || o === 'copy') { D.cut = { how: o, at: -1 }; sound.play('pick'); } else if (R.buy(r, o)) sound.play('heal'); persist(); }
/** 상점에서 고른 칸을 지우거나 복사한다 */
function cutAct(o) {
  const r = G.run, { how } = D.cut; if (o === 'back') { D.cut = null; sound.play('pick'); return; } const c = r.board[o]; if (!R.editCell(r, how, o)) return;
  D.cut = null; sound.play(how === 'drop' ? 'hit' : 'heal'); say(`${R.nameOf(c)} 칸을 ${how === 'drop' ? '지웠습니다' : '복사했습니다'}. 이제 ${r.board.length}칸입니다`); persist();
}

function onKey(k) {
  const w = where();
  if (k === 'Escape') { if (w === 'traits' || w === 'settings') G.view = 'title'; else if (G.view === 'run') toLobby(); return; }
  if (w === 'title') { if (k === ' ' || k === 'Enter') { if (G.run) enterRun(); else newRun(); } return; }
  if (G.view !== 'run' || S.drag.it || S.T.drag) return; if (ended()) { if (k === 'Enter') toLobby(); return; }
  if (k === 'f' || k === 'ㄹ') cycleSpeed(); else if (k === 'p' || k === 'ㅔ') G.paused = !G.paused; else if (w === 'tile' && G.run.offer[Number(k) - 1]) S.T.at = Number(k) - 1; else if (k === 'Enter' || k === ' ') { if (w === 'place' && !throwing()) startWave(); else if (w === 'shop') { if (D.cut) cutAct('back'); else shopAct('leave'); } }
}
function cycleSpeed() { save.speed = save.speed === 1 ? 2 : save.speed === 2 ? 4 : 1; keep(); }

// ---- 장면 그리기 (픽셀코어) ---------------------------------------------------------------------------------------
const depth = (y) => (y > 300 ? 0.345 - (y - 340) * 0.0004 : 0.41 - ((y - 212) / 84) * 0.06);
function drawUnit(r, u) {
  const dying = u.dead ? Math.min(1, u.deadT / 0.35) : 0;
  if (u.hide > 0 && Math.floor(G.t * 12) % 3) return;                              // 은신한 시프
  if (u.dead && u.deadT > 0.4 && Math.floor(u.deadT * 16) % 2) return;             // 쓰러진 뒤 깜빡이며 사라진다
  const b = pose(u.look ?? u.kind, u.st.g ?? 0, { size: u.st.giant ? 2 : 1, t: u.frozen > 0 ? 0 : G.t + u.id * 0.7, walk: u.moving ? u.walk : -1, swing: u.swing, face: u.face, down: dying, rage: u.kind === 'demon' && u.hp < u.max * 0.4 });
  const x = Math.round(u.x - (u.kind === 'demon' ? 0 : u.face * dying * 4)), y = Math.round(u.y), z = depth(u.y);
  if (u.st.power && !u.st.clone && !u.dead) {                                       // 트리플을 맞춘 직업은 금빛 기운이 솟는다
    r.fx.style({ blend: 'alpha' }); const w = u.st.giant ? 28 : 15; r.fx.ellipse(x, y - 1, w, w * 0.42, 0xf0b040, 0.13); for (let i = 0; i < 7; i++) { const h = (G.t * 0.9 + i * 0.29) % 1; r.fx.rect(Math.round(x - w + ((i * 37) % (w * 2))), Math.round(y - h * w * 2.6), 2, 5, i % 2 ? 0xffe890 : 0xf0b040, 0.9 - h * 0.9); }
  }
  if (u.st.phoenix && !u.st.clone && !u.dead) { r.fx.style({ blend: 'alpha' }); r.fx.ellipse(x, y - 1, 20, 8, 0xff7020, 0.45); r.fx.ellipse(x, y - 1, 13, 5, 0xffc040, 0.5); for (let i = 0; i < 9; i++) { const h = (G.t * 0.9 + i * 0.23) % 1; r.fx.rect(Math.round(x - 20 + ((i * 17) % 41) + Math.sin(G.t * 5 + i) * 2), Math.round(y - 2 - h * 56), 3, 3, [0xff5030, 0xff9830, 0xffe070][i % 3], 0.95 - h * 0.9); } }          // 불사조 세트의 불티
  if (u.st.g === 5 && !u.st.clone && !u.dead) {                                     // 6성의 발밑에는 빛 고리가 돈다
    r.fx.style({ blend: 'alpha' }); const k = 1 + 0.06 * Math.sin(G.t * 4 + u.id); r.fx.ellipse(x, y - 1, 21 * k, 9 * k, 0xff6088, 0.3); r.fx.ellipse(x, y - 1, 13, 5, 0xfce078, 0.28);
    for (let i = 0; i < 6; i++) { const a = G.t * 1.8 + i * 1.047, h = ((G.t * 0.7 + i * 0.37) % 1) * 26; r.fx.rect(Math.round(x + Math.cos(a) * 21), Math.round(y - 2 + Math.sin(a) * 8 - h), 2, 3, i % 2 ? 0xfce078 : 0xff6088, 0.9 - h / 34); }
  }
  if (u.st.clone) { const a = 0.72; r.fx.style({ blend: 'alpha' }); b.paint({ rect: (x0, y0, w, h, c) => r.fx.rect(x0, y0, w, h, c, a) }, x, y); return; }
  b.draw(r, x, y, z);
  if (u.flash > 0) { r.batch.style({ z: z - 0.004, emis: 60 }); b.paint(r.batch, x, y, 0xfff4e8); r.batch.style({ emis: 0 }); }
}
function drawShot(r, s) {
  if (s.delay > 0) return;
  const total = Math.hypot(s.tx - s.x0, s.ty - s.y0) || 1, u = Math.min(1, Math.hypot(s.x - s.x0, s.y - s.y0) / total), arc = (s.look === 'arrow' || s.look === 'shell' || s.look === 'spear') && !s.hit.length ? Math.sin(u * Math.PI) * Math.min(s.look === 'shell' ? 70 : 26, total * (s.look === 'shell' ? 0.3 : 0.13)) : 0, y = s.y - arc;
  if (s.look === 'arrow') {
    const a = s.ang - (arc ? Math.cos(u * Math.PI) * 0.35 * Math.sign(Math.cos(s.ang)) : 0), c = Math.cos(a) * 6, d = Math.sin(a) * 6;
    r.batch.style({ z: 0.33, emis: 30, occ: 0 }); r.batch.line(s.x - c, y - d, s.x, y, 1, 0xf0ead4); r.batch.rect(Math.round(s.x) - 1, Math.round(y) - 1, 2, 2, 0xe0e8f0); r.batch.style({ emis: 0 });
  } else if (s.look === 'bolt') {
    const c = Math.cos(s.ang), d = Math.sin(s.ang); r.fx.style({ blend: 'alpha' }); r.fx.line(s.x - c * 60, y - d * 60, s.x, y, 3, 0xf0b838, 0.45); r.fx.line(s.x - c * 26, y - d * 26, s.x, y, 3, 0xfff4e8, 1);
  } else if (s.look === 'ray') {                                                      // 신궁의 빛의 화살
    const c = Math.cos(s.ang), d = Math.sin(s.ang), q = (a, b, w, col, o) => r.fx.line(s.x - c * a, y - d * a, s.x - c * b, y - d * b, w, col, o); r.fx.style({ blend: 'alpha' }); q(46, 0, 5, 0x58d8a0, 0.3); q(30, 0, 3, 0xc8ffd8, 0.7); q(16, -4, 2, 0xffffff, 1); r.fx.circle(s.x, y, 3, 0xfce48c, 0.9);
  } else if (s.look === 'spear' || s.look === 'dagger') {                          // 던진 창과 단검: 자루, 날, 뒤에 남는 바람 자국
    const c = Math.cos(s.ang), d = Math.sin(s.ang), L = s.look === 'spear' ? 20 : 8, q = (a, b, w, col, o = 1) => r.fx.line(s.x - c * a, y - d * a, s.x - c * b, y - d * b, w, col, o); r.fx.style({ blend: 'alpha' });
    q(L * 1.9, L, 2, 0xf4f0e0, 0.28); q(L + 1, -1, 4, 0x14101c); q(L, 0, 2, s.look === 'spear' ? 0xb88450 : 0x8c5c34); q(L * 0.34, -1, 2, s.crit ? 0xfce078 : 0xd4dee8); if (s.look === 'spear') q(L * 0.5, L * 0.36, 2, 0xcc4038);
  } else if (s.look === 'shuriken') {
    const a = G.t * 26, x = Math.round(s.x), yy = Math.round(y); r.fx.style({ blend: 'alpha' }); for (let i = 0; i < 4; i++) { const q = a + i * 1.571; r.fx.line(x, yy, x + Math.cos(q) * 5, yy + Math.sin(q) * 5, 2, 0x14101c, 1); r.fx.line(x, yy, x + Math.cos(q) * 4, yy + Math.sin(q) * 4, 1, 0xd4dee8, 1); }
  } else if (s.look === 'shell') {
    r.fx.style({ blend: 'alpha' }); r.fx.circle(s.x - Math.cos(s.ang) * 6, y + 1, 2, 0x9c8c70, 0.4); r.fx.circle(s.x, y, 3.5, 0x14101c, 1); r.fx.circle(s.x - 1, y - 1, 1.2, 0x98a8bc, 1);
  } else if (s.look === 'meteor') {
    const c = Math.cos(s.ang), d = Math.sin(s.ang); r.fx.style({ blend: 'alpha' }); r.fx.line(s.x - c * 54, y - d * 54, s.x, y, 5, 0xb83034, 0.4); r.fx.line(s.x - c * 34, y - d * 34, s.x, y, 7, 0xf07040, 0.7); r.fx.circle(s.x, y, 10, 0xf07040, 1); r.fx.circle(s.x, y, 6, 0xfff0b0, 1);
  } else {
    const col = { fire: [0xf07040, 0xfff0b0], hex: [0x74a83c, 0xd4f49c], dark: [0x481c74, 0xd4f49c], ice: [0x78c0f0, 0xffffff], light: [0xf0b838, 0xfff4e8] }[s.look] ?? [0x4474b0, 0xe0f0fc], k = s.look === 'fire' ? 3.6 : 2.6;
    r.fx.style({ blend: 'alpha' });
    for (let i = 3; i > 0; i--) r.fx.circle(s.x - Math.cos(s.ang) * i * 3, y - Math.sin(s.ang) * i * 3, k - i * 0.6, col[0], 0.6 - i * 0.13);
    r.fx.circle(s.x, y, k, col[0], 1); r.fx.circle(s.x, y, k * 0.5, col[1], 1);
  }
}
/** 길에 깔린 함정. z = { x, y, src: 타일, uses, hot = 방금 터졌다 } */
function drawTrap(r, z) {
  const b = r.batch, x = Math.round(z.x), y = Math.round(z.y), q = (a, c, w, h, col) => b.rect(x + a, y + c, w, h, col), off = z.uses === 0; b.style({ z: depth(z.y) + 0.004, occ: 0, emis: z.hot > 0 ? 160 : 0 });
  const plate = (c, d) => { q(-11, -4, 22, 8, 0x14101c); q(-13, -2, 26, 4, 0x14101c); q(-10, -3, 20, 6, c); q(-12, -1, 24, 2, c); q(-10, 2, 20, 1, d); };
  if (off) { q(-9, -1, 7, 2, 0x34343c); q(1, 1, 8, 2, 0x34343c); q(-2, -3, 4, 2, 0x34343c); b.style({ emis: 0 }); return; }
  switch (z.src.id) {
    case 'spike': plate(0x8c6038, 0x5c3c24); for (const [a, c] of [[-8, 0], [-3, -1], [2, 0], [7, -1], [-5, 2], [4, 2]]) { const h = z.hot > 0 ? 9 : 5; q(a - 1, c - h, 3, h, 0x14101c); q(a, c - h + 1, 1, h - 1, 0xf4f0e0); } break;
    case 'fire': plate(0x5c3c24, 0x34343c); for (let i = 0; i < 5; i++) { const a = -9 + i * 4, h = 3 + ((Math.floor(G.t * 9) + i * 3) % 4); q(a, -h, 3, h, 0xcc3c3c); q(a + 1, -h + 2, 1, h - 1, 0xfce48c); } break;
    case 'ice': plate(0xa8d8fc, 0x78c0f0); for (const [a, h] of [[-7, 5], [-1, 8], [5, 6]]) { q(a - 1, -h, 4, h, 0x14101c); q(a, -h + 1, 2, h - 1, 0xd4dee8); q(a, -h + 1, 1, 2, 0xfff4e8); } break;
    case 'tar': plate(0x34343c, 0x1c1c28); q(-7, -2, 6, 1, 0x8c6038); q(2, 0, 5, 1, 0x8c6038); q(-3 + (Math.floor(G.t * 2) % 3), -3, 3, 2, 0x5c3c24); break;
    default: plate(0x481c74, 0x2c1848); q(-6, -2, 12, 1, 0xd49cfc); q(-6, 1, 12, 1, 0xd49cfc); q(-1, -3, 2, 6, 0xd49cfc); if (Math.floor(G.t * 3) % 2) { q(-5, -7, 1, 2, 0xd49cfc); q(5, -9, 1, 2, 0xd49cfc); }
  } b.style({ emis: 0 });
}
/** 정령: 빛은 아군 위에, 어둠은 적 앞에 떠 있다. 싸우지도 맞지도 않는다 */
function drawSpirits(r, { light, dark }) {
  const one = (x0, y0, s, C, wing) => {
    const x = Math.round(x0 + Math.sin(G.t * 0.9 + x0) * 9), y = Math.round(y0 + Math.sin(G.t * 2.1 + x0) * 4), q = (a, b, w, h, c, o = 1) => r.fx.rect(x + a * 2, y + b * 2, w * 2, h * 2, c, o), f = Math.floor(G.t * 6) % 2; r.fx.style({ blend: 'alpha' }); r.fx.circle(x, y, 26 * s, C[1], 0.12); r.fx.circle(x, y, 18 * s, C[1], 0.2);
    for (const m of [-1, 1]) for (const [a, b, h] of wing) q(m > 0 ? a : -a - 2, b - f, 2, h, C[2], 0.85);
    q(-4, -5, 8, 11, 0x14101c); q(-5, -4, 10, 9, 0x14101c); q(-3, 6, 6, 1, 0x14101c); q(-1, 7, 2, 2 - f, 0x14101c); q(-3, -4, 6, 9, C[1]); q(-4, -3, 8, 7, C[1]); q(-3, -4, 4, 3, C[0]); q(-2, 5, 4, 1, C[2]); q(-3, 3, 6, 1, C[2]); q(-2, -1, 1, 2, C[3]); q(1, -1, 1, 2, C[3]);
    for (let i = 0; i < 5; i++) { const k = (G.t * 0.5 + i * 0.2) % 1; r.fx.rect(Math.round(x + Math.sin(i * 2.4 + G.t) * 20), Math.round(y + 14 + k * 22), 2, 2, C[i % 2], 0.9 - k * 0.9); }
  };
  if (light) one(96, 176, light > 0.1 ? 1.25 : 1, [0xffffff, 0xffe890, 0xa8f8f0, 0x3a2820], [[6, -4, 4], [8, -6, 4], [10, -7, 3]]);
  if (light > 0.1) r.fx.rect(88 + Math.round(Math.sin(G.t * 0.9 + 96) * 9), Math.round(158 + Math.sin(G.t * 2.1 + 96) * 4), 16, 2, 0xffd040, 1);
  if (dark) one(400, 172, 1.1, [0xb070f0, 0x5c2c94, 0x2c1848, 0xff5070], [[6, -5, 3], [8, -7, 5], [10, -4, 4]]);
}
/** 전투를 기다리는 아군과 적 */
const still = (r) => (u, i) => ({ id: u.uid ?? i, kind: u.id ?? u.kind, look: u.job ?? u.id ?? u.kind, x: u.x, y: u.y, face: u.kind ? -1 : 1, st: u.uid ? R.statsOf(r, u) : {}, walk: 0, moving: false, swing: -1, flash: 0, dead: false, frozen: 0 });
const cam = { x: 0, y: 0, shakeX: 0, shakeY: 0 };
const scene = {
  camera: cam,
  update(dt, app) {
    G.t += dt; G.noteT -= dt; G.call = Math.max(0, G.call - dt);
    setAct(app, G.view === 'run' ? G.run.ch : 0);
    if (Q.get('auto') && (G.botT -= dt) < 0) { G.botT = 0.4; if (G.view !== 'run') newRun(); else if (!ended() && !G.battle) { bot.manage(G.run); reset(); startWave(); } }
    if (G.view !== 'run' || ended()) { G.fx.update(dt); return; }
    const r = G.run, made = []; if (D.hand && !halted() && (D.hand.t += dt) > S.SHOW) D.hand = null;
    for (const { item, n, also, back, made: m } of halted() ? [] : fly(r, D.hand?.t < S.FREEZE ? 0 : dt)) { made.push(...m); sound.play('hit'); if (also.length) sound.play('magic'); if (n > 1) sound.play('win'); sound.play(['pick', 'pick', 'up1', 'up2', 'up3', 'win'][item.g]); say(`${R.titleOf(item)}${n > 1 ? ` x${n}` : ''}!${also.length ? ` 연쇄로 ${also.map((o) => R.nameOf(o.item)).join(', ')}도!` : ''}${back ? ' 다트가 돌아왔습니다' : ''}`); }
    if (made.length && made.every(([id]) => id === 'pair')) { say(`투페어! ${HANDS.pair.gain}`); sound.play('up1'); }          // 자주 뜨므로 작게 알린다
    else if (made.length) { const T = HANDS[made.at(-1)[0]]; cheer(`${T.name}!`, T.color, made.map(([id, c]) => `${c ? `${UNITS[c].name} ` : ''}${HANDS[id].name}: ${HANDS[id].gain}`)); }
    if (halted() || !G.battle) G.fx.update(dt);
    else for (let i = 0; i < save.speed && G.battle; i++) { G.battle.update(dt); G.fx.take(G.battle.events, sound.play); G.fx.update(dt); if (G.battle.over?.t > 1.1) settle(); }
    if (r.ch === CHAPTERS.length - 1) warmUp();
    const k = save.shake && G.battle ? G.fx.shake : 0; cam.shakeX = k ? Math.round(Math.sin(G.t * 71) * k) : 0; cam.shakeY = k ? Math.round(Math.cos(G.t * 57) * k * 0.6) : 0;
  },
  render(r) {
    if (G.act < 0) return;
    if (G.view !== 'run') { drawFire(r, G.t); for (const u of CAMP) drawUnit(r, u); return; }
    if (G.run.phase === 'place' && !throwing()) { for (const o of G.run.traps) drawTrap(r, { x: o.x, y: o.y, src: o }); for (const u of [...G.run.units, ...R.encounter(G.run).foes].map(still(G.run))) drawUnit(r, u); drawSpirits(r, R.spiritsOf(G.run)); }
    if (G.battle) {
      for (const z of G.battle.traps) drawTrap(r, z);
      for (const u of G.battle.units) drawUnit(r, u);
      drawSpirits(r, G.battle.spirits); for (const s of G.battle.shots) drawShot(r, s);
      r.fx.style({ blend: 'alpha' }); for (const u of G.battle.units) if (u.frozen > 0 && !u.dead) { const s = bodyOf(u.look, 0).size, k = Math.round(s * 0.42), h = Math.round(s * (u.st.boss ? 0.35 : 1)); r.fx.rect(Math.round(u.x - k), Math.round(u.y - h), k * 2, h + 2, 0x90d0fc, u.st.boss ? 0.5 : 0.26); r.fx.rect(Math.round(u.x - k + 3), Math.round(u.y - h + 4), 2, Math.round(h * 0.5), 0xffffff, 0.7); }
    }
    G.fx.draw(r);
    for (const l of act(G.act).lights) r.addLight({ ...l, intensity: l.intensity * (1 + 0.06 * Math.round(Math.sin(G.t * 9 + l.x))) });
  },
  drawUi(u) {
    if (G.view !== 'run') return;
    const bar = (x0, y0, h, big, hp, ward, mine) => { const w = big ? 26 : 16, x = Math.round(x0 - w / 2) - cam.x, y = Math.round(y0 - h - 5); u.rect(x - 1, y - 1, w + 2, 4, 0x14101c); u.rect(x, y, Math.max(1, Math.round(w * hp)), 2, mine ? 0x74c850 : 0xe85048); if (ward > 0) u.rect(x, y - 2, Math.max(1, Math.round(w * Math.min(1, ward))), 2, 0xa8d8fc); };
    if (!G.battle) return;
    for (const m of G.battle.units) {
      if (m.dead) continue; const h = bodyOf(m.look, m.st.g ?? 0).size * (m.st.giant ? 2 : 1);
      const marks = [[m.slow, 0x90a4e0], [m.poison, 0xa4e060], [m.burn, 0xf07040], [m.vulnT, 0xf088c0]].filter(([v]) => v > 0); if (m.side) marks.forEach(([, c], i) => { const x = Math.round(m.x - marks.length * 3 + i * 6), y = Math.round(m.y - h - 11); u.rect(x - 1, y - 1, 6, 6, 0x14101c); u.rect(x, y, 4, 4, c); });
      if (!m.st.boss && (m.hp < m.max || m.ward > 0)) bar(m.x, m.y, h, h > 50, m.hp / m.max, m.ward / m.max, !m.side);
    }
    for (const z of G.battle.traps) for (let i = 0, n = Math.min(3, z.uses); i < n; i++) { u.rect(Math.round(z.x) - n * 2 + i * 5 - 1, Math.round(z.y) + 6, 5, 5, 0x14101c); u.rect(Math.round(z.x) - n * 2 + i * 5, Math.round(z.y) + 7, 3, 3, z.uses === Infinity ? 0xff6088 : 0xf0c050); }
    if (save.nums) for (const n of G.fx.nums) font.draw(u, String(n.v), Math.round(n.x), Math.round(n.y - 14 * Math.min(1, n.t * 3)), { font: n.crit ? font.FONT_BOLD : font.FONT_TINY, color: n.c, outline: 0x14101c, align: 'center' });
  },
  inspect: () => ({ at: where(), round: G.run && R.roundOf(G.run), hearts: G.run?.hearts, units: G.run?.units.length, t: G.battle?.t }),
};

// ---- UI -------------------------------------------------------------------------------------------------------
function topBar() {
  const r = G.run, B = G.battle, L = 8, big = ui.touch, d = big ? 4 : 0, y2 = big ? 37 : 28, at = (a, b) => (big ? b : a); panel(0, 0, W, big ? 32 : 24, { alpha: 1 });
  text(CHAPTERS[r.ch].name, L, 7 + d, { color: C.gold, bold: true }); text(`${R.roundOf(r)} / ${TOTAL} 라운드`, L + 92, 7 + d); for (let i = 0; i < R.maxHearts(r); i++) { ctx.globalAlpha = i < r.hearts ? 1 : 0.2; ui.icon('hp', L + 190 + i * 14, 5 + d); } ctx.globalAlpha = 1; ui.icon('gold', L + 270, 5 + d); text(r.gold, L + 286, 7 + d, { color: C.gold });
  if (button(`x${save.speed}`, ...at([W - 126, 3, 30, 18], [W - 145, 2, 42, 28]))) cycleSpeed(); if (button(G.paused ? '계속' : '멈춤', ...at([W - 92, 3, 42, 18], [W - 99, 2, 47, 28]), G.paused ? { fill: '#8c4a2c' } : {})) G.paused = !G.paused; if (button('메뉴', ...at([W - 46, 3, 42, 18], [W - 49, 2, 47, 28]))) { toLobby(); return true; }
  S.drawRelics(r, L, y2); S.drawRounds(r, W - 178, y2 + 1); if (B || (r.phase === 'place' && !throwing())) S.drawHands(r, L, y2 + 23); if (!B) return false;
  const y = y2 + 24; text(`남은 적 ${B.alive(1).length} / ${B.total}`, W - 10, y + 4, { align: 'right', size: 11 });
  if (B.boss && !B.boss.dead) { const b = B.boss; panel(220, y, 200, 24, { alpha: 0.9 }); text(b.st.name, 320, y + 3, { size: 11, align: 'center', color: C.bad }); rect(228, y + 16, 184, 4, C.ink); rect(228, y + 16, (184 * Math.max(0, b.hp)) / b.max, 4, '#e85048'); }
}
function drawEnd(win) {
  const r = G.run; ctx.globalAlpha = 0.7; rect(0, 0, W, H, C.ink); ctx.globalAlpha = 1;
  text(win ? '마왕을 쓰러뜨렸다!' : '도전 실패', W / 2, 80, { align: 'center', scale: 2, size: 14, color: win ? C.gold : C.bad });
  text(win ? `${TOTAL}라운드의 몬스터를 모두 이겨 냈습니다` : `${CHAPTERS[r.ch].name}, ${R.roundOf(r)}라운드에서 멈췄습니다`, W / 2, 130, { align: 'center' }); text(`전체 ${TOTAL}라운드 중 ${R.roundOf(r)}라운드 · 처치한 적 ${r.kills}`, W / 2, 150, { align: 'center', color: C.dim }); text(`얻은 영혼석 ${G.gained}개`, W / 2, 168, { align: 'center', color: C.blue });
  if (button('다시 도전', W / 2 - 126, 194, 120, 28)) return newRun(); if (button('대기화면', W / 2 + 6, 194, 120, 28)) toLobby();
}
function drawRun() {
  const r = G.run; if (ended()) return drawEnd(r.phase === 'clear'); let o = null; if (D.hand && ui.ptr.click) { ui.ptr.click = false; if (D.hand.t > S.FREEZE) D.hand = null; }          // 누르면 알림을 넘긴다
  // 바탕을 어둡게 하는 화면을 먼저 그리고 그 위에 위쪽 줄을 얹는다
  if (throwing()) { if (S.drawDarts(r, G.t)) { sound.play('leap'); persist(); } } else if (r.phase === 'place') { const held = S.drag.it; o = S.drawPlace(r, G.t); if (o) startWave(); else if (held && !S.drag.it) { sound.play('pick'); persist(); } }
  else if (r.phase === 'legend') { o = S.drawLegend(r, G.t); if (o !== null) legendAct(o); }
  else if (r.phase === 'tile') { o = S.drawTiles(r, G.t); if (o) tileAct(o); }
  else if (r.phase === 'shop' && D.cut) { o = S.drawCut(r, G.t); if (o !== null) cutAct(o); }
  else if (r.phase === 'shop') { o = S.drawShop(r, G.t); if (o !== null) shopAct(o); }
  else if (G.battle) S.drawMeter(G.battle);
  if (topBar()) return;
  if (G.call > 0 && G.battle) { const T = NODES[R.typeOf(r)], a = Math.min(1, G.call * 2, (1.6 - G.call) * 6); ctx.globalAlpha = 0.55 * a; rect(0, 102, W, 44, C.ink); ctx.globalAlpha = a; text(`${R.roundOf(r)}라운드${T.name === '전투' ? '' : ` · ${T.name}`}`, MID, 110, { align: 'center', scale: 2, size: 14, color: T.color }); ctx.globalAlpha = 1; }
  if (G.battle?.over) text(G.battle.over.win ? '승리!' : '패배...', MID, 116, { align: 'center', scale: 2, size: 14, color: G.battle.over.win ? C.gold : C.bad }); else if (G.paused) text('멈춤', MID, 116, { align: 'center', scale: 2, size: 14, color: C.gold });
  if (D.hand) return S.drawHand();
  if (G.noteT > 0 && G.note) { ctx.globalAlpha = Math.min(1, G.noteT * 3); const n = ui.wide(G.note) + 20, x = throwing() || r.phase === 'tile' ? 142 : r.phase === 'shop' && !D.cut ? 220 : MID, y = r.phase === 'shop' ? 340 : r.phase === 'legend' ? 324 : x === MID ? 160 : 201; panel(x - n / 2, y, n, 18, { edge: C.gold, alpha: ctx.globalAlpha }); text(G.note, x, y + 4, { align: 'center' }); ctx.globalAlpha = 1; }
}
function drawOverlay() {
  ui.begin();
  if (G.view === 'title') drawLobby({ start: newRun, resume: G.run && enterRun, stage: G.run && R.roundOf(G.run), open: (x) => { sound.play('pick'); G.view = x; } });
  else if (G.view === 'traits') drawTraits(() => { G.view = 'title'; }, sound);
  else if (G.view === 'settings') drawSettings(() => { G.view = 'title'; }, sound, G.t);
  else { const k = save.shake && D.hand ? Math.max(0, 0.35 - D.hand.t) * 22 : 0; ctx.save(); ctx.translate(Math.round(Math.sin(G.t * 71) * k), Math.round(Math.cos(G.t * 57) * k)); drawRun(); ctx.restore(); }
  ui.end();
}
/** 초당 60장까지만 그린다: 120, 144Hz 화면에서도 기기를 뜨겁게 하지 않는다. 장면과 UI를 같은 때에 그린다 */
const FRAME = 1000 / 60; let due = 0, ready = false, frames = 0;
const raf = (cb) => requestAnimationFrame(function tick(t) { if (t < due - 1.5) return void requestAnimationFrame(tick); const at = t - due < FRAME ? Math.max(due, t - FRAME) : t; due = at + FRAME; cb(at); frames++; if (ready) drawOverlay(); });
ui.ptr.now = drawOverlay;                                                          // 누르는 즉시 처리: 느린 프레임에서도 클릭을 잃지 않는다

const app = await createApp({ canvas: document.getElementById('view'), width: W, height: H, seed: 1, scenes: { main: scene }, initial: 'main', clock: { raf }, rendererOptions: { passes: { gi: false, shafts: false }, depth: act(0).B.stack.depth } });
app.start();
ui.mount(); mountTurn(); for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, () => sound.wake());
addEventListener('keydown', (e) => { if (!e.repeat) onKey(e.key.length === 1 ? e.key.toLowerCase() : e.key); if (e.key === ' ') e.preventDefault(); });
document.getElementById('load')?.remove();
globalThis.__game = { ui, G, R, D, S, draw: drawOverlay, persist, startWave, count: () => frames, saved: () => !!save.run };
ready = true;
