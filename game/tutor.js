// 고양이가 알려 주는 짧은 연습판. 진짜 도전과 따로 만들고 저장하지 않는다. 필요한 유닛과 금화는 고양이가 빌려준다.
import * as R from './rules.js';
import * as ui from './ui.js';
import { FORGE, FUSIONS, JOBS, RULES } from './data.js';
import { SIDE, W as Wheel } from './roulette.js';
import { spots, drag, READY } from './screens.js';

const { C, text, button, panel, rect, ctx } = ui;
const BOX = [SIDE + 8, 234, 432, 56], PRIZE = 'master', units = (run) => [...run.board, ...run.bench].filter((u) => u.t === 'unit'), small = (run) => units(run).filter((u) => u.g < 2);
const give = (run, g = 0) => run.bench.push(R.makeItem(run, { t: 'unit', id: small(run)[0]?.id ?? 'archer', g }));
const six = (run) => units(run).some((u) => u.g === 5), feet = (run, u) => (run.board.includes(u) ? [u.x, u.y - 11] : ((p) => [p[0], p[1] - 11])(spots(run)(u)));

/**
 * 한 단계: say = 고양이의 말 두 줄, lend = 모자란 것을 채워 준다(여러 번 불러도 된다), done = 해냈는가, at = 가리킬 곳 [x, y, w, h],
 * path = 끌어야 할 길 [[x, y], [x, y]], next = 읽고 넘기는 단계의 버튼
 */
const STEPS = [
  { say: () => ['안녕! 난 돌림판을 돌리는 고양이야.', ui.touch ? '나를 누르면 금화를 내고 유닛을 뽑을 수 있어!' : '빨간 버튼을 누르면 금화를 내고 유닛을 뽑을 수 있어!'], lend: (r) => { if (!r.spins) r.gold = RULES.spin.cost; }, done: (r) => r.spins > 0, at: () => (ui.touch ? [38, 306, 114, 48] : [40, 318, 50, 30]) },
  { say: () => ['궁수가 나왔네!', '끌어서 가운데 마당에 놓으면 알아서 싸워.'], lend: (r) => { if (!units(r).length) give(r); }, done: (r) => r.board.length > 0, path: (r) => (r.bench[0] ? [feet(r, r.bench[0]), [416, 180]] : null) },
  { say: () => ['같은 유닛을 하나 더 줄게. 둘을 겹쳐 봐!', '직업과 등급이 같으면 합쳐져서 별이 하나 늘어나.'], lend: (r) => { if (!units(r).some((u) => u.g > 0)) while (small(r).length < 2) give(r); }, done: (r) => units(r).some((u) => u.g > 0), path: (r) => { const a = r.bench.find((u) => u.t === 'unit') ?? r.board[1], b = r.board.find((u) => u !== a) ?? r.bench.find((u) => u !== a); return a && b ? [feet(r, a), feet(r, b)] : null; } },
  { say: () => ['이번엔 금화로 공격력을 올려 보자. 위의 [강화]를 눌러!', '별 개수마다 따로 오르고, 그 등급의 모두가 강해져.'], lend: (r) => { if (!R.forgeLevel(r, 0)) r.gold = Math.max(r.gold, FORGE[0].cost); }, done: (r) => R.forgeLevel(r, 0) > 0, at: (r, G) => (G.forge ? [62, ui.touch ? 241 : 246, 140, ui.touch ? 32 : 26] : ui.touch ? [256, 35, 56, 28] : [356, 27, 44, 18]) },
  { say: () => ['몬스터는 길을 따라 빙빙 돌아.', `못 잡아서 ${RULES.crowd}마리가 쌓이면 목숨을 하나 잃으니 조심해!`], next: '알겠어', at: () => [506, ui.touch ? 67 : 48, 128, 22] },
  { say: () => ['마지막! 4성 둘을 합친 5성은 직업을 얻어. 셋을 빌려줄게.', `정해진 셋이 모이면 6성이 돼. 오른쪽 위의 알림을 눌러 봐!`], lend: (r) => { if (!six(r)) FUSIONS[PRIZE].parts.forEach((job, i) => { if (units(r).some((u) => u.job === job)) return; const u = Object.assign(R.makeItem(r, { t: 'unit', id: JOBS[job].base, g: 4 }), { job }); [u.x, u.y] = R.inZone(346 + i * 70, 170); r.board.push(u); }); }, done: six, at: (r, G) => (G.book ? [21, ui.touch ? 291 : 296, 94, ui.touch ? 31 : 24] : [READY[0], ui.touch ? 92 : 73, READY[1], READY[2]]) },
  { say: (r, T) => [`6성 ${JOBS[PRIZE].name} 탄생! 6성은 모두 ${Object.keys(FUSIONS).length}가지고 [조합표]에 있어.`, T.again ? '다 기억나지? 언제든 또 물어봐!' : '이제 진짜로 시작하자. 먼저 유물부터 하나 뽑아!'], next: '도전 시작', at: () => null },
];
/** 첫 돌리기에서 1성 궁수가 나오는 연습판 */
function practice() { for (let s = 1; ; s++) { const make = () => { const r = R.createRun(s); r.gold = RULES.spin.cost; r.row = 0; r.phase = 'ready'; r.practice = true; return r; }, it = R.spin(make()).items[0]; if (it.id === 'archer' && it.g === 0) return make(); } }
export const begin = (again) => ({ again, i: 0, t: 0, ok: 0, run: practice() });
export const canSpin = (T) => T.i === 0;
export const overBox = () => ui.inside(...BOX);

/** 시간을 흘린다. 새 단계로 넘어갔으면 true */
export function update(T, G, dt) {
  const s = STEPS[T.i], r = G.run, idle = !drag.it && !Wheel.spin; T.t += dt; if (!idle) return false; if (!T.ok) s.lend?.(r); if (!s.done?.(r)) return false;
  if ((T.ok += dt) < 0.7) return false; G.forge = false; G.book = null; T.i++; T.t = T.ok = 0; return true;
}
/** 가리키는 금테와 화살표, 끌어야 할 길 */
function point(T, G) {
  const s = STEPS[T.i], r = G.run, at = s.at?.(r, G), k = Math.round(Math.sin(T.t * 7) * 2), path = drag.it || T.ok ? null : s.path?.(r);
  if (at && !T.ok) { const [x, y, w, h] = at, d = 4 + k; for (const [c, o] of [[C.ink, 1], ['#ffe08c', 0]]) { rect(x - d - o, y - d - o, w + 2 * (d + o), 2 + 2 * o, c); rect(x - d - o, y + h + d - 2 - o, w + 2 * (d + o), 2 + 2 * o, c); rect(x - d - o, y - d - o, 2 + 2 * o, h + 2 * (d + o), c); rect(x + w + d - 2 - o, y - d - o, 2 + 2 * o, h + 2 * (d + o), c); } }
  if (path) { const [[x0, y0], [x1, y1]] = path, p = Math.min(1, (T.t % 1.5) / 1.1), q = (u) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * 26]; for (let i = 0; i <= 14; i++) { const [x, y] = q(i / 14), on = i / 14 <= p; rect(x - 3, y - 3, 6, 6, C.ink); rect(x - 2, y - 2, 4, 4, on ? '#ffe08c' : '#8c7038'); } const [x, y] = q(p); rect(x - 7, y - 7, 14, 14, C.ink); rect(x - 5, y - 5, 10, 10, '#ffe08c'); rect(x - 5, y - 5, 10, 3, '#ffffff'); }
}
/** 가리키는 표시와 말풍선. 'next' = 다음으로, 'skip' = 그만 보기 */
export function draw(T, G) {
  point(T, G); if (G.book || G.forge) return null; const [x, y, w, h] = BOX, s = STEPS[T.i]; let out = null;
  panel(x, y, w, h, { fill: '#fff4dc', edge: '#c88c40', alpha: 1 }); for (let i = 0; i < 15; i++) { const a = x + 2 - i * 2; rect(a - 1, y + 27 + i, 4, 17 - i, C.ink); if (i < 14) rect(a, y + 28 + i, 3, 14 - i, i ? '#fff4dc' : '#c88c40'); }                                  // 꼬리는 왼쪽 고양이를 향한다
  s.say(G.run, T).forEach((l, i) => { const n = Math.max(0, T.t * 260 - i * 240); if (!n) return; ctx.save(); ctx.beginPath(); ctx.rect(x + 12, y, n, h); ctx.clip(); text(l, x + 12, y + 10 + i * 15, { color: '#3c2418', shadow: null }); ctx.restore(); });
  for (let i = 0; i < STEPS.length; i++) rect(x + 12 + i * 9, y + 43, 6, 5, i <= T.i ? '#c86028' : '#dcc8a0');
  const tall = ui.touch ? 28 : 22, by = y + h - tall + (ui.touch ? 8 : 0); if (s.next) { if (button(T.again && T.i === STEPS.length - 1 ? '끝내기' : s.next, x + w - 92, by, 86, tall, { fill: '#8c4a2c' })) out = 'next'; } else if (button('건너뛰기', x + w - 76, by, 70, tall)) out = 'skip';
  return out;
}
/** 읽고 넘기는 단계에서 다음으로. 끝났으면 true */
export function next(T) { T.i++; T.t = T.ok = 0; return T.i >= STEPS.length; }
