// 유물과 스킬의 값어치: 하나를 처음부터 쥐여 준 도전이 평균 몇 라운드까지 가나. node tools/worth.mjs [판 수] [skill | S | A | B | C]
import * as R from '../game/rules.js';
import { createBattle } from '../game/battle.js';
import { manage } from '../game/bot.js';
import { RELICS, RELIC_IDS, SKILLS, SKILL_IDS } from '../game/data.js';

const N = Number(process.argv[2] ?? 60);
function play(seed, gift) {
  const run = R.createRun(seed), rng = R.rngFrom(seed); if (gift in RELICS) run.relics[gift] = 1; else if (gift) run.hand[0].id = gift;
  for (let g = 0; g < 200; g++) { manage(run, 1, rng); if (run.phase !== 'camp') break; const b = createBattle(run, run.seed + R.roundOf(run) * 31 + run.tries * 7, R.startWave(run)); while (!b.over && b.t < 240) b.update(1 / 30); R.settle(run, !!b.over?.win, b.kills); }
  return [run.phase === 'clear' ? 31 : R.roundOf(run), run.phase === 'clear'];
}
const only = process.argv[3], ids = !only ? [...SKILL_IDS, ...RELIC_IDS] : only === 'skill' ? SKILL_IDS : RELIC_IDS.filter((id) => RELICS[id].rank === only);
const row = (gift) => { let a = 0, c = 0; for (let i = 0; i < N; i++) { const [r, w] = play(900 + i * 37, gift); a += r / N; if (w) c++; } return [gift, a, c / N]; };
const say = ([id, a, c]) => `${(RELICS[id]?.rank ?? '').padEnd(2)}${(RELICS[id] ?? SKILLS[id])?.name ?? '아무것도 없음'}: 평균 ${a.toFixed(1)}라운드, 클리어 ${Math.round(c * 100)}%`;
for (const r of [null, ...ids].map(row).sort((a, b) => b[1] - a[1])) console.log(say(r));
