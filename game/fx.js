// 전투 연출: 전투 사건(events)을 파편, 번쩍임, 숫자, 소리로 바꾼다. 규칙에는 영향을 주지 않는다.
import { rngFrom } from './rules.js';
import { save } from './store.js';

/** 초승달 모양으로 휘두른 자국. a0에서 a1까지, 끝으로 갈수록 두껍다 */
function crescent(f, x, y, r, a0, a1, w, flat, c, a) { let px = null, py; for (let i = 0; i <= 16; i++) { const u = i / 16, q = a0 + (a1 - a0) * u, nx = x + Math.cos(q) * r, ny = y + Math.sin(q) * r * flat; if (px !== null) f.line(px, py, nx, ny, Math.max(1, w * Math.sin(u * Math.PI * 0.85 + 0.25)), c, a * (0.25 + 0.75 * u)); px = nx; py = ny; } }
const jit = (seed, i) => { const s = Math.sin(seed + i * 12.9898) * 43758.5453; return s - Math.floor(s) - 0.5; };
/** m = 자국, u = 0..1 지난 정도 */
function drawMark(f, m, u) {
  const { x, y, face: d = 1 } = m, a = 1 - u, out = 1 - (1 - u) ** 3;
  switch (m.type) {
    case 'thrust': {                                                          // 한 줄기 섬광과 바람 가르는 줄
      const y0 = y - 24 + (m.again ? 9 : m.up ? -3 : 3), x0 = x + d * (20 + 34 * out), x1 = x + d * (m.len + 14 * out), c = m.again ? 0xf0a838 : 0x68b8f8, w = 9 * a;
      f.line(x0 - d * 16, y0, x1, y0, w + 5, c, 0.35 * a); f.line(x0, y0, x1, y0, w, c, 0.9 * a); f.line(x0 + d * 14, y0, x1 + d * 6, y0, Math.max(1, w * 0.45), 0xffffff, a);
      for (const [k, s] of [[-9, 0.8], [10, 0.7]]) f.line(x0 + d * 10, y0 + k, x + d * m.len * s, y0 + k * 0.4, 2, 0xe0f4ff, 0.7 * a); const r = 15 * (1 - u * 0.5); f.line(x1 - r * 0.5, y0 - r, x1 + r * 0.5, y0 + r, 2, 0xffffff, a); f.line(x1 + r * 0.5, y0 - r, x1 - r * 0.5, y0 + r, 2, 0xffffff, a); break;
    }
    case 'sweep': { const q = -2.3 + out * 4, r = m.len * (0.86 + 0.14 * out), at = (v) => (d > 0 ? v : Math.PI - v), c = m.again ? 0xf0a838 : 0x4898f0; crescent(f, x, y - 20, r, at(q - 2.1), at(q), 17 * a + 2, 0.5, c, 0.6 * a); crescent(f, x, y - 20, r * 0.95, at(q - 1.7), at(q), 10 * a + 1, 0.5, 0xa8dcff, 0.9 * a); crescent(f, x, y - 20, r, at(q - 1.1), at(q), 4 * a + 1, 0.5, 0xffffff, a); break; }
    case 'whirl': f.ellipse(x, y - 14, m.r, m.r * 0.42, 0x88e8f0, 0.16 * a); for (const [k, c, w] of [[0, 0x2c84c0, 26], [2.1, 0x88e8f0, 17], [4.2, 0xffffff, 9]]) { const q = u * 9 + k + m.seed; crescent(f, x, y - 18 + jit(m.seed, k) * 8, m.r * (0.75 + 0.25 * out), q - 2.6, q, w * a + 1, 0.42, c, 0.85 * a); } break;
    case 'gale': for (let k = 0; k < 3; k++) { const q = u * 6 + k * 2.1; crescent(f, x, y - 8 - k * 9, m.r * (0.3 + 0.7 * out) * (1 - k * 0.12), q - 2.4, q, 7 * a + 1, 0.4, [0x3c9c68, 0x74d890, 0xe4fce0][k], 0.8 * a); } break;
    case 'stab': { const y0 = y - 24 + m.dy, x1 = x + d * (m.len + 10 * out); f.line(x + d * 26, y - 24 + m.dy * 0.4, x1, y0, 7 * a + 1, 0xf06098, 0.65 * a); f.line(x + d * 40, y - 24 + m.dy * 0.6, x1 + d * 5, y0, 3 * a + 1, 0xffffff, a); break; }
    case 'dash': { const y0 = y - 20, y1 = m.y2 - 20; for (const [w, c, o] of [[26, 0xf08c28, 0.3], [15, 0xfcc850, 0.65], [6, 0xffffff, 1]]) f.line(x + (m.x2 - x) * u * 0.7, y0 + (y1 - y0) * u * 0.7, m.x2, y1, w * a + 1, c, o * a); for (let i = 0; i < 6; i++) { const k = jit(m.seed, i) * 44; f.line(x + (m.x2 - x) * (0.1 + 0.1 * i), y0 + k, x + (m.x2 - x) * Math.min(1, 0.4 + 0.1 * i + u * 0.3), y1 + k * 0.7, 2, 0xfff0b0, 0.8 * a); } break; }
    case 'pierce': f.ellipse(x, y, m.r * (0.5 + 0.7 * out), m.r * 0.45 * (0.5 + 0.7 * out), 0x7080f0, 0.5 * a); f.line(x - 7, y - 42, x, y, 5 * a + 1, 0x8898f8, a); f.line(x - 5, y - 36, x, y, 2, 0xffffff, a); break;
    case 'quake': {                                                           // 땅이 갈라지고 바위가 솟는다
      let px = x + d * 14, py = y; for (let i = 1; i <= 9; i++) { const k = i / 9; if (k > out * 1.3) break; const nx = x + d * (14 + m.len * k), ny = y + jit(m.seed, i) * 16; f.line(px, py, nx, ny, 9 * a + 1, 0x3c2418, 0.9 * a); f.line(px, py, nx, ny, 4 * a + 1, 0xffb040, a); const h = 34 * Math.sin(Math.min(1, u * 1.6) * Math.PI) * (1 - k * 0.4); if (h > 0) { f.line(nx, ny, nx + d * 5, ny - h, 8, 0x5c4430, a); f.line(nx - d * 2, ny, nx + d * 3, ny - h * 0.8, 3, 0xb89468, a); } px = nx; py = ny; }
      f.ellipse(x + d * 20, y, 70 * out, 26 * out, 0xffd890, 0.4 * a); break;
    }
    case 'bolt': { let px = x, py = y; const step = Math.floor(u * 4); for (const [w, c, o] of [[9, 0x7038e0, 0.45], [4, 0xb880ff, 0.9], [2, 0xffffff, 1]]) { px = x; py = y; for (let i = 1; i <= 8; i++) { const k = i / 8, nx = x + (m.x2 - x) * k + (i < 8 ? jit(m.seed + step, i) * 24 : 0), ny = y + (m.y2 - y) * k + (i < 8 ? jit(m.seed + step, i + 9) * 24 : 0); f.line(px, py, nx, ny, w, c, o * a); px = nx; py = ny; } } f.circle(m.x2, m.y2, 13 * a, 0xd8b8ff, 0.6 * a); break; }
    case 'frost': for (let i = 0; i < 11; i++) { const k = (i + 1) / 11, grow = Math.min(1, Math.max(0, u * 7 - k * 2.2)); if (!grow) continue; const fx = x + d * (16 + m.len * k), fy = y + jit(m.seed, i) * 46, h = (26 + 22 * (jit(m.seed, i + 20) + 0.5)) * grow, o = Math.min(1, a * 2), t = d * (4 + jit(m.seed, i + 5) * 10); f.line(fx, fy, fx + t, fy - h, 9, 0x4898d8, 0.75 * o); f.line(fx, fy, fx + t, fy - h - 4, 5, 0xa8e0fc, 0.95 * o); f.line(fx, fy - 2, fx + t, fy - h - 7, 2, 0xffffff, o); } break;
    case 'guard': { const r = 46 * (0.6 + 0.4 * out); crescent(f, x, y - 26, r, 0, 6.28, 7 * a + 1, 1, 0xf0b040, a); crescent(f, x, y - 26, r * 0.82, 6.28, 0, 3 * a + 1, 1, 0xfff4c0, a); f.circle(x, y - 26, r, 0xfce078, 0.25 * a); break; }
    case 'reap': crescent(f, x, y - 18, 30, -2.6 + u * 2, -0.4 + u * 3, 10 * a + 1, 1, 0x9c5cf0, a); crescent(f, x, y - 18, 30, -2 + u * 2, -0.4 + u * 3, 4 * a + 1, 1, 0xffffff, a); break;
    case 'raise': f.ellipse(x, y, 24 * out, 10 * out, 0x58e898, 0.55 * a); for (const k of [-10, 0, 10]) f.line(x + k, y, x + k, y - 58 * out, 5 * a + 1, 0xa8fcc8, 0.6 * a); break;
  }
}

export function createFx() {
  const rng = rngFrom(99), F = { parts: [], rings: [], nums: [], marks: [], calls: [], shake: 0, stop: 0 };
  const burst = (x, y, n, colors, sp = 70, up = 40, life = 0.45) => { for (let i = 0; i < n && F.parts.length < 500; i++) { const a = rng() * 6.283, s = sp * (0.3 + rng() * 0.7); F.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7 - up * rng(), t: 0, life: life * (0.6 + rng() * 0.6), c: colors[Math.floor(rng() * colors.length)], s: rng() < 0.35 ? 3 : 2 }); } };
  const FIRE = [0xfff0b0, 0xf8b048, 0xf07040, 0xb83034], ICE = [0xe0f0fc, 0xa8d8fc, 0x78c0f0], DUST = [0xc8b890, 0x9c8c70, 0x786850], BLOOD = [0xe85048, 0xb83034], GOLDEN = [0xfce078, 0xf0c050], HEAL = [0xb4f088, 0x74c850], DARK = [0x9444d4, 0x481c74, 0xd49cfc];
  const LOOK = { orb: ICE, fire: FIRE, meteor: FIRE, boom: FIRE, slam: DUST, shell: FIRE, ice: ICE, dark: [0xd4f49c, 0x74a83c, 0x481c74] };

  /** 잠깐 그려지는 휘두른 자국. 종류마다 그리는 법은 F.draw에 있다 */
  const mark = (e, life, o) => { if (F.marks.length < 90) F.marks.push({ ...e, t: 0, life, seed: Math.floor(rng() * 1e6), ...o }); }, BLUE = [0xffffff, 0xc8ecff, 0x68b8f8], GREEN = [0xd4fcc8, 0x74d890, 0x3c9c68];

  F.take = (events, sound) => {
    for (const e of events) switch (e.type) {
      case 'hurt': { const m = F.nums.find((n) => n.side === e.side && n.t < 0.3 && Math.abs(n.ex - e.x) < 16 && Math.abs(n.ey - e.y) < 12); if (m) { m.v += e.v; m.crit ||= e.crit; break; } if (F.nums.length < 60 && e.v > 0) F.nums.push({ x: e.x + rng() * 10 - 5, y: e.y - (e.big ? 84 : 42), t: 0, ex: e.x, ey: e.y, side: e.side, v: e.v, c: e.crit ? 0xfce078 : e.side ? 0xfff4e0 : 0xf08070, crit: e.crit }); break; }
      case 'hit': burst(e.x, e.y, 2, e.look === 'hex' ? DARK : [0xf0ead4], 40, 10, 0.2); sound('arrow'); break;
      case 'blast': { const c = LOOK[e.look] ?? DARK; F.rings.push({ x: e.x, y: e.y, r: e.r, t: 0, life: 0.32, c: c[1] }); burst(e.x, e.y - 6, ['orb', 'ice', 'dark'].includes(e.look) ? 12 : 22, c, e.r * 2.6, 60); if (!['orb', 'ice', 'dark'].includes(e.look)) F.shake = Math.max(F.shake, e.look === 'fire' ? 1.2 : e.look === 'shell' || e.look === 'meteor' ? 1.6 : 3); sound(['orb', 'ice', 'dark'].includes(e.look) ? 'magic' : 'boom'); break; }
      case 'warn': F.rings.push({ x: e.x, y: e.y, r: e.r, t: 0, life: 1.1, c: 0xf04030, warn: true }); break;
      case 'die': burst(e.x, e.y - 12, e.side ? 14 : 10, e.side ? DUST : BLOOD, 80, 50); sound('die'); break;
      case 'thrust': mark(e, e.again ? 0.2 : 0.16); burst(e.x + e.face * e.len, e.y - 24, 5, BLUE, 90, 10, 0.22); sound('swish'); break;
      case 'sweep': mark(e, 0.26); F.shake = Math.max(F.shake, 1.4); F.stop = 0.05; for (let i = 0; i < 7; i++) burst(e.x + Math.cos(i * 0.5 - 1.5) * e.len * e.face * 0.9, e.y - 20 + Math.sin(i * 0.5 - 1.5) * e.len * 0.4, 2, BLUE, 70, 10, 0.3); sound('swish'); sound('hit'); break;
      case 'whirl': mark(e, 0.3); F.shake = Math.max(F.shake, 1.2); burst(e.x, e.y - 20, 10, [0xffffff, 0x88e8f0, 0x3c9cc8], e.r * 2, 30, 0.35); sound('swish'); break;
      case 'stab': mark(e, 0.13); burst(e.x + e.face * e.len, e.y - 24 + e.dy, 3, [0xffffff, 0xfca8d0, 0xf06098], 80, 10, 0.2); sound('swish'); break;
      case 'dash': mark(e, 0.45); for (let i = 0; i < 14; i++) burst(e.x + ((e.x2 - e.x) * i) / 14, e.y + ((e.y2 - e.y) * i) / 14 - 18, 3, [0xffffff, 0xfce078, 0xf0b040], 40, 20, 0.5); F.shake = Math.max(F.shake, 2.2); sound('leap'); sound('boom'); break;
      case 'pierce': mark(e, 0.4); burst(e.x, e.y - 4, 9, [0xffffff, 0xb8c8ff, 0x7080f0], 90, 50, 0.4); F.shake = Math.max(F.shake, 1); sound('hit'); break;
      case 'quake': mark(e, 0.6); for (let i = 1; i < 8; i++) burst(e.x + (e.face * e.len * i) / 7, e.y - 2, 8, [...DUST, 0xf8b048], 60, 170, 0.7); F.shake = 5; F.stop = 0.07; sound('boom'); break;
      case 'bolt': mark(e, 0.24); burst(e.x2, e.y2, 8, [0xffffff, 0xd8b8ff, 0xa060f8], 110, 20, 0.35); F.shake = Math.max(F.shake, 1.2); sound('zap'); break;
      case 'frost': mark(e, 0.75); for (let i = 1; i < 8; i++) burst(e.x + (e.face * e.len * i) / 7, e.y - 10, 5, ICE, 70, 80, 0.6); F.shake = Math.max(F.shake, 2.4); sound('magic'); sound('boom'); break;
      case 'gale': mark(e, 0.45); burst(e.x, e.y - 12, 22, GREEN, e.r * 2.4, 20, 0.45); sound('swish'); break;
      case 'trail': burst(e.x, e.y - 24, 3, FIRE, 50, 50, 0.5); break;
      case 'spark': burst(e.x, e.y - 20, 8, GOLDEN, 90, 30, 0.3); F.stop = Math.max(F.stop, 0.02); break;
      case 'cast': if (!e.clone) F.calls.push({ id: e.id, x: e.x, y: e.y, t: 0 }); if (e.id === 'dragon') { burst(e.x, e.y - 20, 30, FIRE, 130, 60, 0.6); F.shake = 3; sound('roar'); } else if (e.id === 'rain') { burst(e.x, e.y - 60, 20, [0xffffff, 0xb8c8ff, 0x7080f0], 60, 160, 0.6); sound('magic'); } break;
      case 'again': F.calls.push({ again: true, x: e.x, y: e.y - 16, t: 0 }); burst(e.x, e.y - 30, 14, GOLDEN, 60, 60, 0.6); sound('bell'); break;
      case 'gulp': F.rings.push({ x: e.x, y: e.y, r: 54, t: 0, life: 0.45, c: 0xf0c050 }); burst(e.x, e.y - 30, 16, GOLDEN, 90, 60, 0.5); break;
      case 'reap': mark(e, 0.35); burst(e.x, e.y - 16, 14, [0xffffff, 0xb0b0c8, 0x5c2c94], 80, 40, 0.5); sound('swish'); break;
      case 'raise': mark(e, 0.6); for (let i = 0; i < 4; i++) burst(e.x, e.y - i * 8, 7, GREEN, 30, 90, 0.7); sound('leap'); break;
      case 'slash': burst(e.x, e.y - 14, 3, [0xffffff, 0xe0e8f0], 50, 10, 0.2); sound('hit'); break;
      case 'guard': mark(e, 0.6); burst(e.x, e.y - 24, 26, GOLDEN, 120, 40, 0.6); sound('bell'); break;
      case 'rebirth': F.rings.push({ x: e.x, y: e.y, r: 60, t: 0, life: 0.7, c: 0xf8b048 }); for (let i = 0; i < 5; i++) burst(e.x, e.y - i * 12, 14, FIRE, 40, 120, 0.8); sound('heal'); break;
      case 'heal': burst(e.x, e.y - 14, 8, HEAL, 25, 50, 0.6); break;
      case 'summon': burst(e.x + 30, e.y - 10, 40, DARK, 110, 50, 0.7); F.shake = 3; sound('boom'); break;
    }
  };
  F.update = (dt) => {
    for (const p of F.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.vx *= 1 - 2 * dt; }
    F.parts = F.parts.filter((p) => p.t < p.life);
    for (const a of [F.rings, F.nums, F.marks, F.calls]) for (const p of a) p.t += dt; F.marks = F.marks.filter((m) => m.t < m.life); F.calls = F.calls.filter((c) => c.t < 1); F.stop = Math.max(0, F.stop - dt);
    F.rings = F.rings.filter((r) => r.t < r.life); F.nums = F.nums.filter((n) => n.t < 0.7);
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
    for (const m of F.marks) drawMark(f, m, m.t / m.life);
    for (const p of F.parts) { const s = p.t > p.life * 0.65 ? p.s - 1 : p.s; f.rect(Math.round(p.x), Math.round(p.y), s, s, p.c, 1); }
  };
  return F;
}

/** 짧은 합성음. 파일 없음 */
export function createSound() {
  let ac = null; const last = {}, S = {};
  const R = { hit: ['square', 190, 90, 0.05, 0.03], arrow: ['triangle', 620, 300, 0.05, 0.04], magic: ['sine', 700, 1200, 0.12, 0.05], boom: ['sawtooth', 110, 35, 0.28, 0.07], die: ['square', 240, 60, 0.16, 0.03], heal: ['sine', 520, 1040, 0.3, 0.06], leap: ['triangle', 300, 900, 0.1, 0.04], pick: ['triangle', 520, 780, 0.1, 0.09], win: ['triangle', 523, 1046, 0.5, 0.1], lose: ['sawtooth', 220, 70, 0.6, 0.06], meow: ['triangle', 520, 480, 0.34, 0.09, 980], up1: ['square', 523, 523, 0.2, 0.06], up2: ['square', 659, 659, 0.24, 0.07], up3: ['square', 1046, 1046, 0.5, 0.08], bell: ['sine', 1320, 1318, 0.7, 0.08], swish: ['triangle', 900, 260, 0.08, 0.045], zap: ['sawtooth', 1500, 180, 0.14, 0.045], roar: ['sawtooth', 150, 48, 0.6, 0.08, 230], whirr: ['triangle', 260, 1500, 0.5, 0.05], gulp: ['sine', 300, 980, 0.16, 0.14, 150], flick: ['triangle', 760, 1180, 0.05, 0.035] };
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
