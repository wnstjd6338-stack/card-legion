// 전투 연출: 전투 사건(events)을 파편, 번쩍임, 숫자, 소리로 바꾼다. 규칙에는 영향을 주지 않는다.
import { rngFrom } from './rules.js';
import { save } from './store.js';

export function createFx() {
  const rng = rngFrom(99), F = { parts: [], rings: [], bolts: [], nums: [], shake: 0 };
  const burst = (x, y, n, colors, sp = 70, up = 40, life = 0.45) => { for (let i = 0; i < n && F.parts.length < 500; i++) { const a = rng() * 6.283, s = sp * (0.3 + rng() * 0.7); F.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7 - up * rng(), t: 0, life: life * (0.6 + rng() * 0.6), c: colors[Math.floor(rng() * colors.length)], s: rng() < 0.35 ? 3 : 2 }); } };
  const FIRE = [0xfff0b0, 0xf8b048, 0xf07040, 0xb83034], ICE = [0xe0f0fc, 0xa8d8fc, 0x78c0f0], DUST = [0xc8b890, 0x9c8c70, 0x786850], BLOOD = [0xe85048, 0xb83034], GOLDEN = [0xfce078, 0xf0c050], HEAL = [0xb4f088, 0x74c850], DARK = [0x9444d4, 0x481c74, 0xd49cfc];
  const LOOK = { orb: ICE, fire: FIRE, meteor: FIRE, boom: FIRE, slam: DUST, shell: FIRE, ice: ICE, dark: [0xd4f49c, 0x74a83c, 0x481c74] };

  F.take = (events, sound) => {
    for (const e of events) switch (e.type) {
      case 'hurt': { const m = F.nums.find((n) => n.side === e.side && n.t < 0.3 && Math.abs(n.ex - e.x) < 16 && Math.abs(n.ey - e.y) < 12); if (m) { m.v += e.v; m.crit ||= e.crit; break; } if (F.nums.length < 60 && e.v > 0) F.nums.push({ x: e.x + rng() * 10 - 5, y: e.y - (e.big ? 84 : 42), t: 0, ex: e.x, ey: e.y, side: e.side, v: e.v, c: e.crit ? 0xfce078 : e.side ? 0xfff4e0 : 0xf08070, crit: e.crit }); break; }
      case 'hit': burst(e.x, e.y, 2, e.look === 'hex' ? DARK : [0xf0ead4], 40, 10, 0.2); sound('arrow'); break;
      case 'blast': { const c = LOOK[e.look] ?? DARK; F.rings.push({ x: e.x, y: e.y, r: e.r, t: 0, life: 0.32, c: c[1] }); burst(e.x, e.y - 6, ['orb', 'ice', 'dark'].includes(e.look) ? 12 : 22, c, e.r * 2.6, 60); if (!['orb', 'ice', 'dark'].includes(e.look)) F.shake = Math.max(F.shake, e.look === 'fire' ? 1.2 : e.look === 'shell' || e.look === 'meteor' ? 1.6 : 3); sound(['orb', 'ice', 'dark'].includes(e.look) ? 'magic' : 'boom'); break; }
      case 'warn': F.rings.push({ x: e.x, y: e.y, r: e.r, t: 0, life: 1.1, c: 0xf04030, warn: true }); break;
      case 'die': burst(e.x, e.y - 12, e.side ? 14 : 10, e.side ? DUST : BLOOD, 80, 50); sound('die'); break;
      case 'bless': burst(e.x, e.y - 20, 7, GOLDEN, 22, 60, 0.6); F.rings.push({ x: e.x, y: e.y, r: 15, t: 0, life: 0.45, c: 0xf0c050 }); break;
      case 'curse': { const c = { freeze: 0x78c0f0, slow: 0x90a4e0, poison: 0x74b038, vuln: 0xc870a0 }[e.id]; F.rings.push({ x: e.x, y: e.y, r: e.r, t: 0, life: 0.6, c }); burst(e.x, e.y - 12, 26, [c, 0xffffff], 90, 60, 0.6); sound('magic'); break; }
      case 'guard': F.rings.push({ x: e.x, y: e.y, r: 130, t: 0, life: 0.55, c: 0xf0c050 }); burst(e.x, e.y - 4, 26, DUST, 170, 30, 0.5); F.shake = Math.max(F.shake, 2); sound('boom'); break;
      case 'storm': { const c = e.look === 'ice' ? ICE : [0xd4f49c, 0x74a83c, 0x481c74]; for (let i = 0; i < 3; i++) F.rings.push({ x: e.x, y: e.y, r: 120 + i * 50, t: -i * 0.08, life: 0.8, c: c[1] }); for (let i = 0; i < 24; i++) { const a = i * 0.262; burst(e.x + Math.cos(a) * 188, e.y + Math.sin(a) * 84 - 16, 5, c, 50, 60, 0.8); } F.shake = Math.max(F.shake, 2); sound('magic'); break; }
      case 'fuse': for (let i = 0; i < 4; i++) F.rings.push({ x: e.x, y: e.y, r: 40 + i * 34, t: -i * 0.1, life: 0.9, c: i % 2 ? 0xfce078 : 0xff6088 }); burst(e.x, e.y - 18, 90, [0xff6088, 0xfce078, 0xfff4e0], 190, 120, 1.1); F.shake = 4; break;
      case 'cheer': F.rings.push({ x: e.x, y: e.y, r: e.r ?? 70, t: 0, life: 0.6, c: 0xf0c050 }); burst(e.x, e.y - 24, 10, GOLDEN, 50, 60, 0.6); break;
      case 'vanish': burst(e.x, e.y - 14, 40, DARK, 90, 30, 0.7); F.rings.push({ x: e.x, y: e.y, r: 34, t: 0, life: 0.5, c: 0x9444d4 }); sound('leap'); break;
      case 'coin': burst(e.x, e.y - 20, 5 + e.v, GOLDEN, 40, 90, 0.6); sound('pick'); break;
      case 'heal': burst(e.x, e.y - 14, 8, HEAL, 25, 50, 0.6); break;
      case 'stun': burst(e.x, e.y - 28, 8, GOLDEN, 45, 20, 0.5); break;
      case 'echo': burst(e.x, e.y - 14, 6, DARK, 40, 20, 0.35); break;
      case 'execute': burst(e.x, e.y - 14, 16, BLOOD, 100, 40, 0.5); break;
      case 'summon': burst(e.x + 30, e.y - 10, 40, DARK, 110, 50, 0.7); F.shake = 3; sound('boom'); break;
      case 'chain': F.bolts.push({ ...e, t: 0, seed: rng() }); sound('magic'); break;
    }
  };
  F.update = (dt) => {
    for (const p of F.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.vx *= 1 - 2 * dt; }
    F.parts = F.parts.filter((p) => p.t < p.life);
    for (const a of [F.rings, F.bolts, F.nums]) for (const p of a) p.t += dt;
    F.rings = F.rings.filter((r) => r.t < r.life); F.bolts = F.bolts.filter((b) => b.t < 0.2); F.nums = F.nums.filter((n) => n.t < 0.7);
    F.shake = Math.max(0, F.shake - dt * 14);
  };
  F.draw = (r) => {
    const f = r.fx;
    f.style({ blend: 'alpha' });
    for (const g of F.rings) {
      if (g.t < 0) continue; const u = g.t / g.life;
      if (g.warn) { f.ellipse(g.x, g.y, g.r, g.r / 1.3, g.c, 0.18 + 0.14 * (Math.floor(g.t * 10) % 2)); const k = g.r * u; f.ellipse(g.x, g.y, k, k / 1.3, g.c, 0.3); const y = g.y - 230 * (1 - u); f.circle(g.x + 60 * (1 - u), y - 8, 7, 0xf07040, 0.95); f.circle(g.x + 60 * (1 - u), y - 8, 4, 0xfff0b0, 1); f.line(g.x + 60 * (1 - u) + 4, y - 14, g.x + 60 * (1 - u) + 14, y - 46, 4, 0xf8b048, 0.6); }
      else { const k = g.r * (0.4 + 0.6 * u); f.ellipse(g.x, g.y, k, k / 1.6, g.c, 0.5 * (1 - u)); f.ellipse(g.x, g.y - 6, k * 0.5, k * 0.45, 0xfff0d0, 0.6 * (1 - u) ** 2); }
    }
    for (const b of F.bolts) { let x = b.x, y = b.y; for (let i = 1; i <= 6; i++) { const u = i / 6, j = i < 6 ? (((b.seed * 997 * i + Math.floor(b.t * 30) * 0.37) % 1) - 0.5) * 16 : 0, nx = b.x + (b.x2 - b.x) * u, ny = b.y + (b.y2 - b.y) * u + j; f.line(x, y, nx, ny, 3, 0x78c0f0, 0.6); f.line(x, y, nx, ny, 1, 0xffffff, 1); x = nx; y = ny; } }
    for (const p of F.parts) { const s = p.t > p.life * 0.65 ? p.s - 1 : p.s; f.rect(Math.round(p.x), Math.round(p.y), s, s, p.c, 1); }
  };
  return F;
}

/** 짧은 합성음. 파일 없음 */
export function createSound() {
  let ac = null; const last = {}, S = {};
  const R = { hit: ['square', 190, 90, 0.05, 0.03], arrow: ['triangle', 620, 300, 0.05, 0.04], magic: ['sine', 700, 1200, 0.12, 0.05], boom: ['sawtooth', 110, 35, 0.28, 0.07], die: ['square', 240, 60, 0.16, 0.03], heal: ['sine', 520, 1040, 0.3, 0.06], leap: ['triangle', 300, 900, 0.1, 0.04], pick: ['triangle', 520, 780, 0.1, 0.09], win: ['triangle', 523, 1046, 0.5, 0.1], lose: ['sawtooth', 220, 70, 0.6, 0.06], meow: ['triangle', 520, 480, 0.34, 0.09, 980], up1: ['square', 523, 523, 0.2, 0.06], up2: ['square', 659, 659, 0.24, 0.07], up3: ['square', 1046, 1046, 0.5, 0.08], bell: ['sine', 1320, 1318, 0.7, 0.08] };
  /** 손가락을 떼거나 자판을 누를 때 부른다: 휴대폰은 이때만 소리를 켜게 해 주고, 다른 앱에 다녀오면 다시 꺼 둔다 */
  S.wake = () => { if (!save.volume) return; ac ??= new AudioContext(); if (ac.state !== 'running') ac.resume().catch(() => {}); };
  S.play = (n) => {
    if (!save.volume || !navigator.userActivation?.hasBeenActive) return;
    if (!ac) ac = new AudioContext(); else if (ac.state !== 'running') { S.wake(); return; } const t = ac.currentTime;
    if (t - (last[n] ?? -1) < 0.06) return;
    last[n] = t;
    const [type, f0, f1, d, v, mid] = R[n], o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (mid) o.frequency.exponentialRampToValueAtTime(mid, t + d * 0.35); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime((v * save.volume) / 3, t); g.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
  };
  return S;
}
