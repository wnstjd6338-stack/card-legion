// 규칙 점검: node tools/check.mjs
import assert from 'node:assert/strict';
import { RELICS, RELIC_IDS, ROWS, TOTAL, CHAPTERS, CLASSES, UNITS, ENEMIES, RULES, STATS, STAT_IDS, SKILLS, SKILL_IDS, SLOTS, TRAITS, RELIC_ODDS, worthOf } from '../game/data.js';
import * as R from '../game/rules.js';
import { createBattle } from '../game/battle.js';
import { manage } from '../game/bot.js';

let n = 0; const test = (name, f) => { f(); n++; console.log('통과:', name); };
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
const fresh = (o = {}) => Object.assign(R.createRun(7), { hand: [] }, o), card = (run, id, lv = 1) => { const c = { uid: run.uid++, id, lv }; run.hand.push(c); return c.uid; };
const foes = (total, mul = 1) => ({ foes: R.lineup(total), total, mul });
/** 정해진 상태로 끝까지 싸운다. seen = 일어난 사건의 이름 */
const fight = (run, enc = foes({ orc: 2, goblin: 6, bones: 3 }), o = {}) => {
  const seen = {}, B = createBattle(run, 11, enc); o.first?.(B); for (let i = 0; i < (o.for ?? 200) * 60 && !B.over; i++) { B.update(1 / 60); for (const e of B.events) seen[e.type + (e.id ?? '')] = (seen[e.type + (e.id ?? '')] ?? 0) + 1; o.each?.(B); for (const u of B.units) assert.ok(Number.isFinite(u.x + u.y + u.hp), u.kind); } return { B, seen };
};
const strong = (o = {}) => fresh({ stats: { hp: Array(20).fill(3), atk: [2, 2] }, ...o });

test('라운드: 30라운드 모두 적이 있고, 정예와 보스가 제자리에 나온다', () => {
  assert.equal(TOTAL, 30); const run = fresh(), want = 'fight fight elite fight boss'.split(' ');
  for (let r = 1; r <= 30; r++) { run.ch = Math.floor((r - 1) / ROWS); run.row = (r - 1) % ROWS; assert.equal(R.roundOf(run), r); assert.equal(R.typeOf(run), want[(r - 1) % 5]); assert.equal(Object.keys(R.encounter(run).total).filter((x) => ENEMIES[x].boss).length, r % 5 ? 0 : 1); }
  assert.equal(new Set(CHAPTERS.flatMap((c) => c.bosses)).size, 6);
});
test('적은 화면 안 오른쪽에 겹치지 않고 선다', () => { for (let s = 0; s < 40; s++) for (let r = 1; r <= 30; r++) { const run = R.createRun(s); run.ch = Math.floor((r - 1) / ROWS); run.row = (r - 1) % ROWS; const E = R.encounter(run); for (const f of E.foes) assert.ok(f.x >= 400 && f.x <= 626 && f.y >= R.FIELD.y0 && f.y <= R.FIELD.y1, `${r}라운드 ${f.x},${f.y}`); assert.equal(new Set(E.foes.map((f) => `${f.x},${f.y}`)).size, E.foes.length); } });
test('도전은 스킬 한 장과 강화 두 장으로 시작하고, 지금은 창병만 고를 수 있다', () => { const run = R.createRun(1); assert.equal(run.hand.length, 3); assert.ok(R.isSkill(run.hand[0])); assert.deepEqual(CLASSES.filter((id) => UNITS[id].ready), ['shield']); assert.ok(R.skillsOf('shield').length > SLOTS); });
test('강화 카드는 등급만큼 능력치를 올리고 손에서 사라진다', () => {
  const key = { cool: 'cool', skill: 'skill', hp: 'hp', atk: 'atk', as: 'as', crit: 'crit', critd: 'critd', armor: 'armor', regen: 'regen', steal: 'steal', area: 'area', ward: 'ward' };
  for (const id of STAT_IDS) { const grow = [1, 2, 3].map((lv) => { const run = fresh(), a = R.statsOf(run)[key[id]]; assert.equal(R.useCard(run, card(run, id, lv)).what, 'stat'); assert.equal(run.hand.length, 0); const b = R.statsOf(run)[key[id]]; assert.ok(id === 'cool' ? b < a : b > a, id); return Math.abs(b - a); }); assert.ok(grow[0] < grow[1] && grow[1] < grow[2], id); }
  const run = fresh(); for (const lv of [1, 3]) R.useCard(run, card(run, 'hp', lv)); near(R.statsOf(run).hp, UNITS.shield.hp * (1 + STATS.hp.v * (worthOf(1) + worthOf(3))));
});
test('철갑과 집중을 아무리 쌓아도 무적이 되거나 재사용 시간이 0이 되지 않는다', () => { const run = fresh({ stats: { armor: Array(200).fill(3), cool: Array(200).fill(3) } }), s = R.statsOf(run); assert.ok(s.armor < 1 && s.cool >= 0.4); });
test('스킬은 두 칸. 같은 스킬은 레벨이 오르고, 셋째 스킬은 자리를 골라야 하며, 바꾼 스킬은 카드로 돌아온다', () => {
  const run = fresh(); assert.equal(R.useCard(run, card(run, 'whirl')).what, 'learn'); assert.equal(R.useCard(run, card(run, 'rain', 2)).what, 'learn'); const up = R.useCard(run, card(run, 'whirl', 2)); assert.deepEqual([up.what, up.lv], ['level', 3]);
  const uid = card(run, 'dragon'); assert.ok(R.needSlot(run, run.hand[0])); assert.equal(R.useCard(run, uid), null); assert.equal(R.useCard(run, uid, 2), null); assert.equal(run.hand.length, 1); const got = R.useCard(run, uid, 0); assert.equal(got.what, 'swap'); assert.deepEqual(run.skills.map((k) => k.id), ['dragon', 'rain']); assert.deepEqual([run.hand[0].id, run.hand[0].lv], ['whirl', 3]); assert.equal(got.back.uid, run.hand[0].uid);
  const before = R.statsOf(run).skill; assert.equal(R.useCard(run, run.hand[0].uid, 'absorb').what, 'absorb'); assert.ok(R.statsOf(run).skill > before); assert.equal(run.hand.length, 0); assert.equal(run.skills.length, SLOTS);
});
test('없는 카드나 전투 중에는 카드를 쓸 수 없다', () => { const run = fresh(); assert.equal(R.useCard(run, 999), null); const uid = card(run, 'hp'); R.startWave(run); assert.equal(R.useCard(run, uid), null); assert.equal(run.hand.length, 1); });
test('이기면 카드가 떨어지고 다음 라운드로, 지면 목숨과 바꿔 한 장을 받고 같은 라운드에 남는다', () => {
  for (const [row, type, k] of [[0, 'fight', 2], [2, 'elite', 3], [4, 'boss', 4]]) { const run = fresh({ row }); R.startWave(run); R.settle(run, true, 5); assert.equal(run.hand.length, k, type); assert.equal(run.row, row + 1); assert.equal(run.phase, type === 'fight' ? 'camp' : 'relic'); assert.deepEqual(run.last.cards, run.hand.map((c) => c.uid)); }
  const run = fresh(); for (let i = 0; i < 3; i++) { assert.equal(run.phase, 'camp'); R.startWave(run); R.settle(run, false); assert.equal(run.row, 0); } assert.equal(run.phase, 'over'); assert.equal(run.hand.length, 2 * RULES.cards.lose);
  const end = fresh({ ch: 2, row: 9 }); R.startWave(end); R.settle(end, true); assert.equal(end.phase, 'clear');
});
test('모험가의 가방은 정예와 보스에서만, 안목은 언제나 카드를 더 준다', () => { const go = (row, o) => { const run = fresh({ row, ...o }); R.startWave(run); R.settle(run, true); return run.hand.length; }; assert.deepEqual([go(0, { relics: { pouch: 1 } }), go(2, { relics: { pouch: 1 } }), go(0, { traits: { pick: 1 } })], [2, 4, 3]); });
test('카드 등급 확률은 합이 1이고 뒤로 갈수록 좋아진다. 네잎클로버가 더 올린다', () => { let was = 1; for (let r = 1; r <= 30; r++) { const run = fresh({ ch: Math.floor((r - 1) / 10), row: (r - 1) % 10 }), o = R.cardOdds(run); near(o.reduce((a, b) => a + b, 0), 1, 1e-9); assert.ok(o[0] <= was); was = o[0]; run.relics.clover = 1; assert.ok(R.cardOdds(run)[0] < o[0]); } });
test('유물은 서로 다른 셋이 나오고 가진 것은 다시 나오지 않는다. 보스는 A급 이상이 꼭 있다', () => {
  for (let s = 0; s < 200; s++) { const run = R.createRun(s); run.row = 4; run.relics = { revive: 1, sage: 1 }; R.startWave(run); R.settle(run, true); assert.equal(new Set(run.choices).size, 3); assert.ok(!run.choices.some((id) => run.relics[id])); assert.ok(run.choices.some((id) => 'SA'.includes(RELICS[id].rank))); const id = run.choices[1]; assert.equal(R.takeRelic(run, 9), null); assert.equal(R.takeRelic(run, 1), id); assert.equal(run.relics[id], 1); assert.equal(run.phase, 'camp'); }
  const all = fresh({ row: 2, relics: Object.fromEntries(RELIC_IDS.slice(1).map((id) => [id, 1])) }); R.startWave(all); R.settle(all, true); assert.deepEqual(all.choices, [RELIC_IDS[0]]); for (const o of Object.values(RELIC_ODDS)) near(o.reduce((a, b) => a + b, 0), 1, 1e-9);
});
test('유물을 모두 가졌으면 고르기를 건너뛴다', () => { const run = fresh({ row: 2, relics: Object.fromEntries(RELIC_IDS.map((id) => [id, 1])) }); R.startWave(run); R.settle(run, true); assert.equal(run.phase, 'camp'); });
test('유물 다시 뽑기는 정해진 횟수만', () => { const run = fresh({ row: 2, relics: { dice: 1 }, traits: { reroll: 1 } }); R.startWave(run); R.settle(run, true); assert.ok(R.rerollRelics(run)); assert.ok(R.rerollRelics(run)); assert.equal(R.rerollRelics(run), false); });
test('같은 도전과 시드면 전투 결과가 같다', () => { const go = () => { const { B } = fight(strong({ skills: [{ id: 'rain', lv: 2 }, { id: 'bolt', lv: 1 }], relics: { mirror: 1, necro: 1, thunder: 1 } })); return [B.t, B.hero.hp, [...B.dmg]]; }; assert.deepEqual(go(), go()); });
test('아홉 스킬 모두 저절로 나가 피해를 주고, 재사용 시간만큼 쉰다', () => {
  for (const id of SKILL_IDS) { const run = strong({ skills: [{ id, lv: 1 }] }), { B, seen } = fight(run, foes({ orc: 6, goblin: 3 }, 6), { for: 30 }); assert.ok(seen['cast' + id] >= 2, id); assert.ok(seen['cast' + id] <= 1 + Math.ceil(B.t / R.skillNow(run, run.skills[0]).cd), id); assert.ok(B.dmg.get(id) > 0, id); }
  const cd = (lv) => R.skillNow(fresh(), { id: 'whirl', lv }), a = cd(1), b = cd(3); assert.ok(b.cd < a.cd && b.v > a.v);
});
test('S급 불사조의 깃털: 전투마다 한 번 되살아난다', () => { const e = foes({ knight: 6 }, 3), a = fight(fresh(), e), b = fight(fresh({ relics: { revive: 1 } }), e); assert.equal(a.B.over.win, false); assert.equal(a.seen.rebirth, undefined); assert.equal(b.seen.rebirth, 1); assert.ok(b.B.t > a.B.t); });
test('S급 또 하나의 나: 능력치 50%의 분신이 스킬도 쓴다. 분신이 쓰러져도 전투는 이어진다', () => { const run = strong({ relics: { mirror: 1 }, skills: [{ id: 'whirl', lv: 1 }] }), { B, seen } = fight(run, undefined, { first: (B) => { const [h, c] = B.units; near(c.max, h.max / 2); near(c.st.atk, h.st.atk / 2); assert.equal(c.skills.length, 1); } }); assert.ok(B.dmg.get('mirror') > 0); assert.ok(B.over.win); assert.ok(seen.castwhirl > 1); });
test('S급 망자의 서: 쓰러뜨린 적이 능력치 30%로 되살아나 싸운다. 보스는 빼고 여섯까지', () => {
  let most = 0; const { B, seen } = fight(strong({ relics: { necro: 1 } }), foes({ goblin: 14, orc: 4 }, 2), { each: (B) => { const l = B.alive(0).filter((u) => u.st.undead); most = Math.max(most, l.length); for (const u of l) near(u.max, ENEMIES[u.kind].hp * 2 * 0.3, 1e-6); } }); assert.ok(seen.raise > 3); assert.ok(most > 0 && most <= RULES.necro); assert.ok(B.dmg.get('necro') > 0);
  assert.equal(fight(strong({ relics: { necro: 1 } }), foes({ ogre: 1 }, 0.2)).seen.raise, undefined);
});
test('나머지 유물도 저마다 하는 일이 있다', () => {
  const base = strong({ skills: [{ id: 'bolt', lv: 1 }] }), hit = foes({ orc: 5, goblin: 6, bones: 2 }, 3), go = (id, o) => fight(strong({ skills: [{ id: 'bolt', lv: 1 }], relics: id ? { [id]: 1 } : {} }), o ?? hit, { for: 60 }), S0 = R.statsOf(base), plain = go(null);
  for (const id of ['thunder', 'ember', 'gale', 'thorn', 'powder', 'scythe']) assert.ok(go(id).B.dmg.get(id) > 0, id); assert.ok(go('sand', foes({ orc: 12 }, 12)).seen.again > 0); assert.ok(go('twin').B.dmg.get('atk') > plain.B.dmg.get('atk') * 0.9 && go('twin').B.t < plain.B.t); let cold = 0; fight(strong({ relics: { icicle: 1 } }), hit, { each: (B) => { cold += B.units.some((u) => u.frozen > 0) ? 1 : 0; } }); assert.ok(cold > 0);
  for (const id of ['rage', 'drum']) assert.ok(go(id).B.t < plain.B.t, id); assert.ok(go('slayer', foes({ ogre: 1 }, 0.5)).B.t < go(null, foes({ ogre: 1 }, 0.5)).B.t);
  for (const id of ['titan', 'chalice', 'sage', 'bulwark', 'hawk', 'boots', 'gears', 'lance', 'heart', 'blade', 'feather', 'herb', 'plate', 'claw']) assert.notDeepEqual(R.statsOf(strong({ relics: { [id]: 1 } })), R.statsOf(strong()), id);
  const seen = ['revive', 'mirror', 'necro', 'sand', 'twin', 'thunder', 'scythe', 'ember', 'icicle', 'gale', 'rage', 'thorn', 'powder', 'drum', 'slayer', 'pouch', 'clover', 'dice', 'titan', 'chalice', 'sage', 'bulwark', 'hawk', 'boots', 'gears', 'lance', 'heart', 'blade', 'feather', 'herb', 'plate', 'claw']; assert.deepEqual([...seen].sort(), [...RELIC_IDS].sort());          // 새 유물을 넣으면 여기서 확인하게 한다
});
test('처형은 보스에게 통하지 않는다', () => { const { seen } = fight(strong({ relics: { scythe: 1 } }), foes({ ogre: 1 }, 0.5)); assert.equal(seen.reap, undefined); });
test('모든 보스와 끝까지 싸울 수 있고, 부하를 부르는 보스는 부른다', () => { for (const id of CHAPTERS.flatMap((c) => c.bosses)) { const { B, seen } = fight(strong({ stats: { hp: Array(40).fill(3), atk: Array(10).fill(3) } }), foes({ [id]: 1 }, 1)); assert.ok(B.over.win, id); if (ENEMIES[id].summon) assert.ok(seen.summon, id); } });
test('도전은 저장했다 불러와도 그대로 이어진다', () => { const a = R.createRun(4); manage(a, 1, () => 0.4); R.startWave(a); R.settle(a, true); const b = JSON.parse(JSON.stringify(a)); assert.deepEqual(b, a); assert.deepEqual(R.newCard(a), R.newCard(b)); });
test('특성: 배운 것이 새 도전에 적용된다', () => { const a = R.createRun(4), b = R.createRun(4, Object.fromEntries(Object.entries(TRAITS).map(([k, T]) => [k, T.cost.length]))), x = R.statsOf(a), y = R.statsOf(b); assert.ok(y.hp > x.hp && y.atk > x.atk && y.as > x.as); assert.equal(b.hand.length, 6); assert.equal(b.hearts, 4); assert.equal(Object.keys(b.relics).length, 1); });
test('스스로 플레이해도 멈추지 않고 끝난다', () => { for (const skill of [0, 1]) for (let s = 0; s < 6; s++) { const run = R.createRun(s), rng = R.rngFrom(s); for (let g = 0; g < 120 && !['over', 'clear'].includes(run.phase); g++) { manage(run, skill, rng); if (run.phase !== 'camp') continue; assert.equal(run.hand.length, 0); const B = createBattle(run, s * 100 + g, R.startWave(run)); while (!B.over && B.t < 240) B.update(1 / 30); assert.ok(B.over, '전투가 끝나지 않는다'); R.settle(run, B.over.win); } assert.ok(['over', 'clear'].includes(run.phase)); } });
console.log(`${n}가지 모두 통과`);
