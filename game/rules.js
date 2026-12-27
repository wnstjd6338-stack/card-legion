// 한 판의 상태와 규칙: 웨이브, 돌림판, 대기장소, 배치, 합성, 상점, 유물. 화면과 무관하고, run은 그대로 JSON으로 저장된다.
import { UNITS, JOBS, FUSIONS, jobsOf, CLASSES, GEAR, DEBUFFS, DEBUFF_IDS, RELICS, FORGE, FORGE_MAX, ENEMIES, CHAPTERS, ROWS, CYCLE, TOTAL, RULES, GRADES, starsOf, GRADE_MUL, GRADE_ODDS, fieldCap, enemyMul, TUNE } from './data.js';

/** 몬스터가 도는 길: (x, y)가 가운데인 타원. half = 길 너비의 절반. ZONE = 그 안쪽, 아군을 세우는 곳 */
export const RING = { x: 416, y: 186, rx: 188, ry: 84, half: 15 };
export const ZONE = { x: RING.x, y: RING.y, rx: 154, ry: 56 };
/** 구역 밖이면 가장 가까운 가장자리로 */
export const inZone = (x, y) => { const dx = (x - ZONE.x) / ZONE.rx, dy = (y - ZONE.y) / ZONE.ry, k = Math.max(1, Math.hypot(dx, dy)); return [Math.round(ZONE.x + (dx / k) * ZONE.rx), Math.round(ZONE.y + (dy / k) * ZONE.ry)]; };
const mix = (a) => { let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function rngFrom(seed) { let a = seed >>> 0; return () => mix((a = (a + 0x6d2b79f5) >>> 0)); }
const rnd = (run) => mix((run.s = (run.s + 0x6d2b79f5) >>> 0));

export function createRun(seed, traits = {}) {
  const run = { v: 11, pin: 0.5, seed: seed >>> 0, s: seed >>> 0, traits: { ...traits }, ch: 0, row: -1, phase: 'relic', next: null, won: null, tries: 0, hearts: 0, gold: RULES.startGold + (traits.luck ?? 0) * 20, kills: 0, souls: 0, uid: 1,
    wheel: CLASSES.map((id) => ({ t: 'unit', id, g: 0, n: 1 })), spins: 0, broken: false, bench: [], board: [], gear: [], relics: [], shop: null, shopped: false };
  run.hearts = maxHearts(run);
  return run;
}
export const maxHearts = (run) => RULES.hearts + (run.traits.heart ?? 0);
export const has = (run, relic) => run.relics.includes(relic);
/** 전체 웨이브 번호 1..60 (시작 전에는 1) */
export const roundOf = (run) => run.ch * ROWS + Math.max(0, run.row) + 1;
/** 이 웨이브의 종류: fight, elite, shop, boss */
export const typeAt = (row) => CYCLE[row % CYCLE.length], typeOf = (run) => (run.row < 0 ? null : typeAt(run.row));
export const capOf = (run) => fieldCap(roundOf(run)) + (has(run, 'crown') ? 3 : 0);

// ---- 돌림판 --------------------------------------------------------------------------------------------------------
export const infoOf = (c) => (c.t === 'unit' ? UNITS[c.id] : c.t === 'gear' ? GEAR[c.id] : DEBUFFS[c.id]);
export const nameOf = (c) => `${c.job ? JOBS[c.job].name : infoOf(c).name} (${starsOf(c.g)} ${GRADES[c.g]})`;
export const descOf = (c) => (c.t === 'unit' ? UNITS[c.id].desc : infoOf(c).desc(infoOf(c).v[c.g]));

/** 칸마다 나올 확률 */
export function oddsOf(slices) { const n = slices.reduce((a, s) => a + s.n, 0); return slices.map((s) => s.n / n); }
export const yieldOf = (run) => (has(run, 'double') ? 2 : 1);
export const room = (run) => RULES.bench - run.bench.length;
/** 이번에 돌리는 값: 5에서 시작해 두 번마다 1씩 오른다. 특성 '보급'이면 처음 몇 번은 0 */
export const spinPrice = (run) => { const free = (run.traits.pick ?? 0) * 3; return run.spins < free ? 0 : RULES.spin.cost + Math.floor((run.spins - free) / RULES.spin.every); };
export const canSpin = (run) => !run.broken && run.gold >= spinPrice(run) && room(run) >= yieldOf(run);
/**
 * 금화를 내고 돌림판을 돌린다. '기능 고장'으로 멈추면 { broken: true }: 이때는 fixSpin으로 칸을 고른다. 직업과 등급이 함께 정해져 바로 대기장소에 들어가고, 화면은 그 뒤에 연출만 한다.
 * at = 위쪽 화살표가 가리키는 자리(0..1), g = 등급, picks = 화살표마다 직업 칸. '두 배의 축복'이면 run.pin 자리에 화살표가 하나 더 있고 등급은 함께 받는다
 */
export function spin(run) {
  if (!canSpin(run)) return null;
  run.gold -= spinPrice(run); run.spins++;
  if (has(run, 'glitch') && rnd(run) < RULES.glitch) { run.broken = true; return { broken: true }; }
  return stop(run, rnd(run));
}
/** 고장 난 돌림판을 원하는 직업 칸에 세운다. 등급은 여느 때처럼 정해진다 */
export function fixSpin(run, i) { if (!run.broken || !run.wheel[i] || room(run) < yieldOf(run)) return null; run.broken = false; const odds = oddsOf(run.wheel); return stop(run, odds.slice(0, i).reduce((a, b) => a + b, 0) + odds[i] / 2); }
function stop(run, at) {
  const odds = oddsOf(run.wheel), g = sliceOf(GRADE_ODDS, rnd(run)), picks = [sliceOf(odds, at)];
  if (yieldOf(run) > 1) picks.push(sliceOf(odds, at + run.pin));
  const items = picks.map((i) => makeItem(run, { t: 'unit', id: run.wheel[i].id, g }));
  run.bench.push(...items); return { at, g, picks, items };
}
/** 돌림판의 자리(0..1, 넘으면 한 바퀴)가 몇 번째 칸인가 */
export function sliceOf(odds, p) { p = ((p % 1) + 1) % 1; let s = 0; for (let i = 0; i < odds.length; i++) if (p < (s += odds[i])) return i; return odds.length - 1; }
/** 두 번째 화살표의 자리: 위쪽에서 시계 방향으로 0..1 */
export function setPin(run, a) { run.pin = ((a % 1) + 1) % 1; }
export const makeItem = (run, c) => ({ uid: run.uid++, t: c.t, id: c.id, g: c.g, ...(c.t === 'unit' ? { gear: [], x: 0, y: 0 } : {}) });

// ---- 유닛 ----------------------------------------------------------------------------------------------------------
export const same = (a, b) => a !== b && a.t === b.t && a.id === b.id && a.g === b.g && a.g < (a.t === 'unit' ? 4 : 3);
const drop = (run, it) => { for (const k of ['bench', 'board', 'gear']) { const i = run[k].indexOf(it); if (i >= 0) run[k].splice(i, 1); } };
/** 장비를 보관함에 넣는다. 유닛에서 돌아오는 장비는 칸이 꽉 차도 잃지 않는다 */
const stow = (run, l) => { for (const { id, g } of l) run.gear.push(makeItem(run, { t: 'gear', id, g })); };
/** 합쳐진 유닛 u가 재료들의 장비를 물려받는다: 등급이 높은 것부터 차고 남는 것은 보관함으로 */
function inherit(run, u, l) { const all = l.sort((a, b) => b.g - a.g); u.gear = all.slice(0, RULES.gear); stow(run, all.slice(RULES.gear)); }
/** a를 b에 합친다: b가 한 등급 오르고 장비를 물려받는다 */
export function merge(run, a, b) { if (!same(a, b)) return false; drop(run, a); b.g++; if (b.t === 'unit') inherit(run, b, [...b.gear, ...a.gear]); return true; }
/** 아직 직업을 고르지 않은 5성 유닛 */
export const unchosen = (run) => [...run.board, ...run.bench].find((u) => u.t === 'unit' && u.g === 4 && !u.job) ?? null;
export function promote(run, u, job) { if (u?.g !== 4 || u.job || FUSIONS[job] || JOBS[job]?.base !== u.id) return false; u.job = job; return true; }
export const canEquip = (it, u) => it.t === 'gear' && u.t === 'unit' && u.gear.length < RULES.gear;
export function equip(run, it, u) { if (!canEquip(it, u)) return false; drop(run, it); u.gear.push({ id: it.id, g: it.g }); return true; }

// ---- 6성 조합 ------------------------------------------------------------------------------------------------------
/** 조합의 재료 자리마다 가진 유닛 (없으면 undefined). 전장에 있는 유닛부터 쓴다 */
export const partsFor = (run, id) => FUSIONS[id].parts.map((p) => [...run.board, ...run.bench].find((u) => u.job === p));
export const fusable = (run) => Object.keys(FUSIONS).filter((id) => partsFor(run, id).every(Boolean));
/** 5성 셋을 6성 하나로 합친다. 전장에 있던 재료의 자리에 서고 장비를 물려받는다 */
export function fuse(run, id) {
  const l = partsFor(run, id); if (!l.every(Boolean)) return null; const spot = l.find((u) => run.board.includes(u)), it = Object.assign(makeItem(run, { t: 'unit', id: FUSIONS[id].base, g: 5 }), { job: id });
  for (const u of l) drop(run, u); inherit(run, it, l.flatMap((u) => u.gear));
  if (spot) { it.x = spot.x; it.y = spot.y; run.board.push(it); } else run.bench.push(it); return it;
}
export const useItem = drop;
export const sellPrice = (it) => RULES.gold.sell * 2 ** it.g;
/** 판다: 유닛이 차고 있던 장비는 보관함으로 돌아온다 */
export function sell(run, it) { drop(run, it); run.gold += sellPrice(it); stow(run, it.gear ?? []); }
/** 전장에 놓는다. 자리가 없으면 false */
export function place(run, it, x, y) {
  if (it.t !== 'unit') return false;
  if (!run.board.includes(it)) { if (run.board.length >= capOf(run)) return false; drop(run, it); run.board.push(it); }
  [it.x, it.y] = inZone(x, y);
  return true;
}
export function toBench(run, it) { if (run.bench.includes(it)) return true; if (room(run) < 1) return false; drop(run, it); run.bench.push(it); return true; }

// ---- 금화 강화 ------------------------------------------------------------------------------------------------------
export const forgeOf = (g) => FORGE.findIndex((f) => g >= f.from && g <= f.to);
/** 등급대 k의 강화 단계 (예전에 저장한 도전에는 없으므로 0부터) */
export const forgeLevel = (run, k) => run.forge?.[k] ?? 0;
/** 다음 단계의 가격. 끝까지 올렸으면 null */
export const forgePrice = (run, k) => (forgeLevel(run, k) >= FORGE_MAX ? null : FORGE[k].cost + FORGE[k].step * forgeLevel(run, k));
export const canForge = (run, k) => forgePrice(run, k) !== null && run.gold >= forgePrice(run, k);
export function forge(run, k) { if (!canForge(run, k)) return false; run.gold -= forgePrice(run, k); run.forge = FORGE.map((_, i) => forgeLevel(run, i) + (i === k ? 1 : 0)); return true; }

/** 장비 효과의 합 */
export function modsOf(u) { const m = {}; for (const id of Object.keys(GEAR)) m[id] = 0; for (const b of u.gear) m[b.id] += GEAR[b.id].v[b.g]; m.echo = Math.min(0.85, m.echo); m.execute = Math.min(0.5, m.execute); return m; }
export function statsOf(run, u) {
  const J = JOBS[u.job], U = { ...UNITS[u.id], ...J }, j = { atk: 1, as: 1, ...J?.k }, m = modsOf(u), f = forgeOf(u.g), k = GRADE_MUL[u.g] * (1 + FORGE[f].add * forgeLevel(run, f)), t = run.traits;
  return { ...U, cls: u.id, job: u.job, g: u.g, m, crit: Math.min(1, (U.crit ?? 0) + m.crit), range: Math.round(U.range * (1 + m.range)), atk: U.atk * j.atk * k * (1 + m.atk + (t.atk ?? 0) * 0.04), as: U.as * j.as * (1 + m.as + (t.as ?? 0) * 0.03) };
}
export const powerOf = (run, u) => { const s = statsOf(run, u); return s.atk * s.as + (u.g === 5 ? 1e6 : 0); };                    // 6성은 늘 먼저 세운다

/** 합칠 수 있는 것을 모두 합치고, 강한 순서로 세운다 */
export function autoArrange(run) {
  for (let again = true; again;) { again = false; const all = [...run.board, ...run.bench, ...run.gear]; for (const a of all) { const b = all.find((o) => same(a, o)); if (b) { const keep = run.board.includes(a) ? a : b; merge(run, keep === a ? b : a, keep); again = true; break; } } }
  const units = [...run.board, ...run.bench.filter((i) => i.t === 'unit')].sort((a, b) => powerOf(run, b) - powerOf(run, a)), cap = capOf(run), field = units.slice(0, cap), rest = units.slice(cap);
  run.bench = [...run.bench.filter((i) => i.t !== 'unit')]; run.board = field;
  for (const u of rest) run.bench.push(u);
  reseat(run);
}
/** 전장의 유닛을 직업에 맞는 자리에 다시 세운다 */
function reseat(run) {
  const field = run.board;
  // 사거리가 짧은 창병과 도적은 길가에 빙 둘러, 나머지는 그 안쪽에, 성직자는 한가운데에
  const short = (u) => (JOBS[u.job]?.range ?? UNITS[u.id].range) < 170, circle = (l, k, turn) => l.forEach((u, i) => { const a = turn + (i / l.length) * Math.PI * 2; [u.x, u.y] = inZone(ZONE.x + Math.cos(a) * ZONE.rx * k, ZONE.y + Math.sin(a) * ZONE.ry * k); });
  const edge = field.filter(short).sort((a, b) => (a.id === 'shield' ? 0 : 1) - (b.id === 'shield' ? 0 : 1)), far = field.filter((u) => !short(u) && u.id !== 'healer'), heal = field.filter((u) => u.id === 'healer');
  circle(edge.slice(0, 10), 1, 0.35); circle(edge.slice(10), 0.8, 0.7); circle(far.slice(0, 9), 0.62, 0); circle(far.slice(9), 0.32, 0.4); circle(heal, heal.length > 1 ? 0.16 : 0, 0.2);
}
// ---- 웨이브 ----------------------------------------------------------------------------------------------------------
/** 다음 웨이브를 준비한다 */
export function nextWave(run) { if (++run.row >= ROWS) { run.row = 0; run.ch++; } run.tries = 0; run.shopped = false; run.phase = 'ready'; }
/** 웨이브를 시작한다: 쳐들어올 적을 돌려준다 */
export function startWave(run) { if (run.phase !== 'ready') return null; run.phase = 'wave'; return encounter(run); }
// ---- 상점 -----------------------------------------------------------------------------------------------------
const some = (run, ids, n) => { const l = [...ids], out = []; while (out.length < n && l.length) out.push(l.splice(Math.floor(rnd(run) * l.length), 1)[0]); return out; };
/** 장비와 디버프. 등급은 등급 돌림판과 같은 확률로 정해지고 4성이 가장 높다 */
const stock = (run) => [['gear', Object.keys(GEAR)], ['debuff', DEBUFF_IDS]].flatMap(([t, ids]) => some(run, ids, RULES.stock[t]).map((id) => { const g = Math.min(3, sliceOf(GRADE_ODDS, rnd(run))); return { t, id, g, price: RULES.price[t][g], sold: false }; }));
/** 산 것을 넣을 자리가 있는가: 장비는 보관함, 디버프는 대기장소 */
export const fits = (run, s) => (s.t === 'gear' ? run.gear.length < RULES.bag : room(run) > 0);
export function buy(run, i) { const s = run.shop?.list[i]; if (!s || s.sold || run.gold < s.price || !fits(run, s)) return false; run.gold -= s.price; s.sold = true; run[s.t === 'gear' ? 'gear' : 'bench'].push(makeItem(run, s)); return true; }
/** 5, 15, 25…웨이브 도중에 상인이 온다. 웨이브마다 한 번 */
export const awaitsShop = (run) => run.phase === 'wave' && typeOf(run) === 'shop' && !run.shopped;
export function openShop(run) { if (!awaitsShop(run)) return false; run.shopped = true; run.shop = { n: -(run.traits.reroll ?? 0), list: stock(run) }; return true; }
export const restockPrice = (run) => Math.max(0, RULES.restock * (run.shop.n + 1));
export function restock(run) { if (!run.shop || run.gold < restockPrice(run)) return false; run.gold -= restockPrice(run); run.shop.n++; run.shop.list = stock(run); return true; }
// ---- 유물 돌림판: 아직 없는 유물이 모두 들어 있다. RULES.relics개를 채우면 더 나오지 않는다 ------------------------------------------------
export const relicsLeft = (run) => (run.relics.length >= RULES.relics ? [] : Object.keys(RELICS).filter((r) => !has(run, r)));
export function spinRelic(run) { if (run.phase !== 'relic' || run.won) return null; const l = relicsLeft(run), at = rnd(run), i = Math.floor(at * l.length); run.won = l[i]; return { i, at }; }
/** 돌림판에서 나온 유물을 받고 다음 웨이브로. where = '두 배의 축복'의 화살표를 꽂을 자리(0..1). '스타터 팩'은 대기장소에 두 자리가 있어야 받는다 */
export function takeRelic(run, where) {
  const id = run.won; if (run.phase !== 'relic' || !id) return false;
  if (id === 'starter' && room(run) < 2) return false;
  if (id === 'double') setPin(run, where ?? 0.5);
  gainRelic(run, id); run.won = null; if (run.row < 0 && run.traits.relic && run.relics.length < 2) return true; nextWave(run); return true;
}
export function gainRelic(run, id) { run.relics.push(id); if (id === 'starter') for (let i = 0; i < 2; i++) run.bench.push(makeItem(run, { t: 'unit', id: CLASSES[Math.floor(rnd(run) * CLASSES.length)], g: 2 })); }
export function leaveShop(run) { run.shop = null; }

// ---- 전투 앞뒤 -------------------------------------------------------------------------------------------------------
/** 이 웨이브에 몰려오는 적: { waves: [[초, { 적: 수 }]], total, mul, type }. 몇 초마다 한 무리씩 끊이지 않고 온다 */
export function encounter(run) {
  const C = CHAPTERS[run.ch], type = typeOf(run), round = roundOf(run), r = rngFrom(run.seed + round * 977), pool = C.pool.filter(([, at]) => run.row >= at);
  const points = (C.budget[0] + C.budget[1] * run.row) * TUNE.many * { fight: 1, shop: 1, elite: 0.7, boss: 0.75 }[type], total = {}, waves = [], n = Math.min(6, 3 + Math.floor(round / 12));
  const group = (pts) => { const g = {}; let kinds = 0; while (pts > 0.4 && kinds++ < 30) { const fit = pool.filter(([k]) => ENEMIES[k].cost <= pts + 0.7), [k] = fit.length ? fit[Math.floor(r() * fit.length)] : ['goblin']; g[k] = (g[k] ?? 0) + 1; pts -= ENEMIES[k].cost; } return g; };
  for (let i = 0; i < n; i++) waves.push([i * 3.5, group(points / n)]);
  const add = (i, k, c = 1) => { waves[i][1][k] = (waves[i][1][k] ?? 0) + c; };
  if (type === 'elite') add(1, C.elites[Math.floor(r() * C.elites.length)]); if (type === 'boss') { add(1, C.bosses[run.row < 10 ? 0 : 1]); for (const [k, c] of Object.entries(C.guard)) add(1, k, c); }
  for (const [, w] of waves) for (const [k, c] of Object.entries(w)) total[k] = (total[k] ?? 0) + c;
  return { waves, total, mul: enemyMul(round) * (TUNE[type] ?? 1), hp: TUNE.hp, type };
}

/** 웨이브가 끝났다. 막으면 금화를 받고 다음 웨이브로, 뚫리면 목숨 하나를 잃고 위로금을 받아 같은 웨이브를 다시 막는다 */
export function settle(run, win, kills = 0, stolen = 0) {
  run.kills += kills; run.gold += stolen; const type = typeOf(run);
  if (!win) { run.hearts--; run.tries++; run.gold += RULES.comeback * Math.max(RULES.spin.cost, spinPrice(run)); run.phase = run.hearts > 0 ? 'ready' : 'over'; return; }
  run.gold += Math.round((RULES.gold[type] + roundOf(run) * RULES.gold.round) * (has(run, 'piggy') ? 1.5 : 1));
  if (type !== 'boss') return nextWave(run);
  if (roundOf(run) === TOTAL) { run.phase = 'clear'; return; }
  run.hearts = Math.min(maxHearts(run), run.hearts + 1); if (relicsLeft(run).length) { run.won = null; run.phase = 'relic'; } else nextWave(run);
}
/** 예전 방식(v3~v10)의 도전을 이어받는다: 같은 번호의 웨이브부터. 유닛은 원형 전장에 다시 세운다 */
export function adopt(old) { const run = carry(old); if (run.phase === 'relic' && !relicsLeft(run).length) nextWave(run); return run; }
function carry(old) {
  if (old.v >= 6) { const run = { ...old, v: 11 }; if (old.v === 6) reseat(run); return modern(run, old.v === 10); }
  const run = createRun(old.seed, old.traits), v5 = old.v === 5; for (const k of ['s', 'ch', 'hearts', 'gold', 'kills', 'uid', 'bench', 'board']) run[k] = old[k];
  run.relics = [...new Set([...(old.relics ?? []), ...(old.perks ?? [])])]; run.pin = old.pin ?? 0.5; run.rolls = v5 ? old.rolls : old.rolls.unit + (old.rolls.effect ?? 0);
  reseat(run); modern(run); if (v5 && old.phase === 'relic') { run.row = old.row; run.won = RELICS[old.won] ? old.won : null; return run; }
  run.row = Math.max(-1, old.row - 1); if (run.relics.length) nextWave(run); return run;                                     // 유물이 없으면 유물 돌림판부터
}
/** 예전의 강화는 같은 장비가 된다. 없어진 강화와 유물, 남은 돌리기 기회는 금화로 돌려준다. spun = 이미 금화로 돌림판을 돌리던 도전 */
function modern(run, spun) {
  const kept = (b) => (GEAR[b.id] ? true : ((gold += RULES.price.gear[b.g]), false)); let gold = 0; run.gear = [];
  for (const u of [...run.board, ...run.bench]) { delete u.hp; if (u.buffs) { inherit(run, u, u.buffs.filter(kept)); delete u.buffs; } }
  stow(run, run.bench.filter((i) => i.t === 'buff').filter(kept)); run.bench = run.bench.filter((i) => i.t === 'unit' || (i.t === 'debuff' && (DEBUFFS[i.id] || !(gold += RULES.price.debuff[i.g]))));
  if (run.shop) for (const s of run.shop.list) { if (s.t === 'buff') s.t = 'gear'; if (!infoOf(s)) Object.assign(s, { t: 'gear', id: 'atk', sold: true }); } if (run.won && !RELICS[run.won]) run.won = null;
  run.relics = run.relics.filter((id) => RELICS[id] || !(gold += 60)); gold += (run.rolls ?? 0) * 8; delete run.rolls; run.wheel = run.wheel.map(({ up, ...s }) => s); if (!spun) { run.spins = roundOf(run); run.broken = false; } run.hearts = Math.min(run.hearts, maxHearts(run)); run.gold += gold; return run;
}
export { TOTAL };
