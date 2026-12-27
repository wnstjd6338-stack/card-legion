// 난이도 시뮬레이션: node tools/sim.mjs [판 수] [0 = 아무렇게나 | 1 = 생각하며] [max = 대기화면 특성 전부] [시작 번호] [바꿔 볼 값: base=1,grow=1.04]
import * as R from '../game/rules.js';
import { createBattle } from '../game/battle.js';
import { manage, curse } from '../game/bot.js';
import { TOTAL, TUNE, RULES } from '../game/data.js';

const N = Number(process.argv[2] ?? 40), skill = Number(process.argv[3] ?? 1), max = process.argv[4] === 'max', from = Number(process.argv[5] ?? 0);
for (const kv of (process.argv[6] ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (k in TUNE ? TUNE : RULES)[k] = Number(v); }
const tries = {}, lost = {}, time = {}, reach = [], first = [], top6 = [], made = {}, forged = [0, 0, 0], field = [], left = [], peak = []; let clear = 0, long = 0, minutes = 0;
for (let i = from; i < from + N; i++) {
  const run = R.createRun(500 + i * 71, max ? { atk: 5, as: 5, luck: 3, reroll: 2, heart: 1, pick: 1, relic: 1 } : {}), rng = R.rngFrom(9 + i), b = createBattle(run, run.seed); let job = 0, six = 0, clock = 0;
  for (let g = 0; g < 400 && run.phase !== 'over' && run.phase !== 'clear'; g++) {
    manage(run, skill, rng); const r = R.roundOf(run), type = R.typeOf(run), key = `${run.ch + 1}장 ${type + (run.row < 10 ? 1 : 2)}`; b.next(run.seed + r * 31 + run.tries * 7, R.startWave(run)); field.push(run.board.length); let k = 0, top = 0;
    while (!b.over && b.t < 200) { b.update(1 / 30); top = Math.max(top, b.alive(1).length); curse(run, b); if (R.awaitsShop(run) && b.t > 4) { R.openShop(run); manage(run, skill, rng); } if (++k % 45 === 0) manage(run, skill, rng); }
    peak.push(top); if (b.t > 90) long++; clock += b.t + 3; left.push(b.alive(1).length); for (let i = 0; i < 90; i++) b.update(1 / 30);
    tries[key] = (tries[key] ?? 0) + 1; time[key] = (time[key] ?? 0) + b.t; if (!b.over?.win) lost[key] = (lost[key] ?? 0) + 1;
    R.settle(run, !!b.over?.win, b.kills, b.gold); b.kills = b.gold = 0; if (!job && [...run.board, ...run.bench].some((u) => u.job)) first.push((job = r)); if (!six && run.board.some((u) => u.g === 5)) top6.push((six = r));
  }
  forged.forEach((_, k) => { forged[k] += R.forgeLevel(run, k) / N; }); for (const u of [...run.board, ...run.bench]) if (u.g === 5) made[u.job] = (made[u.job] ?? 0) + 1; if (run.phase === 'clear') clear++; reach.push(R.roundOf(run)); minutes += clock / 60;
}
reach.sort((a, b) => a - b); first.sort((a, b) => a - b); const pc = (n) => `${Math.round((n / N) * 100)}%`;
console.log(`[${skill ? '생각하며' : '아무렇게나'}${max ? ' + 특성 최대' : ''}] ${N}판, 클리어 ${pc(clear)}, 도달 중앙값 ${reach[N >> 1]}/${TOTAL}, 1장 통과 ${pc(reach.filter((r) => r > 20).length)}, 2장 통과 ${pc(reach.filter((r) => r > 40).length)}, 90초 넘은 웨이브 ${long}, 첫 전직 ${first[first.length >> 1] ?? '없음'} (${first.length}판), 첫 6성 ${top6.sort((a, b) => a - b)[top6.length >> 1] ?? '없음'} (${top6.length}판) ${JSON.stringify(made)}, 강화 단계 ${forged.map((v) => v.toFixed(1)).join('/')}, 한 판 ${(minutes / N).toFixed(0)}분, 평균 배치 ${(field.reduce((a, b) => a + b, 0) / field.length).toFixed(1)}, 웨이브 안 최고 ${(peak.reduce((a, b) => a + b, 0) / peak.length).toFixed(0)}, 끝에 남은 적 ${(left.reduce((a, b) => a + b, 0) / left.length).toFixed(1)}`);
for (const k of Object.keys(tries).sort()) console.log(`  ${k.padEnd(9)} 뚫림 ${String(Math.round(((lost[k] ?? 0) / tries[k]) * 100)).padStart(3)}%  평균 ${(time[k] / tries[k]).toFixed(0)}초`);
