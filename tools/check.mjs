// 규칙 점검: node tools/check.mjs
import assert from 'node:assert/strict';
import { GEAR, DEBUFF_IDS, DEBUFFS, RELICS, TRAITS, ROWS, CHAPTERS, CLASSES, ENEMIES, GRADE_ODDS, RULES, UNITS, JOBS, FORGE, FORGE_MAX, FUSIONS, fusionsWith, jobsOf } from '../game/data.js';
import * as R from '../game/rules.js';
import { createBattle } from '../game/battle.js';
import { manage } from '../game/bot.js';

let n = 0; const test = (name, f) => { f(); n++; console.log('통과:', name); };
const unit = (run, id, g = 0, gear = []) => Object.assign(R.makeItem(run, { t: 'unit', id, g }), { gear });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
/** 정해진 부대로 정해진 적과 싸운 결과 */
const fight = (setup, enc = { waves: [[0, { orc: 3, goblin: 6, bones: 3 }]], mul: 2.4 }, during) => {
  const run = R.createRun(7); run.board = [unit(run, 'shield', 1), unit(run, 'archer', 1), unit(run, 'mage', 1), unit(run, 'assassin', 1)]; run.board.forEach((u, i) => { [u.x, u.y] = [[566, 190], [470, 186], [440, 200], [520, 216]][i]; }); setup?.(run);
  const b = createBattle(run, 11, enc); let used = false; for (let i = 0; i < 2400 && (!b.over || b.alive(1).length); i++) { b.update(1 / 60); if (during && !used && b.t > 2) { used = true; during(b, run); } }
  return JSON.stringify([b.t, b.over, b.units.map((u) => [u.kind, Math.round(u.hp * 100)])]);
};

/** row번째(0부터) 웨이브를 시작한다 */
const at = (run, row) => { run.row = row - 1; R.nextWave(run); R.startWave(run); return run; };
test('웨이브: 일반 셋, 정예, 상인, 일반 셋, 정예, 보스가 60웨이브까지 되풀이되고, 모든 웨이브에 적이 있다', () => {
  assert.equal(ROWS, 20); assert.equal(CHAPTERS.length, 3); const want = 'fight fight fight elite shop fight fight fight elite boss'.split(' '), run = R.createRun(3);
  for (let r = 1; r <= 60; r++) {
    R.nextWave(run); const type = want[(r - 1) % 10]; assert.equal(R.roundOf(run), r); assert.equal(R.typeOf(run), type); assert.equal(run.phase, 'ready'); const e = R.startWave(run), all = Object.keys(e.total); assert.equal(run.phase, 'wave'); assert.equal(R.startWave(run), null); assert.equal(R.awaitsShop(run), r % 10 === 5);
    assert.equal(all.filter((k) => ENEMIES[k].boss).length, type === 'boss' ? 1 : 0); assert.equal(all.filter((k) => ENEMIES[k].elite).length, type === 'elite' ? 1 : 0); assert.ok(e.waves.length >= 3 && e.waves.every(([, w]) => Object.keys(w).length)); assert.ok(e.mul > 0);
  }
  assert.equal(new Set(CHAPTERS.flatMap((c) => c.bosses)).size, 6);
});
test('유물은 시작할 때와 10웨이브마다 하나씩, 모두 3개까지만. 뚫리면 위로금을 받고 같은 웨이브를 다시 막는다', () => {
  const run = R.createRun(8), take = () => { assert.equal(run.phase, 'relic'); assert.ok(R.spinRelic(run)); assert.equal(R.spinRelic(run), null); assert.ok(R.takeRelic(run, 0)); run.bench = []; }; assert.ok(!R.takeRelic(run, 0)); assert.equal(run.gold, RULES.startGold); take(); let got = 1;
  for (let r = 1; r <= 60; r++) { assert.equal(R.roundOf(run), r); assert.equal(run.relics.length, got); R.startWave(run); if (r === 9) { const h = run.hearts, n = run.gold; R.settle(run, false); assert.equal(run.hearts, h - 1); assert.equal(R.roundOf(run), 9); assert.equal(run.gold, n + RULES.comeback * 5); assert.equal(run.phase, 'ready'); R.startWave(run); } const n = run.gold; R.settle(run, true); assert.ok(run.gold > n); if (r === 10 || r === 20) { take(); got++; } else if (r < 60) assert.equal(run.phase, 'ready'); }
  assert.equal(run.phase, 'clear'); assert.equal(got, RULES.relics); const lose = at(R.createRun(1), 0); for (let i = 3; i > 0; i--) { assert.equal(lose.hearts, i); R.settle(lose, false); if (i > 1) R.startWave(lose); } assert.equal(lose.phase, 'over');
  const two = R.createRun(1, { relic: 1 }); for (let i = 0; i < 2; i++) { assert.equal(two.phase, 'relic'); R.spinRelic(two); R.takeRelic(two, 0); } assert.equal(two.phase, 'ready'); assert.equal(two.relics.length, 2);
  const old = { ...R.createRun(2), v: 9, row: 9, phase: 'relic', rolls: 0, relics: ['piggy', 'crown', 'double'] }, full = R.adopt(old); assert.equal(full.phase, 'ready'); assert.equal(R.roundOf(full), 11);
});
test('돌림판 값: 5원에서 시작해 두 번마다 1원씩 오르고, 금화가 모자라면 돌지 않는다', () => {
  const run = R.createRun(4); run.gold = 5 + 5 + 6 + 6 + 7 - 1; for (const p of [5, 5, 6, 6]) { assert.equal(R.spinPrice(run), p); const g = run.gold; assert.ok(R.spin(run)); assert.equal(run.gold, g - p); } assert.equal(R.spinPrice(run), 7); assert.equal(run.gold, 6); assert.equal(R.spin(run), null); assert.equal(run.gold, 6);
  const free = R.createRun(4, { pick: 1 }), g = free.gold; for (let i = 0; i < 3; i++) { assert.equal(R.spinPrice(free), 0); R.spin(free); } assert.equal(free.gold, g); assert.equal(R.spinPrice(free), 5);
});
test("유물 '스타터 팩': 3성 둘을 받고, 자리가 없으면 비울 때까지 기다린다", () => {
  const run = R.createRun(4); run.won = 'starter'; run.bench = Array.from({ length: RULES.bench - 1 }, () => unit(run, 'shield')); assert.ok(!R.takeRelic(run)); assert.equal(run.won, 'starter'); run.bench.pop(); assert.ok(R.takeRelic(run)); assert.equal(run.bench.length, RULES.bench); assert.deepEqual(run.bench.slice(-2).map((u) => [u.t, u.g]), [['unit', 2], ['unit', 2]]);
});
test("유물 '기능 고장': 5% 확률로 멈추고, 고른 직업이 나온다", () => {
  const run = R.createRun(4), N = 40000; run.relics.push('glitch'); let n = 0, g = [0, 0, 0, 0, 0];
  for (let i = 0; i < N; i++) { run.gold = 1e9; run.bench = []; const o = R.spin(run); if (!o.broken) { assert.ok(!run.broken); continue; } n++; const gold = run.gold; assert.equal(R.spin(run), null); assert.equal(R.fixSpin(run, 9), null); const k = i % 5, r = R.fixSpin(run, k); assert.equal(r.items[0].id, run.wheel[k].id); assert.equal(R.sliceOf(R.oddsOf(run.wheel), r.at), k); assert.equal(run.gold, gold); assert.equal(R.fixSpin(run, k), null); g[r.g]++; }
  assert.ok(Math.abs(n / N - RULES.glitch) < 0.005, n / N); assert.ok(Math.abs(g[0] / n - 0.5) < 0.05); const plain = R.createRun(4); for (let i = 0; i < 2000; i++) { plain.gold = 1e9; plain.bench = []; assert.ok(!R.spin(plain).broken); }
});
test('아군은 다치지 않는다: 보스와 정예가 몰려와도 아무도 사라지지 않는다', () => {
  const run = R.createRun(2); run.board = CLASSES.map((c, i) => Object.assign(unit(run, c), { x: 300 + i * 55, y: 150 + (i % 2) * 70 })); const b = createBattle(run, 1, { waves: [[0, { demon: 1, goblinE: 1, orc: 6, bones: 6 }]], mul: 20 }); let dazed = 0;
  while (!b.over) { b.update(1 / 30); assert.equal(b.alive(0).length, 5); if (b.alive(0).some((u) => u.stun > 0)) dazed++; } assert.equal(b.over.win, false); assert.equal(run.board.length, 5); assert.ok(dazed > 10); for (const u of run.board) assert.ok(!('hp' in u));
});
test('체력과 방어력에 관한 장비, 유물, 특성, 능력치가 없다', () => {
  for (const d of [GEAR, RELICS, TRAITS]) for (const [id, o] of Object.entries(d)) { const s = o.name + (typeof o.desc === 'function' ? o.desc(o.v ? o.v[0] : 1) : o.desc); assert.ok(!/방어|보호막|회복|치유|흡혈|부활|받는 피해|최대 체력/.test(s) && (id === 'execute' || !s.includes('체력')), id + ' ' + s); }
  for (const o of [...Object.values(UNITS), ...Object.values(JOBS)]) { assert.ok(!('hp' in o) && !('armor' in o) && !('hp' in (o.k ?? {}))); assert.ok(!/체력을|보호막|방패|치료|방어/.test(o.desc + (o.skill ?? '')), o.desc); }
  const run = R.createRun(1), s = R.statsOf(run, unit(run, 'shield')); assert.ok(!('hp' in s) && !('armor' in s));
});
test('몬스터는 길을 따라 멈추지 않고 빙빙 돌고, 못 잡으면 다음 웨이브에도 남는다', () => {
  const run = R.createRun(2), b = createBattle(run, 1, { waves: [[0, { goblin: 3, bones: 2 }], [3, { orcE: 1 }]], mul: 1 }), seen = new Map(), { x, y, rx, ry } = R.RING; let last = new Map();
  for (let i = 0; i < 60 * 45; i++) { b.update(1 / 60); for (const u of b.alive(1)) if (!u.enter) { const r = Math.hypot((u.x - x) / (rx + u.lane), (u.y - y) / (ry + u.lane)); assert.ok(Math.abs(r - 1) < 1e-6, r); if (last.has(u.id)) assert.ok(u.ang > last.get(u.id)); last.set(u.id, u.ang); seen.set(u.id, (seen.get(u.id) ?? new Set()).add(Math.floor(u.ang / (Math.PI / 2)))); } }
  assert.ok(b.over.win); assert.equal(b.alive(1).length, 6); assert.equal(seen.size, 6); for (const s of seen.values()) assert.ok(s.size >= 4, s.size); b.next(2, { waves: [[0, { goblin: 2 }]], mul: 1 }); b.update(1 / 60); assert.equal(b.alive(1).length, 8);
});
test('길에 몬스터가 가득 차면 지고 모두 사라진다', () => {
  for (const [n, win] of [[RULES.crowd - 1, true], [RULES.crowd, false]]) { const run = R.createRun(2), b = createBattle(run, 1, { waves: [[0, { goblin: n }]], mul: 1 }); while (!b.over) b.update(1 / 60); assert.equal(b.over.win, win, n); assert.equal(b.alive(1).length, win ? n : 0); }
});
test('보스는 제한 시간 안에 잡아야 하고, 잡으면 졸개도 사라진다', () => {
  const run = R.createRun(2); let b = createBattle(run, 1, { waves: [[0, { ogre: 1, goblin: 3 }]], mul: 1 }); while (!b.over) b.update(1 / 30); assert.equal(b.over.win, false); assert.ok(Math.abs(b.t - RULES.bossTime) < 0.1);
  run.board = [Object.assign(unit(run, 'archer', 4), { job: 'sniper', x: 416, y: 186 })]; b = createBattle(run, 1, { waves: [[0, { ogre: 1, goblin: 3 }]], mul: 1 }); for (let i = 0; i < 60; i++) b.update(1 / 30); b.boss.hp = 1; while (!b.over) b.update(1 / 30); assert.equal(b.over.win, true); assert.equal(b.alive(1).length, 0); assert.equal(b.kills, 4);
});
test('싸우는 도중에 옮기고, 거두고, 합칠 수 있다', () => {
  const run = R.createRun(2), a = Object.assign(unit(run, 'archer', 1), { x: 380, y: 180 }), c = Object.assign(unit(run, 'archer', 1), { x: 380, y: 210 }); run.board = [a, c]; const b = createBattle(run, 1, { waves: [[0, { orc: 4 }]], mul: 3 }); while (b.t < 2) b.update(1 / 60); const me = (it) => b.units.find((u) => u.src === it && !u.dead); const old = me(a).st.atk;
  R.place(run, a, 460, 200); b.put(a); assert.deepEqual([me(a).x, me(a).y], [460, 200]); assert.ok(R.toBench(run, a)); b.update(1 / 60); assert.equal(me(a), undefined); assert.ok(R.merge(run, a, c)); b.update(1 / 60); assert.equal(me(c).st.g, 2); assert.ok(me(c).st.atk > old * 1.4);
});
test('유물 돌림판은 고르게 나온다', () => { const n = {}, N = 12000, k = Object.keys(RELICS).length; for (let s = 0; s < N; s++) { const run = R.createRun(s * 7919), o = R.spinRelic(run); assert.equal(R.relicsLeft(run)[o.i], run.won); n[run.won] = (n[run.won] ?? 0) + 1; } assert.equal(Object.keys(n).length, k); for (const v of Object.values(n)) assert.ok(Math.abs(v / N - 1 / k) < 0.01, v / N); });
test('돌림판: 처음부터 모든 직업이 있고, 등급은 50 / 33 / 10 / 5 / 2%', () => {
  const run = R.createRun(4), N = 60000, id = {}, g = [0, 0, 0, 0, 0]; assert.deepEqual(run.wheel.map((c) => c.id), CLASSES); near(GRADE_ODDS.reduce((a, b) => a + b), 1); assert.deepEqual(GRADE_ODDS, [0.5, 0.33, 0.1, 0.05, 0.02]);
  for (let i = 0; i < N; i++) { run.gold = 1e9; run.bench = []; const o = R.spin(run), u = o.items[0]; assert.equal(run.bench[0], u); assert.equal(u.id, run.wheel[o.picks[0]].id); assert.equal(R.sliceOf(R.oddsOf(run.wheel), o.at), o.picks[0]); assert.equal(u.g, o.g); id[u.id] = (id[u.id] ?? 0) + 1; g[u.g]++; }
  for (const c of CLASSES) assert.ok(Math.abs(id[c] / N - 0.2) < 0.01, id[c] / N); g.forEach((v, i) => assert.ok(Math.abs(v / N - GRADE_ODDS[i]) < 0.008, `${i + 1}성 ${v / N}`));
  run.bench = Array.from({ length: RULES.bench }, () => unit(run, 'shield')); run.gold = 500; assert.equal(R.spin(run), null); assert.equal(run.gold, 500);
});
test('돌림판에서 나온 5성은 직업을 고른다', () => { const run = R.createRun(4); let u; while (!(u = R.unchosen(run))) { run.gold = 1e9; run.bench = []; R.spin(run); } assert.equal(u.g, 4); assert.ok(R.promote(run, u, jobsOf(u.id)[0])); assert.equal(R.unchosen(run), null); });


test('판매: 차고 있던 장비가 등급 그대로 보관함으로 돌아온다', () => {
  const run = R.createRun(6), a = unit(run, 'mage', 1, [{ id: 'atk', g: 2 }, { id: 'as', g: 0 }]), gold = run.gold, price = R.sellPrice(a); run.board = [a]; run.gear = Array.from({ length: RULES.bag }, () => R.makeItem(run, { t: 'gear', id: 'luck', g: 0 })); R.sell(run, a);
  assert.equal(run.gold, gold + price); assert.equal(run.board.length, 0); assert.equal(run.bench.length, 0); assert.deepEqual(run.gear.slice(RULES.bag).map((b) => [b.t, b.id, b.g]), [['gear', 'atk', 2], ['gear', 'as', 0]]); const m = unit(run, 'mage'); assert.ok(R.equip(run, run.gear.at(-1), m)); assert.deepEqual(m.gear, [{ id: 'as', g: 0 }]);
});
test('이전 버전(v4~v10)의 도전을 이어받는다', () => {
  for (const [row, relics, phase] of [[-1, [], 'relic'], [0, ['piggy'], 'ready'], [4, ['crown'], 'ready'], [12, [], 'relic']]) { const r = R.createRun(3), old = { ...r, v: 4, row, lane: 2, relics, perks: [], wheels: { unit: [{ t: 'unit', id: 'mage', g: 0, n: 2, up: 1 }], effect: [] }, rolls: { unit: 2, effect: 1 }, bench: [unit(r, 'mage', 4)] }; const run = R.adopt(old); assert.equal(run.v, 11); assert.equal(run.phase, phase); assert.equal(run.bench.length, 1); assert.deepEqual(run.relics, relics); assert.equal(run.gold, r.gold + 24); assert.ok(run.wheel.every((c) => !('up' in c))); if (phase === 'relic') { R.spinRelic(run); R.takeRelic(run, 0); } assert.equal(run.row, Math.max(0, row)); }
  for (const [phase, row, want, wave] of [['spin', 6, 'ready', 7], ['prep', 6, 'ready', 7], ['shop', 4, 'ready', 5], ['relic', 9, 'relic', 10], ['relic', -1, 'relic', 1]]) { const r = R.createRun(3), u = Object.assign(unit(r, 'mage', 2), { buffs: [{ id: 'atk', g: 1 }], x: 330, y: 250 }), run = R.adopt(JSON.parse(JSON.stringify({ ...r, v: 5, ch: 1, row, phase, relics: row < 0 ? [] : ['crown'], rolls: 2, gold: 77, board: [u], won: null }))); assert.deepEqual([run.v, run.phase, R.roundOf(run), run.broken, run.gold, run.board[0].gear.length], [11, want, 20 + wave, false, 77 + 16, 1]); assert.deepEqual(R.inZone(run.board[0].x, run.board[0].y), [run.board[0].x, run.board[0].y]); }
  const r = at(R.createRun(3), 6); r.v = 6; r.relics = ['crown']; r.board = [Object.assign(unit(r, 'shield', 1), { x: 220, y: 290 })]; const run = R.adopt(JSON.parse(JSON.stringify(r))); assert.deepEqual([run.v, run.phase, run.row, run.relics[0]], [11, 'wave', 6, 'crown']); assert.deepEqual(R.inZone(run.board[0].x, run.board[0].y), [run.board[0].x, run.board[0].y]); assert.ok(Math.abs(run.board[0].x - R.RING.x) > 50);
});
test('이어받은 도전: 강화는 장비가 되고, 없어진 강화와 유물은 금화로 돌아온다', () => {
  const r = at(R.createRun(3), 6); r.v = 7; r.gold = 10; r.relics = ['whet', 'giant']; r.board = [Object.assign(unit(r, 'mage', 1), { buffs: [{ id: 'hp', g: 1 }, { id: 'atk', g: 0 }], x: 400, y: 180, hp: 0.4 })]; r.bench = [R.makeItem(r, { t: 'buff', id: 'vamp', g: 0 }), R.makeItem(r, { t: 'buff', id: 'as', g: 1 }), R.makeItem(r, { t: 'debuff', id: 'weak', g: 2 }), R.makeItem(r, { t: 'debuff', id: 'slow', g: 0 })]; const run = R.adopt(JSON.parse(JSON.stringify(r)));
  assert.equal(run.gold, 10 + 120 + RULES.price.gear[1] + RULES.price.gear[0] + RULES.price.debuff[2]); assert.deepEqual(run.relics, []); assert.deepEqual(run.bench.map((i) => i.id), ['slow']); assert.deepEqual(run.gear.map((i) => [i.t, i.id, i.g]), [['gear', 'as', 1]]); assert.deepEqual(run.board[0].gear, [{ id: 'atk', g: 0 }]); assert.ok(!('hp' in run.board[0]) && !('buffs' in run.board[0])); assert.deepEqual([run.board[0].x, run.board[0].y], [400, 180]);
  // 바로 앞 버전(v10): 돌림판 값과 고장은 그대로, 셋이 넘는 강화는 보관함으로, 전용 강화는 금화로
  const o = at(R.createRun(3), 4); delete o.gear; Object.assign(o, { v: 10, gold: 5, spins: 23, broken: true, shop: { n: 0, list: [{ t: 'buff', id: 'echo', g: 1, price: 22, sold: false }, { t: 'buff', id: 'chain', g: 0, price: 12, sold: false }] } }); const u = unit(o, 'mage', 2); delete u.gear; u.buffs = [{ id: 'atk', g: 0 }, { id: 'as', g: 3 }, { id: 'echo', g: 1 }, { id: 'execute', g: 2 }, { id: 'chain', g: 2 }]; o.board = [u];
  const n = R.adopt(JSON.parse(JSON.stringify(o))); assert.deepEqual([n.v, n.spins, n.broken, n.gold], [11, 23, true, 5 + RULES.price.gear[2]]); assert.deepEqual(n.board[0].gear.map((b) => b.id), ['as', 'execute', 'echo']); assert.deepEqual(n.gear.map((b) => [b.id, b.g]), [['atk', 0]]); assert.deepEqual(n.shop.list.map((s) => [s.t, s.sold]), [['gear', false], ['gear', true]]);
});
test('합성: 같은 유닛·같은 등급만, 장비는 등급이 높은 셋을 물려받고 나머지는 보관함으로', () => {
  const run = R.createRun(6), a = unit(run, 'mage', 0, [{ id: 'atk', g: 0 }, { id: 'atk', g: 3 }]), b = unit(run, 'mage', 0, [{ id: 'as', g: 1 }, { id: 'luck', g: 2 }]), c = unit(run, 'mage', 1), d = unit(run, 'archer', 1); run.bench = [a, b, c, d];
  assert.ok(!R.merge(run, b, c)); assert.ok(!R.merge(run, d, c)); assert.ok(R.merge(run, a, b)); assert.equal(b.g, 1); assert.deepEqual(b.gear.map((x) => x.id), ['atk', 'luck', 'as']); assert.deepEqual(run.gear.map((x) => [x.id, x.g]), [['atk', 0]]); assert.equal(run.bench.length, 3);
  const g = (n) => { const it = R.makeItem(run, { t: 'gear', id: 'bolt', g: n }); run.gear.push(it); return it; }, [x, y, p, q] = [g(0), g(0), g(3), g(3)]; assert.ok(R.merge(run, x, y)); assert.equal(y.g, 1); assert.ok(!run.gear.includes(x)); assert.ok(!R.same(p, q));
});
test('장비: 직업과 상관없이 셋까지 차고, 같은 것은 더해지고, 전투에 바로 적용된다', () => {
  const run = R.createRun(6), b = (id, g) => { const it = R.makeItem(run, { t: 'gear', id, g }); run.gear.push(it); return it; }; assert.ok(Object.keys(GEAR).length >= 10); for (const G of Object.values(GEAR)) { assert.ok(!('cls' in G)); assert.equal(G.v.length, 4); }
  for (const c of CLASSES) for (const id of Object.keys(GEAR)) assert.ok(R.canEquip({ t: 'gear', id, g: 0 }, unit(run, c)));
  const u = unit(run, 'mage'), plain = R.statsOf(run, u); run.board = [u]; const live = createBattle(run, 1); assert.ok(R.equip(run, b('atk', 1), u)); assert.ok(R.equip(run, b('atk', 0), u)); near(R.statsOf(run, u).atk, plain.atk * (1 + GEAR.atk.v[1] + GEAR.atk.v[0])); live.sync(); near(live.units[0].st.atk, R.statsOf(run, u).atk);
  assert.ok(R.equip(run, b('range', 3), u)); assert.equal(R.statsOf(run, u).range, Math.round(plain.range * 1.7)); const over = b('as', 0); assert.ok(!R.canEquip(over, u) && !R.equip(run, over, u)); assert.deepEqual(run.gear, [over]); assert.equal(u.gear.length, RULES.gear);
});
/** 우두커니 선 유닛 하나가 고른 장비를 차고 싸우며 본 것 */
const geared = (id, enc, others = []) => { const run = R.createRun(7); run.board = [Object.assign(unit(run, 'archer', 2, id ? [{ id, g: 3 }] : []), { x: 540, y: 186 }), ...others.map((c, i) => Object.assign(unit(run, c, 1), { x: 520, y: 170 + i * 20 }))]; const b = createBattle(run, 3, enc), o = { n: {}, stun: 0, aura: 0, drum: 0, far: 0 }; for (let i = 0; i < 60 * 20; i++) { b.update(1 / 60); for (const e of b.events) o.n[e.type] = (o.n[e.type] ?? 0) + 1; for (const u of b.units) if (u.side) { if (u.stun > 0) o.stun++; } else { o.aura = Math.max(o.aura, u.aura); o.drum = Math.max(o.drum, u.drum); } } return { ...o, b, run, dmg: [...b.dmg.values()].reduce((a, v) => a + v, 0) }; };
test('장비 효과: 번개, 기절, 주변 버프, 보스 피해, 금화', () => {
  const tough = { waves: [[0, { orc: 8 }]], mul: 60 }, boss = { waves: [[0, { ogre: 1 }]], mul: 60 }; assert.ok(!geared(null, tough).n.chain); assert.ok(geared('bolt', tough).n.chain > 3); assert.equal(geared(null, tough).stun, 0); assert.ok(geared('jolt', tough).stun > 30);
  const f = geared('aura', tough, ['mage']), d = geared('drum', tough, ['mage']); assert.equal(f.aura, GEAR.aura.v[3]); assert.equal(d.drum, GEAR.drum.v[3]); assert.equal(f.b.units.find((u) => u.src === f.run.board[0]).aura, 0);
  near(geared('giant', boss).dmg / geared(null, boss).dmg, 1 + GEAR.giant.v[3]); assert.ok(geared('luck', { waves: [[0, { goblin: 30 }]], mul: 0.2 }).b.gold > 0);
});
test('모든 직업이 모든 장비를 차고 마지막 적까지 잡아도 멈추지 않는다', () => {
  const ids = Object.keys(GEAR); for (const [job, J] of Object.entries(JOBS)) for (let k = 0; k < ids.length; k += 3) { const run = R.createRun(k); run.board = [Object.assign(unit(run, J.base, FUSIONS[job] ? 5 : 4, [0, 1, 2].map((i) => ({ id: ids[(k + i) % ids.length], g: 3 }))), { job, x: 540, y: 186 })]; const b = createBattle(run, k, { waves: Array.from({ length: 12 }, (_, i) => [i * 0.8, { goblin: 1 }]), mul: 1 }); for (let i = 0; i < 700; i++) b.update(1 / 30); assert.ok(b.kills > 5, job); }
});
test('딜미터기: 줄어든 체력과 같고, 분신의 피해는 주인에게, 다음 웨이브에 비워진다', () => {
  const run = R.createRun(7); run.board = [Object.assign(unit(run, 'assassin', 4), { job: 'shadow', x: 540, y: 186 }), Object.assign(unit(run, 'mage', 4), { job: 'volcano', x: 520, y: 200 }), Object.assign(unit(run, 'mage', 5), { job: 'plague', x: 480, y: 190 })]; const b = createBattle(run, 3, { waves: [[0, { orc: 10 }]], mul: 30 }); let clone = false, lost = 0; const all = new Set();
  for (let i = 0; i < 60 * 25; i++) { b.update(1 / 60); clone ||= b.units.some((u) => u.st.clone); for (const u of b.units) if (u.side) all.add(u); } for (const u of all) lost += u.max - Math.max(0, u.hp); assert.ok(clone); assert.ok([...b.dmg.keys()].every((k) => run.board.includes(k))); assert.equal(b.dmg.size, 3); const sum = [...b.dmg.values()].reduce((a, v) => a + v, 0); assert.ok(Math.abs(sum / lost - 1) < 1e-6, sum + ' ' + lost); b.next(1, { waves: [], mul: 1 }); assert.equal(b.dmg.size, 0);
});
test('6성: 정해진 5성 셋으로만 만들고, 재료는 사라지고, 장비를 물려받아 재료의 자리에 선다', () => {
  assert.equal(Object.keys(FUSIONS).length, 5); assert.equal(GRADE_ODDS.length, 5); for (const [j, J] of Object.entries(JOBS)) if (!FUSIONS[j]) assert.ok(fusionsWith(j).length, j);
  for (const [id, F] of Object.entries(FUSIONS)) {
    assert.equal(new Set(F.parts).size, 3); assert.ok(!jobsOf(F.base).includes(id)); const run = R.createRun(4), l = F.parts.map((p, i) => Object.assign(unit(run, JOBS[p].base, 4, [{ id: 'atk', g: i }, { id: ['as', 'echo', 'execute'][i], g: 1 }]), { job: p, x: 300 + i * 40, y: 180 })), other = unit(run, 'archer', 2);
    run.board = [l[0], other]; run.bench = [l[1]]; assert.deepEqual(R.fusable(run), []); assert.equal(R.fuse(run, id), null); assert.equal(run.board.length, 2); run.bench.push(l[2]); assert.deepEqual(R.fusable(run), [id]);
    const u = R.fuse(run, id); assert.deepEqual([u.g, u.job, u.id, u.x, u.y], [5, id, F.base, 300, 180]); assert.deepEqual(run.board, [other, u]); assert.equal(run.bench.length, 0); assert.equal(u.gear.length, 3); assert.deepEqual([u.gear[0].id, u.gear[0].g], ['atk', 2]); assert.equal(run.gear.length, 3); assert.deepEqual(R.fusable(run), []);
    assert.ok(!R.same(u, { ...u })); assert.equal(R.unchosen(run), null); assert.ok(R.nameOf(u).includes('★★★★★★ 신화')); assert.ok(!R.promote(run, u, id)); R.autoArrange(run); assert.ok(run.board.includes(u));
  }
  const run = R.createRun(1), u = unit(run, 'mage', 4); assert.ok(!R.promote(run, u, 'meteor')); assert.ok(R.promote(run, u, 'volcano'));
});
test('금화 강화: 등급대마다 따로 오르고, 값이 점점 비싸지고, 전투에 바로 적용된다', () => {
  const run = R.createRun(4), us = [0, 1, 2, 3, 4, 5].map((g) => Object.assign(unit(run, 'mage', g), g === 5 ? { job: 'meteor' } : {})), atk = () => us.map((u) => R.statsOf(run, u).atk), a = atk(); assert.deepEqual([0, 1, 2, 3, 4, 5].map(R.forgeOf), [0, 0, 1, 1, 1, 2]); run.board = us.map((u, i) => Object.assign(u, { x: 300 + i * 30, y: 186 })); const b = createBattle(run, 1);
  for (let k = 0; k < 3; k++) { run.gold = FORGE[k].cost - 1; assert.ok(!R.forge(run, k)); run.gold++; const old = atk(); assert.ok(R.forge(run, k)); assert.equal(run.gold, 0); atk().forEach((v, g) => near(v, old[g] * (R.forgeOf(g) === k ? 1 + FORGE[k].add : 1))); }
  b.sync(); b.units.forEach((u, i) => near(u.st.atk, atk()[i])); run.gold = 1e6; let last = 0; while (R.forgePrice(run, 1) !== null) { assert.ok(R.forgePrice(run, 1) > last); last = R.forgePrice(run, 1); assert.ok(R.forge(run, 1)); } assert.equal(R.forgeLevel(run, 1), FORGE_MAX); assert.ok(!R.forge(run, 1)); near(atk()[3], a[3] * (1 + FORGE[1].add * FORGE_MAX));
  delete run.forge; assert.equal(R.forgeLevel(run, 2), 0); near(atk()[5], a[5]);
});
test('배치 한도와 배치 구역', () => { const run = R.createRun(8), cap = R.capOf(run); for (let i = 0; i <= cap; i++) { const u = unit(run, 'shield'); run.bench = [u]; assert.equal(R.place(run, u, 9999, -50), i < cap); if (i < cap) near(Math.round(Math.hypot((u.x - R.ZONE.x) / R.ZONE.rx, (u.y - R.ZONE.y) / R.ZONE.ry) * 50), 50); } R.autoArrange(run); for (const u of run.board) assert.deepEqual(R.inZone(u.x, u.y), [u.x, u.y]); });
const base = fight();
test('같은 배치와 시드는 같은 결과', () => assert.equal(fight(), base));
for (const id of Object.keys(GEAR)) if (!['giant', 'luck'].includes(id)) test(`장비 '${GEAR[id].name}' 효과`, () => assert.notEqual(fight((run) => run.board.forEach((u) => u.gear.push({ id, g: 3 }))), base));
for (const id of DEBUFF_IDS) test(`디버프 '${DEBUFFS[id].name}' 효과`, () => assert.notEqual(fight(null, undefined, (b) => { const e = b.alive(1)[0]; assert.ok(b.debuff({ id, g: 2 }, e.x, e.y) > 0); }), base));
for (const id of ['hourglass']) test(`유물 '${RELICS[id].name}' 효과`, () => assert.notEqual(fight((run) => run.relics.push(id), { waves: [[0, { orc: 2, goblin: 9, bones: 4 }]], mul: 1.6 }), fight(null, { waves: [[0, { orc: 2, goblin: 9, bones: 4 }]], mul: 1.6 })));
test('전투 중에 찬 장비가 바로 적용된다', () => fight(null, undefined, (b, run) => { const u = b.units.find((v) => v.src && !v.dead), atk = u.st.atk; u.src.gear.push({ id: 'atk', g: 0 }); b.sync(); near(u.st.atk, atk * (1 + GEAR.atk.v[0])); }));
test('나머지 유물 효과: 왕관은 3마리 더, 저금통은 금화 1.5배', () => {
  const run = R.createRun(3), cap = R.capOf(run); for (const id of ['crown', 'piggy']) R.gainRelic(run, id); assert.equal(R.capOf(run), cap + 3);
  at(run, 0); const g = run.gold; R.settle(run, true); assert.equal(run.gold - g, Math.round((RULES.gold.fight + RULES.gold.round) * 1.5)); assert.deepEqual(Object.keys(RELICS).sort(), ['crown', 'double', 'glitch', 'hourglass', 'piggy', 'starter']);
});
test('상점: 5웨이브 도중에 한 번 열리고, 닫으면 싸움이 이어진다', () => {
  const run = R.createRun(9); at(run, 3); assert.ok(!R.openShop(run)); at(run, 4); assert.ok(R.openShop(run)); assert.equal(run.phase, 'wave'); assert.equal(run.shop.list.length, RULES.stock.gear + RULES.stock.debuff); assert.equal(run.shop.list.filter((s) => s.t === 'gear').length, RULES.stock.gear);
  run.gold = 0; assert.ok(!R.buy(run, 0)); run.gold = 500; const s = run.shop.list[0]; assert.ok(R.buy(run, 0)); assert.ok(!R.buy(run, 0)); assert.equal(run.gold, 500 - s.price); assert.equal(run.bench.length, 0); assert.deepEqual([run.gear[0].t, run.gear[0].id, run.gear[0].g], ['gear', s.id, s.g]); assert.equal(R.restockPrice(run), 10); assert.ok(R.restock(run)); assert.equal(R.restockPrice(run), 20); run.gold = 1e4; run.bench = Array.from({ length: RULES.bench }, () => unit(run, 'shield')); assert.ok(!R.buy(run, 3)); assert.ok(R.buy(run, 1)); run.gear = Array.from({ length: RULES.bag }, () => R.makeItem(run, { t: 'gear', id: 'as', g: 0 })); assert.ok(!R.buy(run, 2)); R.leaveShop(run); assert.equal(run.shop, null); assert.equal(run.phase, 'wave'); assert.ok(!R.openShop(run)); R.settle(run, false); R.startWave(run); assert.ok(!R.openShop(run)); R.settle(run, true); assert.equal(R.roundOf(run), 6);
});
test("'두 배의 축복': 직업 돌림판에만 화살표가 하나 더 있고 등급은 둘이 같으며, 확률은 자리와 무관하다", () => {
  for (const pin of [0.1, 0.25, 0.5, 0.8]) {
    const run = R.createRun(4); run.relics.push('double'); R.setPin(run, pin); const c = [0, 0, 0, 0, 0], g = [0, 0, 0, 0, 0], N = 20000, odds = R.oddsOf(run.wheel);
    for (let i = 0; i < N; i++) { run.gold = 1e9; run.bench = []; const o = R.spin(run); assert.equal(o.items.length, 2); assert.equal(o.picks[1], R.sliceOf(odds, o.at + pin)); assert.deepEqual(o.items.map((x) => [x.id, x.g]), o.picks.map((k) => [run.wheel[k].id, o.g])); c[o.picks[1]]++; g[o.g]++; }
    for (const v of c) assert.ok(Math.abs(v / N - 0.2) < 0.015, v / N); g.forEach((v, i) => assert.ok(Math.abs(v / N - GRADE_ODDS[i]) < 0.015, v / N));
  }
});
test('전직: 4성 둘을 합치면 직업을 하나 고르고, 장비가 이어진다', () => {
  assert.equal(Object.keys(JOBS).length, 14 + 5); for (const c of Object.keys(UNITS)) assert.equal(jobsOf(c).length, c === 'healer' ? 2 : 3);
  const run = R.createRun(6), a = unit(run, 'archer', 3, [{ id: 'atk', g: 0 }]), b = unit(run, 'archer', 3), c = unit(run, 'archer', 3); run.bench = [a, b, c]; assert.ok(R.merge(run, a, b)); assert.equal(b.g, 4); assert.equal(R.unchosen(run), b); assert.ok(!R.promote(run, b, 'volcano')); assert.ok(!R.promote(run, c, 'sniper')); assert.ok(R.promote(run, b, 'sniper')); assert.ok(!R.promote(run, b, 'rapid')); assert.equal(R.unchosen(run), null); assert.equal(b.gear.length, 1); assert.equal(R.nameOf(b), '저격수 (★★★★★ 전설)');
  const d = Object.assign(unit(run, 'archer', 4), { job: 'sniper' }); assert.ok(!R.same(b, d));
});
/** 그 직업 하나와 다른 아군으로 싸우며 본 것 */
const watch = (id, job, enc, look, more = []) => { const run = R.createRun(7); run.board = [Object.assign(unit(run, id, 4), { job, x: id === 'shield' ? 568 : 480, y: 196 }), ...more.map((k, i) => Object.assign(unit(run, k, 3), { x: 560 - i * 20, y: 176 + i * 18 }))]; const b = createBattle(run, 5, enc); const seen = {}; for (let i = 0; i < 2400 && (!b.over || b.alive(1).length); i++) { b.update(1 / 60); look(b, seen, b.units.find((u) => u.src === run.board[0])); } return [seen, b, run]; };
const HORDE = { waves: [[0, { goblin: 8, bones: 3 }]], mul: 4 }, TANKY = { waves: [[0, { orc: 3, bones: 2 }]], mul: 7 };
test('모든 유닛과 직업이 원거리다: 제자리에서 투사체로 맞힌다', () => {
  for (const [id, job] of [...CLASSES.map((c) => [c]), ...Object.entries(JOBS).map(([j, J]) => [J.base, j])]) {
    const run = R.createRun(3); run.board = [Object.assign(unit(run, id, job ? 4 : 0), { job, x: 540, y: 186 })]; const b = createBattle(run, 5, { waves: [[0, { orc: 1 }]], mul: 400 }), me = b.units[0]; let hit = 0, shots = 0, last = 1e9; assert.ok(me.st.range >= 130, job ?? id);
    for (let i = 0; i < 60 * 40; i++) { b.update(1 / 60); shots = Math.max(shots, b.shots.length); const foe = b.alive(1)[0]; if (foe) { if (foe.hp < last) hit++; last = foe.hp; } assert.deepEqual([me.x, me.y], [540, 186]); }
    assert.ok(hit >= 3 && shots, `${job ?? id} ${hit}`);
  }
});
test('창병의 창은 둘을 꿰뚫고 느리게 하며, 레어부터 4번째 창은 넷까지 꿰뚫고 기절시킨다', () => { const go = (g) => { const run = R.createRun(2); run.board = [Object.assign(unit(run, 'shield', g), { x: 568, y: 186 })]; const b = createBattle(run, 1, { waves: [[0, { orc: 8 }]], mul: 60 }), o = { slow: 0, stun: 0, most: 0 }; for (let i = 0; i < 1800; i++) { b.update(1 / 60); if (b.alive(1).some((u) => u.slow > 0)) o.slow++; if (b.events.some((e) => e.type === 'stun')) o.stun++; for (const s of b.shots) o.most = Math.max(o.most, s.hit.length); } return o; }; const a = go(0), c = go(2); assert.ok(a.slow > 30 && a.slow < 1700, a.slow); assert.equal(a.stun, 0); assert.equal(a.most, 1); assert.ok(c.stun > 0); assert.equal(c.most, 3); });
test('직업 기술: 궁수', () => { let [s] = watch('archer', 'sniper', TANKY, (b, o) => { const f = b.shots.find((x) => x.look === 'bolt'); if (f && !o.first) { o.first = true; o.strong = f.target.kind; } }); assert.equal(s.strong, 'orc'); [s] = watch('archer', 'cannon', HORDE, (b, o) => { for (const e of b.events) if (e.look === 'shell') o.hit = Math.max(o.hit ?? 0, b.events.filter((q) => q.type === 'hurt' && q.side).length); }); assert.ok(s.hit >= 3, s.hit); const run = R.createRun(1), as = (job) => R.statsOf(run, { id: 'archer', g: 4, job, gear: [] }); assert.ok(as('rapid').as > as('sniper').as * 6 && as('sniper').atk > as('rapid').atk * 6); });
test('직업 기술: 마법사', () => { let [s] = watch('mage', 'volcano', HORDE, (b, o) => { if (b.shots.some((x) => x.look === 'meteor' && x.y < 100)) o.sky = true; if (b.units.some((u) => u.side && u.burn > 0)) o.burn = true; }); assert.ok(s.sky && s.burn); [s] = watch('mage', 'blizzard', TANKY, (b, o) => { for (const u of b.units) if (u.side) { if (u.slow > 0) o.slow = true; if (u.frozen > 0) o.ice = true; } }); assert.ok(s.slow && s.ice); [s] = watch('mage', 'warlock', TANKY, (b, o) => { for (const u of b.units) if (u.side && u.vuln >= 0.25) o.both = true; }); assert.ok(s.both); });
test('직업 기술: 창병', () => { let [s] = watch('shield', 'shielder', TANKY, (b, o) => { if (b.events.some((e) => e.type === 'guard')) o.slam = b.events.filter((e) => e.type === 'hurt').length && b.units.some((u) => u.side && u.stun > 1) || o.slam; }); assert.ok(s.slam); [s] = watch('shield', 'avenger', { ...HORDE, mul: 1 }, (b, o, me) => { o.fury = Math.max(o.fury ?? 0, me.fury); }); assert.ok(s.fury > 0.1 && s.fury <= 1.5, s.fury); const run = R.createRun(1), S = (job) => R.statsOf(run, { id: 'shield', g: 4, job, gear: [] }); assert.ok(S('sante').as >= S('shielder').as * 2); });
test('직업 기술: 도적', () => { let [s, b, run] = watch('assassin', 'thief', { ...HORDE, mul: 1 }, () => {}); assert.ok(b.over.win && b.gold > 0 && b.gold <= b.total); at(run, 0); const g = run.gold; R.settle(run, true, b.kills, b.gold); assert.equal(run.gold - g, Math.round(RULES.gold.fight + RULES.gold.round) + b.gold); [s] = watch('assassin', 'ninja', HORDE, (q, o) => { if (q.shots.some((x) => x.look === 'shuriken')) o.star = true; }); assert.ok(s.star); [s] = watch('assassin', 'shadow', TANKY, (q, o, me) => { const twins = q.units.filter((u) => u.st.clone).length; o.twins = Math.max(o.twins ?? 0, twins); }); assert.equal(s.twins, 2); });
test('직업 기술: 성직자', () => { const go = (job, g = 4) => { const run = R.createRun(7); run.board = [Object.assign(unit(run, 'healer', g), { job, x: 480, y: 190 }), ...[0, 1, 2, 3].map((i) => Object.assign(unit(run, 'archer', 1), { x: 440 + i * 25, y: 170 }))]; const b = createBattle(run, 5, TANKY), o = { n: 0, up: 0 }; for (let i = 0; i < 1200; i++) { b.update(1 / 60); o.n = Math.max(o.n, b.events.filter((e) => e.type === 'bless').length); for (const u of b.alive(0)) o.up = Math.max(o.up, u.bless); o.jobs ||= b.jobs.has('buffer'); } return o; }; assert.equal(go(undefined, 0).n, 1); assert.ok(go('priest').n >= 3); assert.ok(go('priest').up > go('buffer').up && go('buffer').up > 0); assert.ok(go('buffer').jobs); });
test('6성 기술: 분신과 연타, 전체 버프, 전체 저주, 메테오 비, 전체 빙결', () => {
  const go = (job, enc = TANKY) => { const run = R.createRun(7); run.board = [Object.assign(unit(run, FUSIONS[job].base, 5), { job, x: 416, y: 186 }), Object.assign(unit(run, 'archer', 1), { x: 500, y: 180 })]; const b = createBattle(run, 5, { ...enc, mul: 200 }), o = { shots: 0, twins: 0, looks: new Set(), hexed: false, ice: false, rain: 0 }; for (let i = 0; i < 1500; i++) { b.update(1 / 60); const e = b.alive(1), me = b.units[0], ar = b.units.find((u) => u.src === run.board[1]); o.twins = Math.max(o.twins, b.units.filter((u) => u.st.clone).length); for (const s of b.shots) if (s.from === me) o.looks.add(s.look); if (i > 300 && e.length > 3) { o.hexed ||= e.every((u) => u.vuln > 0.5 && u.poison > 0 && u.slow > 0); o.ice ||= e.every((u) => u.frozen > 0); } o.rain = Math.max(o.rain, b.shots.filter((s) => s.look === 'meteor').length); o.bless = Math.max(o.bless ?? 0, ar.bless); o.hits = me.hits; } return o; };
  let o = go('master'); assert.equal(o.twins, 3); assert.ok(o.hits > 110, o.hits); assert.deepEqual([...o.looks].sort(), ['dagger', 'shuriken', 'spear']); o = go('valkyrie'); near(o.bless, 0.5); o = go('plague'); assert.equal(o.hexed, true); o = go('meteor'); assert.ok(o.rain >= 4, o.rain); o = go('frost'); assert.equal(o.ice, true);
});
test('직업마다 저장했다 이어도 같고, 어떤 직업도 전투를 멈추게 하지 않는다', () => { for (const [job, J] of Object.entries(JOBS)) for (const enc of [HORDE, TANKY, { waves: [[0, { demon: 1 }]], mul: 6 }]) { const [, b] = watch(J.base, job, enc, () => {}, ['shield', 'healer']); let n = 0; while (!b.over && n++ < 9000) b.update(1 / 60); assert.ok(b.over, `${job} 끝나지 않는다`); } });
test('저장했다가 이어도 결과가 같다', () => {
  const play = (cut) => { let run = R.createRun(21); for (let g = 0; g < 40; g++) { if (cut) run = JSON.parse(JSON.stringify(run)); manage(run, 1, () => 0.3); const b = createBattle(run, 5 + R.roundOf(run), R.startWave(run)); while (!b.over && b.t < 120) b.update(1 / 30); R.settle(run, b.over.win); if (run.phase === 'over') break; } return JSON.stringify(run); };
  assert.equal(play(true), play(false));
});
assert.ok(Object.keys(UNITS).length === 5);
console.log(`\n모두 통과: ${n}개`);
