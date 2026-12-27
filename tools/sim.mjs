// 난이도 시뮬레이션: node tools/sim.mjs [판 수] [0 = 아무렇게나 | 1 = 타일만 생각하며 | 2 = 겨누기까지] [max = 대기화면 특성 전부] [시작 번호] [바꿔 볼 값: base=1,grow=1.04]
import * as R from '../game/rules.js';
import { createBattle } from '../game/battle.js';
import { manage } from '../game/bot.js';
import { TOTAL, TUNE, RULES, TRAITS } from '../game/data.js';

const N = Number(process.argv[2] ?? 40), skill = Number(process.argv[3] ?? 2), max = process.argv[4] === 'max', from = Number(process.argv[5] ?? 0);
for (const kv of (process.argv[6] ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (k in TUNE ? TUNE : RULES)[k] = Number(v); }
const tries = {}, lost = {}, time = {}, reach = [], relics = {}; let clear = 0, minutes = 0, trap = 0, all = 0, long = 0;
for (let i = from; i < from + N; i++) {
  const run = R.createRun(500 + i * 71, max ? Object.fromEntries(Object.entries(TRAITS).map(([k, T]) => [k, T.cost.length])) : {}), rng = R.rngFrom(9 + i);
  for (let g = 0; g < 200; g++) {
    manage(run, skill, rng); if (run.phase !== 'place') break; const r = R.roundOf(run), key = `${String(Math.ceil(r / 5) * 5).padStart(2)}까지 ${R.typeOf(run)}`, b = createBattle(run, run.seed + r * 31 + run.tries * 7, R.startWave(run));
    while (!b.over && b.t < 240) b.update(1 / 30); if (b.t > 60) long++;
    for (const [s, v] of b.dmg) { all += v; if (s.t === 'trap') trap += v; } minutes += b.t / 60; tries[key] = (tries[key] ?? 0) + 1; time[key] = (time[key] ?? 0) + b.t; if (!b.over?.win) lost[key] = (lost[key] ?? 0) + 1;
    R.settle(run, !!b.over?.win, b.kills, b.gold);
  }
  if (run.phase === 'clear') clear++; reach.push(R.roundOf(run)); for (const [k, v] of Object.entries(run.relics)) relics[k] = (relics[k] ?? 0) + v / N;
}
reach.sort((a, b) => a - b); const pc = (n) => `${Math.round((n / N) * 100)}%`;
console.log(`[${['아무렇게나', '타일만', '겨누기까지'][skill]}${max ? ' + 특성 최대' : ''}] ${N}판, 클리어 ${pc(clear)}, 도달 중앙값 ${reach[N >> 1]}/${TOTAL}, 1장 통과 ${pc(reach.filter((r) => r > 20).length)}, 2장 통과 ${pc(reach.filter((r) => r > 40).length)}, 1분 넘은 전투 ${long}, 한 판 전투 ${(minutes / N).toFixed(0)}분, 함정 피해 ${Math.round((trap / all) * 100)}%, 유물 ${Object.entries(relics).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')}`);
for (const k of Object.keys(tries).sort()) console.log(`  ${k.padEnd(12)} 짐 ${String(Math.round(((lost[k] ?? 0) / tries[k]) * 100)).padStart(3)}%  평균 ${(time[k] / tries[k]).toFixed(0)}초`);
