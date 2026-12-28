// 스스로 플레이하는 손. 난이도 시뮬레이션(tools/sim.mjs)과 화면 점검(?auto=1)이 같이 쓴다.
import { GRADE_MUL, RULES } from './data.js';
import * as R from './rules.js';

/** 칸의 값어치 */
const worth = (c) => GRADE_MUL[c.g] * (1 + RULES.up * c.up);
/** 족보마다 부대가 세지는 정도 (어림) */
const LIKE = { pair: 0.1, triple: 0.4, straight: 0.8, house: 0.4, four: 0.9, five: 1.8 };
/** 판의 힘: 세트와 족보까지 셈한 평균 값어치. 모으는 중인 세트도 조금 쳐준다 */
function power(run, l) {
  const n = (id) => Math.min(4, R.setCount(l, id)), s = n('spirit'); const v = l.map((c) => worth(R.liveOf(run, l, c)) * R.timesOf(l, c) * [1, 1.15, 1.5][R.phoenixOf(l, c)]); return (v.reduce((a, x, i) => a + x + R.alsoOf(l, i).reduce((b, j) => b + v[j], 0), 0) / l.length) * (s >= 4 ? 1.7 : s >= 2 ? 1.2 : 1) * (1 + 0.03 * (n('multi') + n('rise') + n('chain') + n('phoenix') + s)) * (1 + Object.entries(R.handOdds(l)).reduce((a, [id, p]) => a + p * LIKE[id], 0));
}
/** 판이 바뀌면 힘이 얼마나 느나 (비율) */
const gainOf = (run, next) => power(run, next) / power(run, run.board) - 1;
/** 전투가 시작될 때까지 할 수 있는 일을 모두 한다. skill 0 = 아무렇게나, 1 = 타일과 유물을 생각하며. 다트는 언제나 운이다 */
export function manage(run, skill = 1, rng = Math.random) {
  for (let i = 0; i < 99; i++) {
    if (R.canRedraw(run)) gamble(run); else if (run.phase === 'dart') R.throwDart(run, rng());
    else if (run.phase === 'legend') { const like = ['glass', 'echodart', 'gambler', 'oneway', 'trapper'], l = run.legends; R.takeLegend(run, skill ? l.indexOf(like.find((id) => l.includes(id))) : Math.floor(rng() * l.length)); }
    else if (run.phase === 'tile') tile(run, skill, rng);
    else if (run.phase === 'shop') shop(run, skill);
    else return;
  }
}
/** 짝이 없는 다트를 다시 던진다. 스트레이트이거나 모두 짝이 있으면 그대로 둔다 */
function gamble(run) { const n = R.tally(run), k = run.stuck.findIndex((d) => n[run.board[d.cell].id] === 1); if (k < 0 || R.handsOf(run).some(([id]) => id === 'straight')) R.stand(run); else R.redraw(run, k); }
/** 전체 값어치가 가장 많이 느는 타일과 칸 */
function tile(run, skill, rng) {
  if (!skill) { const k = Math.floor(rng() * run.offer.length); return void R.putTile(run, k, Math.floor(rng() * run.board.length)); }
  let best = null; run.offer.forEach((o, k) => run.board.forEach((c, i) => {
    const s = gainOf(run, R.laid(run, o, i));
    if (!best || s > best.s) best = { s, k, i };
  })); if (best.s < 0.05 && R.reroll(run)) return; if (best.s > 0) R.putTile(run, best.k, best.i); else R.skipTile(run);
}
/** 값에 비해 판의 평균이 가장 많이 오르는 칸 하나를 지우거나 복사한다 */
function edit(run) {
  let best = null; for (const how of ['drop', 'copy']) if (R.canEdit(run, how) && R.roomFor(run, how)) run.board.forEach((c, i, l) => { const gain = gainOf(run, how === 'drop' ? l.toSpliced(i, 1) : l.toSpliced(i, 0, c)), s = gain / RULES.edit[how]; if (gain > 0.02 && !(best?.s > s)) best = { s, how, i }; });
  if (best) R.editCell(run, best.how, best.i);
}
function shop(run, skill) { const like = ['shield', 'offer', 'atk', 'hp', 'triple', 'double', 'spike', 'ice', 'fire', 'curse', 'tar', 'again', 'luck'], l = run.shop.list.map((s, i) => [skill ? like.indexOf(s.id) : i, i]).sort((a, b) => a[0] - b[0]); for (const [, i] of l) R.buy(run, i); if (skill) edit(run); R.leaveShop(run); }
