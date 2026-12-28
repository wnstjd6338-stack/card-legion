// 한 도전의 상태와 규칙: 다트 던지기, 배치, 타일 편집, 상점. 화면과 무관하고, run은 그대로 JSON으로 저장된다.
import { UNITS, JOBS, jobsAt, CLASSES, TRAPS, TRAP_IDS, SETS, SET_IDS, RELICS, RELIC_IDS, LEGEND_IDS, HANDS, TILE_ODDS, ENEMIES, CHAPTERS, ROWS, CYCLE, TOTAL, RULES, GRADES, starsOf, GRADE_MUL, enemyMul, TUNE } from './data.js';

/** 전장 전체. 아군은 왼쪽(ZONE)에, 함정은 적의 대열 앞(LAND)까지, 적은 CAMP_X부터 오른쪽에 선다 */
export const FIELD = { x0: 14, x1: 626, y0: 214, y1: 294 };
export const ZONE = { x0: 24, x1: 300, y0: FIELD.y0, y1: FIELD.y1 }, LAND = { x0: 40, x1: 410, y0: FIELD.y0, y1: FIELD.y1 };
const CAMP_X = 446;
const clamp = (Z, x, y) => [Math.round(Math.max(Z.x0, Math.min(Z.x1, x))), Math.round(Math.max(Z.y0, Math.min(Z.y1, y)))];

const mix = (a) => { let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function rngFrom(seed) { let a = seed >>> 0; return () => mix((a = (a + 0x6d2b79f5) >>> 0)); }
const rnd = (run) => mix((run.s = (run.s + 0x6d2b79f5) >>> 0)), any = (run, l) => l[Math.floor(rnd(run) * l.length)];

export const VERSION = 14;
/** phase: 'dart' 던지기 → 'place' 배치 → 'wave' 전투 → (보스를 이기면 'legend' 전설 유물) → 'tile' 타일 고르기 → (정예와 보스를 이기면 'shop') → 다음 'dart'. 끝은 'over', 'clear' */
export function createRun(seed, traits = {}) {
  const run = { v: VERSION, seed: seed >>> 0, s: seed >>> 0, traits: { ...traits }, ch: 0, row: 0, pace: [TUNE.base, TUNE.grow], phase: 'dart', tries: 0, hearts: 0, gold: (traits.luck ?? 0) * 20, kills: 0, uid: 1,
    board: [...CLASSES, ...CLASSES].map((id) => ({ t: 'unit', id, g: 0, up: 0 })), left: 0, units: [], traps: [], stuck: [], relics: {}, offer: null, shop: null, last: null };
  run.hearts = maxHearts(run); for (let i = 0; i < (traits.relic ?? 0); i++) gain(run, any(run, RELIC_IDS.filter((id) => open(run, id)))); ready(run); return run;
}
export const maxHearts = (run) => RULES.hearts + (run.traits.heart ?? 0);
export const count = (run, relic) => run.relics[relic] ?? 0;
/** 전체 라운드 번호 1..30 */
export const roundOf = (run) => run.ch * ROWS + run.row + 1;
export const typeAt = (row) => CYCLE[row % CYCLE.length], typeOf = (run) => typeAt(run.row);

// ---- 타일 ----------------------------------------------------------------------------------------------------------
/** 타일 하나: { t: 'unit', id, g = 등급 0..5, up = 겹친 횟수, job = 5성부터의 직업, set = 세트 }. g, up, job은 같은 종류가 모두 함께 쓴다. 함정은 { t: 'trap', id }뿐이다 */
export const infoOf = (c) => (c.t === 'unit' ? UNITS[c.id] : TRAPS[c.id]);
export const nameOf = (c) => `${c.giant ? '거대 ' : ''}${c.job ? JOBS[c.job].name : infoOf(c).name}${c.up ? ` +${c.up}` : ''}`;
export const titleOf = (c) => c.t === 'trap' ? nameOf(c) : `${nameOf(c)} (${starsOf(c.g)} ${GRADES[c.g]})`;
export const descOf = (c, run) => (c.t === 'trap' ? `${TRAPS[c.id].desc}. ${run && count(run, 'trapper') ? '부서지지 않는다' : `${RULES.trap.uses}번 터지면 부서진다`}` : c.job ? JOBS[c.job].desc : `${UNITS[c.id].desc}${c.g >= 2 ? `. ${UNITS[c.id].skill}` : ''}`);

export const luckOf = (run) => Math.min(RULES.luckCap, count(run, 'luck') * 0.05);
/** 지금 라운드에 등급마다 나올 확률. 행운은 높은 등급일수록 조금 더 올려 준다 */
export function tileOdds(run) {
  const r = roundOf(run), i = Math.max(0, TILE_ODDS.findIndex(([at]) => at >= r) - 1), [a, A] = TILE_ODDS[i], [b, B] = TILE_ODDS[i + 1], k = (r - a) / (b - a), l = A.map((v, g) => (v + (B[g] - v) * k) * (1 + luckOf(run) * g)), sum = l.reduce((p, q) => p + q, 0);
  return l.map((v) => v / sum);
}
function pick(odds, p) { let s = 0; for (let i = 0; i < odds.length; i++) if (p < (s += odds[i])) return i; return odds.findLastIndex((v) => v > 0); }
function newTile(run) {
  const g = pick(tileOdds(run), rnd(run)), job = g < 4 ? null : any(run, jobsAt(g)), c = { t: 'unit', id: job ? JOBS[job].base : any(run, CLASSES), g, up: 0, ...(job && { job }) };
  return rnd(run) < RULES.setTile ? { ...c, set: any(run, SET_IDS) } : c;
}
const TOP = GRADES.length - 1, better = (a, b) => a.g > b.g || (a.g === TOP && b.g === TOP && a.job !== b.job), merges = (a, b) => a.g === b.g && a.g < TOP;
/** 이 타일을 i번째 칸에 놓으면: 'rise' = 같은 종류라 모두 승급한다 (같은 등급이면 한 단계 위로, 더 높은 등급이면 그 등급으로, 다른 6성이면 그 직업으로), 'up' = 등급이 낮거나 이미 같은 6성이라 그 종류 모두 +20%, 'swap' = 이 칸의 종류가 바뀐다 */
export function effectAt(run, tile, i) { const c = run.board[i]; return c.id !== tile.id ? 'swap' : better(tile, c) || merges(tile, c) ? 'rise' : 'up'; }
/** 이 타일을 i번째 칸에 놓은 뒤의 판. 등급과 강화는 같은 종류의 모든 칸에 걸리고, 세트는 놓은 칸에만 붙는다 (새 타일에 세트가 없으면 같은 종류일 때만 남는다) */
export function laid(run, tile, i) {
  const l = run.board, own = l.find((c) => c.id === tile.id), what = effectAt(run, tile, i), top = what === 'rise' && merges(tile, own) ? raised(run, own, 1) : own && !better(tile, own) ? own : tile, set = tile.set ?? (what === 'swap' ? null : l[i].set), base = { t: tile.t, id: tile.id, g: top.g, up: (own?.up ?? 0) + (what === 'up' ? 1 : 0), ...(top.job && { job: top.job }) };
  return l.map((c, k) => { const s = k === i ? set : c.set; return k === i || c.id === tile.id ? { ...base, ...(s && { set: s }) } : c; });
}
/** 제시된 k번째 타일을 i번째 칸에 놓고 다음으로 넘어간다 */
export function putTile(run, k, i) {
  const tile = run.offer?.[k]; if (run.phase !== 'tile' || !tile || !run.board[i]) return null; const what = effectAt(run, tile, i);
  run.board = laid(run, tile, i); onward(run); return what;
}
/** 제시된 타일을 모두 새로 뽑는다. 라운드마다 한 번, 유물마다 한 번 더 */
export function reroll(run) { if (run.phase !== 'tile' || !(run.rerolls > 0)) return false; run.rerolls--; deal(run); return true; }
const deal = (run) => { run.offer = Array.from({ length: RULES.tiles + count(run, 'offer') }, () => newTile(run)); };
export function skipTile(run) { if (run.phase !== 'tile') return false; onward(run); return true; }
function onward(run) { run.offer = null; if (run.last?.win && typeOf(run) !== 'fight') { run.phase = 'shop'; run.shop = { n: -(run.traits.reroll ?? 0), list: stock(run) }; } else next(run); }
/** 이겼으면 다음 라운드, 졌으면 같은 라운드를 처음부터 */
function next(run) { if (run.last?.win) { run.tries = 0; if (++run.row >= ROWS) { run.row = 0; run.ch++; } } ready(run); }

// ---- 세트 ----------------------------------------------------------------------------------------------------------
/** 이 칸에서 양옆으로 끊기지 않고 이어진 같은 세트의 칸 수. 세트가 없으면 0. 판은 둥글어서 처음과 끝도 이웃이다 */
export function chainOf(board, c) {
  if (!c.set) return 0; const n = board.length, at = board.indexOf(c), go = (d) => { let k = 0; while (k < n - 1 && board[(((at + d * (k + 1)) % n) + n) % n].set === c.set) k++; return k; }; return Math.min(n, 1 + go(1) + go(-1));
}
/** 이 세트가 가장 길게 이어진 칸 수 */
export const setCount = (board, id) => Math.max(0, ...board.filter((c) => c.set === id).map((c) => chainOf(board, c)));
/** 켜진 단계의 값. 2칸이 안 되면 none */
const tierOf = (id, n, none) => (n >= 4 ? SETS[id].v[1] : n >= 2 ? SETS[id].v[0] : none);
/** 별을 by개 올린 모습. 5성부터는 직업이 붙는다. 한 도전에서 같은 유닛은 늘 같은 직업이 된다 */
function raised(run, c, by) {
  const g = Math.min(5, c.g + by); if (g === c.g) return c; if (g < 4) return { ...c, g };
  const l = jobsAt(g).filter((j) => JOBS[j].base === c.id); return { ...c, g, job: l[(run.seed + CLASSES.indexOf(c.id)) % l.length] };
}
/** 타일이 아니라 효과로 오른 별은 base = 원래 등급, plus = 오른 이유로 남겨 화면에서 구분한다 */
const boost = (c, to, why) => (to.g === c.g ? c : { ...to, base: c.base ?? c.g, plus: [...(c.plus ?? []), `${why} +${to.g - c.g}`] });
export const whyOf = (c) => (c.plus ? `원래 ${GRADES[c.base]} (${c.plus.join(', ')})` : '');
/** 승급 세트와 외길까지 더한 칸의 모습 */
export function liveOf(run, board, c) {
  const one = count(run, 'oneway') && new Set(board.map((o) => o.id)).size <= 2 ? 1 : 0; const set = c.set === 'rise' ? tierOf('rise', chainOf(board, c), 0) : 0; return boost(boost(c, raised(run, c, one), '외길'), raised(run, c, one + set), '승급 세트');
}
export const liveBoard = (run) => run.board.map((c) => liveOf(run, run.board, c));
/** 이 칸에 꽂히면 배율 세트로 몇 배가 나오나 */
export const timesOf = (board, c) => (c.set === 'multi' ? tierOf('multi', chainOf(board, c), 1) : 1);
/** 연쇄 세트: i번째 칸에 꽂히면 함께 꽂히는 옆 칸들 */
export function alsoOf(board, i) { const n = board.length, c = board[i], k = c.set === 'chain' ? tierOf('chain', chainOf(board, c), 0) : 0; return [(i + 1) % n, (i + n - 1) % n].slice(0, k); }
/** 불사조 세트: 0 = 없음, 1 = 쓰러질 때 폭발, 2 = 폭발하고 한 번 부활 */
export const phoenixOf = (board, c) => (c.set === 'phoenix' ? tierOf('phoenix', chainOf(board, c), 0) : 0);
/** 정령 세트: light = 아군의 공격력과 공격 속도 증가, dark = 적의 공격력 감소와 받는 피해 증가. 0이면 없다 */
export const spiritsOf = (run) => { const n = setCount(run.board, 'spirit'); return { light: tierOf('spirit', n, 0), dark: n >= 4 ? SETS.spirit.dark : 0 }; };

// ---- 족보 ----------------------------------------------------------------------------------------------------------
/** 직업마다 꽂힌 다트 수로 켜진 족보 [이름, 직업]을 모두 찾는다. 약한 것부터 */
function handsIn(n) {
  const has = (k) => CLASSES.filter((id) => n[id] >= k), two = has(2), three = has(3), out = [...(two.length > 1 ? [['pair']] : []), ...three.map((id) => ['triple', id])];
  if (has(1).length === CLASSES.length) out.push(['straight']); if (three.length && two.length > 1) out.push(['house']); return [...out, ...has(4).map((id) => ['four', id]), ...has(5).map((id) => ['five', id])];
}
/** 다트 하나가 족보에 세는 칸들. 연쇄 세트가 4칸이면 옆 칸까지 */
const countsOf = (l, cell) => { const also = alsoOf(l, cell); return also.length > 1 ? [cell, ...also] : [cell]; };
export function tally(run) { const n = {}; for (const d of run.stuck) for (const i of countsOf(run.board, d.cell)) { const { id } = run.board[i]; n[id] = (n[id] ?? 0) + 1; } return n; }
/** 이번 라운드에 켜진 족보 */
export const handsOf = (run) => handsIn(tally(run));
/** 족보마다 [모은 다트, 필요한 다트] */
export function handSteps(run) { const l = Object.values(tally(run)).sort((a, b) => b - a), [a = 0, b = 0] = l, up = (v, k) => [Math.min(v, k), k]; return { pair: [Math.min(a, 2) + Math.min(b, 2), 4], triple: up(a, 3), straight: up(l.length, 5), house: [Math.min(a, 3) + Math.min(b, 2), 5], four: up(a, 4), five: up(a, 5) }; }
const known = new Map();
/** 이 판에서 한 라운드에 족보마다 뜰 확률. 돌려받는 다트는 세지 않는다 */
export function handOdds(board) {
  const kinds = {}; board.forEach((c, i) => { const k = countsOf(board, i).map((j) => CLASSES.indexOf(board[j].id)).sort().join(''); kinds[k] = (kinds[k] ?? 0) + 1 / board.length; });
  const key = Object.entries(kinds).sort(([a], [b]) => (a < b ? -1 : 1)).flat().join(); if (known.has(key)) return known.get(key);
  // 직업마다 꽂힌 수(5까지만 세면 된다)를 다섯 자리 6진수로 적고, 다트를 하나씩 더해 간다
  let now = new Map([[0, 1]]); for (let i = 0; i < RULES.darts; i++) { const next = new Map(); for (const [s, p] of now) for (const [k, q] of Object.entries(kinds)) { let v = s; for (const c of k) { const w = 6 ** c; if (Math.floor(v / w) % 6 < 5) v += w; } next.set(v, (next.get(v) ?? 0) + p * q); } now = next; }
  const out = Object.fromEntries(Object.keys(HANDS).map((id) => [id, 0])); for (const [s, p] of now) for (const h of new Set(handsIn(Object.fromEntries(CLASSES.map((id, i) => [id, Math.floor(s / 6 ** i) % 6]))).map(([id]) => id))) out[h] += p;
  known.set(key, out); return out;
}

// ---- 다트 ----------------------------------------------------------------------------------------------------------
/** 라운드를 새로 시작한다: 유닛이 모두 사라지고, 유물로 얻은 함정이 새로 깔리고, 다트를 받는다 */
function ready(run) {
  Object.assign(run, { phase: 'dart', units: [], traps: [], stuck: [], last: null, left: RULES.darts, redrew: false });
  for (const id of TRAP_IDS) for (let i = count(run, id) + count(run, 'trapper'); i > 0; i--) { const it = { t: 'trap', id, uid: run.uid++ }; run.traps.push(it); seat(run, it); }
}
/** 판의 (x, y) (반지름 1, 가운데 0, 위쪽이 -y)가 몇 번째 칸인가. 0번 칸의 가운데가 맨 위다 */
export function cellAt(run, x, y) { const n = run.board.length; return Math.floor(((Math.atan2(x, -y) / (Math.PI * 2) + 1 + 0.5 / n) % 1) * n); }
/** 두 배, 세 배 칸에 꽂힐 확률 */
export const chanceOf = (run) => ({ x2: RULES.x2 + count(run, 'double') * 0.05, x3: RULES.x3 + count(run, 'triple') * 0.03 });
/** 두 배 칸은 two부터 판 끝까지, 세 배 칸은 from부터 to까지 (반지름). 다트가 판에 고르게 꽂히므로 넓이가 곧 확률이다 */
export function ringsOf(run) { const { x2, x3 } = chanceOf(run); return { two: Math.sqrt(1 - x2), from: Math.sqrt(0.2), to: Math.sqrt(0.2 + x3) }; }
/** 다트를 던진다. 판의 아무 데나 고르게 꽂히고, 두 배와 세 배 칸이면 같은 것이 그만큼 나온다. 배율 세트는 거기에 또 곱한다. turn = 꽂히는 순간 판이 시계 방향으로 돌아간 바퀴 수.
 *  메아리 다트가 있으면 세 배 칸에 꽂힌 다트는 돌아온다 (back). made = 이 다트로 새로 켜진 족보.
 *  also = 연쇄 세트로 함께 꽂힌 옆 칸들 [{ cell, item, n }].
 *  { x, y = 판에 붙은 자리(판과 함께 돈다), sx, sy = 화면의 자리, cell, item, n = 나온 수 } */
export function throwDart(run, turn = 0) {
  if (run.phase !== 'dart' || !run.left) return null; run.left--;
  const a = rnd(run) * Math.PI * 2, d = Math.sqrt(rnd(run)), sx = Math.cos(a) * d, sy = Math.sin(a) * d, w = turn * Math.PI * 2, x = sx * Math.cos(w) + sy * Math.sin(w), y = sy * Math.cos(w) - sx * Math.sin(w), g = ringsOf(run), ring = d >= g.two ? 2 : d >= g.from && d < g.to ? 3 : 1, back = ring === 3 && count(run, 'echodart') > 0;
  const dart = { x, y, cell: cellAt(run, x, y), ring, uid: run.uid }, hit = strike(run, dart); if (back) run.left++; if (!run.left && !canRedraw(run)) run.phase = 'place'; return { ...dart, sx, sy, back, ...hit };
}
/** 꽂힌 다트의 유닛을 부르고, 새로 켜진 족보의 효과를 준다 */
function strike(run, dart) {
  const l = run.board, all = run.units, from = all.length, had = handsOf(run), join = (o) => { const it = { ...o, uid: run.uid++ }; all.push(it); seat(run, it); return it; };
  const land = (i) => { const fire = phoenixOf(l, l[i]), n = dart.ring * timesOf(l, l[i]); let item; for (let k = 0; k < n; k++) item = join({ ...liveOf(run, l, l[i]), ...(fire && { phoenix: fire }) }); return { cell: i, item, n }; };
  const { item, n } = land(dart.cell), also = alsoOf(l, dart.cell).map(land); run.stuck.push(dart);
  const now = handsOf(run), made = now.filter(([id, k]) => !had.some((h) => h[0] === id && h[1] === k)), up = (h) => h.some(([id]) => id === 'house');
  if (up(now)) for (const u of up(had) ? all.slice(from) : all) Object.assign(u, boost(u, raised(run, u, 1), '풀하우스'));
  for (const [id, k] of made) for (let i = { four: 1, five: 2 }[id] ?? 0; i > 0; i--) join({ ...all.slice(from).find((u) => u.id === k), giant: true }); return { item, n, also, made };
}
/** 도박사의 손: 다 던진 뒤 라운드마다 한 번, 다트 하나를 뽑아 다시 던질 수 있다 */
export const canRedraw = (run) => run.phase === 'dart' && !run.left && !run.redrew && count(run, 'gambler') > 0;
/** k번째 다트를 뽑는다. 남은 다트만으로 부대와 족보를 처음부터 다시 셈한다 */
export function redraw(run, k) { if (!canRedraw(run) || !run.stuck[k]) return false; const keep = run.stuck.toSpliced(k, 1); Object.assign(run, { stuck: [], units: [], redrew: true, left: 1 }); for (const d of keep) strike(run, d); return true; }
/** 다시 던지지 않고 넘어간다 */
export function stand(run) { if (!canRedraw(run)) return false; run.phase = 'place'; return true; }

// ---- 배치 ----------------------------------------------------------------------------------------------------------
/** 알아서 서는 자리: 창병은 앞, 도적은 그 옆, 나머지는 뒤 */
function seat(run, it) {
  if (it.t === 'trap') { const i = run.traps.indexOf(it); return void ([it.x, it.y] = clamp(LAND, 376 - (Math.floor(i / 3) % 6) * 52 + (i % 3 ? 26 : 0), 254 + [0, -25, 25][i % 3])); }
  const row = it.id === 'shield' ? 0 : it.id === 'assassin' ? 1 : 2, l = run.units.filter((u) => !u.giant && (u.id === 'shield' ? 0 : u.id === 'assassin' ? 1 : 2) === row), i = l.indexOf(it);
  if (it.giant) { const k = run.units.filter((u) => u.giant).indexOf(it); return void ([it.x, it.y] = clamp(ZONE, Math.max(62, [276, 262, 222][row] - (k % 3) * 66), [250, 290, 262][k % 3])); }          // 큰 몸끼리 겹치지 않고 화면 밖으로 잘리지 않게
  [it.x, it.y] = clamp(ZONE, [250, 190, 126][row] - (Math.floor(i / 3) % 3) * 42 - Math.floor(i / 9) * 14 - (i % 3 ? 0 : 16), 254 + [0, -30, 32][i % 3]);
}
export function place(run, it, x, y) { if (run.phase !== 'place' && run.phase !== 'dart') return false; [it.x, it.y] = clamp(it.t === 'trap' ? LAND : ZONE, x, y); return true; }

/** 유닛의 능력치: 등급, 겹친 횟수, 유물, 특성, 그리고 나온 유닛(uid)이면 족보까지 모두 곱한 값 */
export function statsOf(run, u) {
  const J = JOBS[u.job], U = { ...UNITS[u.id], ...J }, j = { hp: 1, atk: 1, as: 1, ...J?.k }, k = GRADE_MUL[u.g] * (1 + RULES.up * u.up), t = run.traits, hands = u.uid ? handsOf(run) : [], tough = hands.some(([id]) => id === 'pair') ? HANDS.pair.hp : 1, power = hands.some(([id, c]) => id === 'triple' && c === u.id), fast = hands.some(([id]) => id === 'straight'), big = u.giant ? HANDS.four : { hp: 1, atk: 1 }, glass = count(run, 'glass') > 0;
  return { ...U, giant: !!u.giant, phoenix: u.phoenix ?? 0, power, range: U.range + (u.giant && U.range < 60 ? 12 : 0), cls: u.id, job: u.job, g: u.g, crit: U.crit ?? 0, hp: U.hp * j.hp * k * (1 + count(run, 'hp') * 0.1 + (t.hp ?? 0) * 0.04) * big.hp * tough * (glass ? 0.5 : 1), atk: U.atk * j.atk * k * (1 + count(run, 'atk') * 0.1 + (t.atk ?? 0) * 0.04) * big.atk * (power ? HANDS.triple.v : 1) * (glass ? 2 : 1), as: U.as * j.as * (1 + (t.as ?? 0) * 0.03) * (fast ? HANDS.straight.as : 1) };
}

// ---- 상점과 유물 ------------------------------------------------------------------------------------------------------
export const open = (run, id) => count(run, id) < (RELICS[id].max ?? Infinity);
const gain = (run, id) => { run.relics[id] = count(run, id) + 1; };
export const priceOf = (run, id) => Math.round(RELICS[id].cost * (1 + RULES.dear * count(run, id)));
/** 서로 다른 유물 셋. 더 살 수 없는 것은 나오지 않는다 */
function stock(run) { const l = RELIC_IDS.filter((id) => open(run, id)), out = []; while (out.length < RULES.stock) out.push({ id: l.splice(Math.floor(rnd(run) * l.length), 1)[0], sold: false }); return out; }
export function buy(run, i) { const s = run.shop?.list[i]; if (!s || s.sold || !open(run, s.id) || run.gold < priceOf(run, s.id)) return false; run.gold -= priceOf(run, s.id); s.sold = true; gain(run, s.id); return true; }
export const restockPrice = (run) => Math.max(0, RULES.restock * (run.shop.n + 1));
export function restock(run) { if (!run.shop || run.gold < restockPrice(run)) return false; run.gold -= restockPrice(run); run.shop.n++; run.shop.list = stock(run); return true; }
/** 다트판의 칸을 지우거나('drop') 복사할('copy') 수 있나. 상점에 한 번 들를 때마다 둘 중 하나를 한 번만 */
export const canEdit = (run, how) => run.phase === 'shop' && !run.shop.cut && run.gold >= RULES.edit[how];
export const roomFor = (run, how) => (how === 'drop' ? run.board.length > RULES.cells[0] : run.board.length < RULES.cells[1]);
export function editCell(run, how, i) {
  const l = run.board; if (!canEdit(run, how) || !roomFor(run, how) || !l[i]) return false; run.gold -= RULES.edit[how]; run.shop.cut = true;
  if (how === 'drop') l.splice(i, 1); else l.splice(i, 0, { ...l[i] }); return true;
}
export function leaveShop(run) { if (run.phase !== 'shop') return false; run.shop = null; next(run); return true; }

/** 보스를 이기고 전설 유물의 k번째를 고른다. 고르지 않으면(null) 그냥 지나간다 */
export function takeLegend(run, k) { if (run.phase !== 'legend' || (k !== null && !run.legends[k])) return false; if (k !== null) gain(run, run.legends[k]); run.legends = null; run.phase = 'tile'; return true; }

// ---- 전투 앞뒤 -------------------------------------------------------------------------------------------------------
export function startWave(run) { if (run.phase !== 'place') return null; run.phase = 'wave'; return encounter(run); }
/** 적의 대열. 앞에는 근접, 뒤에는 원거리, 맨 뒤에 보스가 선다. total = { 적: 수 } */
export function lineup(total) {
  const rank = (k) => (ENEMIES[k].boss ? 2 : ENEMIES[k].range > 60 ? 1 : 0), all = Object.entries(total).flatMap(([k, n]) => Array(n).fill(k)), cols = [];
  for (const r of [0, 1, 2]) { const l = all.filter((k) => rank(k) === r), n = Math.ceil(l.length / 3); for (let c = 0; c < n; c++) cols.push(l.filter((_, i) => i % n === c)); }
  const step = Math.min(42, 150 / Math.max(1, cols.length - 1)); return cols.flatMap((l, c) => l.map((kind, i) => ({ kind, x: Math.round(rank(kind) === 2 ? Math.min(566, CAMP_X + c * step + 20) : CAMP_X + c * step + (i % 2) * 14), y: Math.round(FIELD.y0 + ((FIELD.y1 - FIELD.y0) * (i + 0.5)) / l.length) })));
}
/** 이 라운드의 적: { foes: [{ kind, x, y }], total: { 적: 수 }, mul, type } */
export function encounter(run) {                                                    // pace = 도전을 시작할 때의 난이도. 게임이 바뀌어도 하던 도전은 그대로다 (없으면 처음 기록하기 전의 값)
  const C = CHAPTERS[run.ch], type = typeOf(run), round = roundOf(run), r = rngFrom(run.seed + round * 977), pool = C.pool.filter(([, at]) => run.row >= at), total = {}, add = (k, c = 1) => { total[k] = (total[k] ?? 0) + c; };
  let pts = (C.budget[0] + C.budget[1] * run.row) * TUNE.many * { fight: 1, elite: 0.6, boss: 0.5 }[type];
  while (pts > 0.4) { const fit = pool.filter(([k]) => ENEMIES[k].cost <= pts + 0.7), [k] = fit.length ? fit[Math.floor(r() * fit.length)] : ['goblin']; add(k); pts -= ENEMIES[k].cost; }
  if (type === 'elite') add(C.elites[Math.floor(r() * C.elites.length)]); if (type === 'boss') { add(C.bosses[run.row < ROWS / 2 ? 0 : 1]); for (const [k, c] of Object.entries(C.guard)) add(k, c); }
  return { foes: lineup(total), total, mul: enemyMul(round, run.pace ?? [1.15, 1.227]) * (TUNE[type] ?? 1), type };
}
/** 전투가 끝났다. 이기면 금화를 받고, 지면 목숨 하나를 잃고 같은 라운드에 다시 도전한다. 어느 쪽이든 타일을 하나 고른다 */
export function settle(run, win, kills = 0, stolen = 0) {
  if (run.phase !== 'wave') return; const type = typeOf(run), gold = win ? Math.round(RULES.gold[type] + roundOf(run) * RULES.gold.round) : 0; run.kills += kills; run.gold += gold + stolen;
  if (!win) { run.hearts--; run.tries++; if (run.hearts <= 0) { run.phase = 'over'; return; } }
  else { if (roundOf(run) === TOTAL) { run.phase = 'clear'; return; } if (type === 'boss') run.hearts = Math.min(maxHearts(run), run.hearts + 1); }
  run.last = { win, gold, stolen }; deal(run); run.rerolls = 1 + count(run, 'again') + (run.traits.pick ?? 0); run.phase = 'tile';
  const l = LEGEND_IDS.filter((id) => !count(run, id)); if (win && type === 'boss' && LEGEND_IDS.length - l.length < RULES.legends) { run.legends = Array.from({ length: 3 }, () => l.splice(Math.floor(rnd(run) * l.length), 1)[0]); run.phase = 'legend'; }
}
