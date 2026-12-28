// 규칙 점검: node tools/check.mjs
import assert from 'node:assert/strict';
import { RELICS, RELIC_IDS, ROWS, TOTAL, CHAPTERS, CLASSES, ENEMIES, RULES, JOBS, TRAPS, TRAP_IDS, SETS, SET_IDS, HANDS, LEGEND_IDS } from '../game/data.js';
import * as R from '../game/rules.js';
import { createBattle } from '../game/battle.js';
import { manage } from '../game/bot.js';

let n = 0; const test = (name, f) => { f(); n++; console.log('통과:', name); };
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
const throwAll = (run) => { while (run.phase === 'dart') R.throwDart(run, run.left.unit ? 'unit' : 'trap'); return run; };
/** round번째 라운드를 이긴 직후 (타일 고르기) */
const won = (run, round, win = true) => { run.ch = Math.floor((round - 1) / ROWS); run.row = (round - 1) % ROWS; run.phase = 'wave'; R.settle(run, win); if (run.phase === 'legend') R.takeLegend(run, null); return run; };
const unit = (id, g = 0, o = {}) => ({ t: 'unit', id, g, up: 0, uid: Math.random(), x: 200, y: 254, ...o });
const foes = (total, mul = 1) => ({ foes: R.lineup(total), total, mul });
/** 정해진 부대와 함정으로 끝까지 싸운다 */
const fight = (units, traps = [], enc = foes({ orc: 2, goblin: 5, bones: 3 }), o = {}) => {
  const run = R.createRun(7); Object.assign(run.relics, o.relics); run.units = units; run.traps = traps; const seen = new Set(), B = createBattle(run, 11, enc); let i = 0;
  for (; i < (o.for ?? 200) * 60 && !B.over; i++) { B.update(1 / 60); for (const e of B.events) seen.add(e.type + (e.id ?? '')); o.each?.(B); B.events.length = 0; } return { B, run, seen };
};

test('라운드: 60라운드 모두 적이 있고, 정예와 보스가 제자리에 나온다', () => {
  assert.equal(TOTAL, 60); const run = R.createRun(3), want = 'fight fight fight elite fight fight fight fight elite boss'.split(' ');
  for (let r = 1; r <= 60; r++) { run.ch = Math.floor((r - 1) / ROWS); run.row = (r - 1) % ROWS; assert.equal(R.roundOf(run), r); assert.equal(R.typeOf(run), want[(r - 1) % 10]); const E = R.encounter(run), k = Object.keys(E.total); assert.ok(k.length); assert.equal(k.filter((x) => ENEMIES[x].boss).length, r % 10 ? 0 : 1); }
  assert.equal(new Set(CHAPTERS.flatMap((c) => c.bosses)).size, 6);
});
test('적은 전투 전부터 화면 안 오른쪽에 서고, 아군 자리나 함정 자리와 겹치지 않는다', () => {
  for (let s = 0; s < 40; s++) for (let r = 1; r <= 60; r++) { const run = R.createRun(s); run.ch = Math.floor((r - 1) / ROWS); run.row = (r - 1) % ROWS; const E = R.encounter(run), B = createBattle(run, 1, E); assert.deepEqual(B.units.map((u) => [u.kind, u.x, u.y]), E.foes.map((f) => [f.kind, f.x, f.y])); assert.equal(B.total, E.foes.length);
    for (const f of E.foes) assert.ok(f.x > R.LAND.x1 + RULES.trap.touch + 8 && f.x > R.ZONE.x1 && f.x <= 620 && f.y >= R.FIELD.y0 && f.y <= R.FIELD.y1, `${r}라운드 ${f.kind} ${f.x}`); assert.equal(new Set(E.foes.map((f) => `${f.x},${f.y}`)).size, E.foes.length); }
});
test('다트판은 10칸이고 다섯 직업이 두 칸씩, 함정 판도 다섯 가지가 두 칸씩', () => { const b = R.createRun(1).boards; for (const [l, ids] of [[b.unit, CLASSES], [b.trap, TRAP_IDS]]) { assert.equal(l.length, 10); for (const id of ids) assert.equal(l.filter((c) => c.id === id && c.g === 0).length, 2); } assert.deepEqual([...CLASSES].sort(), ['archer', 'assassin', 'healer', 'mage', 'shield']); });
test('라운드마다 유닛 다트 3개와 함정 다트 2개. 다 던지면 배치로 넘어가고 더는 던질 수 없다', () => {
  const run = R.createRun(5); assert.deepEqual(run.left, { unit: 3, trap: 2 }); assert.equal(R.startWave(run), null); throwAll(run); assert.equal(run.stuck.length, 5); assert.ok(run.units.length >= 3 && run.traps.length >= 2); assert.equal(run.phase, 'place'); assert.equal(R.throwDart(run, 'unit', 0, 0), null);
});
const many = (relics, turn = () => 0) => { const run = R.createRun(9), k = Array(10).fill(0), x = [0, 0, 0, 0], N = 40000; Object.assign(run.relics, relics); for (let i = 0; i < N; i++) { run.phase = 'dart'; run.left.unit = 5; run.units = []; run.stuck = []; const d = R.throwDart(run, 'unit', turn()), q = Math.hypot(d.x, d.y), g = R.ringsOf(run); k[d.cell]++; x[d.n]++; assert.ok(q <= 1 + 1e-9); assert.equal(d.cell, R.cellAt(run, 'unit', d.x, d.y)); assert.equal(run.units.length, d.n); assert.ok(run.units.every((u) => u.id === run.boards.unit[d.cell].id)); assert.equal(new Set(run.units.map((u) => u.uid)).size, d.n); assert.equal(d.n, q >= g.two ? 2 : q >= g.from && q < g.to ? 3 : 1); } return { k: k.map((v) => v / N), x: x.map((v) => v / N) }; };
test('다트는 열 칸에 고르게 꽂히고, 꽂힌 칸의 것이 나온다', () => { many({}).k.forEach((v) => near(v, 0.1, 0.01)); many({}, R.rngFrom(5)).k.forEach((v) => near(v, 0.1, 0.01)); const run = R.createRun(9); for (let i = 0; i < 10; i++) assert.equal(R.cellAt(run, 'unit', Math.sin(i * Math.PI / 5) * 0.8, -Math.cos(i * Math.PI / 5) * 0.8), i); });
test('x2 칸은 10%, x3 칸은 5%이고 유물마다 5%와 3%씩 오른다. 나온 수도 그만큼이다', () => { for (const [a, b] of [[0, 0], [1, 0], [0, 1], [5, 5]]) { const { x } = many({ double: a, triple: b }), c = R.chanceOf({ relics: { double: a, triple: b } }); near(c.x2, 0.1 + a * 0.05); near(c.x3, 0.05 + b * 0.03); near(x[2], c.x2, 0.01); near(x[3], c.x3, 0.008); } });
const setBoard = (id, n, o = {}) => { const run = R.createRun(3); for (let i = 0; i < n; i++) run.boards.unit[i] = { t: 'unit', id: 'mage', g: 0, up: 0, set: id, roll: i, ...o }; return run; };
test('배율 세트: 2장이면 2배, 4장이면 3배. x3 칸과 곱해 다트 하나로 9마리까지, 세트가 아닌 칸은 그대로', () => {
  for (const [k, v] of [[1, 1], [2, 2], [3, 2], [4, 3], [6, 3]]) { const run = setBoard('multi', k), seen = new Set(), other = new Set(); for (let i = 0; i < 4000; i++) { run.phase = 'dart'; run.left.unit = 5; run.units = []; run.stuck = []; const d = R.throwDart(run, 'unit'); assert.equal(run.units.length, d.n); (d.cell < k ? seen : other).add(d.n); } assert.deepEqual([...seen].sort(), [v, v * 2, v * 3].sort()); assert.deepEqual([...other].sort(), [1, 2, 3]); }
});
test('신궁과 용기사: 모든 직업에 6성이 있고, 화살비가 모든 적을 때리며, 용기사는 도발하고 되돌려주고 불길로 태운다', () => {
  for (const id of CLASSES) assert.ok(Object.values(JOBS).some((J) => J.top && J.base === id), id); const many = foes({ goblin: 8 }, 40), hit = new Set();
  fight([unit('archer', 5, { job: 'divine' })], [], many, { for: 8, each: (B) => { for (const u of B.units) if (u.side && u.hp < u.max) hit.add(u.id); } }); assert.equal(hit.size, 8);
  let burnt = 0, taunted = 0, seen = 0; const orcs = foes({ orc: 4 }, 6); fight([unit('shield', 5, { job: 'dragon', x: 250 })], [], orcs, { for: 14, each: (B) => { burnt = Math.max(burnt, B.units.filter((u) => u.side && u.burn > 0).length); } }); assert.ok(burnt >= 2, `불탄 적 ${burnt}`);
  fight([unit('shield', 5, { job: 'dragon', x: 360 }), unit('archer', 5, { job: 'sniper', x: 410 })], [], orcs, { for: 1, each: (B) => { const d = B.units[0]; for (const u of B.units) if (u.side && u.target && Math.hypot(u.x - d.x, u.y - d.y) < 110) { seen++; if (u.target === d) taunted++; } } }); assert.ok(seen > 20 && taunted === seen, `도발 ${taunted}/${seen}`);
});
test('승급 세트: 2장이면 별 +1, 4장이면 별 +2. 5성부터 직업이 붙고 6성을 넘지 않으며, 판에 적힌 등급은 그대로다', () => {
  for (const id of CLASSES) for (let g = 0; g < 6; g++) for (const k of [1, 2, 4]) for (let roll = 0; roll < 6; roll++) { const job = g < 4 ? {} : { job: Object.keys(JOBS).find((j) => JOBS[j].base === id && (g < 5 || JOBS[j].top)) ?? Object.keys(JOBS).find((j) => JOBS[j].base === id) }, run = setBoard('rise', k, { id, g, roll, ...job }), c = R.liveBoard(run, 'unit')[0]; assert.equal(c.g, Math.min(5, g + [0, 0, 1, 1, 2][k])); assert.equal(run.boards.unit[0].g, g); assert.equal(!!c.job, c.g >= 4); if (c.job) { assert.equal(JOBS[c.job].base, id); if (c.g === 4) assert.ok(!JOBS[c.job].top); } assert.ok(R.statsOf(run, c).atk > 0); assert.equal(R.liveBoard(run, 'unit')[9], run.boards.unit[9]); }
  const run = setBoard('rise', 4); run.boards.unit.length = 5; run.boards.unit[4] = { ...run.boards.unit[0] }; R.throwDart(run, 'unit'); assert.ok(run.units.every((u) => u.g === 2));
});
test('정령 세트: 2장이면 빛의 정령, 4장이면 더 센 빛과 어둠의 정령. 다트에 맞지 않아도 나온다', () => {
  const S = SETS.spirit; for (const [k, l, d] of [[0, 0, 0], [1, 0, 0], [2, S.v[0], 0], [3, S.v[0], 0], [4, S.v[1], S.dark]]) assert.deepEqual(R.spiritsOf(setBoard('spirit', k)), { light: l, dark: d });
  const first = (k) => { const run = setBoard('spirit', k); run.units = [unit('archer', 0, { x: 200 })]; run.traps = []; const B = createBattle(run, 11, { foes: [{ kind: 'orc', x: 300, y: 254 }], total: { orc: 1 }, mul: 50 }); let ally = 0, hit = 0, at = 0; for (let i = 0; i < 1800 && !(hit && ally); i++) { B.update(1 / 60); for (const e of B.events) if (e.type === 'hurt') { if (e.side && !hit) { hit = e.v; at = B.t; } else if (!e.side && !ally) ally = e.v; } } return { hit, ally }; }, a = first(0), b = first(2), c = first(4);
  near(b.hit / a.hit, 1.1, 0.06); near(b.ally, a.ally, 1); near(c.hit / a.hit, 1.2 * 1.15, 0.08); near(c.ally / a.ally, 0.85, 0.01);
});
test('세트는 유닛 타일에만 35%로 붙고, 겹치거나 등급이 오르면 새 세트가 이기며 없으면 남는다. 복사와 삭제도 장수에 센다', () => {
  let k = 0, s = 0; const ids = new Set(); for (let i = 0; i < 1500; i++) for (const o of won(R.createRun(i), 30).offer) { if (o.t === 'trap') assert.equal(o.set, undefined); else { k++; if (o.set) { s++; ids.add(o.set); } } } near(s / k, RULES.setTile, 0.03); assert.deepEqual([...ids].sort(), [...SET_IDS].sort());
  const run = setBoard('multi', 1), T = { t: 'unit', id: 'mage', g: 0, up: 0 }; assert.equal(R.laid(run, T, 0).set, 'multi'); assert.equal(R.laid(run, { ...T, g: 2 }, 0).set, 'multi'); assert.equal(R.laid(run, { ...T, set: 'rise', roll: 1 }, 0).set, 'rise'); assert.equal(R.laid(run, { ...T, id: 'archer' }, 0).set, undefined);
  won(run, 5); R.skipTile(run); run.gold = 500; R.editCell(run, 'copy', 'unit', 0); assert.equal(R.setCount(run.boards.unit, 'multi'), 2); assert.equal(R.timesOf(run.boards.unit, run.boards.unit[1]), 2);
});
/** 유닛 다트를 정해진 직업 차례로 던진다. 다른 칸에 꽂히면 되돌리고 다시 던진다 */
const deal = (ids, relics = {}, edit) => { let run = R.createRun(12); Object.assign(run.relics, relics); edit?.(run); run.left.unit = ids.length; const made = []; for (const id of ids) for (let i = 0; ; i++) { const next = JSON.parse(JSON.stringify(run)); next.s = run.s + i * 7919; const d = R.throwDart(next, 'unit'); if (d.item.id === id && d.n === 1) { run = next; made.push(d.made.map((h) => h.filter(Boolean).join(':')).join()); break; } } return { run, made }; };
test('족보: 던질 때마다 맞은 족보가 새로 한 번만 켜지고, 맞춘 것은 모두 함께 남는다', () => {
  const A = 'archer', M = 'mage', S = 'shield', made = (...l) => deal(l).made; assert.deepEqual(made(A, A, M), ['', '', '']); assert.deepEqual(made(A, M, A, A, A, A), ['', '', '', 'triple:archer', 'four:archer', '']); assert.deepEqual(made(A, A, M, M, A), ['', '', '', '', 'triple:archer,house']); assert.deepEqual(made(A, M, S, 'healer', 'assassin'), ['', '', '', '', 'straight']);
  const { run } = deal([A, A, A, A, M, M]); assert.deepEqual(R.handsOf(run).map(([h]) => h), ['triple', 'house', 'four']); R.throwDart(run, 'trap'); assert.equal(R.handsOf(run).length, 3); assert.deepEqual(deal([A, A], { gambler: 1 }).made, ['', 'triple:archer']); assert.deepEqual(deal([A, M, S, 'healer'], { gambler: 1 }).made, ['', '', '', 'straight']); assert.deepEqual(deal([A, A, M, M], { gambler: 1 }).made, ['', 'triple:archer', '', 'triple:mage,house']);
});
test('족보의 효과: 트리플은 그 직업만 공격력 +50%, 풀하우스는 전부 별 +1, 포카드는 거대 유닛, 스트레이트는 보호막과 공격 속도', () => {
  const A = 'archer', M = 'mage', of = (run, u) => R.statsOf(run, u), bare = (run, u) => R.statsOf(run, { ...u, uid: 0 }); let { run } = deal([A, A, A, M]); for (const u of run.units) near(of(run, u).atk / bare(run, u).atk, u.id === A ? HANDS.triple.v : 1); assert.equal(run.units.length, 4);
  run = deal([A, A, A, M, M, 'shield']).run; assert.equal(run.units.length, 6); assert.ok(run.units.every((u) => u.g === 1)); assert.ok(run.boards.unit.every((c) => c.g === 0)); run = deal([A, A, A, M, M], {}, (r) => { for (const c of r.boards.unit) c.g = 3; }).run; assert.ok(run.units.every((u) => u.g === 4 && JOBS[u.job].base === u.id));
  run = deal([A, A, A, A]).run; const big = run.units.filter((u) => u.giant); assert.equal(run.units.length, 5); assert.equal(big.length, 1); near(of(run, big[0]).hp / of(run, run.units[0]).hp, HANDS.four.hp); near(of(run, big[0]).atk / of(run, run.units[0]).atk, HANDS.four.atk);
  run = deal(CLASSES).run; for (const u of run.units) near(of(run, u).as / bare(run, u).as, HANDS.straight.as); const B = createBattle(run, 1, foes({ goblin: 1 })); for (const u of B.units) if (!u.side) near(u.ward / u.max, HANDS.straight.ward);
});
test('족보가 뜰 확률이 실제로 던진 결과와 같다', () => { for (const [relics, n] of [[{}, 3], [{ dart: 2 }, 5], [{ dart: 2, gambler: 1 }, 5]]) { const run = R.createRun(77), got = { triple: 0, straight: 0, house: 0, four: 0 }, N = 20000; Object.assign(run.relics, relics); run.boards.unit.forEach((c, i) => { if (i < 4) c.id = 'archer'; }); for (let i = 0; i < N; i++) { Object.assign(run, { phase: 'dart', units: [], stuck: [], left: { unit: n, trap: 1 } }); while (run.left.unit) R.throwDart(run, 'unit'); for (const h of new Set(R.handsOf(run).map(([h]) => h))) got[h]++; } const want = R.handOdds(run); for (const h of Object.keys(got)) near(got[h] / N, want[h], 0.015); } });
test('전설 유물: 보스를 이기면 가지지 않은 셋이 나오고, 셋까지만 가지며, 상점에는 나오지 않는다', () => {
  const run = R.createRun(8), win = (r, ok = true) => { run.ch = Math.floor((r - 1) / ROWS); run.row = (r - 1) % ROWS; run.phase = 'wave'; R.settle(run, ok); }; win(9); assert.equal(run.phase, 'tile'); win(10, false); assert.equal(run.phase, 'tile');
  for (const r of [10, 20, 30]) { win(r); assert.equal(run.phase, 'legend'); assert.equal(new Set(run.legends).size, 3); assert.ok(run.legends.every((id) => LEGEND_IDS.includes(id) && !run.relics[id])); assert.equal(R.takeLegend(run, 3), false); const id = run.legends[1]; assert.ok(R.takeLegend(run, 1)); assert.equal(run.relics[id], 1); assert.equal(run.phase, 'tile'); assert.equal(run.offer.length, 3); } win(40); assert.equal(run.phase, 'tile'); assert.ok(RELIC_IDS.every((id) => !LEGEND_IDS.includes(id)));
});
test('전설 유물의 효과: 메아리 다트, 외길, 유리 군단, 함정 장인', () => {
  let run = R.createRun(4), backs = 0; run.relics.echodart = 1; for (let i = 0; i < 4000; i++) { Object.assign(run, { phase: 'dart', units: [], stuck: [], left: { unit: 2, trap: 0 } }); const d = R.throwDart(run, 'unit'); assert.equal(d.back, d.n === 3); assert.equal(run.left.unit, d.back ? 2 : 1); backs += d.back; } near(backs / 4000, 0.05, 0.015);
  run = R.createRun(4); run.relics.oneway = 1; const U = run.boards.unit; assert.ok(R.liveBoard(run, 'unit').every((c) => c.g === 0)); U.forEach((c, i) => { c.id = i % 2 ? 'mage' : 'archer'; c.g = 3; }); assert.ok(R.liveBoard(run, 'unit').every((c) => c.g === 4 && JOBS[c.job].base === c.id)); assert.ok(R.liveBoard(run, 'trap').every((c) => c.g === 0)); U[0].id = 'healer'; assert.ok(R.liveBoard(run, 'unit').every((c) => c.g === 3));
  run = R.createRun(4); const a = R.statsOf(run, unit('mage')); run.relics.glass = 1; const b = R.statsOf(run, unit('mage')); near(b.atk, a.atk * 2); near(b.hp, a.hp / 2);
  const hits = (relics) => { let k = 0; const { B } = fight([unit('shield', 5, { job: undefined })], [300, 330, 360, 390].map((x) => ({ ...unit('spike', 0), t: 'trap', x, y: 254 })), foes({ orc: 6 }, 40), { relics, for: 50, each: (b) => { for (const u of b.units) if (!u.side) u.hp = u.max; k += b.events.filter((e) => e.type === 'trap').length; } }); return [k, B.traps.map((z) => z.uses)]; }; const [k0, u0] = hits({}), [k1, u1] = hits({ trapper: 1 }); assert.equal(k0, 12 - u0.reduce((a, b) => a + b, 0)); assert.ok(u0.includes(0)); assert.ok(k1 > k0 && u1.every((v) => v === Infinity), `${k0} ${k1}`);
});
test('타일 다시 뽑기는 라운드마다 한 번, 운명의 주사위마다 한 번 더', () => { const run = won(R.createRun(4), 1), a = JSON.stringify(run.offer); assert.equal(run.rerolls, 1); assert.ok(R.reroll(run)); assert.notEqual(JSON.stringify(run.offer), a); assert.equal(run.offer.length, 3); assert.equal(R.reroll(run), false); run.relics.again = 2; R.skipTile(run); assert.equal(R.reroll(run), false); won(run, 2); assert.equal(run.rerolls, 3); });
test('도는 판: 판이 돌아간 만큼 다른 칸이 나오고, 다트는 판에 붙은 자리로 남는다', () => { const at = (turn) => R.throwDart(R.createRun(8), 'unit', turn), a = at(0); for (let i = 0; i < 10; i++) { const d = at(i / 10); assert.equal(d.cell, (a.cell + 10 - i) % 10); near(d.sx, a.sx); near(d.sy, a.sy); near(Math.hypot(d.x, d.y), Math.hypot(a.x, a.y)); assert.equal(d.n, a.n); } });
test('라운드가 끝나면 유닛과 함정이 모두 사라지고 판은 남는다', () => { const run = throwAll(R.createRun(5)); R.startWave(run); R.settle(run, true); R.putTile(run, 0, 0); assert.equal(R.roundOf(run), 2); assert.equal(run.phase, 'dart'); assert.deepEqual([run.units, run.traps, run.stuck], [[], [], []]); assert.deepEqual(run.left, { unit: 3, trap: 2 }); });
test('타일은 셋이 나온다. 같은 타일은 능력치 +10%, 더 높은 등급은 강화를 지키며 바뀌고, 다른 것은 새로 바뀐다', () => {
  const run = R.createRun(4), put = (tile, i) => { won(run, 1); assert.equal(run.offer.length, 3); run.offer[0] = { up: 0, ...tile }; const w = R.putTile(run, 0, i); return w; }, i = run.boards.unit.findIndex((c) => c.id === 'mage'), base = R.statsOf(run, run.boards.unit[i]);
  assert.equal(put({ t: 'unit', id: 'mage', g: 0 }, i), 'up'); let s = R.statsOf(run, run.boards.unit[i]); near(s.atk, base.atk * 1.1); near(s.hp, base.hp * 1.1); assert.equal(put({ t: 'unit', id: 'mage', g: 0 }, i), 'up'); near(R.statsOf(run, run.boards.unit[i]).atk, base.atk * 1.2);
  assert.equal(put({ t: 'unit', id: 'mage', g: 2 }, i), 'rise'); assert.deepEqual([run.boards.unit[i].g, run.boards.unit[i].up], [2, 2]); assert.equal(put({ t: 'unit', id: 'mage', g: 0 }, i), 'up'); assert.equal(run.boards.unit[i].g, 2);
  assert.equal(put({ t: 'unit', id: 'healer', g: 0 }, i), 'swap'); assert.deepEqual([run.boards.unit[i].id, run.boards.unit[i].up], ['healer', 0]); const v = R.trapValue(run.boards.trap[0]); put({ t: 'trap', id: run.boards.trap[0].id, g: 0 }, 0); near(R.trapValue(run.boards.trap[0]), v * 1.1); assert.equal(run.boards.unit.length + run.boards.trap.length, 20);
});
test('좋은 타일이 나올 확률은 라운드가 지날수록 오르고, 행운은 조금만 더 올린다', () => {
  const run = R.createRun(1), mean = (r, luck = 0) => { run.ch = Math.floor((r - 1) / ROWS); run.row = (r - 1) % ROWS; run.relics.luck = luck; const o = R.tileOdds(run); near(o.reduce((a, b) => a + b, 0), 1); return o.reduce((a, v, g) => a + v * g, 0); };
  for (let r = 2; r <= 60; r++) assert.ok(mean(r) >= mean(r - 1) - 1e-9, `${r}라운드`); for (const r of [5, 30, 60]) { const d = mean(r, 1) - mean(r); assert.ok(d > 0 && d < 0.1, `행운 하나 ${d}`); assert.ok(mean(r, 10) - mean(r) < 0.8); near(mean(r, 10), mean(r, 50)); }
});
test('상점은 5라운드마다 이겼을 때만 열리고, 서로 다른 유물 셋을 판다', () => {
  for (let r = 1; r < 60; r++) { const run = won(R.createRun(r), r); R.skipTile(run); assert.equal(run.phase, r % 5 ? 'dart' : 'shop'); if (r % 5 === 0) { assert.equal(new Set(run.shop.list.map((s) => s.id)).size, 3); run.gold = 0; assert.equal(R.buy(run, 0), false); run.gold = 500; const p = R.priceOf(run, run.shop.list[0].id); assert.ok(R.buy(run, 0)); assert.equal(run.gold, 500 - p); assert.equal(R.buy(run, 0), false); assert.ok(R.restock(run)); assert.ok(R.leaveShop(run)); assert.equal(R.roundOf(run), r + 1); } }
  const lost = won(R.createRun(1), 5, false); R.skipTile(lost); assert.equal(lost.phase, 'dart'); assert.equal(R.roundOf(lost), 5); assert.equal(lost.hearts, 2);
});
test('상점의 칸 삭제(50)와 복사(100): 둘 중 하나를 한 번만. 칸 수가 곧 확률이고 5칸에서 15칸까지', () => {
  const shop = (r = 5) => { const run = won(R.createRun(6), r); R.skipTile(run); run.gold = 500; return run; }, ids = (run) => run.boards.unit.map((c) => c.id);
  let run = shop(), was = ids(run); assert.equal(R.editCell(run, 'drop', 'unit', 10), false); assert.ok(R.editCell(run, 'drop', 'unit', 3)); assert.equal(run.gold, 450); assert.deepEqual(ids(run), was.toSpliced(3, 1)); assert.equal(run.boards.trap.length, 10); for (const how of ['drop', 'copy']) assert.equal(R.editCell(run, how, 'unit', 0), false); assert.equal(run.gold, 450);
  assert.ok(R.restock(run)); assert.equal(R.canEdit(run, 'drop'), false); R.leaveShop(run); assert.equal(R.canEdit(run, 'drop'), false); won(run, 10); R.skipTile(run); assert.ok(R.canEdit(run, 'drop'));
  run = shop(); run.boards.unit[2] = { t: 'unit', id: 'mage', g: 3, up: 2 }; assert.ok(R.editCell(run, 'copy', 'unit', 2)); assert.equal(run.gold, 400); assert.equal(run.boards.unit.length, 11); assert.deepEqual(run.boards.unit[2], run.boards.unit[3]); assert.notEqual(run.boards.unit[2], run.boards.unit[3]);
  run = shop(); run.gold = 49; assert.equal(R.canEdit(run, 'drop'), false); run.gold = 99; assert.equal(R.canEdit(run, 'copy'), false); assert.ok(R.canEdit(run, 'drop'));
  for (const [n, how] of [[5, 'drop'], [15, 'copy']]) { run = shop(); run.boards.unit = Array.from({ length: n }, () => ({ t: 'unit', id: 'mage', g: 0, up: 0 })); assert.equal(R.editCell(run, how, 'unit', 0), false); assert.equal(run.gold, 500); }
  for (const n of [5, 9, 11, 15]) { run = R.createRun(2); run.boards.unit = Array.from({ length: n }, () => ({ t: 'unit', id: 'mage', g: 0, up: 0 })); const k = Array(n).fill(0); for (let i = 0; i < 20000; i++) { run.phase = 'dart'; run.left.unit = 5; run.units = []; run.stuck = []; k[R.throwDart(run, 'unit', 0.3).cell]++; } k.forEach((v) => near(v / 20000, 1 / n, 0.012)); for (let i = 0; i < n; i++) assert.equal(R.cellAt(run, 'unit', Math.sin((i / n) * Math.PI * 2), -Math.cos((i / n) * Math.PI * 2)), i); }
});
test('유물: 겹쳐 살 수 있고, 방패는 3개, 타일 상자는 1개, 과녁은 5개씩까지. 효과가 개수만큼 쌓인다', () => {
  assert.deepEqual(RELIC_IDS.filter((id) => RELICS[id].max).map((id) => [id, RELICS[id].max]).sort(), [['double', 5], ['offer', 1], ['shield', 3], ['triple', 5]]); const run = R.createRun(3), u = unit('mage'), a = R.statsOf(run, u); run.relics = { hp: 3, atk: 2, dart: 2, trapdart: 1, shield: 3, offer: 1 }; const b = R.statsOf(run, u); near(b.hp, a.hp * 1.3); near(b.atk, a.atk * 1.2); assert.equal(R.dartsOf(run, 'unit'), 5); assert.equal(R.dartsOf(run, 'trap'), 3); won(run, 1); assert.equal(run.offer.length, 4);
  won(run, 5); R.skipTile(run); for (let i = 0; i < 60; i++) { run.gold = 1e6; assert.ok(run.shop.list.every((s) => R.open(run, s.id) && !['shield', 'offer'].includes(s.id))); R.restock(run); } for (let s = 0; s < 40; s++) assert.ok((R.createRun(s, { relic: 8 }).relics.offer ?? 0) <= 1);
});
test('수호의 방패: 전투를 시작할 때 최대 체력의 20%씩 보호막', () => { for (const k of [0, 1, 3]) { const { B } = fight([unit('shield')], [], undefined, { relics: { shield: k }, for: 0 }); near(B.units[0].ward, B.units[0].max * 0.2 * k); } });
const wall = () => [unit('shield', 5, { job: undefined })];
for (const id of TRAP_IDS) test(`${TRAPS[id].name}: 밟으면 터지고, 정해진 만큼만 쓰인다`, () => {
  const saw = new Set(), { B, seen } = fight(wall(), [{ ...unit(id, 1), t: 'trap', x: 380, y: 254 }], foes({ orc: 12 }, 3), { for: 60, each: (b) => { for (const e of b.units) if (e.side) { if (e.frozen > 0) saw.add('ice'); if (e.slow > 0) saw.add('tar'); if (e.burn > 0) saw.add('fire'); if (e.vulnT > 0 || e.weakT > 0) saw.add('curse'); } } });
  assert.ok(seen.has('trap' + id)); assert.ok(B.traps[0].uses < RULES.trap.uses && B.traps[0].uses >= 0); if (TRAPS[id].dmg) assert.ok(B.dmg.get(B.traps[0].src) > 0); if (id !== 'spike') assert.ok(saw.has(id), [...saw].join());
});
test('도적: 함정이 있으면 적을 유인한 뒤에 뛰고, 함정이 없거나 다 쓰였으면 바로 뛴다', () => {
  const go = (traps) => { let at = 0, hits = 0; fight(Array.from({ length: 5 }, (_, i) => unit('assassin', 1, { x: 190 - (i > 2 ? 42 : 0), y: 254 + [0, -30, 32][i % 3] })), traps, foes({ goblin: 6 }, 3), { for: 40, each: (B) => { for (const e of B.events) { if (e.type === 'leap') at ||= B.t; if (e.type === 'trap') hits++; } } }); return { at, hits }; }, spike = { ...unit('spike', 0), t: 'trap', x: 376, y: 254 };
  const a = go([]), b = go([spike]); assert.ok(a.at > 0 && a.at < 0.8, `${a.at}`); assert.ok(b.at > 1.5 && b.at <= RULES.trap.lure + 0.6, `${b.at}`); assert.ok(b.hits >= 2, `${b.hits}`);
});
test('딜미터기: 유닛과 함정의 피해를 더하면 적이 잃은 체력과 같다', () => { const all = new Map(), { B } = fight([unit('archer', 2), unit('mage', 2), unit('shield', 2)], [{ ...unit('spike', 2), t: 'trap', x: 380, y: 254 }], foes({ orc: 5 }, 2), { each: (b) => { for (const e of b.units) if (e.side) all.set(e.id, e.max - Math.max(0, e.hp)); } }); near([...B.dmg.values()].reduce((a, b) => a + b, 0) / [...all.values()].reduce((a, b) => a + b, 0), 1, 0.01); });
test('모든 직업이 60라운드의 적과 끝까지 싸워도 멈추지 않는다', () => { const run = R.createRun(6); run.ch = 2; run.row = 19; for (const [j, J] of Object.entries(JOBS)) { const { B } = fight([unit(J.base, J.top ? 5 : 4, { job: j }), unit('shield', 3), unit('healer', 3)], [], R.encounter(run)); assert.ok(B.over, j); for (const u of B.units) assert.ok(Number.isFinite(u.hp + u.x + u.y), j); } });
test('같은 시드는 같은 전투가 된다', () => { const go = () => { const { B } = fight([unit('archer', 1, { uid: 1 }), unit('assassin', 1, { uid: 2 })]); return JSON.stringify([B.t, B.over, B.units.map((u) => [u.kind, u.hp])]); }; assert.equal(go(), go()); });
test('어느 때에 저장했다 이어도 똑같이 흘러간다', () => { let a = R.createRun(21), b = JSON.parse(JSON.stringify(a)); const step = (run) => { if (run.phase === 'dart') R.throwDart(run, run.left.unit ? 'unit' : 'trap', 0.3); else if (run.phase === 'place') R.startWave(run); else if (run.phase === 'wave') R.settle(run, true); else if (run.phase === 'legend') R.takeLegend(run, 0); else if (run.phase === 'tile') R.putTile(run, 0, 3); else if (run.phase === 'shop') R.leaveShop(run); }; for (let i = 0; i < 150; i++) { step(a); step(b); b = JSON.parse(JSON.stringify(b)); assert.deepEqual(b, JSON.parse(JSON.stringify(a))); } assert.ok(R.roundOf(a) > 15); });
test('목숨을 다 잃으면 끝나고, 60라운드를 이기면 승리한다', () => { const run = R.createRun(1); for (let i = 0; i < 3; i++) { run.phase = 'wave'; R.settle(run, false); } assert.equal(run.phase, 'over'); const b = won(R.createRun(1), 60); assert.equal(b.phase, 'clear'); });
test('자동으로 끝까지 진행해도 막히지 않는다', () => { for (const seed of [1, 2]) { const run = R.createRun(seed); let g = 0; while (run.phase !== 'over' && run.phase !== 'clear' && g++ < 200) { manage(run, 1, R.rngFrom(seed)); const e = R.startWave(run); assert.ok(e); const B = createBattle(run, seed + g, e); for (let i = 0; i < 9000 && !B.over; i++) { B.update(1 / 30); B.events.length = 0; } assert.ok(B.over); R.settle(run, B.over.win, B.kills, B.gold); } assert.ok(g < 200); } });
// 저장: 브라우저의 저장소를 흉내 낸다
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
const { save, keep } = await import('../game/store.js'); keep(); const KEY = Object.keys(store)[0];
const load = async (o) => { store[KEY] = JSON.stringify({ ...save, ...o }); return (await import(`../game/store.js?${Math.random()}`)).save; };
const old = await load({ souls: 77, best: 31, traits: { atk: 2, hp: 1 }, run: { v: 11, board: [] } }); test('저장: 돌림판 시절의 도전은 버리고, 영혼석과 기록, 특성은 지킨다', () => { assert.equal(old.run, null); assert.deepEqual([old.souls, old.best, old.traits.atk, old.traits.hp], [77, 31, 2, 1]); });
const mine = await load({ run: R.createRun(3) }); test('저장: 새 도전은 이어 할 수 있다', () => assert.equal(mine.run.phase, 'dart'));
console.log(`모두 통과 (${n}가지)`);
