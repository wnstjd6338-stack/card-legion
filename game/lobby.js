// 대기화면: 모닥불 앞의 군단, 게임 시작 / 특성 / 설정
import { TRAITS, UNITS, TOTAL } from './data.js';
import { save, keep, wipe, canSave } from './store.js';
import { act } from './stageart.js';
import * as ui from './ui.js';
import { goFull } from './mobile.js';

const { C, text, button, panel, rect, ctx, W, H } = ui;
const FIRE = { x: 440, y: 262 };
/** 모닥불에 둘러앉은 다섯 직업 */
export const CAMP = [['shield', 3, 342, 256, 1], ['archer', 2, 388, 238, 1], ['mage', 3, 492, 240, -1], ['assassin', 2, 540, 258, -1], ['healer', 3, 306, 236, 1]]
  .map(([kind, g, x, y, face], id) => ({ id, kind, x, y, face, st: { g }, walk: 0, moving: false, swing: -1, flash: 0, dead: false }));

/** 장작과 불꽃: 2px 칸, 초당 8번 바뀐다 */
export function drawFire(r, t) {
  const b = r.batch, { x, y } = FIRE, f = Math.floor(t * 8);
  b.style({ z: 0.372, occ: 0, emis: 0 });
  b.rect(x - 16, y - 2, 32, 4, 0x5c5a34); b.rect(x - 14, y - 6, 28, 4, 0x5c3c24); b.rect(x - 10, y - 8, 20, 4, 0x8c6038); b.rect(x - 14, y - 6, 4, 4, 0xb48854); b.rect(x + 10, y - 6, 4, 4, 0xb48854);
  b.style({ z: 0.37, emis: 200 });
  const h = (i) => { const s = Math.sin((f + i * 7) * 12.9898) * 43758.5453; return s - Math.floor(s); };
  for (let i = -4; i <= 4; i++) {
    const top = Math.round((5 - Math.abs(i)) * 1.9 + h(i + 9) * 4) * 2;
    b.rect(x + i * 2 - 1, y - 8 - top, 2, top, 0xcc3c3c);
    if (Math.abs(i) < 4) b.rect(x + i * 2 - 1, y - 8 - Math.round(top * 0.4) * 2 + 2, 2, Math.round(top * 0.4) * 2 - 2, 0xe8b038);
    if (Math.abs(i) < 2) b.rect(x + i * 2 - 1, y - 12, 2, 4, 0xfce48c);
  }
  for (let i = 0; i < 6; i++) { const u = (t * 0.45 + i / 6) % 1; b.rect(Math.round(x + Math.sin(i * 9 + t * 2) * 9 * u) - 1, Math.round(y - 26 - u * 60), u < 0.5 ? 2 : 1, u < 0.5 ? 2 : 1, 0xf07858); }
  b.style({ emis: 0 });
  r.addLight({ ...act(1).lights[0], x, y: y - 16, radius: 170 + Math.round(h(3) * 8), intensity: 0.9 });
}

const shade = (a) => { ctx.globalAlpha = a; rect(0, 0, W, H, C.ink); ctx.globalAlpha = 1; };


/** @param {{ start(): void, resume: null | (() => void), stage?: number, open(m: string): void }} o */
export function drawLobby(o) {
  shade(0.2);
  text('카드 군단', 150, 40, { size: 15, bold: true, scale: 4, align: 'center', color: C.gold });
  text('빙빙 도는 60웨이브, 돌아가는 운명', 150, 112, { align: 'center' });
  const list = [...(o.resume ? [['이어하기', 'fight', o.resume, true, `${o.stage}웨이브`], ['처음부터 시작', 'again', o.start]] : [['게임 시작', 'fight', o.start, true]]), ['특성', 'soul', () => o.open('traits'), false, `영혼석 ${save.souls}`], ['설정', 'gear', () => o.open('settings')]];
  let y = 136; const end = 136 + list.length * 39;
  for (const cx of [92, 208]) for (let q = 124; q < end; q += 6) { rect(cx - 2, q, 5, 7, C.ink); rect(cx - 1, q + 1, 3, 5, '#a07848'); rect(cx, q + 2, 1, 3, C.ink); rect(cx - 1, q + 1, 1, 3, '#e0b878'); }   // 명패를 매단 사슬
  for (const [label, id, run, main, sub] of list) { const h = main ? 40 : 30; if (ui.plaque(label, id, 50, y, 200, h, { main, sub })) run(); y += h + 9; }
  panel(0, 334, W, 26, { alpha: 0.85 });
  text(save.best ? `최고 기록 ${save.best} / ${TOTAL} 웨이브${save.clears ? ` · 마왕 격파 ${save.clears}회` : ''}` : '돌림판을 돌려 유닛을 모으고, 합치고, 배치해 마왕을 쓰러뜨리세요', 10, 342, { size: 11, color: C.dim });
  if (!canSave) text('이 창에서는 기록이 저장되지 않습니다', W - 10, 342, { size: 11, color: C.bad, align: 'right' });
  for (const u of CAMP) if (ui.inside(u.x - 14, u.y - 44, 28, 46)) ui.tip(UNITS[u.kind].name, UNITS[u.kind].desc, u.x, u.y - 46);
}

function frame(title, back) {
  shade(0.6); panel(60, 22, 520, 316, { alpha: 1 }); ui.banner(title, W / 2, 30);
  if (ui.touch ? button('뒤로', 70, 28, 72, 32) : button('뒤로', 74, 32, 54, 22)) back();
}

const next = (id) => TRAITS[id].cost[save.traits[id] ?? 0];
export function buyTrait(id) { const p = next(id); if (p === undefined || save.souls < p) return false; save.souls -= p; save.traits[id] = (save.traits[id] ?? 0) + 1; keep(); return true; }
/** 배운 특성을 모두 되돌리고 영혼석을 돌려받는다 */
export function refundTraits() { for (const [id, l] of Object.entries(save.traits)) for (let i = 0; i < l; i++) save.souls += TRAITS[id].cost[i]; save.traits = {}; keep(); }

export function drawTraits(back, sound) {
  frame('특성', back);
  text(`영혼석 ${save.souls}`, 566, 38, { align: 'right', color: C.blue });
  Object.entries(TRAITS).forEach(([id, T], i) => {
    const x = 70 + (i % 2) * 252, y = 66 + Math.floor(i / 2) * 58, l = save.traits[id] ?? 0, max = T.cost.length, p = next(id), can = p !== undefined && save.souls >= p;
    panel(x, y, 246, 52, { fill: l ? '#30283f' : '#1c1828', edge: l === max ? C.gold : C.line, alpha: 1 });
    ui.well(x + 8, y + 8, 34, 35); ui.icon(T.icon, x + 11, y + 12, 2);
    text(T.name, x + 50, y + 8, { color: l ? C.gold : C.text });
    for (let k = 0; k < max; k++) rect(x + 94 + k * 9, y + 11, 7, 6, k < l ? C.gold : '#443c58');
    text(T.desc(Math.max(1, l)), x + 50, y + 22, { size: 11, color: l ? C.text : C.dim });
    text(l === max ? '최고 단계' : l ? `다음: ${T.desc(l + 1).match(/[+\d]\S*/)?.[0] ?? ''}` : '아직 배우지 않음', x + 50, y + 35, { size: 11, color: l === max ? C.gold : '#8478a0' });
    if (p !== undefined && button(`${p}개`, x + (ui.touch ? 192 : 196), y + (ui.touch ? 9 : 15), ui.touch ? 46 : 40, ui.touch ? 34 : 22, { off: !can, fill: '#8c4a2c' }) && buyTrait(id)) sound.play('heal');
  });
  text('정예와 보스를 잡으면 영혼석을 얻습니다. 새 도전부터 적용됩니다', 70, 308, { size: 11, color: C.dim });
  if (Object.keys(save.traits).length && button('모두 되돌리기', ui.touch ? 464 : 480, ui.touch ? 299 : 304, ui.touch ? 106 : 90, ui.touch ? 30 : 20)) refundTraits();
  if (!canSave) text('이 창을 닫으면 특성이 사라집니다. 파일을 Chrome이나 Edge로 열면 저장됩니다', 70, 322, { size: 11, color: C.bad });
}

let sure = 0;
export function drawSettings(back, sound, t, lesson) {
  frame('설정', () => { sure = 0; back(); });
  const row = (i, name) => { const y = 74 + i * 36; panel(110, y, 420, 30, { fill: '#2a2338', alpha: 1 }); text(name, 124, y + 9); return y + 5; };
  const set = (k, v) => { save[k] = v; keep(); sound.play('pick'); };
  const big = ui.touch, h = big ? 28 : 20, up = big ? 4 : 0; let y = row(0, '효과음 크기');                                // 손가락으로 쓸 때는 줄을 꽉 채운다
  if (button('-', big ? 304 : 320, y - up, big ? 42 : 24, h, { off: save.volume <= 0 })) set('volume', save.volume - 1);
  for (let i = 0; i < 5; i++) rect(354 + i * 22, y + 4, 18, 12, i < save.volume ? C.gold : '#443c58');
  if (button('+', big ? 466 : 470, y - up, big ? 42 : 24, h, { off: save.volume >= 5 })) set('volume', save.volume + 1);
  y = row(1, '전투 속도'); [1, 2, 4].forEach((s, i) => { if (button(`x${s}`, 354 + i * 48, y - up, big ? 45 : 42, h, save.speed === s ? { fill: '#8c4a2c' } : {})) set('speed', s); });
  const toggle = (i, name, k) => { const yy = row(i, name); if (button(save[k] ? '켜짐' : '꺼짐', 426, yy - up, big ? 82 : 68, h, save[k] ? { fill: '#8c4a2c' } : {})) set(k, !save[k]); };
  toggle(2, '화면 흔들림', 'shake'); toggle(3, '피해 숫자 표시', 'nums');
  y = row(4, '전체 화면'); if (button(document.fullscreenElement ? '끄기' : '켜기', 426, y - up, big ? 82 : 68, h, { off: !document.fullscreenEnabled })) ui.later(goFull);
  y = row(5, '고양이의 튜토리얼'); if (button('다시 보기', 426, y - up, big ? 82 : 68, h)) lesson();
  y = row(6, '기록과 특성 초기화');
  if (sure && t > sure) sure = 0;
  if (button(sure ? '정말 지우기' : '초기화', 406, y - up, big ? 102 : 88, h, sure ? { fill: '#a03030' } : {})) { if (sure) { wipe(); sure = 0; sound.play('lose'); } else sure = t + 4; }
}
