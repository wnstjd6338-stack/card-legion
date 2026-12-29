// 난이도 시뮬레이션: node tools/sim.mjs [판 수] [0 = 아무렇게나 | 1 = 스킬을 키우고 좋은 유물을 고르며] [max = 대기화면 특성 전부] [시작 번호] [바꿔 볼 값: base=1,grow=1.04]
import * as R from '../game/rules.js';
import { createBattle } from '../game/battle.js';
import { manage } from '../game/bot.js';
import { ROWS, TOTAL, TUNE, RULES, TRAITS } from '../game/data.js';

const N = Number(process.argv[2] ?? 40), skill = Number(process.argv[3] ?? 1), max = process.argv[4] === 'max', from = Number(process.argv[5] ?? 0);
for (const kv of (process.argv[6] ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); (k in TUNE ? TUNE : RULES)[k] = Number(v); }
const tries = {}, lost = {}, time = {}, reach = [], dealt = {}, relics = {}; let clear = 0, minutes = 0, long = 0, all = 0;
for (let i = from; i < from + N; i++) {
  const run = R.createRun(500 + i * 71, max ? Object.fromEntries(Object.entries(TRAITS).map(([k, T]) => [k, T.cost.length])) : {}), rng = R.rngFrom(9 + i), share = {};
  for (let g = 0; g < 200; g++) {
    manage(run, skill, rng); if (run.phase !== 'camp') break; const r = R.roundOf(run), key = `${String(Math.ceil(r / 5) * 5).padStart(2)}까지 ${R.typeOf(run)}`, b = createBattle(run, run.seed + r * 31 + run.tries * 7, R.startWave(run));
    while (!b.over && b.t < 240) b.update(1 / 30); if (b.t > 60) long++; const sum = [...b.dmg.values()].reduce((a, v) => a + v, 0) || 1; for (const [s, v] of b.dmg) share[s] = (share[s] ?? 0) + v / sum;
    minutes += b.t / 60; tries[key] = (tries[key] ?? 0) + 1; time[key] = (time[key] ?? 0) + b.t; if (!b.over?.win) lost[key] = (lost[key] ?? 0) + 1; R.settle(run, !!b.over?.win, b.kills);
  }
  const win = run.phase === 'clear'; if (win) clear++; reach.push(R.roundOf(run)); for (const [k, v] of Object.entries(share)) { dealt[k] ??= [0, 0]; dealt[k][0] += v; } for (const k of [...Object.keys(run.relics), ...run.skills.map((s) => s.id)]) { relics[k] ??= [0, 0]; relics[k][0]++; if (win) relics[k][1]++; }
}
reach.sort((a, b) => a - b); const pc = (n) => `${Math.round((n / N) * 100)}%`; all = Object.values(dealt).reduce((a, [v]) => a + v, 0);
console.log(`[${['아무렇게나', '생각하며'][skill]}${max ? ' + 특성 최대' : ''}] ${N}판, 클리어 ${pc(clear)}, 도달 중앙값 ${reach[N >> 1]}/${TOTAL}, 1장 통과 ${pc(reach.filter((r) => r > ROWS).length)}, 2장 통과 ${pc(reach.filter((r) => r > ROWS * 2).length)}, 1분 넘은 전투 ${long}, 한 판 전투 ${(minutes / N).toFixed(0)}분`);
console.log('  피해 몫:', Object.entries(dealt).sort((a, b) => b[1][0] - a[1][0]).map(([k, [v]]) => `${k} ${Math.round((v / all) * 100)}%`).join(', '));
console.log('  가진 판/깬 판:', Object.entries(relics).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]).map(([k, [a, b]]) => `${k} ${a}/${b}`).join(', '));
for (const k of Object.keys(tries).sort()) console.log(`  ${k.padEnd(12)} 짐 ${String(Math.round(((lost[k] ?? 0) / tries[k]) * 100)).padStart(3)}%  평균 ${(time[k] / tries[k]).toFixed(0)}초`);
