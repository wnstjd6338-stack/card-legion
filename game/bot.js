// 스스로 플레이하는 손. 난이도 시뮬레이션(tools/sim.mjs)과 화면 점검(?auto=1)이 같이 쓴다.
import { SLOTS, RELICS } from './data.js';
import * as R from './rules.js';

const RANK = ['S', 'A', 'B', 'C'];
/** 손에 든 카드를 모두 쓴다. skill 0 = 아무렇게나, 1 = 배운 스킬을 키우고 높은 등급의 유물을 고른다 */
export function manage(run, skill = 1, rng = Math.random) {
  if (run.phase === 'relic') { const l = run.choices, of = (id) => RANK.indexOf(RELICS[id].rank), best = l.reduce((a, id, i) => (of(id) < of(l[a]) ? i : a), 0); R.takeRelic(run, skill ? best : Math.floor(rng() * l.length)); }
  while (run.phase === 'camp' && run.hand.length) {
    const c = run.hand[0], low = run.skills.reduce((a, k, i) => (k.lv < run.skills[a].lv ? i : a), 0);
    if (!R.needSlot(run, c)) R.useCard(run, c.uid); else R.useCard(run, c.uid, skill ? (c.lv > run.skills[low].lv ? low : 'absorb') : ['absorb', ...Array(SLOTS).keys()][Math.floor(rng() * (SLOTS + 1))]);
  }
}
