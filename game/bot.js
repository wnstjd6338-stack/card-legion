// 스스로 플레이하는 손. 난이도 시뮬레이션(tools/sim.mjs)과 화면 점검(?auto=1)이 같이 쓴다.
import { GRADE_MUL, RULES } from './data.js';
import * as R from './rules.js';

/** 칸의 값어치 */
const worth = (c) => GRADE_MUL[c.g] * (1 + RULES.up * c.up);
/** 전투가 시작될 때까지 할 수 있는 일을 모두 한다. skill 0 = 아무렇게나, 1 = 타일과 유물을 생각하며. 판이 돌아 칸은 못 고르지만, 하나씩 던지며 두 배나 세 배 칸을 노린다 */
function aim(run) { const v = (p) => { const c = R.chanceAt(run, p); return c.x2 + 2 * c.x3; }, two = [0, -0.96], g = R.ringsOf(run), three = [0, -(g.from + g.to) / 2]; return v(two) > v(three) ? two : three; }
export function manage(run, skill = 1, rng = Math.random) {
  for (let i = 0; i < 99; i++) {
    if (run.phase === 'dart') { const t = run.left.unit ? 'unit' : 'trap'; R.throwDart(run, t, rng(), skill ? aim(run) : null); }
    else if (run.phase === 'tile') tile(run, skill, rng);
    else if (run.phase === 'shop') shop(run, skill);
    else return;
  }
}
/** 전체 값어치가 가장 많이 느는 타일과 칸 */
function tile(run, skill, rng) {
  if (!skill) return void R.putTile(run, Math.floor(rng() * run.offer.length), Math.floor(rng() * 10));
  let best = null; run.offer.forEach((o, k) => run.boards[o.t].forEach((c, i) => {
    const what = R.effectAt(run, o, i), v = what === 'up' ? worth({ ...c, up: c.up + 1 }) : worth({ ...o, up: what === 'rise' ? c.up : 0 }), s = (v - worth(c)) * (o.t === 'unit' ? 1 : 0.35);
    if (!best || s > best.s) best = { s, k, i };
  })); if (best.s < 0.5 * run.boards.unit.reduce((a, c) => a + worth(c) / 10, 0) && R.reroll(run)) return; if (best.s > 0) R.putTile(run, best.k, best.i); else R.skipTile(run);
}
function shop(run, skill) { const like = ['dart', 'shield', 'offer', 'atk', 'hp', 'triple', 'double', 'again', 'trapdart', 'luck'], l = run.shop.list.map((s, i) => [skill ? like.indexOf(s.id) : i, i]).sort((a, b) => a[0] - b[0]); for (const [, i] of l) R.buy(run, i); R.leaveShop(run); }
