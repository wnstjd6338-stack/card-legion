// 직업끼리의 세기 비교: node tools/jobs.mjs. 같은 부대에 그 직업 둘을 더했을 때 50초 안에 모두 잡을 수 있는 적의 최대 배율
import { UNITS, JOBS, FUSIONS } from '../game/data.js';
import * as R from '../game/rules.js';
import { createBattle } from '../game/battle.js';
const ENC = { 잡몹: { waves: [[0, { goblin: 9, bones: 5 }], [7, { orc: 5, goblin: 6 }]] }, 보스: { waves: [[0, { general: 1, knight: 2 }], [10, { bones: 3, shaman: 1 }]] } };
const win = (add, enc, mul, seed) => { const run = R.createRun(seed); run.row = 10; for (const [id, job, g] of [['shield'], ['shield'], ['archer'], ['mage'], ...add]) run.board.push(Object.assign(R.makeItem(run, { t: 'unit', id, g: g ?? (job ? 4 : 3) }), job ? { job } : {})); run.ch = 2; run.v = 6; run.board = R.adopt(run).board; run.v = 9; const b = createBattle(run, seed, { ...enc, mul }); for (let i = 0; i < 1500 && (!b.over || b.alive(1).length); i++) b.update(1 / 30); return !!b.over?.win && !b.alive(1).length; };
const most = (add, enc) => { let sum = 0; for (let s = 1; s <= 6; s++) { let lo = 1, hi = 400; for (let i = 0; i < 8; i++) { const m = Math.sqrt(lo * hi); if (win(add, enc, m, s * 77)) lo = m; else hi = m; } sum += lo; } return sum / 6; };
const none = Object.fromEntries(Object.entries(ENC).map(([k, e]) => [k, most([], e)])), row = (name, add) => console.log(name.padEnd(8), Object.entries(ENC).map(([k, e]) => `${k} +${Math.round((most(add, e) / none[k] - 1) * 100)}%`).join('  '));
// 6성은 재료 셋을 따로 세웠을 때와, 합치고 빈 두 자리에 4성을 세웠을 때를 견준다: node tools/jobs.mjs 6
if (process.argv[2] === '6') for (const [j, F] of Object.entries(FUSIONS)) { row(`${F.name} 재료`, F.parts.map((p) => [JOBS[p].base, p])); row(`${F.name} 6성`, [[F.base, j, 5], ['archer'], ['mage']]); }
else for (const [j, J] of Object.entries(JOBS)) if (!FUSIONS[j]) row(`${UNITS[J.base].name}>${J.name}`, [[J.base, j], [J.base, j]]);