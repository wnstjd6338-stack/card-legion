// 스스로 플레이하는 손. 난이도 시뮬레이션(tools/sim.mjs)과 화면 점검(?auto=1)이 같이 쓴다.
import { GRADE_MUL, RULES } from './data.js';
import * as R from './rules.js';

/** 칸의 값어치 */
const worth = (c) => GRADE_MUL[c.g] * (1 + RULES.up * c.up);
/** 판의 힘: 세트까지 셈한 평균 값어치. 모으는 중인 세트도 조금 쳐준다 */
function power(l) {
  const n = (id) => Math.min(4, R.setCount(l, id)), s = n('spirit'); return (l.reduce((a, c) => a + worth(R.liveOf(l, c)) * R.timesOf(l, c), 0) / l.length) * (s >= 4 ? 1.7 : s >= 2 ? 1.2 : 1) * (1 + 0.03 * (n('multi') + n('rise') + s));
}
/** 판이 바뀌면 힘이 얼마나 느나 (비율). 함정 판은 덜 쳐준다 */
const gainOf = (run, t, next) => (power(next) / power(run.boards[t]) - 1) * (t === 'unit' ? 1 : 0.35);
/** 전투가 시작될 때까지 할 수 있는 일을 모두 한다. skill 0 = 아무렇게나, 1 = 타일과 유물을 생각하며. 다트는 언제나 운이다 */
export function manage(run, skill = 1, rng = Math.random) {
  for (let i = 0; i < 99; i++) {
    if (run.phase === 'dart') { const t = run.left.unit ? 'unit' : 'trap'; R.throwDart(run, t, rng()); }
    else if (run.phase === 'tile') tile(run, skill, rng);
    else if (run.phase === 'shop') shop(run, skill);
    else return;
  }
}
/** 전체 값어치가 가장 많이 느는 타일과 칸 */
function tile(run, skill, rng) {
  if (!skill) { const k = Math.floor(rng() * run.offer.length); return void R.putTile(run, k, Math.floor(rng() * run.boards[run.offer[k].t].length)); }
  let best = null; run.offer.forEach((o, k) => run.boards[o.t].forEach((c, i) => {
    const s = gainOf(run, o.t, run.boards[o.t].with(i, R.laid(run, o, i)));
    if (!best || s > best.s) best = { s, k, i };
  })); if (best.s < 0.05 && R.reroll(run)) return; if (best.s > 0) R.putTile(run, best.k, best.i); else R.skipTile(run);
}
/** 값에 비해 판의 평균이 가장 많이 오르는 칸 하나를 지우거나 복사한다 */
function edit(run) {
  let best = null; for (const t of ['unit', 'trap']) for (const how of ['drop', 'copy']) if (R.canEdit(run, how) && R.roomFor(run, how, t)) run.boards[t].forEach((c, i, l) => { const gain = gainOf(run, t, how === 'drop' ? l.toSpliced(i, 1) : l.toSpliced(i, 0, c)), s = gain / RULES.edit[how]; if (gain > 0.02 && !(best?.s > s)) best = { s, how, t, i }; });
  if (best) R.editCell(run, best.how, best.t, best.i);
}
function shop(run, skill) { const like = ['dart', 'shield', 'offer', 'atk', 'hp', 'triple', 'double', 'again', 'trapdart', 'luck'], l = run.shop.list.map((s, i) => [skill ? like.indexOf(s.id) : i, i]).sort((a, b) => a[0] - b[0]); for (const [, i] of l) R.buy(run, i); if (skill) edit(run); R.leaveShop(run); }
