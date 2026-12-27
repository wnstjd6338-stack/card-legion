// 마스코트 고양이. 식빵 굽는 자세로 앉아 앞발로만 버튼을 누른다. 캐릭터와 같은 2px 도트에 잉크 테두리.
const CELL = 2, PAL = { o: '#f0a04c', O: '#c4682c', w: '#fff0d8', p: '#f08c98', k: '#14101c', y: '#c8ec7c', r: '#d84848', g: '#f8d860' };
const HEAD = [
  '..o.........o..',
  '.ooo.......ooo.',
  '.opoooOoOooopo.',
  '.oppooOoOooppo.',
  'oooooooOooooooo',
  'OoooooooooooooO',
  'ooooooooooooooo',
  'OoooooopooooooO',
  'ooowwkwkwkwwooo',
  '.oowwwkwkwwwoo.',
  '..owwwwwwwwwo..',
];
/** 옆으로 길게 앉은 식빵: 다리는 모두 몸 밑에 넣었다. 머리(왼쪽) 뒤에 그린다 */
const LOAF = [
  '.......ooOOooOOooOo....',
  '.....oooooOoooOoooOoo..',
  '....ooooooOoooOoooOooo.',
  '...oooooooOoooOoooOoooo',
  '...oooooooooooooooooooo',
  '..ooooooooooooooooooooo',
  '..ooooooooooooooooooooo',
  '..owwwwoooooooooooooooo',
  '..wwwwwwooooooooooooooo',
  '..wwwwwwwooooooooooooo.',
  '...wwwwwwwwwwwwwwwwww..',
];
const ROWS = 16;

/**
 * (x, y) = 머리 가운데 아래의 바닥. paw = 앞발 자리 [칸 x, 칸 y] (없으면 몸 밑에 넣고 있다)
 * eyes = 'open' | 'shut' | 'joy' | 'sleepy', look = 눈동자 방향 [-1..1, -1..1], t = 시각
 */
export function drawCat(ctx, x, y, { look = [0, 0], eyes = 'open', paw = null, t = 0 } = {}) {
  const x0 = Math.round(x) - 15, y0 = Math.round(y) - ROWS * CELL;
  const cell = (a, b, c) => { ctx.fillStyle = c; ctx.fillRect(x0 + a * CELL, y0 + b * CELL, CELL, CELL); };
  /** 한 덩어리를 테두리와 함께 그린다: 앞에 있는 덩어리가 뒤를 잉크 선으로 가른다 */
  const layer = (put) => { const m = new Map(); put((a, b, c) => m.set(`${a},${b}`, [a, b, c])); for (const [a, b] of m.values()) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!m.has(`${a + i},${b + j}`)) cell(a + i, b + j, PAL.k); for (const [a, b, c] of m.values()) cell(a, b, PAL[c]); };
  const rows = (l, gx, gy) => (put) => l.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') put(gx + i, gy + j, c); }));
  layer(rows(LOAF, 2, ROWS - LOAF.length));
  // 몸에 감은 꼬리: 끝만 천천히 까딱인다
  const tip = Math.sin(t * 1.6) > 0.55 ? 1 : 0;
  layer((put) => { for (let i = 0; i < 12; i++) for (let q = 0; q < 2; q++) put(25 - i, ROWS - 2 + q - (i > 8 ? tip : 0), i > 8 || i % 5 === 3 ? 'O' : 'o'); });
  layer((put) => { for (let a = 4; a < 11; a++) put(a, 12, 'r'); put(7, 12, 'g'); put(7, 13, 'g'); });
  if (paw) {
    const [px, py] = paw, sx = 2, sy = 13, n = Math.ceil(Math.max(Math.abs(px - sx), Math.abs(py - sy), 1));
    layer((put) => { for (let i = 0; i <= n; i++) { const u = i / n, a = Math.round(sx + (px - sx) * u), b = Math.round(sy + (py - sy) * u); for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) put(a + p, b + q, i > n - 3 ? 'w' : i % 5 === 3 ? 'O' : 'o'); } });
  }
  layer(rows(HEAD, 0, 0));
  const eye = (c) => {
    const f = (a, b, w, h, col) => { ctx.fillStyle = PAL[col]; ctx.fillRect(x0 + (c + a) * CELL, y0 + (5 + b) * CELL, w * CELL, h * CELL); };
    if (eyes === 'shut') return f(0, 1, 3, 1, 'k');
    if (eyes === 'joy') { f(1, 0, 1, 1, 'k'); f(0, 1, 1, 1, 'k'); return f(2, 1, 1, 1, 'k'); }
    f(0, 0, 3, 3, 'y'); f(1 + Math.sign(Math.round(look[0])), look[1] > 0.4 ? 1 : 0, 1, 2, 'k'); if (eyes === 'sleepy') f(0, 0, 3, 1, 'k');
  };
  eye(3); eye(9);
  ctx.fillStyle = PAL.w; for (const s of [-1, 1]) for (const [b, l] of [[7, 2], [9, 3]]) ctx.fillRect(s < 0 ? x0 - l * CELL - 2 : x0 + 15 * CELL + 2, y0 + b * CELL, l * CELL, 1);
}
