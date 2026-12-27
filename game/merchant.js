// 떠돌이 상인: 제 몸보다 큰 가방을 메고 오른쪽에서 걸어온다. 캐릭터와 같은 2px 도트에 잉크 테두리.
import { CELL, SMALL } from './art.js';
const K = CELL * SMALL, PAL = { k: '#14101c', b: '#9c6838', B: '#744824', l: '#c8945c', s: '#f0c89c', S: '#d09c70', h: '#4c7c54', H: '#34583c', y: '#f0c050', c: '#5c78b0', C: '#40568c', w: '#f0e8d8', r: '#c84840', g: '#98a4b4', m: '#7c4c30' };
/** 가방: 말아 올린 담요, 덮개와 버클, 옆에 매단 냄비와 물약 */
const BAG = [
  '....rrrrrrrrrrrr....',
  '...rwrrwrrwrrwrrr...',
  '...rrwrrwrrwrrwrr...',
  '....BBBBBBBBBBBB....',
  '..llbbbbbbbbbbbbbb..',
  '.lbbbbbbbbbbbbbbbbB.',
  '.lbbbbbbbbbbbbbbbbB.',
  'lbbbbbbbbbbbbbbbbbBB',
  'lBBBBBBBBBBBBBBBBBBB',
  'lbbbbByyBbbbByyBbbbB',
  'lbbbbByyBbbbByyBbbbB',
  'lbbbbbBBbbbbbBBbbbbB',
  'lbblllllllbbbbbbbbbB',
  'lbblbbbbbBbbbbggggbB',
  'lbblbbbbbBbbbggggggB',
  '.bblbbbbbBbbbgCCCCgB',
  '.bbBBBBBBBbbbbggggB.',
  '..bbbbbbbbbbbbbbbB..',
  '...BBBBBBBBBBBBBB...',
];
/** 몸: 챙 넓은 모자, 둥근 코, 흰 수염, 푸른 외투 */
const BODY = [
  '.....hhhhh....',
  '....hhhhhhh...',
  '....HyyyyHH...',
  '.hhhhhhhhhhhh.',
  'HHHHHHHHHHHHHH',
  '...sssssssm...',
  '..ssksskssm...',
  '.SSsssssssm...',
  '..swwwwwwss...',
  '..wwwrwwwww...',
  '...wwwwwwww...',
  '...ccwwwwccc..',
  '..cccwwwcccC..',
  '..cccccccccC..',
  '..mmmyymmmmm..',
  '..cccccccccC..',
];

/** (x, y) = 발 가운데의 바닥. walk = 걸음 0..1 (서 있으면 null), t = 시각 */
export function drawMerchant(ctx, x, y, { walk = null, t = 0 } = {}) {
  const swing = walk === null ? 0 : Math.sin(walk * Math.PI * 2), bob = walk === null ? (Math.sin(t * 2.4) > 0.6 ? 1 : 0) : Math.abs(swing) > 0.6 ? 1 : 0, x0 = Math.round(x) - 8, y0 = Math.round(y) - 24;
  const cell = (a, b, c) => { ctx.fillStyle = c; const l = Math.round(a * K), o = Math.round(b * K); ctx.fillRect(x0 + l, y0 + o, Math.round((a + 1) * K) - l, Math.round((b + 1) * K) - o); };
  const layer = (rows, gx, gy) => { const m = new Map(); rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') m.set(`${gx + i},${gy + j}`, [gx + i, gy + j, c]); })); for (const [a, b] of m.values()) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!m.has(`${a + i},${b + j}`)) cell(a + i, b + j, PAL.k); for (const [a, b, c] of m.values()) cell(a, b, PAL[c]); };
  ctx.globalAlpha = 0.35; ctx.fillStyle = PAL.k; ctx.fillRect(x0 - 1, Math.round(y) - 1, 37, 3); ctx.globalAlpha = 1;
  const step = Math.round(swing * 2); layer(['mmm', 'mmm', 'BBBB'], 7 - step, 17); layer(['mmm', 'mmm', 'BBBB'], 3 + step, 17);
  layer(BAG, 9, -3 - bob + (swing > 0.6 ? 1 : 0)); layer(BODY, 0, 2 - bob);
  // 가방에 매단 등불이 걸음에 맞춰 흔들린다
  layer(['.g.', 'gyg', 'gyg', '.g.'], 28 + Math.round(swing), 6 - bob);
}
