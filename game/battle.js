// 자동 전투. 적은 오른쪽에 진을 치고 있다가 달려들고, 아군은 놓인 자리에서 싸운다. 적이 함정을 밟으면 터진다.
// 같은 배치·적·시드면 항상 같은 결과. 화면은 units, shots, traps를 읽고 events를 받아 그린다.
import { ENEMIES, RULES, TRAPS, HANDS, SETS } from './data.js';
import { rngFrom, statsOf, encounter, count, spiritsOf, handsOf, FIELD } from './rules.js';

const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.3);
export function createBattle(run, seed, S = encounter(run)) {
  const rng = rngFrom(seed), B = { t: 0, units: [], shots: [], zones: [], events: [], over: null, boss: null, kills: 0, gold: 0, total: S.foes.length, jobs: new Set(), dmg: new Map(), spirits: spiritsOf(run), pulse: 0.5,        // dmg = 유닛과 함정(run의 것)마다 준 피해
    traps: run.traps.map((t) => ({ kind: 'trap', src: t, st: {}, side: 0, x: t.x, y: t.y, r: TRAPS[t.id].r, v: TRAPS[t.id].v, uses: count(run, 'trapper') ? Infinity : RULES.trap.uses, cd: 0, hot: 0 })) };
  let id = 0; const { light, dark } = B.spirits, ward = 0.2 * count(run, 'shield') + (handsOf(run).some(([h]) => h === 'straight') ? HANDS.straight.ward : 0);
  const emit = (type, o) => { if (B.events.length < 400) B.events.push({ type, ...o }); }, alive = (side) => B.units.filter((u) => u.side === side && !u.dead);

  function add(side, kind, st, x, y) {
    const u = { id: id++, side, kind, role: st.base ?? kind, st, x, y, hp: st.hp, max: st.hp, ward: 0, cd: 0.2 + rng() * 0.5, swing: -1, hit: false, target: null, face: side ? -1 : 1,
      stun: 0, frozen: 0, slow: 0, burn: 0, burnDps: 0, burnBy: null, poison: 0, poisonDps: 0, poisonBy: null, weakT: 0, weak: 0, vulnT: 0, vuln: 0, hits: 0, moving: false, dead: false, deadT: 0, flash: 0, flashAt: -1, leap: 0, slamCd: st.slam ?? 0, metCd: st.meteor ?? 0, sums: 0, walk: rng(), lx: x, ly: y, look: st.job ?? kind, skillCd: 1.5, hide: 0, hid: false, ttl: 0 };
    B.units.push(u); return u;
  }
  run.units.forEach((it, i) => {
    const st = statsOf(run, it), u = add(0, it.id, st, it.x, it.y); u.src = it; u.ward = st.hp * ward;
    if (it.id === 'assassin' && st.range < 60) { u.leap = 1; u.cd = 0.5 + i * 0.05; }
  });
  function foe(kind, x, y) { const E = ENEMIES[kind], u = add(1, kind, { ...E, hp: E.hp * S.mul, atk: E.atk * S.mul }, x, y); if (E.boss) B.boss = u; }
  for (const f of S.foes) foe(f.kind, f.x, f.y);

  // ---- 피해와 치유 ----------------------------------------------------------------------------------------------------
  /** 딜미터기에 적는다. 분신이 준 피해는 주인의 것 */
  const credit = (from, v) => { const s = from?.src ?? from?.owner; if (s && v > 0) B.dmg.set(s, (B.dmg.get(s) ?? 0) + v); };
  /** 버퍼와 발키리의 응원 (큰 쪽만), 그리고 빛의 정령. 분신도 받는다 */
  const might = (u) => (u.side ? 1 : (B.jobs.has('valkyrie') ? 1.5 : B.jobs.has('buffer') ? 1.3 : 1) * (1 + light));
  function heal(u, v) { if (!u.side && B.jobs.has('priest')) v *= 1.3; if (!u.dead && u.hp < u.max) u.hp = Math.min(u.max, u.hp + v); }
  function hurt(u, dmg, from, o = {}) {
    if (u.dead || dmg <= 0) return; const d = dmg * (1 - u.st.armor) * (u.vulnT > 0 ? 1 + u.vuln : 1) * (u.side ? 1 + dark : 1 - dark), w = Math.min(u.ward, d);
    if (u.side) credit(from, Math.min(d, u.hp)); u.ward -= w; u.hp -= d - w; if (B.t - u.flashAt > 0.3) { u.flash = 0.07; u.flashAt = B.t; } emit('hurt', { x: u.x, y: u.y, v: Math.round(d), side: u.side, crit: !!o.crit, big: !!u.st.boss });
    if (u.st.reflect && from && !from.dead && !o.reflected) { hurt(from, (d * u.st.reflect + u.st.atk * 0.6) * might(u), u, { reflected: true }); emit('slash', { x: from.x, y: from.y }); }
    if (u.hp <= 0) return die(u, from); if (u.st.job === 'shadow' && !u.st.clone && !u.hid && u.hp < u.max * 0.5) { u.hid = true; u.hide = 4; u.cd = 0.4; u.swing = -1; split(u, [[-8, 10], [8, -10]], 0.5, 12); }
  }
  /** 분신을 부른다 */
  function split(u, at, k, ttl) {
    emit('vanish', { x: u.x, y: u.y });
    for (const [a, b] of at) { const c = add(0, u.kind, { ...u.st, hp: u.st.hp * 0.35, atk: u.st.atk * k, clone: true }, Math.max(FIELD.x0, u.x + a), Math.max(FIELD.y0, Math.min(FIELD.y1, u.y + b))); c.ttl = ttl; c.cd = 0.2; c.owner = u.src; }
  }
  function die(u, from) {
    if (u.dead) return;
    if (u.st.phoenix && !u.st.clone) {                                          // 불사조: 폭발하고, 4칸이면 한 번 되살아난다
      const again = u.st.phoenix > 1 && !u.reborn, { r, dmg } = SETS.phoenix; u.dead = !again; if (again) Object.assign(u, { reborn: true, hp: u.max * 0.5, hide: 0.6, stun: 0, slow: 0, swing: -1, target: null }); blast(u.x, u.y, r, u.st.atk * dmg * might(u), 1, u, 'fire', { burn: true }); if (again) return void emit('rebirth', { x: u.x, y: u.y });
    }
    u.dead = true; u.deadT = 0; u.hp = 0; emit('die', { x: u.x, y: u.y, side: u.side, kind: u.kind }); if (!u.side) return;
    B.kills++; if (from?.kind === 'assassin' && from.st.g >= 2) from.sure = true;
    if (['thief', 'plague'].includes(from?.st.job)) { const n = u.st.boss ? 10 : u.st.elite ? 5 : 1; B.gold += n; emit('coin', { x: u.x, y: u.y, v: n }); }
  }
  function blast(x, y, r, dmg, side, from, look, o = {}) {
    emit('blast', { x, y, r, look });
    for (const v of alive(side)) if (Math.hypot(v.x - x, (v.y - y) * 1.3) <= r + (v.st.boss ? 14 : 5)) { hurt(v, dmg, from, o); if (o.burn) burn(v, dmg * 0.18, from); if (o.hex) afflict(v, o.hex, from); if (o.push) v.x = Math.max(FIELD.x0, v.x + o.push); }
  }
  function burn(v, dps, from) { v.burn = 3; if (dps >= v.burnDps) { v.burnDps = dps; v.burnBy = from; } }
  /** 저주: 둔화, 빙결, 약화(공격력이 줄고 피해를 더 받는다), 취약, 중독 */
  function afflict(v, h, from) {
    if (v.dead) return; const b = v.st.boss ? 0.4 : 1;
    if (h.slow) v.slow = Math.max(v.slow, h.slow * b); if (h.freeze) v.frozen = v.stun = Math.max(v.stun, h.freeze * b);
    if (h.weak) { v.weakT = Math.max(v.weakT, 4); v.weak = Math.max(v.weak, h.weak); v.vulnT = Math.max(v.vulnT, 4); v.vuln = Math.max(v.vuln, h.weak); }
    if (h.vuln) { v.vulnT = Math.max(v.vulnT, h.vuln); v.vuln = Math.max(v.vuln, 0.4); } if (h.poison) { v.poison = 4; if (h.poison >= v.poisonDps) { v.poisonDps = h.poison; v.poisonBy = from; } }
  }

  // ---- 함정 ---------------------------------------------------------------------------------------------------------
  function trigger(z, dt, foes) {
    z.cd -= dt; z.hot -= dt; if (!z.uses || z.cd > 0 || !foes.some((f) => !f.dead && dist(f, z) <= RULES.trap.touch + (f.st.boss ? 8 : 0))) return;
    z.uses--; z.cd = RULES.trap.wait; z.hot = 0.35; const id = z.src.id; emit('trap', { x: z.x, y: z.y, r: z.r, id });
    for (const f of foes) if (!f.dead && dist(f, z) <= z.r + (f.st.boss ? 14 : 5)) { const d = f.max * z.v * (f.st.boss ? RULES.trap.boss : 1); if (id === 'spike') hurt(f, d, z); else if (id === 'fire') burn(f, d / 3, z); else afflict(f, id === 'ice' ? { freeze: z.v } : id === 'tar' ? { slow: z.v } : { vuln: z.v }, z); }
  }

  // ---- 공격 ---------------------------------------------------------------------------------------------------------
  function nearest(u, list) { let best = null, bd = 1e9; for (const v of list) { const d = dist(u, v); if (d < bd) { bd = d; best = v; } } return best; }
  /** 누구를 노리나: 적은 도발하는 파수꾼과 용기사를 먼저, 저격수는 가장 튼튼한 적을, 나머지는 가까운 적을 */
  function aim(u, foes) {
    const taunts = (j) => j === 'shielder' || j === 'dragon'; if (u.side && [...B.jobs].some(taunts)) { const t = nearest(u, foes.filter((f) => taunts(f.st.job) && dist(f, u) < 150)); if (t) return t; }
    return u.st.job === 'sniper' ? foes.reduce((a, b) => (b.hp > a.hp ? b : a), foes[0]) : nearest(u, foes);
  }
  function shoot(u, v, look, dmg, o = {}) {
    const [x, y] = o.at ?? u.st.giant ? [u.x + u.face * 18, u.y - 32] : [u.x + u.face * 9, u.y - 15];
    B.shots.push({ look, side: u.side, from: u, x, y, tx: v.x, ty: v.y - 10, target: v, dmg, sp: o.sp ?? (look === 'arrow' ? 330 : 190), hex: o.hex, pierce: o.pierce ?? 0, hit: [], splash: o.splash ?? 0, burn: !!o.burn, crit: !!o.crit, ang: 0, x0: x, y0: y, delay: o.delay ?? 0, life: 3 });
  }
  /** 장기전이면 적이 점점 강해진다: 전투가 끝나지 않는 일을 막는다 */
  const rage = (u) => (u.side && B.t > RULES.enrageAt ? 1 + (B.t - RULES.enrageAt) * 0.06 : 1);
  /** 공격이 닿는 순간 */
  function strike(u) {
    const v = u.target; if (!v || v.dead) return; u.hits++;
    const st = u.st, special = !u.side && st.g >= 2 && u.hits % 4 === 0, third = u.hits % 3 === 0, crit = u.sure || (st.crit && rng() < st.crit), dmg = st.atk * (crit ? 2 : 1) * rage(u) * might(u) * (u.weakT > 0 ? 1 - u.weak : 1); u.sure = false;
    switch (st.job ?? u.role) {
      case 'sniper': shoot(u, v, 'bolt', dmg, { sp: 760, crit }); break;
      case 'divine': shoot(u, v, 'ray', dmg, { pierce: 2, sp: 620, crit }); if (u.hits % 4 === 0) { emit('cheer', { x: u.x, y: u.y }); alive(1).forEach((f, i) => shoot(u, f, 'ray', dmg * 0.6, { at: [f.x - 60, f.y - 240], sp: 620, delay: 0.1 + (i % 8) * 0.05 })); } break;
      case 'cannon': shoot(u, v, 'shell', dmg, { splash: st.splash, sp: 230 }); break;
      case 'ninja': shoot(u, v, 'shuriken', dmg, { pierce: 1, sp: 380, crit }); break;
      case 'volcano': shoot(u, v, 'meteor', dmg, { at: [v.x - 70, v.y - 250], sp: 420, splash: st.splash, burn: true }); break;
      case 'blizzard': case 'frost': shoot(u, v, 'ice', dmg, { splash: st.splash, hex: { slow: 1.6, freeze: third ? 1.1 : 0 } }); break;
      case 'warlock': shoot(u, v, 'dark', dmg, { splash: st.splash, hex: { weak: st.hexed } }); break;
      case 'plague': shoot(u, v, 'hex', dmg, { splash: st.splash, sp: 260, hex: { weak: st.hexed, poison: dmg * 0.4 } }); break;
      case 'master': shoot(u, v, ['spear', 'dagger', 'shuriken'][u.hits % 3], dmg, { pierce: 1, sp: 520, crit }); break;
      case 'valkyrie': shoot(u, v, 'spear', dmg, { pierce: 3, sp: 420 }); break;
      case 'meteor': {
        const drop = (t, d, delay) => shoot(u, t, 'meteor', d, { at: [t.x - 70, t.y - 250], sp: 460, splash: st.splash, burn: true, delay }); drop(v, dmg, 0);
        if (u.hits % 4 === 0) { const l = alive(1); for (let i = 0; i < 5; i++) drop(l[Math.floor(rng() * l.length)] ?? v, dmg * 0.6, 0.12 + i * 0.12); } break;
      }
      case 'healer': case 'priest': case 'buffer': if (third || !mend(u, dmg * st.mend, special)) shoot(u, v, 'light', dmg); break;
      case 'archer': case 'rapid': for (let i = 0; i < (special ? 3 : 1); i++) shoot(u, v, 'arrow', dmg * (i ? 0.7 : 1), { crit, delay: i * 0.09 }); break;
      case 'mage': shoot(u, v, st.g >= 2 ? 'fire' : 'orb', dmg, { splash: st.splash * (st.g >= 2 ? 1.6 : 1), burn: st.g >= 2 }); break;
      case 'bones': shoot(u, v, 'arrow', dmg); break;
      case 'shaman': shoot(u, v, 'hex', dmg); break;
      default: hurt(v, dmg, u, { crit }); emit('slash', { x: v.x, y: v.y }); if (u.kind === 'shield' && special) { v.stun = Math.max(v.stun, v.st.boss ? 0.4 : 1.2); emit('stun', { x: v.x, y: v.y }); }
    }
    if (u.role === 'shaman') { const w = alive(1).filter((a) => a.hp < a.max * 0.95 && dist(a, u) < 140).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (w) { heal(w, w.max * st.heal * (w.st.boss ? 0.2 : 1)); emit('heal', { x: w.x, y: w.y }); } }
  }
  /** 다친 아군을 치유한다. 다친 아군이 없으면 false */
  function mend(u, v, all) {
    const l = alive(0).filter((a) => a.hp < a.max * 0.92 && dist(a, u) < 330).sort((a, b) => a.hp / a.max - b.hp / b.max); if (!l.length) return false;
    for (const a of all ? l : l.slice(0, u.st.job === 'priest' ? 3 : 1)) { heal(a, v); emit('heal', { x: a.x, y: a.y }); } return true;
  }
  /** 저절로 쓰는 직업 기술 */
  function skill(u, dt, foes, friends) {
    const j = u.st.job; if (u.st.clone || !['shielder', 'buffer', 'valkyrie', 'master', 'plague', 'frost', 'dragon'].includes(j) || (u.skillCd -= dt) > 0) return; const near = foes;
    if (j === 'shielder') { u.skillCd = 6; for (const a of friends) if (!a.dead) a.ward = Math.max(a.ward, u.max * u.st.guard); emit('guard', { x: u.x, y: u.y }); }
    else if (j === 'buffer') { u.skillCd = 4; emit('cheer', { x: u.x, y: u.y }); }
    else if (j === 'valkyrie') { u.skillCd = 4; emit('cheer', { x: u.x, y: u.y, r: 170 }); for (const a of friends) heal(a, u.st.atk * u.st.mend); }
    else if (!near.length) return;
    else if (j === 'dragon') { const v = nearest(u, near); if (dist(u, v) > 120) return; u.skillCd = 6; const d = Math.sign(v.x - u.x) || 1; for (const k of [36, 78, 120]) emit('blast', { x: u.x + d * k, y: u.y, r: 34, look: 'fire' }); for (const f of near) if ((f.x - u.x) * d > -12 && (f.x - u.x) * d < 150 && Math.abs(f.y - u.y) < 46) { hurt(f, u.st.atk * 1.4 * might(u), u); burn(f, u.st.atk * 0.4 * might(u), u); } }
    else if (j === 'master') { u.skillCd = 7; split(u, [[-14, 3], [14, 3], [0, -12]], 0.35, 6); }
    else { const ice = j === 'frost'; u.skillCd = ice ? 9 : 7; emit('storm', { x: 420, y: 254, look: ice ? 'ice' : 'hex' }); for (const f of near) { afflict(f, ice ? { freeze: 1.5 } : { weak: u.st.hexed, poison: u.st.atk * 0.4 * might(u) }, u); emit('curse', { x: f.x, y: f.y, r: 16, id: ice ? 'ice' : 'poison' }); } }
  }

  function think(u, dt, foes, friends) {
    const st = u.st; u.moving = false; if (u.flash > 0) u.flash -= dt; if (u.hide > 0) u.hide -= dt;
    if (u.ttl > 0 && (u.ttl -= dt) <= 0) return die(u, null); skill(u, dt, foes, friends);
    if (u.burn > 0) { u.burn -= dt; credit(u.burnBy, Math.min(u.hp, u.burnDps * dt)); u.hp -= u.burnDps * dt; } else u.burnDps = 0; if (u.poison > 0) { u.poison -= dt; credit(u.poisonBy, Math.min(u.hp, u.poisonDps * dt)); u.hp -= u.poisonDps * dt; } if (u.hp <= 0) return die(u, u.burn > 0 ? u.burnBy : u.poisonBy);
    if (u.weakT > 0 && (u.weakT -= dt) <= 0) u.weak = 0; if (u.vulnT > 0 && (u.vulnT -= dt) <= 0) u.vuln = 0; if (u.frozen > 0) u.frozen -= dt;
    if (u.stun > 0) { u.stun -= dt; u.swing = -1; return; }
    const slow = u.slow > 0 ? 0.4 : 1, rate = st.as * slow * (u.side ? 1 : 1 + light); if (u.slow > 0) u.slow -= dt;
    if (!u.target || u.target.dead || u.target.hide > 0 || (u.swing < 0 && rng() < 0.03 && (u.kind !== 'assassin' || st.range > 60))) u.target = aim(u, foes);
    if (!u.target) { u.swing = -1; return; }
    if (u.leap) {                                                               // 도적: 한 번만, 가장 뒤의 적 등 뒤로 순간이동한다. 남은 함정이 있으면 적이 코앞에 올 때까지 기다린다
      if ((u.cd -= dt) > 0 || (B.t < RULES.trap.lure && B.traps.some((z) => z.uses) && !foes.some((f) => dist(f, u) < RULES.trap.near))) return;
      const back = (f) => f.x - (f.st.boss ? 200 : 0), v = foes.reduce((a, b) => (back(b) > back(a) ? b : a)); emit('leap', { x: u.x, y: u.y, x2: v.x + 15, y2: v.y }); u.x = Math.min(FIELD.x1 + 8, v.x + 15); u.y = v.y; u.target = v; u.leap = 0; u.cd = 0.05; u.swing = -1; return;
    }
    // 보스 기술
    if (st.slam && (u.slamCd -= dt * slow) <= 0 && dist(u, u.target) < 70) { u.slamCd = st.slam; u.swing = 0; u.hit = true; blast(u.x - 20, u.y, 58, st.atk * 0.9 * rage(u), 0, u, 'slam', { push: -26 }); }
    if (st.meteor && (u.metCd -= dt * slow) <= 0) { u.metCd = st.meteor; const v = foes[Math.floor(rng() * foes.length)]; B.zones.push({ x: v.x, y: v.y, r: 40, t: 1.1, dmg: st.atk * 1.1 }); emit('warn', { x: v.x, y: v.y, r: 40 }); }
    if (st.summon && u.sums < st.summon.length && u.hp / u.max < st.summon[u.sums]) { u.sums++; for (const n of Object.values(st.calls)) B.total += n; emit('summon', { x: u.x, y: u.y }); let i = 0; for (const [k, n] of Object.entries(st.calls)) for (let j = 0; j < n; j++, i++) foe(k, Math.min(FIELD.x1, u.x + 34), FIELD.y0 + 10 + i * 20); }
    // 근접 아군은 노리던 적이 멀어도 손 닿는 곳에 적이 있으면 멈춰서 그 적과 싸운다
    if (!u.side && st.range < 60 && u.swing < 0 && dist(u, u.target) > st.range) { const c = nearest(u, foes); if (c && dist(u, c) <= st.range + (c.st.boss ? 12 : 0)) u.target = c; }
    const v = u.target, d = dist(u, v), reach = st.range + (v.st.boss ? 12 : 0); if (Math.abs(v.x - u.x) > 2) u.face = v.x > u.x ? 1 : -1; u.cd -= dt * rate;
    if (u.swing >= 0) { u.swing += dt * Math.max(2.6, rate * 1.6); if (!u.hit && u.swing >= 0.45) { u.hit = true; strike(u); } if (u.swing >= 1) u.swing = -1; return; }          // 휘두르는 중: 0..1, 0.45에서 명중
    if (d <= reach) { if (u.cd <= 0) { u.cd = 1; u.swing = 0; u.hit = false; } return; }
    const k = (st.speed * slow * dt) / Math.max(1, Math.hypot(v.x - u.x, v.y - u.y)); u.x += (v.x - u.x) * k; u.y += (v.y - u.y) * k * (st.range > 60 ? 0.1 : 1); u.moving = true;          // 원거리는 자기 줄을 지킨다
  }
  /** 겹친 유닛을 밀어낸다 */
  function separate(list) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dy = (b.y - a.y) * 1.6, boss = a.st.boss || b.st.boss, elite = a.st.elite || b.st.elite || a.st.giant || b.st.giant, r = boss ? 26 : a.side !== b.side ? (elite ? 14 : 10) : elite ? 22 : 18, d2 = dx * dx + dy * dy; if (d2 >= r * r) continue;
      const d = Math.sqrt(d2) || 0.01, p = (r - d) * 0.16, ux = d2 ? dx / d : 0, uy = d2 ? dy / d : (a.id & 1 ? 1 : -1), one = a.side !== b.side && a.moving !== b.moving, wa = a.st.boss || (one && !a.moving) ? 0 : 1, wb = b.st.boss || (one && !b.moving) ? 0 : 1;   // 상대편끼리는 걷는 쪽만 비켜 간다
      a.x -= ux * p * wa; b.x += ux * p * wb; a.y -= uy * p * wa; b.y += uy * p * wb;
    }
    for (const u of list) { u.x = Math.max(FIELD.x0 - 10, Math.min(FIELD.x1 + 30, u.x)); u.y = Math.max(FIELD.y0, Math.min(FIELD.y1, u.y)); }
  }
  function flyShots(dt) {
    for (const s of B.shots) {
      if (s.delay > 0) { s.delay -= dt; continue; } s.life -= dt; if (!s.target.dead) { s.tx = s.target.x; s.ty = s.target.y - 10; }
      const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy), k = s.sp * dt; if (d > 1) s.ang = Math.atan2(dy, dx); if (d > k) { s.x += (dx / d) * k; s.y += (dy / d) * k; continue; }
      s.x = s.tx; s.y = s.ty; if (s.splash) { blast(s.x, s.y + 10, s.splash, s.dmg, s.side ? 0 : 1, s.from, s.look, { burn: s.burn, hex: s.hex }); s.life = 0; continue; }
      if (!s.target.dead) { hurt(s.target, s.dmg, s.from, { crit: s.crit }); emit('hit', { x: s.x, y: s.y, look: s.look }); } s.hit.push(s.target);
      const nx = s.pierce > 0 ? nearest(s.target, alive(s.side ? 0 : 1).filter((f) => !s.hit.includes(f) && dist(f, s.target) < 110)) : null; if (nx) { s.pierce--; s.target = nx; s.dmg *= 0.85; } else s.life = 0;
    }
    B.shots = B.shots.filter((s) => s.life > 0);
  }

  B.update = (dt) => {
    B.events.length = 0; if (B.over) B.over.t += dt; B.t += dt;
    const a = alive(0), e = alive(1); B.jobs = new Set(a.map((u) => u.st.job)); if (!B.over) { if (!a.length) B.over = { win: false, t: 0 }; else if (!e.length) B.over = { win: true, t: 0 }; }
    if (!B.over) {
      if (light && (B.pulse -= dt) <= 0) { B.pulse = 4; emit('spirit', { id: 'light', at: a.map((u) => [u.x, u.y]) }); if (dark) emit('spirit', { id: 'dark', at: e.map((u) => [u.x, u.y]) }); }
      for (const z of B.traps) trigger(z, dt, e); for (const u of a) if (!u.dead) think(u, dt, e.filter((x) => !x.dead), a);
      for (const u of e) if (!u.dead) { const f = alive(0).filter((x) => !(x.hide > 0)); if (f.length) think(u, dt, f, e); else u.moving = false; }
      for (const z of B.zones) if ((z.t -= dt) <= 0) blast(z.x, z.y, z.r, z.dmg, 0, null, 'meteor'); B.zones = B.zones.filter((z) => z.t > 0);
    } else for (const u of [...a, ...e]) { u.moving = false; u.swing = -1; }
    separate(B.units.filter((u) => !u.dead)); flyShots(dt);
    for (const u of B.units) { if (u.dead) u.deadT += dt; const m = Math.hypot(u.x - u.lx, u.y - u.ly); if (u.moving && m < 20) u.walk = (u.walk + m / (u.st.boss ? 34 : 20)) % 1; u.lx = u.x; u.ly = u.y; }
    B.units = B.units.filter((u) => u.deadT < 0.9);
  };
  B.alive = alive; return B;
}
