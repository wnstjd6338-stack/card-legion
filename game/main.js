// 카드 군단: 화면 흐름 (대기화면 → 직업 선택 → 카드 쓰기 → 전투 → 유물 → 다음 라운드) 과 그리기.
import { createApp, setFrame } from '../engine/pixelcore.js';
import * as font from '../engine/ui/font.js';
import { act } from './stageart.js';
import { pose, bodyOf, warmUp, GROUND } from './art.js';
import { save, keep } from './store.js';
import { CAMP, drawFire, drawLobby, drawTraits, drawSettings } from './lobby.js';
import { createFx, createSound } from './fx.js';
import * as R from './rules.js';
import { createBattle } from './battle.js';
import { CHAPTERS, TOTAL, SOULS, NODES, RELICS, RANKS, SKILLS, ENEMIES } from './data.js';
import * as K from './cards.js';
import * as S from './screens.js';
import * as bot from './bot.js';
import * as ui from './ui.js';
import { mountTurn, turning } from './mobile.js';

const { C, text, button, panel, rect, W, H, ctx } = ui;
setFrame(W, H);
const sound = createSound(), Q = new URLSearchParams(location.search), MID = W / 2;

/** view = 'title' | 'traits' | 'settings' | 'class' | 'run'. battle은 전투 중에만 있다. call = 라운드 이름을 크게 보여주는 남은 시간, ask = 바꿀 스킬을 고르는 중인 카드의 uid, cheer = 크게 알리는 말 */
const G = { view: 'title', run: save.run, battle: null, paused: false, fx: createFx(), t: 0, act: -1, note: '', noteT: 0, gained: 0, botT: 0, call: 0, ask: null, cheer: null, dt: 0 };
const say = (m) => { G.note = m; G.noteT = 2.2; };
const ended = () => G.run.phase === 'over' || G.run.phase === 'clear', where = () => (G.view !== 'run' ? G.view : G.run.phase), halted = () => G.paused || turning();
const persist = () => { save.run = G.run && !ended() ? G.run : null; keep(); };
/** 지금 카드를 쓸 수 있는가 */
const open = () => G.view === 'run' && G.run.phase === 'camp' && !halted() && G.ask === null && !G.cheer;
function setAct(app, i) {
  if (G.act === i) return;
  G.act = i; GROUND.shade = GROUND.of[i]; const A = act(i);
  app.renderer.setEnvironment(A.env); app.renderer.preloadPalette(A.palette); app.setLayers(A.baked);
}
const choose = () => { G.view = 'class'; sound.play('pick'); };
function newRun(job = 'shield') { G.run = R.createRun(Number(Q.get('seed')) || (Date.now() & 0x7fffffff), save.traits, job); G.gained = 0; enterRun(); }
/** 도전으로 들어간다. 싸우다 나간 전투는 준비부터 다시 */
function enterRun() { const r = G.run; if (r.phase === 'wave') r.phase = 'camp'; G.paused = false; G.ask = G.cheer = null; G.fx = createFx(); K.reset(); G.battle = null; G.view = 'run'; sound.play('pick'); persist(); }
function toLobby() { persist(); G.battle = null; G.view = 'title'; if (G.run && ended()) G.run = null; sound.play('pick'); }
function startWave() { const r = G.run; if (K.H.gone.length || G.cheer) return; const enc = R.startWave(r); if (!enc) return; K.H.held = K.H.up = null; if (r.row > 1) save.guide = false; G.fx = createFx(); G.battle = createBattle(r, r.seed + R.roundOf(r) * 31 + r.tries * 7, enc); G.call = 1.6; sound.play(enc.type === 'boss' ? 'boom' : 'bell'); persist(); }
function settle() {
  const r = G.run, B = G.battle, { win } = B.over, type = R.typeOf(r), round = R.roundOf(r), hearts = r.hearts; R.settle(r, win, B.kills); G.battle = null; sound.play(win ? 'win' : 'lose');
  if (win) { const s = SOULS[type] ?? 0; save.souls += s; G.gained += s; save.best = Math.max(save.best, round); if (r.hearts > hearts) say('보스 격파! 목숨을 하나 되찾았습니다'); if (r.phase === 'clear') save.clears++; } persist();
}
/** 크게 알린다. 소리는 낮은 울림에서 높은 음으로 올라간다 */
function cheer(title, color, line) { G.cheer = { title, color, line, t: 0 }; ['boom', 'up1', 'up2', 'up3', 'win'].forEach((s, i) => setTimeout(() => sound.play(s), i * 90)); }
/** 카드가 빨려 들어가는 곳: 주인공의 가슴 */
const heart = () => [R.HOME.x, R.HOME.y - 32];
/** 카드를 쓴다. slot = 바꿀 스킬 자리나 'absorb' */
function useAct(uid, slot = null) {
  const r = G.run, o = K.H.list.find((c) => c.uid === uid), c = r.hand.find((h) => h.uid === uid); if (!c) return; if (slot === null && R.needSlot(r, c)) { G.ask = uid; sound.play('pick'); return; }
  const got = R.useCard(r, uid, slot), T = R.infoOf(c); G.ask = null; if (!got) return; K.H.list = K.H.list.filter((h) => h.uid !== uid);
  const word = { stat: R.descOf(c), learn: `${T.name} 습득!`, swap: `${T.name} 습득!`, level: `${T.name} Lv.${got.lv}!`, absorb: R.descOf(R.absorbOf(c)) }[got.what]; K.send(K.face(c), o ?? { x: 338, y: 300 }, heart(), T.color, word, sound.play, () => { G.fx.take([{ type: 'gulp', x: R.HOME.x, y: R.HOME.y }], sound.play); }); if (got.back) K.sync(r, heart()); persist();
}
function relicAct(o) {
  const r = G.run; if (o === 'reroll') { if (R.rerollRelics(r)) sound.play('leap'); return persist(); } const from = S.relicAt(o, r.choices.length), id = R.takeRelic(r, o); if (!id) return; const T = RELICS[id];
  K.sendRelic(id, from, heart(), sound.play, () => { if (T.rank === 'S') cheer(T.name, RANKS.S, T.desc); else say(`${T.rank}급 유물 ${T.name}: ${T.desc}`); }); persist();
}

function onKey(k) {
  const w = where();
  if (k === 'Escape') { if (G.ask !== null) G.ask = null; else if (w === 'traits' || w === 'settings' || w === 'class') G.view = 'title'; else if (G.view === 'run') toLobby(); return; }
  if (w === 'title') { if (k === ' ' || k === 'Enter') { if (G.run) enterRun(); else choose(); } return; } if (w === 'class') { if (k === 'Enter') newRun(); return; }
  if (G.view !== 'run' || K.H.held) return; if (ended()) { if (k === 'Enter') toLobby(); return; }
  if (k === 'f' || k === 'ㄹ') cycleSpeed(); else if (k === 'p' || k === 'ㅔ') G.paused = !G.paused; else if (open()) { const c = K.H.list[Number(k) - 1]; if (c && !(c.wait > 0)) useAct(c.uid); else if (k === 'Enter' || k === ' ') startWave(); }
}
function cycleSpeed() { save.speed = save.speed === 1 ? 2 : save.speed === 2 ? 4 : 1; keep(); }

// ---- 장면 그리기 (픽셀코어) ---------------------------------------------------------------------------------------
const depth = (y) => (y > 300 ? 0.345 - (y - 340) * 0.0004 : 0.41 - ((y - 212) / 84) * 0.06);
/** 분신은 푸르게, 되살아난 적은 초록으로 물들인다 */
const tints = new Map(), tint = (c, to) => { const k = c * 4 + (to === 0x50e898 ? 1 : 0); let v = tints.get(k); if (v === undefined) { const m = (s) => Math.round((((c >> s) & 255) * 0.5) + (((to >> s) & 255) * 0.5)); v = (m(16) << 16) | (m(8) << 8) | m(0); tints.set(k, v); } return v; };
function drawUnit(r, u) {
  const dying = u.dead ? Math.min(1, u.deadT / 0.35) : 0, a = u.act, size = u.st.size ?? 1; if (u.dead && u.deadT > 0.4 && Math.floor(u.deadT * 16) % 2) return;             // 쓰러진 뒤 깜빡이며 사라진다
  let { swing, face } = u; if (a?.id === 'whirl') { face = Math.floor(a.t * 18) % 2 ? 1 : -1; swing = 0.5; } else if (a?.id === 'flurry') swing = Math.floor(a.t * 28) % 2 ? 0.5 : 0.36; else if (a?.id === 'dash') swing = 0.5; else if (a?.id === 'quake') swing = a.t < 0.36 ? 0.2 : 0.5;
  const b = pose(u.look ?? u.kind, u.st.g ?? 0, { size, t: u.frozen > 0 ? 0 : G.t + u.id * 0.7, walk: u.moving ? u.walk : -1, swing, face, down: dying, rage: u.kind === 'demon' && u.hp < u.max * 0.4 });
  const hop = u.air ? Math.round(Math.sin((u.air / (u.st.hero ? 0.65 : 0.55)) * Math.PI) * (u.st.hero ? 46 : 34)) : 0, x = Math.round(u.x - (u.kind === 'demon' ? 0 : u.face * dying * 4)), y = Math.round(u.y) - hop, z = depth(u.y), fx = r.fx; fx.style({ blend: 'alpha' });
  if (hop) fx.ellipse(x, u.y - 1, 13 * size, 4 * size, 0x14101c, 0.35);
  if (a?.id === 'dash') for (let i = 4; i > 0; i--) { const q = Math.max(0, a.t / a.dur - i * 0.14); b.paint({ rect: (p, s, w, h) => fx.rect(p, s, w, h, i % 2 ? 0xfce078 : 0xf0a038, 0.34 - i * 0.06) }, Math.round(a.x0 + (a.x1 - a.x0) * q), Math.round(a.y0 + (a.y1 - a.y0) * q)); }
  if (u.st.hero && !u.dead) {                                                     // 발밑의 빛과 피어오르는 기운: 카드를 많이 쓸수록 짙어진다
    const c = u.guard > 0 ? 0xf0b040 : u.st.clone ? 0x78b8f8 : [0x68b8f8, 0x68b8f8, 0x58d8a0, 0xb070f0, 0xf0b040, 0xff6088][u.st.g], n = 3 + u.st.g * 2; for (let i = 0; i < n; i++) { const h = (G.t * 0.8 + i * 0.37) % 1; fx.rect(Math.round(x + Math.sin(i * 2.4 + G.t) * 17 * size), Math.round(u.y - 3 - h * 42 * size), 2, 4, i % 2 ? 0xffffff : c, 0.8 - h * 0.8); }
    if (u.guard > 0) { const k = 40 + Math.sin(G.t * 8) * 2; fx.circle(x, y - 28, k, 0xf0c050, 0.16); fx.ellipse(x, y - 28, k * 0.8, k * 0.86, 0xfff4c0, 0.12); }
  }
  if (u.st.clone || u.st.undead) { const to = u.st.clone ? 0x78c0ff : 0x50e898, o = u.st.clone ? 0.72 : 0.85; b.paint({ rect: (x0, y0, w, h, c) => fx.rect(x0, y0, w, h, tint(c, to), o) }, x, y); return; }
  const q = u.squash; if (q && Math.abs(q) > 0.012) { const sx = 1 + q, sy = 1 - q, e = Math.round; r.batch.style({ z, occ: 0, emis: 30 }); b.paint({ rect: (x0, y0, w, h, c) => { const l = e(x0 * sx), t = e(y0 * sy); r.batch.rect(x + l, y + t, e((x0 + w) * sx) - l, e((y0 + h) * sy) - t, c); } }, 0, 0); r.batch.style({ emis: 0 }); } else b.draw(r, x, y, z);
  if (u.flash > 0 || q > 0.1) { r.batch.style({ z: z - 0.004, emis: 60 }); b.paint(r.batch, x, y, 0xfff4e8); r.batch.style({ emis: 0 }); }
}
function drawShot(r, s) {
  if (s.delay > 0) return;
  const total = Math.hypot(s.tx - s.x0, s.ty - s.y0) || 1, u = Math.min(1, Math.hypot(s.x - s.x0, s.y - s.y0) / total), arc = s.look === 'arrow' ? Math.sin(u * Math.PI) * Math.min(26, total * 0.13) : 0, y = s.y - arc;
  if (s.look === 'arrow') {
    const a = s.ang - (arc ? Math.cos(u * Math.PI) * 0.35 * Math.sign(Math.cos(s.ang)) : 0), c = Math.cos(a) * 6, d = Math.sin(a) * 6;
    r.batch.style({ z: 0.33, emis: 30, occ: 0 }); r.batch.line(s.x - c, y - d, s.x, y, 1, 0xf0ead4); r.batch.rect(Math.round(s.x) - 1, Math.round(y) - 1, 2, 2, 0xe0e8f0); r.batch.style({ emis: 0 });
  } else if (s.look === 'rain') {                                                    // 하늘에서 떨어지는 빛의 창
    const c = Math.cos(s.ang), d = Math.sin(s.ang), q = (a, b, w, col, o) => r.fx.line(s.x - c * a, y - d * a, s.x - c * b, y - d * b, w, col, o); r.fx.style({ blend: 'alpha' }); q(120, 0, 11, 0x5868e0, 0.25); q(80, 0, 6, 0x8898f8, 0.6); q(48, 0, 3, 0xffffff, 1); q(16, 2, 8, 0xc8d0ff, 0.9);
  } else {
    const col = [0x74a83c, 0xd4f49c], k = 2.6;
    r.fx.style({ blend: 'alpha' });
    for (let i = 3; i > 0; i--) r.fx.circle(s.x - Math.cos(s.ang) * i * 3, y - Math.sin(s.ang) * i * 3, k - i * 0.6, col[0], 0.6 - i * 0.13);
    r.fx.circle(s.x, y, k, col[0], 1); r.fx.circle(s.x, y, k * 0.5, col[1], 1);
  }
}
/** 전장을 가로지르는 불의 용: 물결치는 몸통, 뿔 달린 머리, 벌린 입 */
function drawDragon(r, w) {
  const f = r.fx, d = Math.sign(w.vx), t = w.t, at = (i) => [w.x - d * i * 11, w.y - 34 + Math.sin(t * 13 - i * 0.55) * (5 + i * 1.1)]; f.style({ blend: 'alpha' }); f.ellipse(w.x - d * 30, w.y, 74, 11, 0xf07030, 0.28);
  for (const [k, c, o] of [[1.5, 0xc83020, 0.35], [1, 0xe84828, 0.95], [0.62, 0xf89838, 1], [0.3, 0xfff0b0, 1]]) for (let i = 15; i >= 0; i--) { const [x, y] = at(i), s = (17 - i * 0.85) * k; f.circle(x, y, s, c, o); }
  for (let i = 2; i < 13; i += 2) { const [x, y] = at(i); f.line(x, y - 12 + i * 0.5, x - d * 9, y - 25 + i, 4, 0xf8c050, 1); }
  const [x, y] = at(0), X = x + d * 12, jaw = 5 + Math.sin(t * 20) * 2; f.circle(X, y - 3, 14, 0xe84828, 1); f.line(X, y - 5, X + d * 24, y - 6, 11, 0xe84828, 1); f.line(X, y + 5, X + d * 19, y + 5 + jaw, 7, 0xc83020, 1); f.line(X + d * 5, y + 1, X + d * 24, y + 2, 5, 0xfff0b0, 1); f.line(X - d * 2, y - 13, X - d * 20, y - 27, 5, 0xfce078, 1); f.line(X + d * 5, y - 14, X - d * 9, y - 30, 4, 0xfff0b0, 1); f.circle(X + d * 6, y - 9, 3.5, 0xffffff, 1); f.circle(X + d * 7, y - 9, 1.7, 0x14101c, 1);
  for (const k of [-3, 4]) f.line(X + d * 20, y + k + 1, X + d * 20, y + k + 6, 3, 0xffffff, 1);
}
/** 전투를 기다리는 주인공과 적 */
const still = (kind, x, y, st, i) => ({ id: i, kind, look: kind, x, y, face: st.hero ? 1 : -1, st, walk: 0, moving: false, swing: -1, flash: 0, dead: false, frozen: 0, hp: 1, max: 1 });
function waiting(run) { const st = R.statsOf(run), l = [{ ...still(run.job, R.HOME.x, R.HOME.y, { ...st, hero: true }, 0), squash: K.H.squash.p }]; if (R.has(run, 'mirror')) l.push(still(run.job, R.HOME.x - 46, R.HOME.y + 22, { ...st, hero: true, clone: true, size: 1.3 }, 1)); return [...l, ...R.encounter(run).foes.map((f, i) => still(f.kind, f.x, f.y, ENEMIES[f.kind], i + 2))]; }
const cam = { x: 0, y: 0, shakeX: 0, shakeY: 0 };
const scene = {
  camera: cam,
  update(dt, app) {
    G.t += dt; G.dt = dt; G.noteT -= dt; G.call = Math.max(0, G.call - dt);
    setAct(app, G.view === 'run' ? G.run.ch : 0);
    if (Q.get('auto') && (G.botT -= dt) < 0) { G.botT = 0.4; if (G.view !== 'run') newRun(); else if (!ended() && !G.battle) { bot.manage(G.run); K.reset(); startWave(); } }
    if (G.view !== 'run' || ended()) { G.fx.update(dt); return; }
    const r = G.run; if (!halted()) { if (G.cheer && (G.cheer.t += dt) > S.SHOW) G.cheer = null; for (let i = 0, n = Math.max(1, Math.ceil(dt * 120)); i < n; i++) K.update(r, dt / n, r.phase === 'camp' && G.ask === null, sound.play); }
    if (halted() || !G.battle) G.fx.update(dt);
    else for (let i = 0; i < save.speed && G.battle; i++) { const slow = G.fx.stop > 0 ? 0.12 : 1; G.battle.update(dt * slow); G.fx.take(G.battle.events, sound.play); G.fx.update(dt); if (G.battle.over?.t > 1.1) settle(); }
    if (r.ch === CHAPTERS.length - 1) warmUp();
    const k = save.shake && G.battle ? G.fx.shake : 0; cam.shakeX = k ? Math.round(Math.sin(G.t * 71) * k) : 0; cam.shakeY = k ? Math.round(Math.cos(G.t * 57) * k * 0.6) : 0;
  },
  render(r) {
    if (G.act < 0) return;
    if (G.view !== 'run') { drawFire(r, G.t); for (const u of CAMP) drawUnit(r, u); return; }
    if (['camp', 'relic'].includes(G.run.phase)) for (const u of waiting(G.run)) drawUnit(r, u);
    if (G.battle) {
      for (const u of G.battle.units) drawUnit(r, u);
      for (const w of G.battle.waves) drawDragon(r, w); for (const s of G.battle.shots) drawShot(r, s);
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
      if (m.dead) continue; const h = bodyOf(m.look, m.st.g ?? 0).size * (m.st.size ?? 1);
      const marks = [[m.burn, 0xf07040]].filter(([v]) => v > 0); if (m.side) marks.forEach(([, c], i) => { const x = Math.round(m.x - marks.length * 3 + i * 6), y = Math.round(m.y - h - 11); u.rect(x - 1, y - 1, 6, 6, 0x14101c); u.rect(x, y, 4, 4, c); });
      if (m !== G.battle.hero && !m.st.boss && !m.st.undead && (m.hp < m.max || m.ward > 0)) bar(m.x, m.y, h, h > 50, m.hp / m.max, m.ward / m.max, !m.side);
    }
    if (save.nums) for (const n of G.fx.nums) font.draw(u, String(n.v), Math.round(n.x), Math.round(n.y - 14 * Math.min(1, n.t * 3)), { font: n.crit ? font.FONT_BOLD : font.FONT_TINY, color: n.c, outline: 0x14101c, align: 'center' });
  },
  inspect: () => ({ at: where(), round: G.run && R.roundOf(G.run), hearts: G.run?.hearts, hand: G.run?.hand.length, t: G.battle?.t }),
};

// ---- UI -------------------------------------------------------------------------------------------------------
function topBar() {
  const r = G.run, B = G.battle, L = 8, big = ui.touch, d = big ? 4 : 0, y2 = big ? 37 : 28, at = (a, b) => (big ? b : a); panel(0, 0, W, big ? 32 : 24, { alpha: 1 });
  text(CHAPTERS[r.ch].name, L, 7 + d, { color: C.gold, bold: true }); text(`${R.roundOf(r)} / ${TOTAL} 라운드`, L + 92, 7 + d); for (let i = 0; i < R.maxHearts(r); i++) { ctx.globalAlpha = i < r.hearts ? 1 : 0.2; ui.icon('hp', L + 190 + i * 14, 5 + d); } ctx.globalAlpha = 1;
  if (button(`x${save.speed}`, ...at([W - 126, 3, 30, 18], [W - 145, 2, 42, 28]))) cycleSpeed(); if (button(G.paused ? '계속' : '멈춤', ...at([W - 92, 3, 42, 18], [W - 99, 2, 47, 28]), G.paused ? { fill: '#8c4a2c' } : {})) G.paused = !G.paused; if (button('메뉴', ...at([W - 46, 3, 42, 18], [W - 49, 2, 47, 28]))) { toLobby(); return true; }
  S.drawRelics(r, L, y2); S.drawRounds(r, W - 178, y2 + 1); if (!B) return false;
  const y = y2 + 24; text(`남은 적 ${B.alive(1).length} / ${B.total}`, W - 10, y + 4, { align: 'right', size: 11 });
  if (B.boss && !B.boss.dead) { const b = B.boss; panel(220, y, 200, 24, { alpha: 0.9 }); text(b.st.name, 320, y + 3, { size: 11, align: 'center', color: C.bad }); rect(228, y + 16, 184, 4, C.ink); rect(228, y + 16, (184 * Math.max(0, b.hp)) / b.max, 4, '#e85048'); }
}
function drawEnd(win) {
  const r = G.run; ctx.globalAlpha = 0.7; rect(0, 0, W, H, C.ink); ctx.globalAlpha = 1;
  text(win ? '마왕을 쓰러뜨렸다!' : '도전 실패', W / 2, 80, { align: 'center', scale: 2, size: 14, color: win ? C.gold : C.bad });
  text(win ? `${TOTAL}라운드의 몬스터를 모두 이겨 냈습니다` : `${CHAPTERS[r.ch].name}, ${R.roundOf(r)}라운드에서 멈췄습니다`, W / 2, 130, { align: 'center' }); text(`전체 ${TOTAL}라운드 중 ${R.roundOf(r)}라운드 · 처치한 적 ${r.kills}`, W / 2, 150, { align: 'center', color: C.dim }); text(`얻은 영혼석 ${G.gained}개`, W / 2, 168, { align: 'center', color: C.blue });
  if (button('다시 도전', W / 2 - 126, 194, 120, 28)) return choose(); if (button('대기화면', W / 2 + 6, 194, 120, 28)) toLobby();
}
/** 전투 중에 스킬 이름이 주인공 머리 위로 튀어 오른다 */
function drawCalls() { for (const c of G.fx.calls) { const T = c.again ? { name: '한 번 더!', color: '#f0c050' } : SKILLS[c.id], k = 1 + 1.3 * Math.exp(-c.t * 14) * Math.cos(c.t * 24), h = G.battle?.hero ?? c; ctx.save(); ctx.globalAlpha = Math.min(1, (1 - c.t) * 4); ctx.translate(Math.round(h.x), Math.round(h.y - (c.again ? 122 : 100) - c.t * 14)); ctx.scale(k, k); text(T.name, 0, -7, { align: 'center', size: 14, bold: true, color: ui.tone(T.color, 0.6) }); ctx.restore(); } }
function drawRun() {
  const r = G.run; if (ended()) return drawEnd(r.phase === 'clear'); if (G.cheer && ui.ptr.click) { ui.ptr.click = false; if (G.cheer.t > 0.45) G.cheer = null; }          // 누르면 알림을 넘긴다
  const big = ui.touch, top = big ? 62 : 53, camp = r.phase === 'camp'; let o = null;
  if (camp) {
    S.drawStats(r, 8, top, G.t); S.drawFoes(r, W - 8, top); S.drawSkills(r, null, 10, 304, G.t); if (save.guide && G.ask === null) S.cat(262, 196, G.t, r.hand.length ? '카드를 위로 끌어 올려 봐! 나한테, 아니 주인공한테 쏙 들어간다냥.' : '스킬은 저절로 나가. 준비됐으면 전투 시작!');
    if (button('전투 시작', W - 98, big ? 312 : 318, 90, big ? 40 : 34, { off: !open() || K.H.gone.length > 0, fill: '#a04828' })) startWave();
    const uid = K.draw(open() && !(ui.ptr.click && ui.ptr.used), sound.play); if (uid !== null) useAct(uid); const c = G.ask !== null && r.hand.find((h) => h.uid === G.ask); if (c) { o = S.drawSwap(r, c, G.t); if (o === 'back') { G.ask = null; sound.play('pick'); } else if (o !== null) useAct(c.uid, o); }
  } else if (r.phase === 'relic') { o = S.drawRelicPick(r, G.t, G.dt); if (o !== null) relicAct(o); }
  else if (G.battle) { S.drawMeter(G.battle); S.drawSkills(r, G.battle, 10, 304, G.t); S.drawLife(G.battle, 122, 334, 190); drawCalls(); }
  K.drawGone(); if (topBar()) return;
  if (G.call > 0 && G.battle) { const T = NODES[R.typeOf(r)], a = Math.min(1, G.call * 2, (1.6 - G.call) * 6); ctx.globalAlpha = 0.55 * a; rect(0, 102, W, 44, C.ink); ctx.globalAlpha = a; text(`${R.roundOf(r)}라운드${T.name === '전투' ? '' : ` · ${T.name}`}`, MID, 110, { align: 'center', scale: 2, size: 14, color: T.color }); ctx.globalAlpha = 1; }
  if (G.battle?.over) text(G.battle.over.win ? '승리!' : '패배...', MID, 116, { align: 'center', scale: 2, size: 14, color: G.battle.over.win ? C.gold : C.bad }); else if (G.paused) text('멈춤', MID, 116, { align: 'center', scale: 2, size: 14, color: C.gold });
  if (G.cheer) return S.drawCheer(G.cheer);
  if (G.noteT > 0 && G.note) { ctx.globalAlpha = Math.min(1, G.noteT * 3); const n = ui.wide(G.note) + 20; panel(MID - n / 2, 118, n, 18, { edge: C.gold, alpha: ctx.globalAlpha }); text(G.note, MID, 122, { align: 'center' }); ctx.globalAlpha = 1; }
}
function drawOverlay() {
  ui.begin();
  if (G.view === 'title') drawLobby({ start: choose, resume: G.run && enterRun, stage: G.run && R.roundOf(G.run), open: (x) => { sound.play('pick'); G.view = x; } });
  else if (G.view === 'class') { const o = S.drawClasses(G.t); if (o === 'back') { G.view = 'title'; sound.play('pick'); } else if (o) newRun(o); }
  else if (G.view === 'traits') drawTraits(() => { G.view = 'title'; }, sound);
  else if (G.view === 'settings') drawSettings(() => { G.view = 'title'; }, sound, G.t);
  else { const k = save.shake && G.cheer ? Math.max(0, 0.35 - G.cheer.t) * 22 : 0; ctx.save(); ctx.translate(Math.round(Math.sin(G.t * 71) * k), Math.round(Math.cos(G.t * 57) * k)); drawRun(); ctx.restore(); }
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
globalThis.__game = { ui, G, R, K, S, draw: drawOverlay, persist, startWave, count: () => frames, saved: () => !!save.run };
ready = true;
