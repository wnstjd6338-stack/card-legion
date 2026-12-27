// 카드 군단: 화면 흐름 (대기화면 → 끊기지 않는 웨이브) 과 그리기. 왼쪽은 돌림판, 오른쪽은 전장이다.
import { createApp, setFrame } from '../engine/pixelcore.js';
import * as font from '../engine/ui/font.js';
import { act } from './stageart.js';
import { pose, bodyOf, warmUp, GROUND, SMALL } from './art.js';
import { save, keep } from './store.js';
import { CAMP, drawFire, drawLobby, drawTraits, drawSettings } from './lobby.js';
import { createFx, createSound } from './fx.js';
import * as R from './rules.js';
import { createBattle } from './battle.js';
import { RULES, RELICS, JOBS, FORGE, jobsOf, CHAPTERS, TOTAL, SOULS, NODES } from './data.js';
import { W as Wheel, SIDE, drawSide, drawWheelTop, startSpin, startPrize, jam, updateWheel, resetWheel } from './roulette.js';
import { drawMerchant } from './merchant.js';
import * as S from './screens.js';
import * as bot from './bot.js';
import * as tutor from './tutor.js';
import * as ui from './ui.js';
import { mountTurn, turning } from './mobile.js';

const { C, text, button, panel, rect, W, H, ctx } = ui;
setFrame(W, H);
const sound = createSound(), Q = new URLSearchParams(location.search), MID = (SIDE + W) / 2;

/** view = 'title' | 'traits' | 'settings' | 'run'. battle은 도전 내내 하나로 이어진다. wait = 다음 웨이브까지 남은 시간, npc = 찾아온 상인, book = 조합표가 열려 있는가 (고른 6성의 이름표 또는 true), forge = 강화 창이 열려 있는가 */
const G = { view: 'title', run: save.run, battle: null, wait: 0, npc: null, book: null, forge: false, paused: false, fx: createFx(), t: 0, act: -1, pickSlot: null, note: '', noteT: 0, gained: 0, botT: 0, call: 0, tut: null };                    // tut = 고양이의 연습판을 하는 중
const say = (m) => { G.note = m; G.noteT = 2.2; };
const persist = () => { if (G.tut) return; save.run = G.run && G.run.phase !== 'over' && G.run.phase !== 'clear' ? G.run : null; keep(); };
const where = () => (G.view !== 'run' ? G.view : G.run.phase), ended = () => G.run.phase === 'over' || G.run.phase === 'clear';
/** 전투가 멈추는 때: 직접 멈췄거나, 상인이 왔거나, 5성의 직업을 고르는 중 */
const rising = () => (G.view === 'run' && !Wheel.spin && !ended() ? R.unchosen(G.run) : null), halted = () => G.paused || !!G.book || G.forge || turning() || !!G.npc || !!rising();
const scenery = (i) => act(i % 3, i > 2);
function setAct(app, i) {
  if (G.act === i) return;
  G.act = i; GROUND.shade = GROUND.of[i]; const A = scenery(i);
  app.renderer.setEnvironment(A.env); app.renderer.preloadPalette(A.palette); app.setLayers(A.baked);
}
/** 처음 하는 사람에게는 연습판부터 */
function newRun() { if (!save.tut && !Q.get('auto') && Q.get('tut') !== '0') return lesson(); G.run = R.createRun(Number(Q.get('seed')) || (Date.now() & 0x7fffffff), save.traits); G.gained = 0; enterRun(); }
function lesson(again = false) { G.tut = tutor.begin(again); G.run = G.tut.run; enterRun(); sound.play('meow'); }
/** 연습을 마치거나 건너뛰면 진짜 도전으로. 설정에서 다시 본 것이면 하던 도전을 건드리지 않고 대기화면으로 */
function endLesson() { save.tut = true; keep(); if (G.tut.again) return toLobby(); G.tut = null; newRun(); }
/** 도전으로 들어간다. 싸우다 나간 웨이브는 처음부터 다시 막는다 */
function enterRun() {
  const r = G.run; if (r.phase === 'wave') r.phase = 'ready'; G.pickSlot = null; G.book = null; G.forge = false; G.paused = false; S.drag.it = null; G.fx = createFx(); resetWheel(); G.battle = createBattle(r, r.seed); G.wait = 5; G.npc = r.shop ? { x: STAND, state: 'open' } : null; G.view = 'run'; sound.play('pick'); persist();
}
function toLobby() { if (G.tut) { G.tut = null; G.run = save.run; } persist(); G.battle = null; G.npc = null; G.view = 'title'; if (G.run && ended()) G.run = null; persist(); sound.play('pick'); }
/** 첫 웨이브만 직접 시작하고, 그 뒤로는 저절로 이어진다 */
const first = () => G.run.phase === 'ready' && G.run.ch === 0 && G.run.row === 0 && !G.run.tries;
function startWave() { if (G.tut) return; const r = G.run, enc = R.startWave(r); if (!enc) return; G.battle.next(r.seed + R.roundOf(r) * 31 + r.tries * 7, enc); G.call = 1.6; sound.play(enc.type === 'boss' ? 'boom' : 'bell'); persist(); }
function settle() {
  const r = G.run, B = G.battle, win = B.over.win, late = B.boss && B.t > RULES.bossTime, type = R.typeOf(r), round = R.roundOf(r), hearts = r.hearts, stolen = B.gold, purse = r.gold; R.settle(r, win, B.kills, stolen); B.kills = B.gold = 0; G.wait = win ? 3 : 9; sound.play(win ? 'win' : 'lose');
  if (win) { const s = SOULS[type] ?? 0; save.souls += s; G.gained += s; save.best = Math.max(save.best, round); say(r.hearts > hearts ? '보스 격파! 목숨을 하나 되찾았습니다' : `${round}웨이브 종료! 금화 +${r.gold - purse}${stolen ? ` (훔친 금화 ${stolen})` : ''}`); if (r.phase === 'clear') save.clears++; }
  else if (r.phase !== 'over') say(`${late ? "보스를 제때 잡지 못했습니다" : "길이 몬스터로 가득 찼습니다"}! 목숨 -1, 위로금 +${r.gold - purse}`);
  if (ended()) { S.drag.it = null; G.battle = null; } persist();
}
/** 전직시킨다 */
function become(u, job) { if (!R.promote(G.run, u, job)) return; sound.play('win'); sound.play('heal'); say(`${JOBS[job].name} 탄생!`); persist(); }
/** 5성 셋을 합쳐 6성을 만든다 */
function fuse(id) { const u = R.fuse(G.run, id); if (!u) return; G.book = null; G.battle.sync(); const [x, y] = G.run.board.includes(u) ? [u.x, u.y] : S.spots(G.run)(u); G.fx.take([{ type: 'fuse', x, y }], sound.play); sound.play('win'); sound.play('boom'); sound.play('up3'); say(`6성 ${JOBS[id].name} 탄생!`); persist(); }
/** 금화로 등급대 하나를 강화한다 */
function forge(k) { const r = G.run; if (!R.forge(r, k)) { sound.play('lose'); return; } G.battle.sync(); sound.play('hit'); sound.play(['up1', 'up2', 'up3'][k]); G.fx.take(r.board.filter((u) => R.forgeOf(u.g) === k).map((u) => ({ type: 'bless', x: u.x, y: u.y })), sound.play); say(`${FORGE[k].name} ${R.forgeLevel(r, k)}단계!`); persist(); }
function spin() { if (G.tut && !tutor.canSpin(G.tut)) return; const res = R.spin(G.run); if (!res) return; if (res.broken) { jam(sound); say('돌림판이 고장 났습니다! 원하는 칸에 멈추세요'); } else startSpin(res); persist(); }

/** 돌림판 자리에서 고른 것 */
function wheelAct(o) {
  const r = G.run;
  if (o.spin) spin(); else if (o.all) Wheel.all = 6; else if (r.broken && o.slot !== undefined) { const res = R.fixSpin(r, o.slot); if (res) startSpin(res); } else if (o.pin !== undefined) { R.setPin(r, o.pin); sound.play('hit'); }
  else if (o.prize) { const res = R.spinRelic(r); if (res) startPrize(r, res); }
  else if (o.take) { if (r.won === 'double') G.pickSlot = r.won; else gain(); }
  else if (o.slot !== undefined) { G.pickSlot = null; gain(o.slot); } persist();
}
function gain(at) { const id = G.run.won; if (R.takeRelic(G.run, at)) { sound.play('heal'); G.wait = 4; if (id === 'starter') say(`스타터 팩: ${G.run.bench.slice(-2).map((u) => `3성 ${R.infoOf(u).name}`).join(', ')}`); } else if (id === 'starter') { sound.play('lose'); say('대기장소에 두 자리를 비워야 받을 수 있습니다'); } }
function shopAct(i) { const r = G.run; if (i === 'leave') { R.leaveShop(r); G.npc.state = 'out'; sound.play('pick'); } else if (i === 'restock') { if (R.restock(r)) sound.play('leap'); } else if (R.buy(r, i)) sound.play('heal'); persist(); }
/** 상인이 멈춰 서는 자리. 화면 밖에서 걸어 들어온다 */
const STAND = 584, OUT = 690;
function updateNpc(dt) {
  const r = G.run, n = G.npc;
  if (!n) { if (R.awaitsShop(r) && !G.battle.over && G.battle.t > 4) { G.npc = { x: OUT, state: 'in' }; sound.play('bell'); say('떠돌이 상인이 찾아왔습니다'); } return; }
  if (n.state === 'in') { n.x -= 62 * dt; if (n.x <= STAND) { n.x = STAND; n.state = 'open'; R.openShop(r); sound.play('bell'); persist(); } }
  else if (n.state === 'out') { n.x += 85 * dt; if (n.x >= OUT) G.npc = null; }
}

function onKey(k) {
  const w = where(), n = Number(k) - 1;
  if (k === 'Escape' && (G.book || G.forge)) { G.book = null; G.forge = false; return; }
  if (k === 'Escape') { if (w === 'traits' || w === 'settings') G.view = 'title'; else if (G.view === 'run') toLobby(); return; }
  if (w === 'title') { if (k === ' ' || k === 'Enter') { if (G.run) enterRun(); else newRun(); } return; }
  if (G.view !== 'run' || S.drag.it) return; const r = G.run, u = rising(); if (u) { const j = jobsOf(u.id)[n]; if (j) become(u, j); return; }
  if (ended()) { if (k === 'Enter') toLobby(); return; } if (k === 'c' || k === 'ㅊ') { G.book = G.book ? null : true; G.forge = false; } if (k === 'u' || k === 'ㅕ') { G.forge = !G.forge; G.book = null; } if (G.forge && n >= 0 && n < 3) forge(n); if (G.book || G.forge) return;
  if (k === 'f' || k === 'ㄹ') cycleSpeed(); else if (k === 'p' || k === 'ㅔ') G.paused = !G.paused; else if (k === 'a' || k === 'ㅁ') arrange();
  else if (k === 'Enter') { if (r.shop) shopAct('leave'); else if (r.phase === 'ready' && !halted()) startWave(); }
  else if (k === ' ' && !Wheel.spin && !G.pickSlot) { if (r.phase !== 'relic') spin(); else wheelAct(r.won ? { take: true } : { prize: true }); }
}
function arrange() { R.autoArrange(G.run); sound.play('leap'); persist(); }
function cycleSpeed() { save.speed = save.speed === 1 ? 2 : save.speed === 2 ? 4 : 1; keep(); }

// ---- 장면 그리기 (픽셀코어) ---------------------------------------------------------------------------------------
const depth = (y) => (y > 300 ? 0.345 - (y - 340) * 0.0004 : 0.47 - ((y - 80) / 220) * 0.11);
function drawUnit(r, u) {
  const dying = u.dead ? Math.min(1, u.deadT / 0.35) : 0;
  if (u.dead && u.deadT > 0.4 && Math.floor(u.deadT * 16) % 2) return;             // 쓰러진 뒤 깜빡이며 사라진다
  const b = pose(u.look ?? u.kind, u.st.g ?? 0, { t: u.frozen > 0 ? 0 : G.t + u.id * 0.7, walk: u.moving ? u.walk : -1, swing: u.swing, face: u.face, down: dying, rage: u.kind === 'demon' && u.hp < u.max * 0.4, size: SMALL });
  const x = Math.round(u.x - (u.kind === 'demon' ? 0 : u.face * dying * 4)), y = Math.round(u.y), z = depth(u.y);
  if (u.st.g === 5 && !u.st.clone && !u.dead) {                                     // 6성의 발밑에는 빛 고리가 돈다
    r.fx.style({ blend: 'alpha' }); const k = 1 + 0.06 * Math.sin(G.t * 4 + u.id); r.fx.ellipse(x, y - 1, 14 * k, 6 * k, 0xff6088, 0.3); r.fx.ellipse(x, y - 1, 9, 4, 0xfce078, 0.28);
    for (let i = 0; i < 6; i++) { const a = G.t * 1.8 + i * 1.047, h = ((G.t * 0.7 + i * 0.37) % 1) * 16; r.fx.rect(Math.round(x + Math.cos(a) * 14), Math.round(y - 2 + Math.sin(a) * 6 - h), 1, 2, i % 2 ? 0xfce078 : 0xff6088, 0.9 - h / 21); }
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
/** 들판에서 기다리는 유닛 */
const still = (u, x, y) => ({ id: u.uid, kind: u.id, look: u.job ?? u.id, x, y, face: 1, st: { g: u.g }, walk: 0, moving: false, swing: -1, flash: 0, dead: false, frozen: 0 });
const cam = { x: 0, y: 0, shakeX: 0, shakeY: 0 };
const scene = {
  camera: cam,
  update(dt, app) {
    G.t += dt; G.noteT -= dt; G.call = Math.max(0, G.call - dt);
    setAct(app, G.view === 'run' ? 3 + G.run.ch : 0);
    if (Q.get('auto') && (G.botT -= dt) < 0) { G.botT = 0.4; if (G.view !== 'run') newRun(); else if (!ended()) { bot.manage(G.run); if (G.npc?.state === 'open') G.npc.state = 'out'; if (G.run.phase === 'ready') G.wait = Math.min(G.wait, 0.5); if (first()) startWave(); } }
    if (G.view !== 'run' || ended()) { G.fx.update(dt); return; }
    const r = G.run, B = G.battle; updateWheel(dt, sound); updateNpc(dt); if (G.tut && !turning() && tutor.update(G.tut, G, dt)) sound.play('meow');
    if (Wheel.all && !Wheel.spin && !rising() && !r.broken) { if (--Wheel.all > 0 && r.phase !== 'relic' && R.canSpin(r)) spin(); else Wheel.all = 0; }          // 6에서 시작해 다섯 번 돌린다. 고장 나면 고를 때까지 기다린다
    if (halted()) { B.sync(); for (const u of B.units) u.flash = Math.max(0, u.flash - dt); G.fx.update(dt); }
    else for (let i = 0; i < save.speed && G.battle; i++) {
      B.update(dt); if (Q.get('auto')) bot.curse(r, B); G.fx.take(B.events, sound.play); G.fx.update(dt);
      if (r.phase === 'wave' && B.over?.t > 0.5) settle(); else if (r.phase === 'ready' && !first() && (G.wait -= dt) <= 0) startWave();
    }
    if (r.ch === CHAPTERS.length - 1) warmUp();
    const k = save.shake && G.battle ? G.fx.shake : 0; cam.shakeX = k ? Math.round(Math.sin(G.t * 71) * k) : 0; cam.shakeY = k ? Math.round(Math.cos(G.t * 57) * k * 0.6) : 0;
  },
  render(r) {
    if (G.act < 0) return;
    if (G.view !== 'run') { drawFire(r, G.t); for (const u of CAMP) drawUnit(r, u); return; }
    if (!ended()) for (const w of S.waiting(G.run)) drawUnit(r, still(w.it, w.x, w.y));
    if (G.battle) {
      for (const u of G.battle.units) drawUnit(r, u);
      for (const s of G.battle.shots) drawShot(r, s);
      r.fx.style({ blend: 'alpha' }); for (const u of G.battle.units) if (u.frozen > 0 && !u.dead) { const s = bodyOf(u.look, 0).size, k = Math.round(s * 0.42), h = Math.round(s * (u.st.boss ? 0.35 : 1)); r.fx.rect(Math.round(u.x - k), Math.round(u.y - h), k * 2, h + 2, 0x90d0fc, u.st.boss ? 0.5 : 0.26); r.fx.rect(Math.round(u.x - k + 3), Math.round(u.y - h + 4), 2, Math.round(h * 0.5), 0xffffff, 0.7); }
    }
    G.fx.draw(r);
    for (const l of scenery(G.act).lights) r.addLight({ ...l, intensity: l.intensity * (1 + 0.06 * Math.round(Math.sin(G.t * 9 + l.x))) });
  },
  drawUi(u) {
    if (G.view !== 'run') return;
    const bar = (x0, y0, h, big, hp) => { const w = big ? 20 : 12, x = Math.round(x0 - w / 2) - cam.x, y = Math.round(y0 - h - 5); u.rect(x - 1, y - 1, w + 2, 4, 0x14101c); u.rect(x, y, Math.max(1, Math.round(w * hp)), 2, 0xe85048); };
    if (!G.battle) return;
    for (const m of G.battle.units) {
      if (m.dead) continue; const h = bodyOf(m.look, m.st.g ?? 0).size;
      const marks = [[m.slow, 0x90a4e0], [m.poison, 0xa4e060], [m.vulnT, 0xf088c0]].filter(([v]) => v > 0); if (m.side) marks.forEach(([, c], i) => { const x = Math.round(m.x - marks.length * 3 + i * 6), y = Math.round(m.y - h - 11); u.rect(x - 1, y - 1, 6, 6, 0x14101c); u.rect(x, y, 4, 4, c); });
      if (m.side && !m.st.boss && m.hp < m.max) bar(m.x, m.y, h, h > 30, m.hp / m.max);
    }
    if (save.nums) for (const n of G.fx.nums) font.draw(u, String(n.v), Math.round(n.x), Math.round(n.y - 14 * Math.min(1, n.t * 3)), { font: n.crit ? font.FONT_BOLD : font.FONT_TINY, color: n.c, outline: 0x14101c, align: 'center' });
  },
  inspect: () => ({ at: where(), round: G.run && R.roundOf(G.run), hearts: G.run?.hearts, board: G.run?.board.length, bench: G.run?.bench.length, t: G.battle?.t }),
};

// ---- UI -------------------------------------------------------------------------------------------------------
function topBar() {
  const r = G.run, B = G.battle, L = SIDE + 6, T = ui.touch, d = T ? 4 : 0, y3 = T ? 67 : 48; panel(SIDE, 0, W - SIDE, T ? 32 : 24, { alpha: 1 });          // 손가락으로 쓸 때는 줄마다 높아진다. y3 = 셋째 줄
  text(CHAPTERS[r.ch].name, L, 7 + d, { color: C.gold, bold: true }); text(`${R.roundOf(r)} / ${TOTAL} 웨이브`, L + 82, 7 + d);
  for (let i = 0; i < R.maxHearts(r); i++) { ctx.globalAlpha = i < r.hearts ? 1 : 0.2; ui.icon('hp', L + 166 + i * 14, 5 + d); } ctx.globalAlpha = 1;
  ui.icon('gold', L + 242, 5 + d); text(r.gold, L + 258, 7 + d, { color: C.gold }); const at = (a, b) => (T ? b : a);
  if (button(`x${save.speed}`, ...at([W - 126, 3, 30, 18], [W - 145, 2, 42, 28]))) cycleSpeed(); if (button(G.paused ? '계속' : '멈춤', ...at([W - 92, 3, 42, 18], [W - 99, 2, 47, 28]), G.paused ? { fill: '#8c4a2c' } : {})) G.paused = !G.paused;
  if (button('메뉴', ...at([W - 46, 3, 42, 18], [W - 49, 2, 47, 28]))) { toLobby(); return true; }
  r.relics.forEach((id, i) => { const I = RELICS[id], x = L + i * 18, y = T ? 41 : 28; ctx.globalAlpha = 0.6; rect(x - 1, y - 1, 17, 17, C.ink); ctx.globalAlpha = 1; ui.icon(I.icon ?? id, x, y); if (ui.inside(x - 2, y - 2 - d, 18, 20 + 2 * d)) ui.tip(I.name, I.desc.replaceAll('\n', ' '), x + 40, y + 64); });
  if (button('강화', ...at([W - 284, 27, 44, 18], [256, 35, 56, 28]), { off: !!S.drag.it, fill: FORGE.some((_, k) => R.canForge(r, k) && r.board.some((u) => R.forgeOf(u.g) === k)) ? '#8c4a2c' : undefined })) G.forge = true; if (!T && ui.inside(W - 284, 27, 44, 18)) ui.tip('유닛 강화', '금화로 1~2성, 3~5성, 6성의 공격력을 올린다 (U 키)', W - 262, 92);
  if (button('조합표', ...at([W - 236, 27, 52, 18], [316, 35, 62, 28]), { off: !!S.drag.it, fill: R.fusable(r).length ? '#a03058' : undefined })) G.book = true; S.drawWaves(r, W - 178, T ? 41 : 28);
  if (r.shop) return;
  const cap = R.capOf(r), n = r.board.length; panel(SIDE + 4, y3, 72, 18, { alpha: 0.85 }); text(`배치 ${n}/${cap}`, L + 4, y3 + 4, { size: 11, color: n < cap ? C.gold : C.good }); if (button('자동 배치', ...at([SIDE + 80, 48, 66, 18], [382, 35, 74, 28]), { off: !!S.drag.it })) arrange();
  if (B) {                                                                      // 길 위의 몬스터 수: 가득 차면 목숨을 잃는다
    const m = B.alive(1).length, k = Math.min(1, m / RULES.crowd), hot = k > 0.7, x = 506, w = 128; panel(x, y3, w, 22, { alpha: 0.9, edge: hot && G.t % 0.5 < 0.25 ? C.bad : undefined }); text('몬스터', x + 6, y3 + 3, { size: 11, color: hot ? C.bad : C.text }); text(`${m} / ${RULES.crowd}`, x + w - 6, y3 + 3, { size: 11, align: 'right', color: hot ? C.bad : C.text }); rect(x + 6, y3 + 15, w - 12, 4, C.ink); rect(x + 6, y3 + 15, (w - 12) * k, 4, hot ? '#e85048' : k > 0.4 ? '#f0b040' : '#74c850');
    if (ui.inside(x, y3, w, 22)) ui.tip('길 위의 몬스터', `${RULES.crowd}마리가 쌓이면 목숨을 하나 잃는다. 못 잡은 몬스터는 다음 웨이브에도 남아서 계속 돈다`, x + 40, y3 + 68);
  }
  if (r.phase === 'wave' && B) {
    if (B.boss && !B.boss.dead) { const b = B.boss, left = Math.max(0, Math.ceil(RULES.bossTime - B.t)); panel(346, y3, 154, 22, { alpha: 0.9 }); text(b.st.name, 352, y3 + 3, { size: 11, color: C.bad }); text(`${left}초`, 494, y3 + 3, { size: 11, align: 'right', color: left < 20 ? C.bad : C.gold }); rect(352, y3 + 15, 142, 4, C.ink); rect(352, y3 + 15, (142 * Math.max(0, b.hp)) / b.max, 4, '#e85048'); }
    if (!n) text('싸울 유닛이 없습니다! 가운데 마당에 놓으세요', MID, 128, { align: 'center', color: C.bad });
  }
}
/** 웨이브 사이: 첫 웨이브는 직접 시작하고, 그 뒤로는 남은 시간을 보여준다 */
function drawBetween() {
  const r = G.run; if (G.tut) return; if (r.phase === 'relic') { if (!Wheel.spin) text('왼쪽 돌림판에서 유물을 받으세요', MID, 128, { align: 'center', color: C.gold }); return; }
  if (r.phase !== 'ready') return; const T = NODES[R.typeOf(r)], off = !!S.drag.it;
  const y = ui.touch ? 94 : 70; if (first()) { panel(MID - 146, y, 292, ui.touch ? 60 : 54, { alpha: 0.9 }); text(r.board.length ? '준비가 되면 시작하세요' : '돌림판을 돌리고, 유닛을 가운데 마당에 놓으세요', MID, y + 6, { align: 'center' }); if (button('전투 시작', MID - 62, y + 23, 124, ui.touch ? 33 : 26, { off: off || !r.board.length, fill: '#a04828' })) startWave(); return; }
  if (ui.touch) { panel(334, 66, 168, 30, { alpha: 0.9 }); text(`다음 ${T.name} ${Math.max(1, Math.ceil(G.wait))}초`, 342, 75, { color: T.color }); if (button('바로', 446, 67, 54, 28, { off })) startWave(); return; }
  panel(346, 48, 154, 22, { alpha: 0.9 }); text(`다음 ${T.name} ${Math.max(1, Math.ceil(G.wait))}초`, 353, 53, { color: T.color }); if (button('바로', 458, 50, 38, 18, { off })) startWave();
}
function drawEnd(win) {
  const r = G.run; ctx.globalAlpha = 0.7; rect(0, 0, W, H, C.ink); ctx.globalAlpha = 1;
  text(win ? '마왕을 쓰러뜨렸다!' : '도전 실패', W / 2, 80, { align: 'center', scale: 2, size: 14, color: win ? C.gold : C.bad });
  text(win ? `${TOTAL}웨이브의 몬스터를 모두 이겨 냈습니다` : `${CHAPTERS[r.ch].name}, ${R.roundOf(r)}웨이브에서 멈췄습니다`, W / 2, 130, { align: 'center' }); text(`전체 ${TOTAL}웨이브 중 ${R.roundOf(r)}웨이브 · 처치한 적 ${r.kills}`, W / 2, 150, { align: 'center', color: C.dim }); text(`얻은 영혼석 ${G.gained}개`, W / 2, 168, { align: 'center', color: C.blue });
  if (button('다시 도전', W / 2 - 126, 194, 120, 28)) return newRun(); if (button('대기화면', W / 2 + 6, 194, 120, 28)) toLobby();
}
function drawRun() {
  const r = G.run; if (ended()) return drawEnd(r.phase === 'clear');
  const up = rising(), book = !up && G.book, busy = !!S.drag.it, at = ui.ptr.x, hit = ui.ptr.click, shut = !up && !book && G.forge; if (up || book || shut) { ui.ptr.x = -999; ui.ptr.click = false; }          // 직업을 고르는 동안 뒤 화면은 눌리지 않는다
  const talk = G.tut && !up && !book && !shut && !busy && tutor.overBox(); if (talk) { ui.ptr.x = -999; ui.ptr.click = false; }                       // 말풍선 뒤의 유닛은 눌리지 않는다
  if (G.npc) drawMerchant(ctx, G.npc.x, 292, { walk: G.npc.state === 'open' ? null : (Math.abs(G.npc.x) / 22) % 1, t: G.t });
  if (topBar()) return; let buy = null;
  if (r.shop && G.npc?.state === 'open') buy = S.drawShop(r); else if (!G.npc) drawBetween();
  if (G.call > 0 && r.phase === 'wave') { const T = NODES[R.typeOf(r)], a = Math.min(1, G.call * 2, (1.6 - G.call) * 6); ctx.globalAlpha = 0.55 * a; rect(SIDE, 102, W - SIDE, 44, C.ink); ctx.globalAlpha = a; text(`${R.roundOf(r)}웨이브${T.name === '전투' ? '' : ` · ${T.name}`}`, MID, 110, { align: 'center', scale: 2, size: 14, color: T.color }); ctx.globalAlpha = 1; }
  const ready = r.shop || G.npc?.state === 'open' ? null : S.drawReady(r, G.t); if (ready) { G.book = ready; sound.play('pick'); ui.ptr.click = false; }
  if (G.paused) text('멈춤', MID, 116, { align: 'center', scale: 2, size: 14, color: C.gold });
  if (G.battle && !G.tut && !r.shop && !first() && r.row >= 0) S.drawMeter(r, G.battle);
  const said = S.drawBench(r, G.battle); if (said) { sound.play(said[0]); if (said[1]) say(said[1]); }
  const o = drawSide(r, { busy: busy || !!up || !!book || shut || (!!G.tut && !tutor.canSpin(G.tut)), pick: G.pickSlot }); drawWheelTop(S.spots(r)); S.drawDrag();
  if (busy && !S.drag.it) persist();
  if (G.noteT > 0 && G.note && !up) { ctx.globalAlpha = Math.min(1, G.noteT * 3); const n = ui.wide(G.note) + 20; const y = G.tut ? 208 : 276; panel(MID - n / 2, y, n, 18, { edge: C.gold, alpha: ctx.globalAlpha }); text(G.note, MID, y + 4, { align: 'center' }); ctx.globalAlpha = 1; }
  if (up) { ui.ptr.x = at; ui.ptr.click = hit; const j = S.drawJobs(r, up, G.t); if (j) become(up, j); return; }
  if (book) { ui.ptr.x = at; ui.ptr.click = hit; const j = S.drawBook(r, G.t, book); if (G.tut) tutor.draw(G.tut, G); if (j === 'close') { G.book = null; sound.play('pick'); } else if (j) fuse(j); return; }
  if (shut) { ui.ptr.x = at; ui.ptr.click = hit; const j = S.drawForge(r, G.t); if (G.tut) tutor.draw(G.tut, G); if (j === 'close') { G.forge = false; sound.play('pick'); } else if (j !== null) forge(j); return; }
  if (o) wheelAct(o); if (buy !== null) shopAct(buy);
  if (G.tut) { if (talk) { ui.ptr.x = at; ui.ptr.click = hit; } const j = tutor.draw(G.tut, G); if (j === 'skip' || (j && tutor.next(G.tut))) endLesson(); else if (j) sound.play('meow'); }
}
function drawOverlay() {
  ui.begin();
  if (G.view === 'title') drawLobby({ start: newRun, resume: G.run && enterRun, stage: G.run && R.roundOf(G.run), open: (x) => { sound.play('pick'); G.view = x; } });
  else if (G.view === 'traits') drawTraits(() => { G.view = 'title'; }, sound);
  else if (G.view === 'settings') drawSettings(() => { G.view = 'title'; }, sound, G.t, () => lesson(true));
  else drawRun();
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
globalThis.__game = { ui, G, R, Wheel, S, draw: drawOverlay, persist, startWave, count: () => frames, saved: () => !!save.run };
ready = true;
