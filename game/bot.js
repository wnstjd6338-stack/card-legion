// 스스로 플레이하는 손. 난이도 시뮬레이션(tools/sim.mjs)과 화면 점검(?auto=1)이 같이 쓴다.
import { GRADE_MUL, RULES } from './data.js';
import * as R from './rules.js';

/** 칸의 값어치 */
const worth = (c) => GRADE_MUL[c.g] * (1 + RULES.up * c.up);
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
    const what = R.effectAt(run, o, i), v = what === 'up' ? worth({ ...c, up: c.up + 1 }) : worth({ ...o, up: what === 'rise' ? c.up : 0 }), s = (v - worth(c)) * (o.t === 'unit' ? 1 : 0.35);
    if (!best || s > best.s) best = { s, k, i };
  })); if (best.s < 0.5 * run.boards.unit.reduce((a, c) => a + worth(c) / run.boards.unit.length, 0) && R.reroll(run)) return; if (best.s > 0) R.putTile(run, best.k, best.i); else R.skipTile(run);
}
/** 값에 비해 판의 평균이 가장 많이 오르는 칸 하나를 지우거나 복사한다 */
function edit(run) {
  let best = null; for (const t of ['unit', 'trap']) { const l = run.boards[t].map(worth), n = l.length, avg = l.reduce((a, b) => a + b) / n; for (const [how, v, gain] of [['drop', Math.min(...l), (avg - Math.min(...l)) / (n - 1)], ['copy', Math.max(...l), (Math.max(...l) - avg) / (n + 1)]]) { const s = (gain / avg / RULES.edit[how]) * (t === 'unit' ? 1 : 0.35); if (R.canEdit(run, how) && R.roomFor(run, how, t) && gain / avg > 0.02 && !(best?.s > s)) best = { s, how, t, i: l.indexOf(v) }; } }
  if (best) R.editCell(run, best.how, best.t, best.i);
}
function shop(run, skill) { const like = ['dart', 'shield', 'offer', 'atk', 'hp', 'triple', 'double', 'again', 'trapdart', 'luck'], l = run.shop.list.map((s, i) => [skill ? like.indexOf(s.id) : i, i]).sort((a, b) => a[0] - b[0]); for (const [, i] of l) R.buy(run, i); if (skill) edit(run); R.leaveShop(run); }
