// 자동 전투. 몬스터는 오른쪽 입구로 들어와 둥근 길을 계속 돌고, 아군은 그 안쪽 제자리에서 쏜다. 아군은 다치지 않는다.
// 한 도전 내내 하나로 이어지고 못 잡은 몬스터도 다음 웨이브까지 남는다. 같은 배치·적·시드면 항상 같은 결과. 화면은 units, shots를 읽고 events를 받아 그린다.
import { ENEMIES, RULES, DEBUFFS } from './data.js';
import { rngFrom, statsOf, RING } from './rules.js';

const NONE = {};
/** 이보다 오른쪽은 화면 밖이라 노릴 수 없다. SPIN = 길을 도는 속도 배율, NEAR = 성직자와 파수꾼의 손이 닿는 거리 */
const SEEN = 632, SPIN = 1.75, NEAR = 130;
const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.3);
/** run.board의 유닛들이 싸운다. 배치, 합성, 강화, 판매는 언제든 run만 바꾸면 전투에 바로 나타난다. enc가 없으면 첫 웨이브를 기다린다 */
export function createBattle(run, seed, enc = null) {
  let rng = rngFrom(seed), S = enc ?? { waves: [], mul: 1 }, id = 0; const has = (r) => run.relics.includes(r);
  const B = { t: 0, units: [], shots: [], zones: [], events: [], over: null, waves: [], boss: null, kills: 0, gold: 0, total: 0, curseR: DEBUFFS.R, jobs: new Set(), dmg: new Map(), span: 0 };                    // dmg = 이번 웨이브에 유닛(run의 것)마다 준 피해, span = 그동안 흐른 시간
  const emit = (type, o) => { if (B.events.length < 400) B.events.push({ type, ...o }); }, alive = (side) => B.units.filter((u) => u.side === side && !u.dead);

  function add(side, kind, st, x, y) {
    const u = { id: id++, side, kind, role: st.base ?? kind, st, m: st.m ?? NONE, x, y, hp: st.hp ?? 1, max: st.hp ?? 1, cd: 0.2 + rng() * 0.5, swing: -1, hit: false, target: null, face: side ? -1 : 1,
      stun: 0, frozen: 0, slow: 0, joltT: 0, aura: 0, drum: 0, burn: 0, burnDps: 0, burnBy: null, poison: 0, poisonDps: 0, poisonBy: null, vulnT: 0, vuln: 0, blessT: 0, bless: 0, fury: 0, hits: 0, moving: false, dead: false, deadT: 0, flash: 0, flashAt: -1, slamCd: st.slam ?? 0, metCd: st.meteor ?? 0, sums: 0, walk: rng(), lx: x, ly: y, look: st.job ?? kind, skillCd: 1.5, ttl: 0 };
    B.units.push(u); return u;
  }
  const keyOf = (it) => `${it.g}|${it.job ?? ''}|${it.gear.map((b) => b.id + b.g)}|${run.relics.length}|${run.forge}`;
  /** run.board와 전장을 맞춘다: 새로 놓인 유닛은 들어오고, 거둔 유닛은 나가고, 달라진 유닛은 능력치를 다시 계산한다 */
  B.sync = () => {
    B.units = B.units.filter((u) => !u.src || run.board.includes(u.src));
    for (const it of run.board) {
      let u = B.units.find((v) => v.src === it), k = keyOf(it); if (u?.key === k) continue;
      const st = statsOf(run, it); if (!u) { u = add(0, it.id, st, it.x, it.y); u.src = it; } u.st = st; u.m = st.m; u.look = st.job ?? u.kind; u.key = k;
    }
  };
  /** 손으로 옮겼을 때 그 자리로 */
  B.put = (it) => { B.sync(); const u = B.units.find((v) => v.src === it); if (u) { u.x = u.lx = it.x; u.y = u.ly = it.y; u.swing = -1; u.target = null; } };
  /** 다음 웨이브 */
  B.next = (seed2, e) => {
    rng = rngFrom(seed2); S = e; Object.assign(B, { t: 0, over: null, boss: null, total: 0, dmg: new Map(), span: 0, last: S.waves.length ? S.waves[S.waves.length - 1][0] : 0, waves: S.waves.map((w) => [...w]) });
    for (const [, w] of S.waves) for (const n of Object.values(w)) B.total += n;
    for (const u of alive(0)) u.fury = 0; for (const u of alive(1)) u.joltT = 0; B.sync();
  };
  /** 디버프를 (x, y) 주변의 적에게 쓴다. 걸린 적의 수를 돌려준다 */
  B.debuff = (it, x, y) => {
    const v = DEBUFFS[it.id].v[it.g], reach = B.curseR, hit = alive(1).filter((u) => Math.hypot(u.x - x, (u.y - y) * 1.3) <= reach + (u.st.boss ? 22 : 6));
    for (const u of hit) {
      if (it.id === 'freeze') u.frozen = u.stun = Math.max(u.stun, v * (u.st.boss ? 0.5 : 1)); else if (it.id === 'slow') u.slow = Math.max(u.slow, v);
      else if (it.id === 'poison') { u.poison = 5; u.poisonBy = null; u.poisonDps = Math.max(u.poisonDps, (u.max * v * (u.st.boss ? 0.25 : u.st.elite ? 0.6 : 1)) / 5); }
      else { u.vulnT = 12; u.vuln = Math.max(u.vuln, v); }
    }
    if (hit.length) emit('curse', { x, y, r: reach, id: it.id }); return hit.length;
  };

  // ---- 몬스터 -------------------------------------------------------------------------------------------------------
  /** 입구 밖에 줄지어 세운다. from = 보스가 부르면 보스 바로 뒤에서 나타난다 */
  function spawn(kinds, from) {
    let tail = 636, k = 0; for (const u of B.units) if (u.side && !u.dead && u.enter) tail = Math.max(tail, u.x);
    for (const [kind, n] of Object.entries(kinds)) for (let i = 0; i < n; i++) {
      if (B.units.length > 200) return;
      const E = ENEMIES[kind], u = add(1, kind, { ...E, hp: E.hp * S.mul * (E.boss ? 1 : S.hp ?? 1) }, (tail += E.boss ? 30 : 13 + rng() * 5), RING.y);
      u.lane = E.boss || E.elite ? 0 : (rng() - 0.5) * 18; u.y += u.lane; u.enter = true; u.ang = 0; if (from) { u.enter = false; u.ang = from.ang - 0.13 * ++k; onRing(u); } u.lx = u.x; u.ly = u.y;
      if (has('hourglass')) u.slow = 5; if (E.boss) B.boss = u;
    }
  }
  const onRing = (u) => { u.x = RING.x + (RING.rx + u.lane) * Math.cos(u.ang); u.y = RING.y + (RING.ry + u.lane) * Math.sin(u.ang); };
  /** 길을 따라 시계 방향으로 간다 */
  function circle(u, step) {
    const x = u.x; u.moving = true;
    if (u.enter) { u.x -= step; if (u.x <= RING.x + RING.rx + u.lane) { u.enter = false; u.ang = 0; onRing(u); } }
    else { u.ang += step / Math.hypot((RING.rx + u.lane) * Math.sin(u.ang), (RING.ry + u.lane) * Math.cos(u.ang)); onRing(u); }
    if (Math.abs(u.x - x) > step * 0.15) u.face = u.x > x ? 1 : -1;
  }
  /** 몬스터는 때리지 않고 돌기만 한다. 주술사는 무리를 치료하고, 보스는 가까운 아군을 잠시 기절시키거나 졸개를 부른다 */
  function foe(u, dt, friends, slow) {
    const st = u.st, act = () => { u.swing = 0; u.hit = true; };
    if (st.heal && !u.enter && (u.skillCd -= dt * slow) <= 0) { u.skillCd = 2.2; const w = friends.filter((a) => !a.dead && a.hp < a.max * 0.95 && dist(a, u) < 140).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (w) { act(); w.hp = Math.min(w.max, w.hp + w.max * st.heal * (w.st.boss ? 0.2 : 1)); emit('heal', { x: w.x, y: w.y }); } }
    if (st.slam && !u.enter && (u.slamCd -= dt * slow) <= 0) { u.slamCd = st.slam; act(); emit('blast', { x: u.x, y: u.y, r: 90, look: 'slam' }); daze(u.x, u.y, 90, 1.6); }
    if (st.meteor && !u.enter && (u.metCd -= dt * slow) <= 0) { u.metCd = st.meteor; const l = alive(0), v = l[Math.floor(rng() * l.length)]; if (v) { act(); B.zones.push({ x: v.x, y: v.y, r: 40, t: 1.1 }); emit('warn', { x: v.x, y: v.y, r: 40 }); } }
    if (st.summon && u.sums < st.summon.length && u.hp / u.max < st.summon[u.sums]) { u.sums++; for (const n of Object.values(st.calls)) B.total += n; emit('summon', { x: u.x, y: u.y }); spawn(st.calls, u); }
    circle(u, st.speed * SPIN * slow * dt);
  }
  /** 아군을 잠시 기절시킨다 */
  function daze(x, y, r, t) { for (const a of alive(0)) if (Math.hypot(a.x - x, (a.y - y) * 1.3) <= r) { a.stun = Math.max(a.stun, t); emit('stun', { x: a.x, y: a.y }); } }

  // ---- 피해 ---------------------------------------------------------------------------------------------------------
  /** 딜미터기에 적는다. 분신이 준 피해는 주인의 것 */
  const credit = (from, v) => { const s = from?.src ?? from?.owner; if (s && v > 0) B.dmg.set(s, (B.dmg.get(s) ?? 0) + v); };
  function hurt(u, dmg, from, o = {}) {
    if (u.dead || dmg <= 0) return;
    const fm = from?.m ?? NONE; let d = dmg * (1 - u.st.armor) * (u.vulnT > 0 ? 1 + u.vuln : 1) * (fm.giant && (u.st.boss || u.st.elite) ? 1 + fm.giant : 1);
    if (fm.execute && !u.st.boss && (u.hp - d) / u.max < fm.execute * (u.st.elite ? 0.5 : 1)) { d = u.hp + 1; emit('execute', { x: u.x, y: u.y }); }
    credit(from, Math.min(d, u.hp)); u.hp -= d; if (B.t - u.flashAt > 0.3) { u.flash = 0.07; u.flashAt = B.t; } emit('hurt', { x: u.x, y: u.y, v: Math.round(d), side: 1, crit: !!o.crit, big: !!u.st.boss });
    if (u.hp <= 0) die(u, from);
  }
  function die(u, from) {
    if (u.dead) return; u.dead = true; u.deadT = 0; u.hp = 0; B.kills++; emit('die', { x: u.x, y: u.y, side: 1, kind: u.kind }); if (!from) return;
    if (from.kind === 'assassin' && from.st.job !== 'ninja' && from.st.g >= 2) from.sure = true;
    if (from.st.job === 'avenger') from.fury = Math.min(1.5, from.fury + 0.05);
    if (from.st.job === 'thief' || from.st.job === 'plague') { const n = u.st.boss ? 10 : u.st.elite ? 5 : 1; B.gold += n; emit('coin', { x: u.x, y: u.y, v: n }); }
    if (from.m.luck && rng() < from.m.luck) { B.gold++; emit('coin', { x: u.x, y: u.y, v: 1 }); }
  }
  function blast(x, y, r, dmg, from, look, o = {}) {
    emit('blast', { x, y, r, look });
    for (const v of alive(1)) if (Math.hypot(v.x - x, (v.y - y) * 1.3) <= r + (v.st.boss ? 14 : 5)) { hurt(v, dmg, from, o); if (o.burn) { v.burn = 3; if (dmg * 0.18 >= v.burnDps) { v.burnDps = dmg * 0.18; v.burnBy = from; } } if (o.hex) afflict(v, o.hex, from); }
  }
  /** 공격에 실린 저주: 둔화, 빙결, 기절, 받는 피해 증가, 중독(초당 피해). chill, jolt는 장비의 둔화와 기절 */
  function afflict(v, h, from) {
    if (v.dead) return; const b = v.st.boss ? 0.35 : 1;
    if (h.slow) v.slow = Math.max(v.slow, h.slow * b); if (h.freeze) v.frozen = v.stun = Math.max(v.stun, h.freeze * b); if (h.stun) { v.stun = Math.max(v.stun, h.stun * b); emit('stun', { x: v.x, y: v.y }); }
    if (h.vuln) { v.vulnT = Math.max(v.vulnT, 4); v.vuln = Math.max(v.vuln, h.vuln); }
    if (h.poison) { v.poison = Math.max(v.poison, 4); if (h.poison >= v.poisonDps) { v.poisonDps = h.poison; v.poisonBy = from; } }
    if (h.chill) v.slow = Math.max(v.slow, 2 * b); if (h.jolt && B.t >= v.joltT) { v.joltT = B.t + RULES.joltCd; v.stun = Math.max(v.stun, 0.8 * b); emit('stun', { x: v.x, y: v.y }); }
  }
  function nearest(u, list) { let best = null, bd = 1e9; for (const v of list) { const d = dist(u, v); if (d < bd) { bd = d; best = v; } } return best; }

  // ---- 아군 ---------------------------------------------------------------------------------------------------------
  /** 공격력에 곱하는 값: 발키리나 버퍼의 응원(큰 쪽만), 어벤저의 분노, 깃발 */
  const might = (u) => (B.jobs.has('valkyrie') ? 1.5 : B.jobs.has('buffer') ? 1.3 : 1) * (1 + u.fury) * (1 + u.aura);
  /** 깃발과 북: 가까운 다른 아군에게 준다. 겹치면 가장 큰 것만 */
  function auras(l) { for (const u of l) u.aura = u.drum = 0; for (const s of l) if ((s.m.aura || s.m.drum) && !s.st.clone) for (const u of l) if (u !== s && dist(u, s) <= NEAR) { u.aura = Math.max(u.aura, s.m.aura); u.drum = Math.max(u.drum, s.m.drum); } }
  /** 번개 구슬: 노린 적과 그 옆의 둘을 차례로 때린다 */
  function zap(u, v, dmg) { let at = u; const done = []; for (let f = v; f && done.length < 3; f = nearest(at, alive(1).filter((e) => !done.includes(e) && e.x < SEEN && dist(e, at) < 110))) { emit('chain', { x: at.x, y: at.y - 7, x2: f.x, y2: f.y - 7 }); done.push(f); at = f; hurt(f, dmg, u); } }
  function shoot(u, v, look, dmg, o = {}) {
    const [x, y] = o.at ?? [u.x + u.face * 6, u.y - 9];
    B.shots.push({ look, from: u, x, y, tx: v.x, ty: v.y - 6, target: v, dmg, sp: o.sp ?? (look === 'arrow' ? 330 : 190), hex: u.proc ? { ...o.hex, ...u.proc } : o.hex, pierce: o.pierce ?? 0, hit: [], splash: o.splash ?? 0, burn: !!o.burn, crit: !!o.crit, ang: 0, x0: x, y0: y, delay: o.delay ?? 0, life: 3 });
  }
  /** 공격이 나가는 순간 */
  function strike(u) {
    const v = u.target, st = u.st, m = u.m; u.hits++; const special = st.g >= 2 && u.hits % 4 === 0, third = u.hits % 3 === 0;
    if (u.kind === 'healer' && st.g < 5 && (!v || !third) && bless(u, special)) return; if (!v || v.dead) return;
    const crit = u.sure || (st.crit && rng() < st.crit), dmg = st.atk * (crit ? 2 : 1) * might(u), times = m.echo && rng() < m.echo ? 2 : 1; u.sure = false; if (times === 2) emit('echo', { x: u.x, y: u.y });
    const jolt = !!m.jolt && rng() < m.jolt, chill = !!m.chill && rng() < m.chill; u.proc = jolt || chill ? { jolt, chill } : null;
    for (let k = 0; k < times; k++) switch (st.job ?? u.role) {
      case 'sniper': shoot(u, v, 'bolt', dmg, { delay: k * 0.2, sp: 760, crit }); break;
      case 'cannon': shoot(u, v, 'shell', dmg, { splash: st.splash, delay: k * 0.2, sp: 230, crit }); break;
      case 'ninja': shoot(u, v, 'shuriken', dmg, { pierce: 1, delay: k * 0.1, sp: 380, crit }); break;
      case 'volcano': shoot(u, v, 'meteor', dmg, { at: [v.x - 70, v.y - 250], sp: 420, splash: st.splash, burn: true, delay: k * 0.2, crit }); break;
      case 'blizzard': shoot(u, v, 'ice', dmg, { splash: st.splash, delay: k * 0.15, crit, hex: { slow: 1.6, freeze: third ? 1.1 : 0 } }); break;
      case 'warlock': shoot(u, v, 'dark', dmg, { splash: st.splash, delay: k * 0.15, crit, hex: { vuln: st.hexed } }); break;
      case 'healer': case 'priest': case 'buffer': shoot(u, v, 'light', dmg, { delay: k * 0.15, crit }); break;
      case 'master': shoot(u, v, ['spear', 'dagger', 'shuriken'][(u.hits + k) % 3], dmg, { pierce: 1, delay: k * 0.04, sp: 520, crit }); break;
      case 'valkyrie': shoot(u, v, 'spear', dmg, { pierce: 3, delay: k * 0.15, sp: 420, crit }); break;
      case 'plague': shoot(u, v, 'hex', dmg, { splash: st.splash, delay: k * 0.15, sp: 260, crit, hex: { vuln: st.hexed, poison: dmg * 0.4 } }); break;
      case 'frost': shoot(u, v, 'ice', dmg, { splash: st.splash, delay: k * 0.15, sp: 260, crit, hex: { slow: 2.2, freeze: third ? 1.3 : 0 } }); break;
      case 'meteor': {
        const drop = (t, d, o) => shoot(u, t, 'meteor', d, { at: [t.x - 70, t.y - 250], sp: 460, splash: st.splash, burn: true, crit, ...o }); drop(v, dmg, { delay: k * 0.2 });
        if (u.hits % 4 === 0) { const l = alive(1).filter((f) => f.x < SEEN); for (let i = 0; i < 5; i++) drop(l[Math.floor(rng() * l.length)], dmg * 0.6, { delay: 0.12 + i * 0.12 }); } break;
      }
      case 'mage': shoot(u, v, st.g >= 2 ? 'fire' : 'orb', dmg, { splash: st.splash * (st.g >= 2 ? 1.6 : 1), burn: st.g >= 2, delay: k * 0.15, crit }); break;
      case 'archer': case 'rapid': for (let i = 0; i < (special ? 3 : 1); i++) shoot(u, v, 'arrow', dmg * (i ? 0.7 : 1), { crit, delay: i * 0.09 + k * 0.12 }); break;
      case 'assassin': case 'thief': case 'shadow': shoot(u, v, 'dagger', dmg, { crit, delay: k * 0.1, sp: 400 }); break;
      default: shoot(u, v, 'spear', dmg, { crit, pierce: special ? 3 : 1, delay: k * 0.15, sp: 360, hex: { slow: 0.8, stun: special ? 0.8 : 0 } });                     // 창병과 그 전직
    }
    if (m.bolt && rng() < m.bolt) zap(u, v, st.atk * 0.8 * might(u));                          // 바로 때리므로 맨 나중에: 먼저 하면 노린 적이 사라질 수 있다
  }
  /** 성직자: 가까운 아군의 공격 속도를 올려 준다. 이미 모두 축복받았으면 false */
  function bless(u, all) {
    const l = alive(0).filter((a) => a !== u && a.kind !== 'healer' && a.blessT < 1 && dist(a, u) <= NEAR + 30).sort((a, b) => a.blessT - b.blessT || b.st.atk * b.st.as - a.st.atk * a.st.as), v = u.st.bless * (1 + 0.2 * u.st.g); if (!l.length) return false;
    for (const a of all ? l : l.slice(0, u.st.job === 'priest' ? 3 : 1)) { a.bless = Math.max(a.blessT > 0 ? a.bless : 0, v); a.blessT = 5; emit('bless', { x: a.x, y: a.y }); } return true;
  }
  /** 저절로 쓰는 직업 기술: 파수꾼의 내리찍기, 시프의 분신, 버퍼의 응원, 6성의 큰 기술 */
  const CASTS = new Set(['shielder', 'shadow', 'buffer', 'master', 'valkyrie', 'plague', 'frost']);
  function skill(u, dt, foes) {
    const j = u.st.job; if (u.st.clone || !CASTS.has(j) || (u.skillCd -= dt) > 0) return;
    if (j === 'valkyrie') { u.skillCd = 4; emit('cheer', { x: u.x, y: u.y, r: 170 }); for (const a of alive(0)) { a.bless = Math.max(a.blessT > 0 ? a.bless : 0, u.st.bless); a.blessT = 5; } return; }
    if (j === 'plague' || j === 'frost') {
      if (!foes.length) return; const ice = j === 'frost'; u.skillCd = ice ? 9 : 7; emit('storm', { x: RING.x, y: RING.y, look: ice ? 'ice' : 'hex' });
      for (const f of foes) { afflict(f, ice ? { freeze: 1.8 } : { slow: 2.5, vuln: u.st.hexed, poison: u.st.atk * 0.4 * might(u) }, u); emit('curse', { x: f.x, y: f.y, r: 16, id: ice ? 'freeze' : 'poison' }); } return;
    }
    if (j === 'buffer') { u.skillCd = 4; emit('cheer', { x: u.x, y: u.y }); return; }
    if (j === 'shielder') { const l = foes.filter((f) => dist(f, u) <= NEAR); if (!l.length) return; u.skillCd = 6; emit('guard', { x: u.x, y: u.y }); for (const f of l) { hurt(f, u.st.atk * 1.5 * might(u), u); afflict(f, { stun: 1.2 }); } return; }
    if (!foes.length) return; const all = j === 'master'; u.skillCd = all ? 7 : 9; emit('vanish', { x: u.x, y: u.y });
    for (const [a, b] of all ? [[-19, 3], [19, 3], [0, -13]] : [[-15, -5], [15, 5]]) { const c = add(0, u.kind, { ...u.st, atk: u.st.atk * (all ? 0.35 : 0.5), clone: true }, u.x + a, u.y + b); c.ttl = 6; c.cd = 0.2; c.owner = u.src; }
  }
  /** 제자리에서 사거리 안의 적을 쏜다. 저격수는 가장 튼튼한 적을, 나머지는 가까운 적을 노린다 */
  function ally(u, dt, foes) {
    if (u.ttl > 0 && (u.ttl -= dt) <= 0) { u.dead = true; u.deadT = 9; emit('vanish', { x: u.x, y: u.y }); return; }
    skill(u, dt, foes); if (u.swing >= 0) return;
    const can = (v) => v && !v.dead && v.x < SEEN && dist(u, v) <= u.st.range + (v.st.boss ? 12 : 0);
    if (!can(u.target) || rng() < 0.03) { const l = foes.filter(can); u.target = !l.length ? null : u.st.job === 'sniper' ? l.reduce((a, b) => (b.hp > a.hp ? b : a)) : nearest(u, l); }
    const v = u.target; if (!v && !(u.kind === 'healer' && foes.length)) return;
    if (v && Math.abs(v.x - u.x) > 2) u.face = v.x > u.x ? 1 : -1; if (u.cd <= 0) { u.cd = 1; u.swing = 0; u.hit = false; }
  }

  function think(u, dt, foes, friends) {
    u.moving = false; if (u.flash > 0) u.flash -= dt;
    if (u.burn > 0) { u.burn -= dt; credit(u.burnBy, Math.min(u.hp, u.burnDps * dt)); u.hp -= u.burnDps * dt; } if (u.poison > 0) { u.poison -= dt; credit(u.poisonBy, Math.min(u.hp, u.poisonDps * dt)); u.hp -= u.poisonDps * dt; } if (u.side && u.hp <= 0) return die(u, null);
    if (u.vulnT > 0 && (u.vulnT -= dt) <= 0) u.vuln = 0; if (u.blessT > 0 && (u.blessT -= dt) <= 0) u.bless = 0; if (u.frozen > 0) u.frozen -= dt;
    if (u.stun > 0) { u.stun -= dt; u.swing = -1; return; }
    const slow = u.slow > 0 ? 0.4 : 1; if (u.slow > 0) u.slow -= dt;
    const rate = u.side ? 1 : u.st.as * (1 + u.bless + u.drum); u.cd -= dt * rate;
    if (u.side) foe(u, dt, friends, slow); else ally(u, dt, foes);
    if (u.swing >= 0) {                                                        // 휘두르는 중: 0..1, 0.45에서 나간다
      u.swing += dt * Math.max(2.6, rate * 1.6); if (!u.hit && u.swing >= 0.45) { u.hit = true; strike(u); } if (u.swing >= 1) u.swing = -1;
    }
  }

  function flyShots(dt) {
    for (const s of B.shots) {
      if (s.delay > 0) { s.delay -= dt; continue; }
      s.life -= dt; if (s.target && !s.target.dead) { s.tx = s.target.x; s.ty = s.target.y - 6; }
      const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy), k = s.sp * dt; if (d > 1) s.ang = Math.atan2(dy, dx);
      if (d > k) { s.x += (dx / d) * k; s.y += (dy / d) * k; continue; }
      s.x = s.tx; s.y = s.ty; const foes = alive(1);
      if (s.splash) {
        blast(s.x, s.y + 6, s.splash, s.dmg, s.from, s.look, { burn: s.burn, hex: s.hex, crit: s.crit }); s.life = 0;
      } else {
        if (!s.target.dead) { hurt(s.target, s.dmg, s.from, { crit: s.crit }); if (s.hex) afflict(s.target, s.hex, s.from); emit('hit', { x: s.x, y: s.y, look: s.look }); }
        s.hit.push(s.target); const nx = s.pierce > 0 ? nearest(s.target, foes.filter((f) => !f.dead && !s.hit.includes(f) && dist(f, s.target) < 110)) : null;
        if (nx) { s.pierce--; s.target = nx; s.dmg *= 0.85; } else s.life = 0;
      }
    }
    B.shots = B.shots.filter((s) => s.life > 0);
  }

  // ---- 웨이브의 끝 ----------------------------------------------------------------------------------------------------
  /** 가득 차서 졌거나 보스를 잡았으면 길 위의 적이 모두 사라지고, 아니면 남은 적은 계속 돈다 */
  function finish(win) {
    B.over = { win, t: 0 }; if (win && !B.boss) return; B.zones = []; B.shots = [];
    for (const u of alive(1)) { emit('blast', { x: u.x, y: u.y, r: 30, look: 'slam' }); u.dead = true; u.deadT = 0; if (win) B.kills++; }
  }
  function judge(e) {
    if (e.length >= RULES.crowd || (B.boss && !B.boss.dead && B.t > RULES.bossTime)) finish(false);
    else if (!B.waves.length && (B.boss ? B.boss.dead : !e.length || B.t >= B.last + RULES.linger)) finish(true);
  }

  B.update = (dt) => {
    B.events.length = 0; B.sync(); B.span += dt; if (B.over) B.over.t += dt; else B.t += dt;
    while (!B.over && B.waves.length && (B.t >= B.waves[0][0] || (B.t > 1 && !alive(1).length))) spawn(B.waves.shift()[1]);
    const a = alive(0), e = alive(1); B.jobs = new Set(a.map((u) => u.st.job)); auras(a); if (!B.over) judge(e);
    const seen = e.filter((u) => u.x < SEEN); for (const u of a) think(u, dt, seen.filter((x) => !x.dead), a); for (const u of e) if (!u.dead) think(u, dt, a, e);
    for (const z of B.zones) if ((z.t -= dt) <= 0) { emit('blast', { x: z.x, y: z.y, r: z.r, look: 'meteor' }); daze(z.x, z.y, z.r, 2); } B.zones = B.zones.filter((z) => z.t > 0);
    flyShots(dt);
    for (const u of B.units) { if (u.dead) u.deadT += dt; const m = Math.hypot(u.x - u.lx, u.y - u.ly); if (u.moving && m < 20) u.walk = (u.walk + m / (u.st.boss ? 34 : 20)) % 1; u.lx = u.x; u.ly = u.y; }
    B.units = B.units.filter((u) => u.deadT < 0.9);
  };
  B.alive = alive;
  if (enc) B.next(seed, enc); else { B.over = { win: true, t: 0, idle: true }; B.sync(); }
  return B;
}
