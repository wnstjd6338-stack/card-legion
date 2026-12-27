// 스스로 플레이하는 손. 난이도 시뮬레이션(tools/sim.mjs)과 화면 점검(?auto=1)이 같이 쓴다.
import { BUFFS, FORGE, FUSIONS, jobsOf } from './data.js';
import * as R from './rules.js';

/** 지금 할 수 있는 일을 모두 한다: 전직, 상점, 유물, 돌림판, 배치, 강화. 웨이브 도중에도 부를 수 있다. skill 0 = 아무렇게나, 1 = 생각하며 */
export function manage(run, skill = 1, rng = Math.random) {
  const any = (n) => Math.floor(rng() * n);
  jobs(run, skill, any);
  if (run.shop) {
    const good = ['atk', 'as', 'echo', 'vuln', 'poison', 'freeze', 'execute'], v = (s) => { const k = good.indexOf(s.id); return (k < 0 ? 30 : k) - s.g * 4; };
    for (const s of [...run.shop.list].sort((a, b) => v(a) - v(b))) if (R.room(run) > 2 && (skill || any(2))) R.buy(run, run.shop.list.indexOf(s)); R.leaveShop(run);
  }
  while (run.phase === 'relic') { trim(run); R.spinRelic(run); R.takeRelic(run, 0.5); }
  // 생각하며 할 때는 웨이브마다 한 번 남짓만 돌리고 남는 금화는 강화와 상점에 쓴다
  const more = () => R.canSpin(run) && (skill ? run.spins < 5 + R.roundOf(run) * 1.15 || run.board.length < Math.min(6, R.capOf(run)) : any(4) > 0);
  while (run.broken || more()) { if (run.broken) R.fixSpin(run, any(run.wheel.length)); else if (R.spin(run).broken) continue; arrange(run); jobs(run, skill, any); buffs(run, skill, any); trim(run); }
  if (run.bench.some((i) => i.t === 'unit') && run.board.length < R.capOf(run)) arrange(run);
  buffs(run, skill, any); trim(run); forge(run, skill, any);
}
/** 금화 강화: 상점에서 쓸 돈을 조금 남기고, 값에 비해 전장의 힘이 가장 많이 느는 등급대를 올린다 */
function forge(run, skill, any) {
  if (!skill) { const k = any(3); if (run.board.some((u) => R.forgeOf(u.g) === k)) R.forge(run, k); return; }
  for (let i = 0; i < 9; i++) {
    const gain = (k) => (R.forgePrice(run, k) === null ? 0 : (run.board.filter((u) => R.forgeOf(u.g) === k).reduce((a, u) => a + (R.powerOf(run, u) % 1e6), 0) * FORGE[k].add) / (1 + FORGE[k].add * R.forgeLevel(run, k)) / R.forgePrice(run, k));
    const k = [0, 1, 2].sort((a, b) => gain(b) - gain(a))[0]; if (!gain(k) || run.gold - R.forgePrice(run, k) < 35 || !R.forge(run, k)) return;
  }
}
const arrange = (run) => R.autoArrange(run);
/** 전직과 6성 조합. 생각하며 할 때는 가장 많이 모인 조합에 모자란 직업을 고른다 */
function jobs(run, skill, any) {
  const need = (j) => Math.max(0, ...Object.keys(FUSIONS).map((f) => { const have = R.partsFor(run, f), i = FUSIONS[f].parts.indexOf(j); return i < 0 || have[i] ? 0 : 1 + have.filter(Boolean).length; }));
  for (let u; (u = R.unchosen(run));) { const l = jobsOf(u.id), at = any(l.length), t = [...l.slice(at), ...l.slice(0, at)]; R.promote(run, u, skill ? t.sort((a, b) => need(b) - need(a))[0] : t[0]); }
  for (let id; (id = R.fusable(run)[0]);) R.fuse(run, id);
}
/** 강화는 가장 강한 유닛에게 */
function buffs(run, skill, any) { for (const it of run.bench.filter((i) => i.t === 'buff')) { const l = run.board.filter((u) => R.canBuff(it, u)); if (l.length) R.applyBuff(run, it, skill ? l.sort((a, b) => R.powerOf(run, b) - (b.buffs.length * 0) - R.powerOf(run, a))[0] : l[any(l.length)]); else if (BUFFS[it.id].cls) R.sell(run, it); } }
/** 대기장소가 가득 차지 않게 약한 것부터 판다 */
function trim(run) { for (const it of [...run.bench].sort((a, b) => a.g - b.g || (a.t === 'unit' ? -1 : 1))) { if (R.room(run) >= 3) return; R.sell(run, it); } }
/** 전투 중: 적이 모였거나 보스·정예가 있으면 디버프를 쓴다 */
export function curse(run, B) {
  if (B.t < 2.5 || Math.floor(B.t * 2) === Math.floor((B.t - 1 / 30) * 2)) return;
  const it = run.bench.find((i) => i.t === 'debuff'), e = B.alive(1); if (!it || !e.length) return;
  const best = e.map((u) => [e.filter((v) => Math.hypot(v.x - u.x, v.y - u.y) < 44).length + (u.st.boss || u.st.elite ? 3 : 0), u]).sort((a, b) => b[0] - a[0])[0];
  if (best[0] >= 3 && B.debuff(it, best[1].x, best[1].y)) R.useItem(run, it);
}
