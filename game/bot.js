// 스스로 플레이하는 손. 난이도 시뮬레이션(tools/sim.mjs)과 화면 점검(?auto=1)이 같이 쓴다.
import { GRADE_MUL, RULES } from './data.js';
import * as R from './rules.js';

/** 칸의 값어치 */
const worth = (c) => GRADE_MUL[c.g] * (1 + RULES.up * c.up);
/** 겨눌 곳: 이웃까지 합쳐 가장 좋은 칸 쪽. skill 2만 겨눈다 */
function aim(run, t, skill, rng) {
  const l = run.boards[t], n = l.length, need = (c) => (t !== 'unit' ? 1 : c.id === 'shield' && !run.units.some((u) => u.id === 'shield') ? 1.6 : 1), v = (i) => { const c = l[(i + n) % n]; return worth(c) * need(c); };
  let at = Math.floor(rng() * n); if (skill > 1) at = l.map((_, i) => [v(i) * 0.46 + (v(i - 1) + v(i + 1)) * 0.22, i]).sort((a, b) => b[0] - a[0])[0][1]; const a = (at / n) * Math.PI * 2; return [Math.sin(a), -Math.cos(a)];
}
/** 전투가 시작될 때까지 할 수 있는 일을 모두 한다. skill 0 = 아무렇게나, 1 = 타일만 생각하며, 2 = 겨누기까지 */
export function manage(run, skill = 2, rng = Math.random) {
  for (let i = 0; i < 99; i++) {
    if (run.phase === 'dart') { const t = run.left.unit ? 'unit' : 'trap'; R.throwDart(run, t, ...aim(run, t, skill, rng)); }
    else if (run.phase === 'tile') tile(run, skill, rng);
    else if (run.phase === 'shop') shop(run, skill);
    else return;
  }
}
/** 전체 값어치가 가장 많이 느는 타일과 칸. 약한 칸이 좋은 칸 옆에 있을수록 먼저 바꾼다 */
function tile(run, skill, rng) {
  if (!skill) return void R.putTile(run, Math.floor(rng() * run.offer.length), Math.floor(rng() * 10));
  let best = null; run.offer.forEach((o, k) => run.boards[o.t].forEach((c, i) => {
    const l = run.boards[o.t], what = R.effectAt(run, o, i), v = what === 'up' ? worth({ ...c, up: c.up + 1 }) : worth({ ...o, up: what === 'rise' ? c.up : 0 }), near = worth(l[(i + 1) % 10]) + worth(l[(i + 9) % 10]), s = (v - worth(c)) * (o.t === 'unit' ? 1 : 0.35) * (1 + (skill > 1 ? near * 0.04 : 0));
    if (!best || s > best.s) best = { s, k, i };
  })); if (best.s > 0) R.putTile(run, best.k, best.i); else R.skipTile(run);
}
function shop(run, skill) { const like = ['dart', 'shield', 'offer', 'atk', 'hp', 'trapdart', 'luck'], l = run.shop.list.map((s, i) => [skill ? like.indexOf(s.id) : i, i]).sort((a, b) => a[0] - b[0]); for (const [, i] of l) R.buy(run, i); R.leaveShop(run); }
