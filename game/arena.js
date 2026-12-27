// 위에서 비스듬히 내려다본 전장 셋: 숲, 황혼의 폐허, 마왕성. 가운데 마당, 그 둘레의 길, 오른쪽 입구.
import { RING } from './rules.js';

/** base = 바깥 땅 4단계(어두운 것부터), yard = 가운데 마당 3단계, road = 길 4단계, rim = 길 가장자리 [어두움, 밝음], prop = 소품 4단계, spark = 작은 장식 */
const THEME = [
  { base: [0x3c6434, 0x4c7a3c, 0x5c8c44, 0x74a04c], yard: [0x68984a, 0x7cac54, 0x94c060], road: [0x94703c, 0xb48c50, 0xc8a464, 0xdcbc7c], rim: [0x584424, 0x86663a], prop: [0x1c3424, 0x2c5430, 0x44783c, 0x6ca050], spark: [0xf0e0a0, 0xe89098, 0xf4f4f0] },
  { base: [0x4a4248, 0x5a5052, 0x6a5e5a, 0x7e7066], yard: [0x8c7c68, 0x9e8e74, 0xb2a284], road: [0x686478, 0x848094, 0x9a96a8, 0xb4b0bc], rim: [0x3c2c38, 0x5c4c5c], prop: [0x34283c, 0x5c4c5c, 0x887884, 0xb8a8a8], spark: [0xd8a060, 0x9c5c44, 0xc8b8b0] },
  { base: [0x241c38, 0x30264a, 0x3c305c, 0x4c3e70], yard: [0x443864, 0x544878, 0x685a8c], road: [0x6c1c34, 0x8c2840, 0xa8344c, 0xc04c5c], rim: [0x7c5424, 0xd0a048], prop: [0x18122c, 0x382c54, 0x5c4c80, 0x8c7cac], spark: [0xf08040, 0xf8d070, 0xb070e0] },
];
export const COLORS = THEME.map((T) => Object.values(T).flat());

const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** 부드러운 얼룩 0..1 */
function blot(x, y, s) { const i = Math.floor(x / s), j = Math.floor(y / s), f = x / s - i, g = y / s - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
/** 길 한가운데에서 떨어진 거리(px). 오른쪽 입구 길도 길이다. in = 안쪽인가 */
function road(x, y) {
  const dx = x - RING.x, dy = y - RING.y, r = Math.hypot(dx / RING.rx, dy / RING.ry), g = Math.hypot(dx / RING.rx ** 2, dy / RING.ry ** 2) || 1e-6, d = (r * (r - 1)) / g, spur = x > RING.x + RING.rx ? Math.abs(dy) : 999;
  return { d: Math.min(Math.abs(d), spur), inside: d < 0 && spur > 900 };
}

export function arena(i) {
  const T = THEME[i], half = RING.half;
  const pixel = (x, y) => {
    const n = blot(x, y * 1.5, 26) * 0.65 + blot(x + 91, y * 1.5 + 37, 9) * 0.35, dot = ((x + y) & 1) * 0.05, { d, inside } = road(x, y), wob = i === 2 ? 0 : (blot(x, y, 7) - 0.5) * 4, e = d + wob;
    if (e < half) {
      if (i === 2) return e > half - 2 ? T.rim[1] : e > half - 3 ? T.rim[0] : e > half - 5 ? T.road[0] : T.road[n + dot > 0.62 ? 2 : 1];
      if (i === 1) { const a = Math.atan2((y - RING.y) / RING.ry, (x - RING.x) / RING.rx), row = Math.floor((d + 20) / 7), b = Math.floor(a * 26 + (row & 1) * 0.5), edge = (a * 26 + (row & 1) * 0.5 - b) < 0.09 || (d + 20) % 7 < 1; return e > half - 1.5 ? T.rim[0] : edge ? T.road[0] : T.road[1 + Math.floor(hash(b, row) * 2.4)]; }
      return e > half - 1.6 ? T.rim[0] : e > half - 4 ? T.rim[1] : T.road[e < 7 && n + dot > 0.42 ? 2 : n + dot > 0.7 ? 2 : n < 0.24 ? 0 : 1];
    }
    if (inside) {
      if (i === 2) { const c = Math.floor((x - RING.x + 600) / 26), r = Math.floor((y - RING.y + 600) / 14), seam = (x - RING.x + 600) % 26 === 0 || (y - RING.y + 600) % 14 === 0; return seam ? T.base[1] : T.yard[(c + r) & 1 ? 1 : 0]; }
      return T.yard[n + dot > 0.6 ? 2 : n + dot > 0.34 ? 1 : 0];
    }
    if (i === 2) { const seam = x % 32 === 0 || (y + (Math.floor(x / 32) & 1) * 8) % 16 === 0; return seam ? T.base[0] : T.base[n + dot > 0.66 ? 2 : 1]; }
    return T.base[e < half + 3 ? 0 : n + dot > 0.7 ? 3 : n + dot > 0.45 ? 2 : n + dot > 0.24 ? 1 : 0];
  };
  return { name: 'arena', paint(ctx) {
    const pb = ctx.layers.surface; pb.brush({ z: 0.5, occ: 0, emis: 0, ztest: false });
    for (let y = 0; y < 360; y++) for (let x = 0, c = pixel(0, y), s = 0; x < 640;) { const c2 = ++x < 640 ? pixel(x, y) : -1; if (c2 !== c) { pb.rect(s, y, x - s, 1, c); s = x; c = c2; } }
    tufts(pb, i, T); yardMark(pb, i, T); for (const [x, y, k] of PROPS) prop(pb, i, T, x, y, k);
  } };
}

/** 풀포기, 꽃, 돌멩이, 금 */
function tufts(pb, i, T) {
  let k = 991 + i * 7; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < [430, 220, 120][i]; n++) {
    const x = Math.floor(rnd() * 632) + 3, y = Math.floor(rnd() * 350) + 6, { d, inside } = road(x, y); if (d < RING.half + 4) { if (d < RING.half - 5 && i < 2 && rnd() < 0.35) { pb.rect(x, y, 3, 1, T.road[3]); pb.rect(x, y + 1, 3, 1, T.road[0]); } continue; }
    if (i === 0) { const c = inside ? T.base[2] : rnd() < 0.5 ? T.base[0] : T.base[3]; pb.rect(x, y - 3, 1, 4, c); pb.rect(x + 2, y - 2, 1, 3, c); pb.rect(x - 2, y - 1, 1, 2, c); if (rnd() < 0.13) { const f = T.spark[Math.floor(rnd() * 3)]; pb.rect(x - 1, y - 5, 3, 1, f); pb.rect(x, y - 6, 1, 3, f); } }
    else if (rnd() < 0.55) { let a = x, b = y; for (let j = 0; j < 5; j++) { pb.rect(a, b, 2, 1, T.base[0]); a += 2; b += rnd() < 0.4 ? 1 : rnd() < 0.3 ? -1 : 0; } }
    else { pb.rect(x, y, 4, 2, i === 1 ? T.prop[2] : T.base[3]); pb.rect(x, y + 2, 4, 1, T.base[0]); }
  }
}
/** 마당 한가운데의 문양 */
function yardMark(pb, i, T) {
  const ring = (rx, ry, c, gap) => { for (let a = 0; a < 720; a++) { if (gap && Math.floor(a / 30) & 1) continue; const q = (a * Math.PI) / 360; pb.rect(Math.round(RING.x + Math.cos(q) * rx), Math.round(RING.y + Math.sin(q) * ry), 2, 1, c); } };
  if (i === 0) { ring(44, 17, T.yard[0], true); ring(40, 15, T.yard[2], true); } else if (i === 1) { ring(60, 23, T.yard[0]); ring(56, 21, T.yard[2], true); ring(26, 10, T.yard[0]); }
  else { ring(64, 25, T.rim[0]); ring(62, 24, T.rim[1]); for (let k = 0; k < 5; k++) { const p = (n) => { const a = -Math.PI / 2 + (n * 4 * Math.PI) / 5; return [RING.x + Math.cos(a) * 62, RING.y + Math.sin(a) * 24]; }, [x, y] = p(k), [x2, y2] = p(k + 1), n = 90; for (let s = 0; s <= n; s++) pb.rect(Math.round(x + ((x2 - x) * s) / n), Math.round(y + ((y2 - y) * s) / n), 1, 1, T.rim[0]); } }
}
/** [x, 발 y, 크기]. 길과 겹치지 않는 네 귀퉁이 */
const PROPS = [[600, 92, 1.25], [566, 74, 0.8], [628, 112, 0.8], [226, 96, 1], [210, 122, 0.7], [632, 286, 1.1], [598, 291, 0.65], [214, 288, 1.05], [244, 292, 0.7], [622, 150, 0.6], [206, 246, 0.6], [416, 82, 0.55], [470, 80, 0.5]];
function prop(pb, i, T, x, y, k) {
  const oval = (cx, cy, rx, ry, c) => { for (let j = -Math.round(ry); j <= ry; j++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j / ry) ** 2))); if (w > 0) pb.rect(Math.round(cx - w), Math.round(cy + j), w * 2, 1, c(j / ry)); } }, P = T.prop, one = (c) => () => c;
  oval(x, y, 17 * k, 5 * k, one(T.base[0]));
  if (i === 0) {                                                                // 둥근 나무
    const h = 26 * k; pb.rect(Math.round(x - 3 * k) - 1, Math.round(y - h), Math.round(6 * k) + 2, Math.round(h), P[0]); pb.rect(Math.round(x - 3 * k), Math.round(y - h), Math.round(6 * k), Math.round(h) - 1, T.rim[0]); pb.rect(Math.round(x - 3 * k), Math.round(y - h), Math.max(1, Math.round(2 * k)), Math.round(h) - 1, T.rim[1]);
    const L = [[-10, -24, 11], [10, -24, 11], [0, -34, 14], [0, -22, 12]]; for (const [a, b, r] of L) oval(x + a * k, y + b * k, r * k + 1, r * k * 0.86 + 1, one(P[0])); for (const [a, b, r] of L) oval(x + a * k, y + b * k, r * k, r * k * 0.86, one(P[1])); for (const [a, b, r] of L) oval(x + (a - 1.5) * k, y + (b - 2.5) * k, r * k * 0.76, r * k * 0.62, one(P[2])); for (const [a, b, r] of L.slice(0, 3)) oval(x + (a - 3) * k, y + (b - 5) * k, r * k * 0.4, r * k * 0.28, one(P[3]));
  } else if (i === 1) {                                                         // 부러진 기둥
    const w = Math.round(9 * k), h = Math.round((22 + ((x * 7) % 18)) * k); pb.rect(x - w - 3, y - 6, w * 2 + 6, 8, P[0]); pb.rect(x - w - 2, y - 5, w * 2 + 4, 6, P[2]); pb.rect(x - w - 2, y - 5, w * 2 + 4, 1, P[3]);
    for (let c = -w; c < w; c++) { const top = h - Math.floor(hash(c >> 1, x) * 6 * k) - Math.abs(c) * 0.2, q = c < -w + 2 ? P[3] : ((c + w) % 5 === 4 ? P[1] : c > w - 4 ? P[1] : P[2]); pb.rect(x + c, Math.round(y - top) - 1, 1, 1, P[0]); pb.rect(x + c, Math.round(y - top), 1, Math.round(top) - 5, q); } pb.rect(x - w - 1, y - h + 7, 1, h - 12, P[0]); pb.rect(x + w, y - h + 7, 1, h - 12, P[0]);
  } else {                                                                      // 화로
    const w = Math.round(9 * k), h = Math.round(24 * k); pb.rect(x - 3, y - h, 7, h, P[0]); pb.rect(x - 2, y - h, 5, h - 1, P[2]); pb.rect(x - 2, y - h, 1, h - 1, P[3]); pb.rect(x - w - 1, y - 3, w * 2 + 3, 4, P[0]); pb.rect(x - w, y - 3, w * 2 + 1, 2, P[2]); oval(x + 0.5, y - h - 1, w + 2, 5 * k + 1, one(P[0])); oval(x + 0.5, y - h - 1, w, 4 * k, one(T.rim[0])); oval(x + 0.5, y - h - 2, w - 2, 3 * k, one(T.spark[0]));
    oval(x + 0.5, y - h - 7 * k, 6 * k, 9 * k, one(T.spark[0])); oval(x + 0.5, y - h - 5 * k, 3.4 * k, 6 * k, one(T.spark[1]));
  }
}
