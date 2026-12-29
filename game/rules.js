// 한 도전의 상태와 규칙: 카드 쓰기, 스킬, 유물, 라운드. 화면과 무관하고, run은 그대로 JSON으로 저장된다.
import { UNITS, STATS, STAT_IDS, SKILLS, SKILL_IDS, SLOTS, RELICS, RELIC_IDS, RELIC_ODDS, CARD_ODDS, GRADES, worthOf, gradeOf, skillPower, skillWait, ENEMIES, CHAPTERS, ROWS, CYCLE, TOTAL, RULES, enemyMul, TUNE } from './data.js';

/** 전장. 주인공은 HOME에서 시작하고, 적은 CAMP_X부터 오른쪽에 선다 */
export const FIELD = { x0: 14, x1: 626, y0: 214, y1: 294 }, HOME = { x: 176, y: 250 };
const CAMP_X = 430;

const mix = (a) => { let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function rngFrom(seed) { let a = seed >>> 0; return () => mix((a = (a + 0x6d2b79f5) >>> 0)); }
const rnd = (run) => mix((run.s = (run.s + 0x6d2b79f5) >>> 0)), any = (run, l) => l[Math.floor(rnd(run) * l.length)];
const pick = (odds, p) => { let s = 0; for (let i = 0; i < odds.length; i++) if (p < (s += odds[i])) return i; return odds.findLastIndex((v) => v > 0); };

export const VERSION = 20;
/** phase: 'camp' 손에 든 카드를 쓰며 준비 → 'wave' 전투 → (정예와 보스를 이기면 'relic' 유물 고르기) → 다음 'camp'. 끝은 'over', 'clear' */
export function createRun(seed, traits = {}, job = 'shield') {
  const run = { v: VERSION, seed: seed >>> 0, s: seed >>> 0, traits: { ...traits }, job, ch: 0, row: 0, pace: [TUNE.base, TUNE.grow, TUNE.bend], phase: 'camp', tries: 0, hearts: 0, kills: 0, uid: 1, used: 0, hand: [], stats: {}, skills: [], relics: {}, choices: null, rerolls: 0, last: null };
  run.hearts = maxHearts(run); give(run, { id: any(run, skillsOf(job)), lv: 1 }); give(run, { id: 'atk', lv: 1 }); give(run, { id: 'hp', lv: 1 });          // 첫 스킬과 강화 두 장을 들고 시작한다
  for (let i = 0; i < (traits.luck ?? 0); i++) give(run, newCard(run)); for (let i = 0; i < (traits.relic ?? 0); i++) run.relics[any(run, RELIC_IDS.filter((id) => !run.relics[id]))] = 1; return run;
}
export const maxHearts = (run) => RULES.hearts + (run.traits.heart ?? 0);
export const has = (run, relic) => !!run.relics[relic];
/** 전체 라운드 번호 1..30 */
export const roundOf = (run) => run.ch * ROWS + run.row + 1;
export const typeAt = (row) => CYCLE[row % CYCLE.length], typeOf = (run) => typeAt(run.row);

// ---- 카드 ----------------------------------------------------------------------------------------------------------
/** 카드: { uid, id = STATS나 SKILLS의 이름, lv = 1부터. 강화 카드는 3(전설)까지, 뽑아낸 스킬 카드는 키운 레벨 그대로 } */
export const skillsOf = (job) => SKILL_IDS.filter((id) => SKILLS[id].job === job), isSkill = (c) => c.id in SKILLS;
export const infoOf = (c) => SKILLS[c.id] ?? STATS[c.id];
export const descOf = (c) => (isSkill(c) ? SKILLS[c.id].desc : STATS[c.id].say(STATS[c.id].v * worthOf(c.lv)));
export const gradeName = (c) => (c.lv > 3 ? `Lv.${c.lv}` : GRADES[gradeOf(c.lv)]);
/** 지금 라운드에 카드 등급마다 나올 확률 */
export function cardOdds(run) {
  const r = roundOf(run), i = Math.max(0, CARD_ODDS.findIndex(([at]) => at >= r) - 1), [a, A] = CARD_ODDS[i], [b, B] = CARD_ODDS[i + 1], k = (r - a) / (b - a), l = A.map((v, g) => (v + (B[g] - v) * k) * (g && has(run, 'clover') ? 1 + RULES.luck : 1)), sum = l.reduce((p, q) => p + q, 0); return l.map((v) => v / sum);
}
export function newCard(run) { const lv = pick(cardOdds(run), rnd(run)) + 1; return { id: rnd(run) < RULES.skillCard ? any(run, skillsOf(run.job)) : any(run, STAT_IDS), lv }; }
function give(run, c) { const card = { uid: run.uid++, id: c.id, lv: c.lv }; run.hand.push(card); return card; }
/** 새 스킬인데 자리가 없다: 바꿀 자리(0, 1)를 고르거나 'absorb'로 흡수해야 한다 */
export const needSlot = (run, c) => isSkill(c) && run.skills.length >= SLOTS && !run.skills.some((k) => k.id === c.id);
/** 흡수: 스킬을 배우지 않고 스킬 피해로 바꾼다. 비전 카드 한 장과 같다 */
export const absorbOf = (c) => ({ id: 'skill', lv: Math.min(3, c.lv) });
/** 카드를 쓴다. { what: 'stat' | 'learn' | 'level' | 'swap' | 'absorb', card, back = 손으로 돌아온 스킬 카드 }. 쓸 수 없거나 자리를 골라야 하면 null */
export function useCard(run, uid, slot = null) {
  const at = run.hand.findIndex((c) => c.uid === uid), card = run.hand[at]; if (run.phase !== 'camp' || !card) return null; const full = needSlot(run, card); if (full && slot !== 'absorb' && !run.skills[slot]) return null;
  run.hand.splice(at, 1); run.used++; const put = (c) => { run.stats[c.id] ??= []; run.stats[c.id].push(c.lv); };
  if (!isSkill(card)) { put(card); return { what: 'stat', card }; }
  const own = run.skills.find((k) => k.id === card.id); if (own) { own.lv += card.lv; return { what: 'level', card, lv: own.lv }; }
  if (!full) { run.skills.push({ id: card.id, lv: card.lv }); return { what: 'learn', card }; } if (slot === 'absorb') { put(absorbOf(card)); return { what: 'absorb', card }; }
  const old = run.skills[slot]; run.skills[slot] = { id: card.id, lv: card.lv }; return { what: 'swap', card, back: give(run, old) };
}

// ---- 능력치 --------------------------------------------------------------------------------------------------------
/** 강화 카드로 쌓인 값. mul이면 1에서 곱으로 줄어든 배율 */
export function statOf(run, id) { const T = STATS[id], l = run.stats[id] ?? []; return T.mul ? l.reduce((a, lv) => a * (1 - T.v) ** worthOf(lv), 1) : l.reduce((a, lv) => a + T.v * worthOf(lv), 0); }
/** 주인공의 능력치: 직업, 카드, 특성, 유물을 모두 더한 값. armor = 막는 비율, cool = 재사용 시간 배율, g = 쓴 카드 수로 오르는 겉모습 */
export function statsOf(run) {
  const U = UNITS[run.job], t = run.traits, n = (id) => statOf(run, id), r = (id, v) => (has(run, id) ? v : 0);
  return { name: U.name, job: run.job, g: Math.min(5, Math.floor(run.used / 9)), size: has(run, 'titan') ? 2 : 1.5,
    hp: U.hp * (1 + n('hp') + r('heart', 0.18) + (t.hp ?? 0) * 0.04) * (has(run, 'titan') ? 2 : 1), atk: U.atk * (1 + n('atk') + r('blade', 0.15) + (t.atk ?? 0) * 0.04), as: U.as * (1 + n('as') + r('boots', 0.15) + r('feather', 0.1) + (t.as ?? 0) * 0.03), speed: U.speed * (1 + r('boots', 0.3)),
    crit: Math.min(1, U.crit + n('crit') + r('hawk', 0.15)), critd: 2 + n('critd') + r('claw', 0.35), armor: 1 - n('armor') * (1 - r('plate', 0.08)), regen: n('regen') + r('herb', 0.006), steal: n('steal') + r('chalice', 0.05),
    cool: Math.max(0.4, n('cool') * (1 - r('gears', 0.15))), skill: 1 + n('skill') + r('sage', 0.4), area: 1 + n('area') + r('lance', 0.2) + r('titan', 0.3), ward: n('ward') + r('bulwark', 0.3), thorn: r('thorn', 2), range: U.range };
}
/** 스킬의 지금 피해 배율과 재사용 시간 */
export const skillNow = (run, k, st = statsOf(run)) => ({ v: SKILLS[k.id].v * skillPower(k.lv) * st.skill, cd: skillWait(k.id, k.lv) * st.cool });

// ---- 유물 ----------------------------------------------------------------------------------------------------------
/** 유물 셋. 보스는 A급 이상이 하나는 꼭 나온다 */
function choices(run, type) {
  const out = [], up = 1 + run.ch * 0.4, O = RELIC_ODDS[type].map((v, i) => (i < 2 ? v * up : v)), sum = O.reduce((a, b) => a + b, 0), left = (rank) => RELIC_IDS.filter((id) => !run.relics[id] && !out.includes(id) && (!rank || RELICS[id].rank === rank));
  while (out.length < RULES.relics && left().length) { let i = pick(O.map((v) => v / sum), rnd(run)); if (type === 'boss' && !out.length) i = Math.min(1, i); const l = left('SABC'[i]); out.push(any(run, l.length ? l : left())); } return out;
}
export function rerollRelics(run) { if (run.phase !== 'relic' || !(run.rerolls > 0)) return false; run.rerolls--; run.choices = choices(run, run.last.type); return true; }
/** k번째 유물을 가진다 */
export function takeRelic(run, k) { if (run.phase !== 'relic' || !run.choices[k]) return null; const id = run.choices[k]; run.relics[id] = 1; run.choices = null; run.phase = 'camp'; return id; }

// ---- 전투 앞뒤 -------------------------------------------------------------------------------------------------------
export function startWave(run) { if (run.phase !== 'camp') return null; run.phase = 'wave'; return encounter(run); }
/** 적의 대열. 앞에는 근접, 뒤에는 원거리, 맨 뒤에 보스가 선다. total = { 적: 수 } */
export function lineup(total) {
  const rank = (k) => (ENEMIES[k].boss ? 2 : ENEMIES[k].range > 60 ? 1 : 0), all = Object.entries(total).flatMap(([k, n]) => Array(n).fill(k)), cols = [];
  for (const r of [0, 1, 2]) { const l = all.filter((k) => rank(k) === r), n = Math.ceil(l.length / 3); for (let c = 0; c < n; c++) cols.push(l.filter((_, i) => i % n === c)); }
  const step = Math.min(42, 160 / Math.max(1, cols.length - 1)); return cols.flatMap((l, c) => l.map((kind, i) => ({ kind, x: Math.round(rank(kind) === 2 ? Math.min(566, CAMP_X + c * step + 20) : CAMP_X + c * step + (i % 2) * 14), y: Math.round(FIELD.y0 + ((FIELD.y1 - FIELD.y0) * (i + 0.5)) / l.length) })));
}
/** 이 라운드의 적: { foes: [{ kind, x, y }], total: { 적: 수 }, mul, type }. pace = 도전을 시작할 때의 난이도. 게임이 바뀌어도 하던 도전은 그대로다 */
export function encounter(run) {
  const C = CHAPTERS[run.ch], type = typeOf(run), round = roundOf(run), r = rngFrom(run.seed + round * 977), pool = C.pool.filter(([, at]) => run.row >= at), total = {}, add = (k, c = 1) => { total[k] = (total[k] ?? 0) + c; };
  let pts = (C.budget[0] + C.budget[1] * run.row) * TUNE.many * { fight: 1, elite: 0.6, boss: 0.5 }[type];
  while (pts > 0.4) { const fit = pool.filter(([k]) => ENEMIES[k].cost <= pts + 0.7), [k] = fit.length ? fit[Math.floor(r() * fit.length)] : ['goblin']; add(k); pts -= ENEMIES[k].cost; }
  if (type === 'elite') add(C.elites[Math.floor(r() * C.elites.length)]); if (type === 'boss') { add(C.bosses[run.row < ROWS / 2 ? 0 : 1]); for (const [k, c] of Object.entries(C.guard)) add(k, c); }
  return { foes: lineup(total), total, mul: enemyMul(round, run.pace) * (TUNE[type] ?? 1), type };
}
/** 전투가 끝났다. 이기면 카드가 떨어지고 다음 라운드로, 지면 목숨 하나를 잃고 카드 한 장을 받아 같은 라운드에 다시 도전한다. last.cards = 새로 받은 카드의 uid */
export function settle(run, win, kills = 0) {
  if (run.phase !== 'wave') return; const type = typeOf(run); run.kills += kills; if (!win) { run.hearts--; run.tries++; if (run.hearts <= 0) { run.phase = 'over'; return; } } else if (roundOf(run) === TOTAL) { run.phase = 'clear'; return; } else if (type === 'boss') run.hearts = Math.min(maxHearts(run), run.hearts + 1);
  const n = win ? RULES.cards[type] + (type !== 'fight' && has(run, 'pouch') ? 1 : 0) + (run.traits.pick ?? 0) : RULES.cards.lose; run.last = { win, type, cards: Array.from({ length: n }, () => give(run, newCard(run)).uid) }; run.phase = 'camp'; if (!win) return;
  if (type !== 'fight' && (run.choices = choices(run, type)).length) { run.phase = 'relic'; run.rerolls = (has(run, 'dice') ? 1 : 0) + (run.traits.reroll ?? 0); } run.tries = 0; if (++run.row >= ROWS) { run.row = 0; run.ch++; }
}
