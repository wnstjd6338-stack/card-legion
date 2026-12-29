// 자동 전투. 주인공 한 명이 달려드는 적의 무리와 싸운다. 스킬은 재사용 시간이 차면 저절로 쓴다.
// 같은 도전·적·시드면 항상 같은 결과. 화면은 units, shots, waves를 읽고 events를 받아 그린다.
import { ENEMIES, RULES, SKILLS } from './data.js';
import { rngFrom, statsOf, skillNow, encounter, has, FIELD, HOME } from './rules.js';

const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.3), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function createBattle(run, seed, S = encounter(run)) {
  const rng = rngFrom(seed), B = { t: 0, units: [], shots: [], zones: [], waves: [], events: [], over: null, boss: null, hero: null, kills: 0, total: S.foes.length, dmg: new Map() };          // dmg = 무엇(공격, 스킬, 유물)이 준 피해인지
  let id = 0; const later = [], own = (r) => has(run, r);
  const emit = (type, o) => { if (B.events.length < 400) B.events.push({ type, ...o }); }, alive = (side) => B.units.filter((u) => u.side === side && !u.dead), after = (t, f) => later.push({ t, f });

  function add(side, kind, st, x, y) {
    const u = { id: id++, side, kind, look: kind, role: st.base ?? kind, st, x, y, hp: st.hp, max: st.hp, ward: 0, cd: 0.2 + rng() * 0.5, swing: -1, hit: false, target: null, face: side ? -1 : 1,
      stun: 0, frozen: 0, burn: 0, burnDps: 0, burnBy: null, hits: 0, moving: false, dead: false, deadT: 0, flash: 0, flashAt: -1, slamCd: st.slam ?? 0, metCd: st.meteor ?? 0, sums: 0, walk: rng(), lx: x, ly: y, kx: 0, air: 0, act: null, guard: 0, skills: [], src: null };
    B.units.push(u); return u;
  }
  /** 주인공과 분신 */
  function fighter(k, x, y) {
    const st = statsOf(run), u = add(0, run.job, { ...st, hp: st.hp * k, atk: st.atk * k, hero: true, clone: k < 1 }, x, y); u.ward = u.max * st.ward; u.cd = 0.3; u.gale = 3;
    u.skills = run.skills.map((s, i) => { const n = skillNow(run, s, st); return { id: s.id, lv: s.lv, v: n.v, cd: n.cd, t: 0.8 + i * 1.1 + (k < 1 ? 0.6 : 0) }; }); if (k < 1) { u.src = 'mirror'; u.st.size = 1.3; } return u;
  }
  const hero = (B.hero = fighter(1, HOME.x, HOME.y)); if (own('mirror')) fighter(0.5, HOME.x - 46, HOME.y + 22);
  function foe(kind, x, y) { const E = ENEMIES[kind], u = add(1, kind, { ...E, hp: E.hp * S.mul, atk: E.atk * S.mul }, x, y); if (E.boss) B.boss = u; }
  for (const f of S.foes) foe(f.kind, f.x, f.y);

  // ---- 피해와 치유 ----------------------------------------------------------------------------------------------------
  const credit = (src, v) => { if (src && v > 0) B.dmg.set(src, (B.dmg.get(src) ?? 0) + v); };
  function heal(u, v) { if (!u.dead) u.hp = Math.min(u.max, u.hp + v); }
  /** o.src = 미터기에 적을 이름, o.back = 되돌려준 피해라 다시 되돌아가지 않는다 */
  function hurt(u, dmg, from, o = {}) {
    if (u.dead || dmg <= 0 || u.act?.id === 'dash') return; const big = u.st.boss || u.st.elite, d = dmg * (1 - u.st.armor) * (u.side && big && from?.st.hero && own('slayer') ? 1.3 : 1), w = Math.min(u.ward, d), real = Math.min(d, u.hp);
    u.ward -= w; u.hp -= d - w; if (B.t - u.flashAt > 0.2) { u.flash = 0.07; u.flashAt = B.t; } emit('hurt', { x: u.x, y: u.y, v: Math.round(d), side: u.side, crit: !!o.crit, big: !!u.st.boss });
    if (u.side && from) { credit(from.src ?? o.src, real); if (from.st.hero) heal(from, real * from.st.steal); }
    if (!u.side && u.st.hero && from && !from.dead && !o.back) {
      if (u.st.thorn) hurt(from, d * u.st.thorn, u, { back: true, src: 'thorn' }); if (u.guard > 0) { hurt(from, d + u.st.atk * u.guardV, u, { back: true, src: 'guard' }); emit('spark', { x: from.x, y: from.y, c: 'gold' }); }
    }
    if (u.dead) return; if (u.side && !u.st.boss && u.hp > 0 && u.hp < u.max * 0.15 && from?.st.hero && own('scythe')) { credit('scythe', u.hp); u.hp = 0; emit('reap', { x: u.x, y: u.y }); }
    if (u.hp <= 0) die(u);
  }
  function die(u) {
    if (u.dead) return;
    if (u === hero && own('revive') && !u.reborn) { Object.assign(u, { reborn: true, hp: u.max * 0.5, stun: 0, frozen: 0, act: null, swing: -1 }); emit('rebirth', { x: u.x, y: u.y }); return ring(u, 120, 4, 'revive', { look: 'fire', push: 60 }); }
    u.dead = true; u.deadT = 0; u.hp = 0; emit('die', { x: u.x, y: u.y, side: u.side, kind: u.kind }); if (!u.side) return; B.kills++;
    if (own('powder')) blast(u.x, u.y, 44, hero.st.atk * 0.8, 1, hero, 'fire', { src: 'powder' });
    if (own('necro') && !u.st.boss && alive(0).filter((a) => a.st.undead).length < RULES.necro) after(0.5, () => {              // 네크로멘시
      if (alive(0).filter((a) => a.st.undead).length >= RULES.necro) return; const z = add(0, u.kind, { ...ENEMIES[u.kind], hp: u.st.hp * 0.3, atk: u.st.atk * 0.3, elite: false, undead: true, size: u.st.elite ? 0.8 : 1 }, u.x, u.y); z.src = 'necro'; z.face = 1; emit('raise', { x: u.x, y: u.y });
    });
  }
  function blast(x, y, r, dmg, side, from, look, o = {}) {
    emit('blast', { x, y, r, look }); for (const v of alive(side)) if (Math.hypot(v.x - x, (v.y - y) * 1.3) <= r + (v.st.boss ? 14 : 5)) { hurt(v, dmg, from, o); if (o.burn) burn(v, dmg * 0.18, o.src); if (o.push) shove(v, o.push); }
  }
  function burn(v, dps, src) { v.burn = 3; if (dps >= v.burnDps) { v.burnDps = dps; v.burnBy = src; } }
  function freeze(v, t) { t *= v.st.boss ? 0.4 : 1; v.frozen = Math.max(v.frozen, t); v.stun = Math.max(v.stun, t); }
  /** 옆으로 밀려난다. 덩치가 크면 덜 밀린다 */
  const shove = (v, k) => { v.kx = k * (v.st.boss ? 0 : v.st.elite ? 0.35 : 1); };

  // ---- 주인공의 공격 --------------------------------------------------------------------------------------------------
  const might = (u) => u.st.atk * (own('rage') ? 1 + 0.8 * (1 - u.hp / u.max) : 1) * (own('drum') && B.t < 8 ? 1.4 : 1);
  /** 한 대 때린다. k = 공격력에 곱하는 값 (스킬의 v에는 스킬 피해가 이미 들어 있다) */
  function land(u, v, k, src, o = {}) { const crit = rng() < u.st.crit; hurt(v, might(u) * k * (crit ? u.st.critd : 1), u, { crit, src }); if (o.push) shove(v, o.push * (Math.sign(v.x - u.x) || u.face)); }
  /** 앞쪽 len만큼, 위아래 w만큼 안의 적 */
  const ahead = (u, len, w) => alive(1).filter((v) => { const d = (v.x - u.x) * u.face, b = v.st.boss ? 16 : 6; return d > -14 - b && d < len + b && Math.abs(v.y - u.y) < w + b; }), around = (u, r) => alive(1).filter((v) => dist(u, v) < r + (v.st.boss ? 16 : 6));
  function ring(u, r, k, src, o = {}) { if (o.look) emit('blast', { x: u.x, y: u.y, r, look: o.look }); for (const v of around(u, r)) land(u, v, k, src, o); }
  function bolts(u, l, k, src) { let at = { x: u.x + u.face * 40, y: u.y - 24 }; for (const v of l) { emit('bolt', { x: at.x, y: at.y, x2: v.x, y2: v.y - 14 }); land(u, v, k, src); at = { x: v.x, y: v.y - 14 }; } }
  /** 기본 공격: 찌르기, 찌르기, 크게 휘두르기 */
  function poke(u, again) {
    const st = u.st, third = u.hits % 3 === 0, len = st.range * st.area, l = third ? around(u, len) : ahead(u, len, 17 * st.area); emit(third ? 'sweep' : 'thrust', { x: u.x, y: u.y, face: u.face, len, w: 17 * st.area, again, up: u.hits % 2 });
    for (const v of l) { land(u, v, third ? 1.3 : 1, 'atk', { push: third ? 90 : 26 }); if (v.dead) continue; if (own('ember')) burn(v, might(u) * 0.45, 'ember'); if (own('icicle') && rng() < 0.15) freeze(v, 1); }
  }
  function attack(u) {
    u.hits++; poke(u, false); if (own('twin')) after(0.13, () => { if (!u.dead) poke(u, true); });
    if (own('thunder') && u.hits % 4 === 0) for (const v of some(alive(1), 3)) { emit('bolt', { x: v.x + 20, y: v.y - 230, x2: v.x, y2: v.y - 8 }); land(u, v, 1.8, 'thunder'); }
  }
  const some = (l, n) => { l = [...l]; const out = []; while (l.length && out.length < n) out.push(l.splice(Math.floor(rng() * l.length), 1)[0]); return out; };

  // ---- 스킬 ---------------------------------------------------------------------------------------------------------
  /** 동작이 이어지는 스킬: dur = 걸리는 시간, at = 때리는 순간들 */
  const ACT = { whirl: { dur: 0.95, n: 5 }, flurry: { dur: 0.85, n: 12 }, quake: { dur: 0.62, n: 1, first: 0.4 }, dash: { dur: 0.26, n: 0 } };
  function cast(u, s, foes) {
    const v = s.v, area = u.st.area, near = nearest(u, foes), again = own('sand') && rng() < 0.3; if (Math.abs(near.x - u.x) > 2) u.face = near.x > u.x ? 1 : -1;
    s.t = again ? 0.25 : s.cd; u.swing = -1; if (again) emit('again', { x: u.x, y: u.y }); emit('cast', { x: u.x, y: u.y, id: s.id, clone: u.st.clone }); if (ACT[s.id]) u.act = { id: s.id, t: 0, n: 0, v, hit: new Set(), ...ACT[s.id] };
    switch (s.id) {
      case 'dash': { const far = Math.max(150, Math.min(260, Math.abs(near.x - u.x) + 90)) * area, x = clamp(u.x + u.face * far, FIELD.x0 + 10, FIELD.x1 - 10); u.act.x0 = u.x; u.act.x1 = Math.abs(x - u.x) < 80 ? clamp(u.x - u.face * far, FIELD.x0 + 10, FIELD.x1 - 10) : x; u.act.y1 = near.y; u.act.y0 = u.y; emit('dash', { x: u.act.x0, y: u.y, x2: u.act.x1, y2: near.y }); break; }
      case 'rain': for (let i = 0; i < 10; i++) { const t = foes[Math.floor(rng() * foes.length)]; B.shots.push({ look: 'rain', side: 0, from: u, src: s.id, x: t.x - 44, y: t.y - 270, tx: t.x, ty: t.y, target: t, k: v / 10, sp: 640, splash: 26 * area, ang: 1.4, x0: t.x - 44, y0: t.y - 270, delay: 0.12 + i * 0.085, life: 3 }); } break;
      case 'dragon': B.waves.push({ x: u.x, y: u.y, vx: 330 * u.face, w: 40 * area, k: v, from: u, src: s.id, hit: new Set(), t: 0 }); break;
      case 'bolt': { const l = [near]; while (l.length < 6) { const n = nearest(l.at(-1), foes.filter((f) => !l.includes(f) && dist(f, l.at(-1)) < 130 * area)); if (!n) break; l.push(n); } bolts(u, l, v, s.id); break; }
      case 'frost': emit('frost', { x: u.x, y: u.y, face: u.face, len: 210 * area }); for (const f of ahead(u, 210 * area, 40 * area)) { land(u, f, v, s.id); if (!f.dead) freeze(f, 1.4); } break;
      case 'guard': u.ward = Math.max(u.ward, u.max * 0.25); u.guard = 4; u.guardV = v; emit('guard', { x: u.x, y: u.y }); break;
    }
  }
  /** 이어지는 동작. 끝날 때까지 다른 일을 하지 않는다 */
  function perform(u, dt) {
    const a = u.act, area = u.st.area; a.t += dt; const q = Math.min(1, a.t / a.dur), due = a.n && (a.first ? (q >= a.first / a.dur ? 1 : 0) : Math.floor(q * a.total));
    if (a.id === 'dash') { u.x = a.x0 + (a.x1 - a.x0) * q; u.y = a.y0 + (a.y1 - a.y0) * q; for (const v of alive(1)) if (!a.hit.has(v) && dist(u, v) < 34 * area + (v.st.boss ? 16 : 0)) { a.hit.add(v); land(u, v, a.v, 'dash', { push: 50 }); emit('spark', { x: v.x, y: v.y, c: 'gold' }); } }
    while (a.did < due) {
      a.did++; if (a.id === 'whirl') { ring(u, 80 * area, a.v / 5, 'whirl', { push: -24 }); emit('whirl', { x: u.x, y: u.y, r: 80 * area }); }
      else if (a.id === 'flurry') { emit('stab', { x: u.x, y: u.y, face: u.face, len: 100 * area, dy: ((a.did * 5) % 9) * 3 - 14 }); for (const v of ahead(u, 100 * area, 24 * area)) land(u, v, a.v / 12, 'flurry', { push: a.did === 12 ? 90 : 6 }); }
      else if (a.id === 'quake') { emit('quake', { x: u.x, y: u.y, face: u.face, len: 160 * area }); for (const v of ahead(u, 160 * area, 40 * area)) { land(u, v, a.v, 'quake'); if (!v.dead) { v.stun = Math.max(v.stun, v.st.boss ? 0.4 : 1.2); if (!v.st.boss) v.air = 0.55; } } }
    }
    u.air = a.id === 'quake' ? Math.max(0, a.first / a.dur - q) : 0; if (a.t >= a.dur) { u.act = null; u.air = 0; u.cd = Math.min(u.cd, 0.1); }
  }
  for (const [k, A] of Object.entries(ACT)) ACT[k] = { ...A, total: A.n, did: 0 };

  // ---- 적과 되살아난 적의 공격 -----------------------------------------------------------------------------------------
  function nearest(u, list) { let best = null, bd = 1e9; for (const v of list) { const d = dist(u, v); if (d < bd) { bd = d; best = v; } } return best; }
  function shoot(u, v, look, dmg) { const x = u.x + u.face * 9, y = u.y - 15; B.shots.push({ look, side: u.side, from: u, src: u.src, x, y, tx: v.x, ty: v.y - 10, target: v, dmg, sp: look === 'arrow' ? 330 : 190, splash: 0, ang: 0, x0: x, y0: y, delay: 0, life: 3 }); }
  /** 장기전이면 적이 점점 강해진다: 전투가 끝나지 않는 일을 막는다 */
  const rage = (u) => (u.side && B.t > RULES.enrageAt ? 1 + (B.t - RULES.enrageAt) * 0.06 : 1);
  function strike(u) {
    if (u.st.hero) return attack(u); const v = u.target; if (!v || v.dead) return; const dmg = u.st.atk * rage(u);
    if (u.role === 'bones') shoot(u, v, 'arrow', dmg); else if (u.role === 'shaman') shoot(u, v, 'hex', dmg); else { hurt(v, dmg, u); emit('slash', { x: v.x, y: v.y }); }
    if (u.role === 'shaman') { const w = alive(u.side).filter((a) => a.hp < a.max * 0.95 && dist(a, u) < 140).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (w) { heal(w, w.max * u.st.heal * (w.st.boss || w.st.hero ? 0.2 : 1)); emit('heal', { x: w.x, y: w.y }); } }
  }

  function think(u, dt, foes) {
    const st = u.st; u.moving = false; if (u.flash > 0) u.flash -= dt; if (u.guard > 0) u.guard -= dt; if (u.side) u.air = Math.max(0, u.air - dt);
    if (u.kx) { u.x += u.kx * dt; u.kx *= Math.max(0, 1 - 7 * dt); if (Math.abs(u.kx) < 3) u.kx = 0; }
    if (u.burn > 0) { u.burn -= dt; credit(u.burnBy, Math.min(u.hp, u.burnDps * dt)); u.hp -= u.burnDps * dt; if (u.hp <= 0) return die(u); } else u.burnDps = 0;
    if (st.hero) { heal(u, u.max * st.regen * dt); for (const s of u.skills) s.t = Math.max(0, s.t - dt); if (own('gale') && (u.gale -= dt) <= 0 && around(u, 90 * st.area).length) { u.gale = 5; emit('gale', { x: u.x, y: u.y, r: 90 * st.area }); ring(u, 90 * st.area, 0.9, 'gale', { push: 170 }); } }
    if (u.frozen > 0) u.frozen -= dt; if (u.stun > 0) { u.stun -= dt; u.swing = -1; return; } if (u.act) return perform(u, dt); foes = foes.filter((f) => !f.dead); if (!foes.length) return;
    if (st.hero && u.swing < 0) { const d = dist(u, nearest(u, foes)), s = u.skills.find((k) => k.t <= 0 && d <= SKILLS[k.id].near * st.area); if (s) return cast(u, s, foes); }
    if (!u.target || u.target.dead || (u.swing < 0 && (st.hero || rng() < 0.03))) u.target = nearest(u, foes);
    // 보스 기술
    if (st.slam && (u.slamCd -= dt) <= 0 && dist(u, u.target) < 96) { u.slamCd = st.slam; u.swing = 0; u.hit = true; blast(u.x - 20, u.y, 78, st.atk * 0.9 * rage(u), 0, u, 'slam', { push: -90 }); }
    if (st.meteor && (u.metCd -= dt) <= 0) { u.metCd = st.meteor; const v = foes[Math.floor(rng() * foes.length)]; B.zones.push({ x: v.x, y: v.y, r: 40, t: 1.1, dmg: st.atk * 1.1, from: u }); emit('warn', { x: v.x, y: v.y, r: 40 }); }
    if (st.summon && u.sums < st.summon.length && u.hp / u.max < st.summon[u.sums]) { u.sums++; for (const n of Object.values(st.calls)) B.total += n; emit('summon', { x: u.x, y: u.y }); let i = 0; for (const [k, n] of Object.entries(st.calls)) for (let j = 0; j < n; j++, i++) foe(k, Math.min(FIELD.x1, u.x + 34), FIELD.y0 + 10 + i * 20); }
    const v = u.target, d = dist(u, v), reach = (st.hero ? st.range * st.area * 0.9 : st.range) + (v.st.boss ? 12 : 0); if (Math.abs(v.x - u.x) > 2 && u.swing < 0) u.face = v.x > u.x ? 1 : -1; u.cd -= dt * st.as;
    if (u.swing >= 0) { u.swing += dt * Math.max(2.6, st.as * 1.6); if (!u.hit && u.swing >= 0.45) { u.hit = true; strike(u); } if (u.swing >= 1) u.swing = -1; return; }          // 휘두르는 중: 0..1, 0.45에서 명중
    if (d <= reach && (!st.hero || Math.abs(v.y - u.y) < 17 * st.area)) { if (u.cd <= 0) { u.cd = 1; u.swing = 0; u.hit = false; } return; }
    const k = Math.min(1, (st.speed * dt) / Math.max(1, Math.hypot(v.x - u.x, v.y - u.y))), close = st.hero && d <= reach; u.x += close ? 0 : (v.x - u.x) * k; u.y += close ? Math.sign(v.y - u.y) * Math.min(Math.abs(v.y - u.y), st.speed * dt) : (v.y - u.y) * k * (st.range > 100 ? 0.1 : 1); u.moving = true;          // 원거리는 자기 줄을 지킨다
  }
  /** 겹친 유닛을 밀어낸다. 주인공은 적을 밀고 지나간다 */
  function separate(list) {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dy = (b.y - a.y) * 1.6, boss = a.st.boss || b.st.boss, elite = a.st.elite || b.st.elite, r = boss ? 26 : a.st.hero && b.st.hero ? 46 : a.side !== b.side ? 14 : elite ? 22 : 18, d2 = dx * dx + dy * dy; if (d2 >= r * r) continue;
      const d = Math.sqrt(d2) || 0.01, p = (r - d) * 0.16, ux = d2 ? dx / d : 0, uy = d2 ? dy / d : (a.id & 1 ? 1 : -1), wa = a.st.boss || a === hero ? 0 : 1, wb = b.st.boss || b === hero ? 0 : 1;
      a.x -= ux * p * wa; b.x += ux * p * wb; a.y -= uy * p * wa; b.y += uy * p * wb;
    }
    for (const u of list) { u.x = clamp(u.x, FIELD.x0, FIELD.x1); u.y = clamp(u.y, FIELD.y0, FIELD.y1); }
  }
  function flyShots(dt) {
    for (const s of B.shots) {
      if (s.delay > 0) { s.delay -= dt; continue; } s.life -= dt; if (!s.target.dead && !s.splash) { s.tx = s.target.x; s.ty = s.target.y - 10; }
      const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy), k = s.sp * dt; if (d > 1) s.ang = Math.atan2(dy, dx); if (d > k) { s.x += (dx / d) * k; s.y += (dy / d) * k; continue; } s.life = 0;
      if (s.splash) { emit('pierce', { x: s.tx, y: s.ty, r: s.splash }); for (const v of alive(1)) if (dist(v, { x: s.tx, y: s.ty }) < s.splash + (v.st.boss ? 16 : 5)) land(s.from, v, s.k, s.src); }
      else if (!s.target.dead) { hurt(s.target, s.dmg, s.from); emit('hit', { x: s.tx, y: s.ty, look: s.look }); }
    }
    B.shots = B.shots.filter((s) => s.life > 0);
    for (const w of B.waves) { w.t += dt; w.x += w.vx * dt; for (const v of alive(1)) if (!w.hit.has(v) && Math.abs(v.x - w.x) < 34 && Math.abs(v.y - w.y) < w.w + (v.st.boss ? 16 : 6)) { w.hit.add(v); land(w.from, v, w.k, w.src, { push: 60 }); if (!v.dead) burn(v, might(w.from) * w.k * 0.12, w.src); } emit('trail', { x: w.x, y: w.y }); }
    B.waves = B.waves.filter((w) => w.x > -80 && w.x < 720);
  }

  B.update = (dt) => {
    B.events.length = 0; if (B.over) B.over.t += dt; B.t += dt;
    if (!B.over) { if (hero.dead) B.over = { win: false, t: 0 }; else if (!alive(1).length) B.over = { win: true, t: 0 }; }
    if (!B.over) {
      for (const l of later.splice(0)) { if ((l.t -= dt) <= 0) l.f(); else later.push(l); }
      const a = alive(0), e = alive(1); for (const u of a) if (!u.dead) think(u, dt, e); for (const u of e) if (!u.dead) think(u, dt, a);
      for (const z of B.zones) if ((z.t -= dt) <= 0) blast(z.x, z.y, z.r, z.dmg, 0, z.from, 'meteor'); B.zones = B.zones.filter((z) => z.t > 0); flyShots(dt);
    } else for (const u of B.units) { u.moving = false; u.swing = -1; u.act = null; u.air = 0; }
    separate(B.units.filter((u) => !u.dead));
    for (const u of B.units) { if (u.dead) u.deadT += dt; const m = Math.hypot(u.x - u.lx, u.y - u.ly); if (u.moving && m < 20) u.walk = (u.walk + m / (u.st.boss ? 34 : 20 * (u.st.size ?? 1))) % 1; u.lx = u.x; u.ly = u.y; }
    B.units = B.units.filter((u) => u.deadT < 0.9);
  };
  B.alive = alive; return B;
}
