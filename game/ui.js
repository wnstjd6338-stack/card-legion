// 640x360 픽셀 UI: 한글을 픽셀로 찍는 글자, 패널, 버튼, 카드, 아이콘. 게임 화면 위에 겹친 2D 캔버스에 그린다.
import { UNITS, TRAPS } from './data.js';
import { portrait } from './art.js';

export const W = 640, H = 360;
/** 작은 크기의 도트가 들어 있는 굴림이 있는가. 없는 기기(휴대폰, 맥)에서는 글자를 K배로 곱게 그린다. ?smooth는 확인용 */
const DOTS = (() => { const g = document.createElement('canvas').getContext('2d'), w = (f) => { g.font = `40px ${f}`; return g.measureText('가wiM10').width; }; return !/[?&]smooth/.test(location.search) && w('"Gulim",serif') === w('"Gulim",monospace'); })(), K = DOTS ? 1 : 3;
const FONT = `${DOTS ? '"Gulim","굴림","Dotum","돋움",' : ''}"Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR","Malgun Gothic",sans-serif`;
export const C = { ink: '#14101c', panel: '#221c30', panel2: '#30283f', line: '#a07848', text: '#f0ead8', dim: '#a89cb8', gold: '#f0c050', good: '#8cd868', bad: '#f07060', blue: '#78c0f0' };

const canvas = document.createElement('canvas');
canvas.width = W * K; canvas.height = H * K; canvas.id = 'ui';
export const ctx = canvas.getContext('2d'); ctx.scale(K, K);
ctx.imageSmoothingEnabled = false;

/** 마우스/터치 상태 (UI 픽셀 좌표). tap = 손가락을 끌지 않고 뗐다, used = 이번에 누른 것이 버튼이었다 */
export const ptr = { x: -1, y: -1, click: false, held: false, up: false, tap: false, used: false };
/** 손가락으로 쓰는 기기인가: 버튼이 커지고, 한 번 누르면 설명이 뜬다. 마우스를 쓰면 돌아온다 */
export let touch = matchMedia('(pointer: coarse)').matches;
const fits = []; let after = null;
/** 창 크기나 입력 방식이 바뀔 때마다 부른다 */
export const onFit = (f) => fits.push(f);
/** 브라우저는 손가락을 뗄 때만 전체 화면을 허락하므로 그때까지 미룬다 */
export const later = (f) => { if (touch && ptr.held) after = f; else f(); };
let hot = [];

export function mount() {
  const stage = document.createElement('div'); stage.id = 'stage'; Object.assign(stage.style, { position: 'fixed', transformOrigin: '0 0', overflow: 'hidden' });
  const view = document.getElementById('view'); document.body.prepend(stage); stage.append(view, canvas);
  Object.assign(canvas.style, { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', touchAction: 'none' }); Object.assign(view.style, { width: '100%', height: '100%' });
  const fit = () => {                                          // 정수 배율로 창이 80% 넘게 차면 그대로, 아니면 한 배율 크게 그려 줄인다
    const d = devicePixelRatio || 1, vw = innerWidth * d, vh = innerHeight * d, f = Math.min(vw / W, vh / H) || 1, lo = Math.floor(f), s = lo >= f * 0.8 ? lo : Math.ceil(f), k = lo >= f * 0.8 ? 1 : f / s;
    Object.assign(stage.style, { width: `${(W * s) / d}px`, height: `${(H * s) / d}px`, transform: `scale(${k})`, left: `${Math.floor((vw - W * s * k) / 2) / d}px`, top: `${Math.floor((vh - H * s * k) / 2) / d}px` });
    canvas.style.imageRendering = K > 1 ? 'auto' : 'pixelated'; for (const f of fits) f();
  }; addEventListener('resize', fit); visualViewport?.addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 300)); fit();
  const at = (e) => { const r = canvas.getBoundingClientRect(); ptr.x = ((e.clientX - r.left) / r.width) * W; ptr.y = ((e.clientY - r.top) / r.height) * H; };
  // 손가락: 끌지 않고 떼면 그 자리에 머문 것으로 쳐서 설명이 남고, 같은 곳을 다시 누르면 사라진다
  let from = null, stuck = null;
  canvas.addEventListener('pointermove', (e) => { if (!e.isPrimary) return; at(e); if (from && Math.hypot(ptr.x - from.x, ptr.y - from.y) > 8) from.far = true; });
  canvas.addEventListener('pointerdown', (e) => { if (!e.isPrimary) return; const t = e.pointerType !== 'mouse'; if (t !== touch) { touch = t; fit(); } at(e); from = { x: ptr.x, y: ptr.y, far: false, again: !!stuck && Math.hypot(ptr.x - stuck.x, ptr.y - stuck.y) < 14 }; stuck = null; ptr.used = false; try { canvas.setPointerCapture(e.pointerId); } catch { /* 합성 입력 */ } ptr.click = ptr.held = true; ptr.now?.(); });
  const up = (e) => {
    if (!ptr.held || !e.isPrimary) return; if (e.type === 'pointercancel') { ptr.x = ptr.y = -1; after = null; } else at(e); ptr.tap = touch && e.type === 'pointerup' && !from?.far; ptr.held = false; ptr.up = true; const f = after; after = null; f?.(); ptr.now?.();
    if (touch) { if (ptr.tap && !ptr.used && !from.again) stuck = { x: ptr.x, y: ptr.y }; else ptr.x = ptr.y = -1; } ptr.tap = false;
  }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { if (!ptr.held && !touch) ptr.x = ptr.y = -1; }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

// ---- 글자 ------------------------------------------------------------------------------------------------------
const glyphs = new Map(), scratch = document.createElement('canvas'), sx = scratch.getContext('2d', { willReadFrequently: true });
/** 한 줄을 또렷한 픽셀로 (반투명 가장자리를 잘라낸다) */
function raster(str, size, bold) {
  const k = `${size}${bold ? 'b' : ''}|${str}`; let g = glyphs.get(k);
  if (g) return g;
  const font = `${bold ? 'bold ' : ''}${size * K}px ${FONT}`;
  sx.font = font;
  const w = Math.max(1, Math.ceil(sx.measureText(str).width / K) + 2), h = size + 5;
  scratch.width = w * K; scratch.height = h * K; sx.font = font; sx.textBaseline = 'alphabetic'; sx.fillStyle = '#fff'; sx.fillText(str, K, size * K);
  const d = sx.getImageData(0, 0, w * K, h * K);
  if (DOTS) for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 105 ? 255 : 0;
  const c = document.createElement('canvas'); c.width = w * K; c.height = h * K; c.getContext('2d').putImageData(d, 0, 0);
  g = { c, w, h, tint: new Map() };
  if (glyphs.size > 1500) glyphs.clear();
  glyphs.set(k, g);
  return g;
}
function tinted(g, color) {
  let t = g.tint.get(color);
  if (!t) { t = document.createElement('canvas'); t.width = g.c.width; t.height = g.c.height; const x = t.getContext('2d'); x.drawImage(g.c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, t.width, t.height); g.tint.set(color, t); }
  return t;
}
/** @param {{ size?: number, color?: string, align?: 'left'|'center'|'right', bold?: boolean, shadow?: string|null, scale?: number }} o  y = 글자 윗선 */
export function text(str, x, y, o = {}) {
  const { size = 12, color = C.text, align = 'left', bold = false, shadow = C.ink, scale = 1 } = o, g = raster(String(str), DOTS ? size : size * scale, bold), z = DOTS ? scale : 1, w = g.w * z;
  const px = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x), py = Math.round(y - 2 * scale);
  if (shadow) ctx.drawImage(tinted(g, shadow), px + scale, py + scale, w, g.h * z);
  ctx.drawImage(tinted(g, color), px, py, w, g.h * z);
  return w;
}
const width = (s, size = 12) => raster(s, size, false).w;
export const wide = width;
/** 단어 단위 줄바꿈 */
export function wrap(str, max, size = 12) {
  const out = [];
  for (const para of str.split('\n')) { let line = ''; for (const word of para.split(' ')) { const t = line ? `${line} ${word}` : word; if (line && width(t, size) > max) { out.push(line); line = word; } else line = t; } out.push(line); }
  return out;
}

// ---- 도형 ------------------------------------------------------------------------------------------------------
export const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const tones = new Map();
/** 색을 밝게(k > 0) 또는 어둡게(k < 0) */
export function tone(hex, k) { const key = hex + k; let v = tones.get(key); if (!v) { const n = parseInt(hex.slice(1), 16), f = (c) => Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k)); v = `#${((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0')}`; tones.set(key, v); } return v; }
/** 모서리를 c칸씩 깎은 사각형 */
const cut = (x, y, w, h, c, col) => { ctx.fillStyle = col; for (let i = 0; i < c; i++) { ctx.fillRect(x + c - i, y + i, w - 2 * (c - i), 1); ctx.fillRect(x + c - i, y + h - 1 - i, w - 2 * (c - i), 1); } ctx.fillRect(x, y + c, w, h - 2 * c); };
let weave = null;
/** 은은한 마름모 무늬 */
const cloth = () => { if (!weave) { const c = document.createElement('canvas'); c.width = c.height = 12; const g = c.getContext('2d'); g.fillStyle = '#ffffff'; for (let i = 0; i < 12; i++) { g.fillRect(i, Math.abs(6 - i), 1, 1); g.fillRect(i, (12 - Math.abs(6 - i)) % 12, 1, 1); } weave = ctx.createPattern(c, 'repeat'); } return weave; };
/** 금속 모서리 장식 */
function corner(x, y, sx, sy, edge) {
  const p = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(sx > 0 ? x + a : x - a - w, sy > 0 ? y + b : y - b - h, w, h); };
  p(-2, -2, 13, 6, C.ink); p(-2, -2, 6, 13, C.ink); p(-1, -1, 11, 4, tone(edge, -0.25)); p(-1, -1, 4, 11, tone(edge, -0.25)); p(-1, -1, 11, 2, edge); p(-1, -1, 2, 11, edge); p(-1, -1, 10, 1, tone(edge, 0.45)); p(0, 0, 5, 5, C.ink); p(1, 1, 3, 3, tone(edge, 0.25)); p(1, 1, 1, 1, '#ffffff');
}
/**
 * 틀. 큰 것은 금속 테두리와 모서리 장식, 무늬가 있는 바탕. 작은 것은 얇은 금속 테두리
 * @param {{ fill?: string, edge?: string, alpha?: number, glow?: boolean }} o
 */
export function panel(x, y, w, h, o = {}) {
  const { fill = C.panel, edge = C.line, alpha = 0.94, glow } = o, a0 = ctx.globalAlpha, big = Math.min(w, h) >= 26; x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (glow) { ctx.globalAlpha = a0 * 0.45; cut(x - 3, y - 3, w + 6, h + 6, 3, '#fff0b0'); ctx.globalAlpha = a0; }
  if (!big) { cut(x - 1, y - 1, w + 2, h + 2, 2, C.ink); cut(x, y, w, h, 1, edge); rect(x + 1, y + h - 1, w - 2, 1, tone(edge, -0.4)); rect(x + 1, y + 1, w - 2, h - 2, fill); rect(x + 1, y + 1, w - 2, 1, tone(fill, 0.16)); rect(x + 1, y + h - 2, w - 2, 1, tone(fill, -0.3)); return; }
  const m = 3, iw = w - 2 * m, ih = h - 2 * m;
  if (alpha < 1) { ctx.globalAlpha = a0 * alpha; rect(x + m, y + m, iw, ih, fill); ctx.globalAlpha = a0; } else { ctx.globalAlpha = a0 * 0.35; cut(x + 1, y + 3, w, h, 2, '#000000'); ctx.globalAlpha = a0; rect(x + m, y + m, iw, ih, fill); }
  ctx.globalAlpha = a0 * 0.5; for (let i = 0; i < 4; i++) { rect(x + m, y + m + Math.floor((ih * i) / 4), iw, Math.ceil(ih / 4), tone(fill, [0.12, 0.04, -0.12, -0.28][i])); }
  ctx.globalAlpha = a0 * 0.035; ctx.fillStyle = cloth(); ctx.fillRect(x + m, y + m, iw, ih); ctx.globalAlpha = a0;
  const line = (d, tl, br) => { rect(x + d, y + d, w - 2 * d, 1, tl); rect(x + d, y + d, 1, h - 2 * d, tl); rect(x + d, y + h - 1 - d, w - 2 * d, 1, br); rect(x + w - 1 - d, y + d, 1, h - 2 * d, br); };
  rect(x + 1, y - 1, w - 2, 1, C.ink); rect(x + 1, y + h, w - 2, 1, C.ink); rect(x - 1, y + 1, 1, h - 2, C.ink); rect(x + w, y + 1, 1, h - 2, C.ink);
  line(0, tone(edge, 0.35), tone(edge, -0.35)); line(1, edge, tone(edge, -0.5)); line(2, C.ink, C.ink); rect(x + m, y + m, iw, 1, tone(fill, 0.22));
  if (w >= 70 && h >= 40) { corner(x, y, 1, 1, edge); corner(x + w, y, -1, 1, edge); corner(x, y + h, 1, -1, edge); corner(x + w, y + h, -1, -1, edge); }
}
/** 그림을 넣는 움푹한 칸 */
export function well(x, y, w, h, edge = C.line) { rect(x, y, w, h, C.ink); rect(x + 1, y + 1, w - 2, h - 2, '#181422'); rect(x + 1, y + 1, w - 2, 2, '#0e0a14'); rect(x, y + h, w, 1, tone(edge, -0.1)); }
/** 화면 제목: 양끝이 갈라진 붉은 띠 */
export function banner(str, cx, y) {
  const w = Math.ceil((wide(str) + 44) / 2) * 2, x = Math.round(cx - w / 2), h = 20;
  for (const s of [-1, 1]) for (let j = 0; j < 16; j++) { const n = 16 - Math.round(Math.abs(j - 7.5) < 4 ? (4 - Math.abs(j - 7.5)) * 1.6 : 0), a = s < 0 ? x - n + 2 : x + w - 2; rect(a - 1, y + 5 + j, n + 2, 1, C.ink); if (j && j < 15) rect(a, y + 5 + j, n, 1, j < 3 || j > 12 ? '#b8842c' : '#5c1c20'); }
  cut(x - 1, y - 1, w + 2, h + 2, 1, C.ink); rect(x, y, w, h, '#8c2c2c'); rect(x, y, w, 7, '#a83c34'); rect(x, y + 14, w, 6, '#702024'); rect(x, y + 1, w, 1, '#f0c050'); rect(x, y + h - 2, w, 1, '#c08830'); for (const a of [x + 6, x + w - 9]) { rect(a, y + 8, 3, 3, '#f0c050'); rect(a, y + 8, 1, 1, '#fff4c0'); }
  text(str, cx + 1, y + 5, { align: 'center', color: '#fff0c8' });
}export const inside = (x, y, w, h) => ptr.x >= x && ptr.x < x + w && ptr.y >= y && ptr.y < y + h;
/** 버튼. 눌렸으면 true */
export function button(label, x, y, w, h, o = {}) {
  const m = touch ? 2 : 0, over = inside(x - m, y - m, w + 2 * m, h + 2 * m) && !o.off && (!touch || ptr.held); if (over && ptr.click) ptr.used = true;
  hot.push(over);
  const down = over && ptr.held, lip = h >= 22 ? 3 : 2, fill = o.off ? '#2a2436' : over ? tone(o.fill ?? '#4c3c70', 0.14) : o.fill ?? '#4c3c70', trim = o.off ? '#4a4260' : over ? '#ffe08c' : o.fill ? '#e0a848' : '#a08cc8', yy = Math.round(y) + (down ? lip - 1 : 0), hh = Math.round(h) - lip; x = Math.round(x); w = Math.round(w);
  if (over) { ctx.globalAlpha = 0.35; cut(x - 3, y - 3, w + 6, h + 6, 4, '#ffe08c'); ctx.globalAlpha = 1; }
  cut(x - 1, Math.round(y) - 1 + (down ? lip - 1 : 0), w + 2, Math.round(h) + 2 - (down ? lip - 1 : 0), 3, C.ink); cut(x, yy + 2, w, Math.round(y) + Math.round(h) - yy - 2, 2, tone(fill, -0.55)); cut(x, yy, w, hh, 2, trim); rect(x + 2, yy + hh - 1, w - 4, 1, tone(trim, -0.4));
  cut(x + 1, yy + 1, w - 2, hh - 2, 1, tone(fill, -0.45)); rect(x + 2, yy + 2, w - 4, hh - 4, fill); rect(x + 2, yy + 2, w - 4, Math.floor((hh - 4) * 0.42), tone(fill, 0.13)); rect(x + 2, yy + 2, w - 4, 1, tone(fill, 0.34)); rect(x + 2, yy + hh - 4, w - 4, 2, tone(fill, -0.2));
  if (w >= 74 && hh >= 17) for (const a of [x + 4, x + w - 7]) { const b = yy + (hh >> 1); rect(a, b - 1, 3, 3, C.ink); rect(a + 1, b - 2, 1, 5, C.ink); rect(a + 1, b - 1, 1, 3, trim); rect(a, b, 3, 1, trim); }
  text(label, x + w / 2 + 1, yy + (hh - 12) / 2, { align: 'center', color: o.off ? '#6c6280' : over ? '#fffbe8' : '#fff0d8' });
  return over && ptr.click;
}
/** 대기화면의 큰 명패: 양끝이 뾰족한 금테 판. sub = 오른쪽 작은 글씨 */
export function plaque(label, id, x, y, w, h, o = {}) {
  const over = inside(x - 6, y, w + 12, h) && (!touch || ptr.held); hot.push(over); if (over && ptr.click) ptr.used = true; const base = o.main ? '#8c3028' : '#3c3468', fill = over ? tone(base, 0.16) : base, gold = over ? '#ffe49c' : o.main ? '#f0c050' : '#c89c50', yy = y + (over && ptr.held ? 2 : 0), grow = over ? 4 : 0, half = (h - 1) / 2;
  const row = (j, d, col) => { const n = Math.round(Math.abs(j - half) * 0.55) + d - grow; ctx.fillStyle = col; ctx.fillRect(x + n, yy + j, w - 2 * n, 1); };
  if (over) { ctx.globalAlpha = 0.22; for (let j = -4; j < h + 4; j++) row(j, -7, '#ffe08c'); ctx.globalAlpha = 1; }
  for (let j = -1; j <= h + 2; j++) row(j, -2, C.ink); for (let j = 0; j < h; j++) row(j, 0, j < 2 ? tone(gold, 0.4) : j > h - 3 ? tone(gold, -0.45) : gold); for (let j = 2; j < h - 2; j++) row(j, 3, C.ink);
  for (let j = 3; j < h - 3; j++) { const u = (j - 3) / (h - 7); row(j, 5, tone(fill, u < 0.12 ? 0.3 : u < 0.45 ? 0.1 : u < 0.8 ? -0.08 : -0.26)); }
  for (const s of [0, 1]) { const a = s ? x + w + grow : x - grow, b = yy + Math.round(half); for (let j = -5; j <= 5; j++) { const n = 5 - Math.abs(j); rect(a - n - 1, b + j, n * 2 + 3, 1, C.ink); } for (let j = -4; j <= 4; j++) { const n = 4 - Math.abs(j); rect(a - n, b + j, n * 2 + 1, 1, j < 0 ? tone(gold, 0.35) : gold); } rect(a - 1, b - 1, 3, 3, o.main ? '#e04040' : '#58a0e0'); rect(a - 1, b - 1, 1, 1, '#ffffff'); }
  const cy = yy + Math.round(half), s = o.main ? 2 : 1; rect(x + 18 - 2, cy - 7 * s - 2, 14 * s + 4, 14 * s + 4, C.ink); rect(x + 17, cy - 7 * s - 1, 14 * s + 2, 14 * s + 2, tone(fill, -0.45)); icon(id, x + 18, cy - 7 * s, s);
  text(label, x + w / 2 + (o.main ? (o.sub ? -6 : 12) : o.sub ? -8 : 4), cy - 7, { align: 'center', size: o.main ? 14 : 12, bold: o.main, color: over ? '#fffbe8' : '#fff0d0' }); if (o.sub) { text(o.sub, x + w - 18, cy - 5, { size: 11, align: 'right', color: '#90d0fc' }); }
  return over && ptr.click;
}let tips = [];
/** stats = [바뀐 뒤의 능력치, 바뀌기 전의 능력치]: 있으면 제목 아래에 막대로 보여준다 */
export const tip = (title, body, x, y, color = C.gold, stats = null) => tips.push({ title, body, x, y, color, stats });
/** 능력치 막대. of = 막대가 차는 정도(0..1). 차이가 커서 제곱근으로 줄인다 */
const STATS = [
  ['체력', '#74c850', (s) => Math.sqrt(s.hp / 2500), (s) => String(Math.round(s.hp))], ['공격력', '#f07050', (s) => Math.sqrt(s.atk / 500), (s) => String(Math.round(s.atk))], ['속도', '#f0c050', (s) => Math.sqrt(s.as / 5), (s) => `${s.as.toFixed(1)}/초`],
  ['사거리', '#78c0f0', (s) => Math.sqrt(s.range / 460), (s) => (s.range > 380 ? '전장' : s.range > 220 ? '길다' : s.range > 60 ? '보통' : '근접')],
];
export const BAR_H = 12;
/** 능력치 네 줄을 막대로. 늘어난 몫은 초록으로, 줄어든 몫은 붉게 보인다 */
export function bars(s, base, x, y, w) {
  const bx = x + 38, bw = w - 38 - 36;
  STATS.forEach(([name, col, of, say], i) => {
    const yy = y + i * BAR_H, full = Math.round(Math.min(1, of(s)) * (bw - 2)), own = base ? Math.min(full, Math.round(Math.min(1, of(base)) * (bw - 2))) : full;
    text(name, x, yy, { size: 11, color: C.dim }); rect(bx, yy + 2, bw, 8, C.ink); rect(bx + 1, yy + 3, bw - 2, 6, '#3a3148'); rect(bx + 1, yy + 3, own, 6, col); rect(bx + 1, yy + 3, own, 2, tone(col, 0.35));
    const was = base ? Math.round(Math.min(1, of(base)) * (bw - 2)) : full; if (was > full) rect(bx + 1 + full, yy + 3, was - full, 6, '#84303c'); if (full > own) { rect(bx + 1 + own, yy + 3, full - own, 6, C.good); rect(bx + 1 + own, yy + 3, full - own, 2, tone(C.good, 0.4)); } for (let k = 1; k < 5; k++) rect(bx + 1 + Math.round(((bw - 2) * k) / 5), yy + 3, 1, 6, C.ink);
    text(say(s), x + w, yy, { size: 11, align: 'right' });
  });
}
/** 지금 떠 있는 설명의 제목 */
export const tipNow = () => tips.at(-1)?.title ?? '';
export function begin() { ctx.clearRect(0, 0, W, H); hot = []; tips = []; }
export function end() {
  for (const t of tips.slice(-1)) {
    const lines = wrap(t.body, 190, 11), top = t.stats ? 4 * BAR_H + 3 : 0, w = Math.max(t.stats ? 158 : 0, width(t.title), ...lines.map((l) => width(l, 11))) + 20, h = 27 + top + lines.length * 13;
    const x = Math.max(2, Math.min(W - w - 2, t.x - w / 2)), y = t.y - h < 2 ? t.y + 22 : t.y - h;
    panel(x, y, w, h, { edge: t.color, alpha: 1 }); text(t.title, x + 9, y + 8, { color: t.color }); if (t.stats) bars(...t.stats, x + 10, y + 23, w - 20); lines.forEach((l, i) => text(l, x + 9, y + 22 + top + i * 13, { size: 11 }));
  }
  canvas.style.cursor = hot.some(Boolean) ? 'pointer' : 'default';
  ptr.click = ptr.up = false;
}
/** 누를 수 있는 것 위에 있다. keep = 눌러도 설명을 남긴다 */
export const point = (keep) => { hot.push(true); if (ptr.click && !keep) ptr.used = true; };

// ---- 아이콘 (14x14) ----------------------------------------------------------------------------------------------
const I = {
  gear: (p) => { p(6, 0, 2, 14, '#c0c8d4'); p(0, 6, 14, 2, '#c0c8d4'); p(2, 2, 2, 2, '#c0c8d4'); p(10, 2, 2, 2, '#98a4b4'); p(2, 10, 2, 2, '#98a4b4'); p(10, 10, 2, 2, '#98a4b4'); p(3, 3, 8, 8, '#c0c8d4'); p(3, 9, 8, 2, '#98a4b4'); p(5, 5, 4, 4, '#14101c'); p(4, 3, 4, 1, '#ffffff'); },
  soul: (p) => { p(6, 0, 2, 2, '#c0f0ff'); p(4, 2, 6, 2, '#90d8fc'); p(2, 4, 10, 4, '#58a8e8'); p(4, 8, 6, 3, '#3c78c0'); p(6, 11, 2, 2, '#2c5894'); p(4, 4, 2, 3, '#e0f8ff'); },
  restart: (p, l) => { l(3, 3, 9, 3, '#8cd868', 2); l(10, 4, 10, 8, '#8cd868', 2); l(3, 10, 9, 10, '#5ca048', 2); l(2, 6, 2, 10, '#5ca048', 2); l(2, 1, 2, 5, '#8cd868', 1); l(1, 3, 4, 1, '#8cd868', 1); },
  atk: (p, l) => { l(4, 9, 11, 2, '#d4dee8', 2); l(5, 10, 12, 3, '#98a8b8', 1); l(2, 7, 6, 11, '#f0c050', 2); p(1, 11, 2, 2, '#8c6038'); p(12, 1, 1, 1, '#ffffff'); },
  as: (p, l) => { l(2, 4, 6, 7, '#f0c050', 2); l(6, 7, 2, 10, '#f0c050', 2); l(7, 4, 11, 7, '#fce078', 2); l(11, 7, 7, 10, '#fce078', 2); },
  hp: (p) => { p(2, 4, 4, 4, '#e85048'); p(7, 4, 4, 4, '#e85048'); p(3, 3, 2, 1, '#f08070'); p(8, 3, 2, 1, '#e85048'); p(3, 7, 7, 2, '#e85048'); p(4, 9, 5, 1, '#c83c34'); p(5, 10, 3, 1, '#c83c34'); p(6, 11, 1, 1, '#841c24'); },
  ward: (p) => { p(4, 1, 6, 1, '#a8d8fc'); p(2, 3, 1, 7, '#a8d8fc'); p(11, 3, 1, 7, '#a8d8fc'); p(3, 2, 1, 1, '#a8d8fc'); p(10, 2, 1, 1, '#a8d8fc'); p(4, 11, 6, 1, '#78c0f0'); p(3, 10, 1, 1, '#78c0f0'); p(10, 10, 1, 1, '#78c0f0'); p(6, 4, 2, 5, '#e0f0fc'); p(5, 5, 4, 2, '#e0f0fc'); },
  echo: (p, l) => { l(2, 10, 8, 4, '#705888', 2); l(4, 11, 10, 5, '#a878d0', 2); l(6, 12, 12, 6, '#e0c0fc', 2); },
  grail: (p) => { p(3, 2, 8, 2, '#c83c34'); p(3, 3, 8, 4, '#dca030'); p(4, 7, 6, 1, '#dca030'); p(6, 8, 2, 3, '#9c6418'); p(4, 11, 6, 1, '#fce078'); },
  dart: (p, l) => { l(2, 11, 8, 5, '#e8eef4', 1); l(4, 8, 7, 5, '#c89c50', 3); p(8, 3, 4, 3, '#e04a40'); p(8, 1, 2, 4, '#f07060'); p(9, 4, 4, 2, '#a83028'); p(1, 12, 1, 1, '#ffffff'); },
  trapdart: (p, l) => { l(2, 11, 8, 5, '#e8eef4', 1); l(4, 8, 7, 5, '#80888c', 3); p(8, 3, 4, 3, '#58b060'); p(8, 1, 2, 4, '#8cd868'); p(9, 4, 4, 2, '#34783c'); p(8, 10, 5, 2, '#98a4b4'); for (const x of [8, 10, 12]) p(x, 8, 1, 2, '#e0e8f0'); },
  shield: (p) => { p(2, 1, 10, 7, '#f0c050'); p(3, 8, 8, 2, '#f0c050'); p(4, 10, 6, 1, '#d09030'); p(5, 11, 4, 1, '#d09030'); p(6, 12, 2, 1, '#d09030'); p(3, 2, 4, 6, '#90c4f8'); p(7, 2, 4, 6, '#5088d0'); p(4, 8, 3, 2, '#90c4f8'); p(7, 8, 3, 2, '#5088d0'); p(6, 3, 2, 6, '#ffffff'); p(4, 5, 6, 2, '#ffffff'); },
  luck: (p) => { for (const [x, y] of [[2, 1], [7, 1], [2, 6], [7, 6]]) { p(x, y + 1, 5, 3, '#58b848'); p(x + 1, y, 3, 5, '#58b848'); p(x + 1, y + 1, 2, 1, '#b4f088'); } p(6, 5, 2, 2, '#34783c'); p(7, 10, 1, 2, '#34783c'); p(8, 11, 2, 2, '#34783c'); },
  double: (p) => { const c = '#fce078'; for (const [x, y, w, h] of [[4, 0, 6, 1], [4, 13, 6, 1], [0, 4, 1, 6], [13, 4, 1, 6], [2, 1, 2, 1], [10, 1, 2, 1], [2, 12, 2, 1], [10, 12, 2, 1], [1, 2, 1, 2], [12, 2, 1, 2], [1, 10, 1, 2], [12, 10, 1, 2]]) p(x, y, w, h, c); p(4, 3, 6, 2, '#ffffff'); p(8, 5, 2, 1, '#ffffff'); p(4, 6, 6, 2, '#ffffff'); p(4, 8, 2, 1, '#ffffff'); p(4, 9, 6, 2, '#ffffff'); },
  triple: (p) => { const c = '#ff98a0'; for (const [x, y, w, h] of [[4, 0, 6, 1], [4, 13, 6, 1], [0, 4, 1, 6], [13, 4, 1, 6], [2, 1, 2, 1], [10, 1, 2, 1], [2, 12, 2, 1], [10, 12, 2, 1], [1, 2, 1, 2], [12, 2, 1, 2], [1, 10, 1, 2], [12, 10, 1, 2]]) p(x, y, w, h, c); p(4, 3, 6, 2, '#ffffff'); p(8, 5, 2, 1, '#ffffff'); p(5, 6, 5, 2, '#ffffff'); p(8, 8, 2, 1, '#ffffff'); p(4, 9, 6, 2, '#ffffff'); },
  again: (p) => { p(2, 1, 10, 12, '#d4dee8'); p(1, 2, 12, 10, '#d4dee8'); p(2, 1, 10, 1, '#ffffff'); p(1, 2, 1, 9, '#ffffff'); p(2, 12, 10, 1, '#8898ac'); p(12, 3, 1, 9, '#8898ac'); for (const [x, y] of [[3, 3], [9, 3], [6, 6], [3, 9], [9, 9]]) p(x, y, 2, 2, x === 6 ? '#e04a40' : '#28303c'); },
  echodart: (p) => { for (let i = 0; i < 7; i++) p(3 + i, 10 - i, 2, 2, '#e8eef4'); p(9, 2, 4, 3, '#f0c050'); p(1, 12, 2, 1, '#ffffff'); for (const [x, y, w, h] of [[1, 3, 1, 4], [2, 2, 3, 1], [10, 12, 3, 1], [12, 8, 1, 4]]) p(x, y, w, h, '#78c0f0'); },
  oneway: (p) => { p(6, 4, 2, 10, '#f0ead8'); p(5, 3, 4, 2, '#f0ead8'); p(4, 4, 6, 1, '#f0ead8'); p(3, 5, 8, 1, '#f0ead8'); p(6, 0, 2, 2, '#fce078'); p(1, 9, 2, 5, '#c86848'); p(11, 9, 2, 5, '#c86848'); },
  glass: (p) => { p(2, 1, 10, 7, '#a8f0f8'); p(3, 8, 8, 2, '#a8f0f8'); p(5, 10, 4, 2, '#78c8d8'); p(6, 12, 2, 1, '#78c8d8'); p(3, 2, 2, 5, '#ffffff'); for (const [x, y] of [[8, 1], [7, 3], [8, 5], [6, 7], [7, 9]]) p(x, y, 1, 2, '#14101c'); },
  trapper: (p) => { p(1, 9, 12, 3, '#98a4b4'); for (const x of [1, 5, 9]) { p(x + 1, 4, 1, 2, '#f4f0e0'); p(x, 6, 3, 3, '#f4f0e0'); } p(1, 12, 12, 1, '#5c6470'); p(3, 1, 3, 1, '#fce078'); p(8, 1, 3, 1, '#fce078'); p(6, 2, 2, 1, '#fce078'); },
  gambler: (p) => { for (const [x, y, c] of [[1, 3, '#d8c8e8'], [4, 1, '#f0e8f8'], [7, 3, '#ffffff']]) { p(x - 1, y - 1, 8, 11, '#14101c'); p(x, y, 6, 9, c); } p(9, 5, 2, 1, '#e04a50'); p(8, 6, 4, 2, '#e04a50'); p(9, 8, 2, 1, '#e04a50'); },
  restock: (p) => { for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) { const q = Math.hypot(x - 6.5, y - 6.5), a = (Math.atan2(x - 6.5, 6.5 - y) / 6.2832 + 1) % 1; if (q > 3.9 && q < 6.3 && (a < 0.25 || (a > 0.5 && a < 0.75))) p(x, y, 1, 1, a < 0.25 ? '#a8f078' : '#78d0f8'); } for (let i = 0; i < 4; i++) { p(8 + i, 7 + i, 7 - i * 2, 1, '#a8f078'); p(-1 + i, 6 - i, 7 - i * 2, 1, '#78d0f8'); } },
  celldrop: (p) => { wheel(p, (a) => a > 0.02 && a < 0.23); for (let i = 0; i < 5; i++) { p(8 + i, 1 + i, 2, 1, '#ff5858'); p(12 - i, 1 + i, 2, 1, '#ff5858'); } },
  cellcopy: (p) => { wheel(p, () => false); p(7, 7, 7, 7, '#14101c'); p(10, 8, 1, 5, '#a8f078'); p(8, 10, 5, 1, '#a8f078'); p(9, 8, 3, 5, '#58b848'); p(8, 9, 5, 3, '#58b848'); p(10, 8, 1, 5, '#d4ffb0'); p(8, 10, 5, 1, '#d4ffb0'); },
  offer: (p) => { p(1, 5, 12, 8, '#a87444'); p(1, 5, 12, 2, '#c8945c'); p(1, 11, 12, 2, '#74502c'); p(2, 1, 4, 4, '#5aa8f0'); p(8, 1, 4, 4, '#b878f0'); p(5, 3, 4, 4, '#f0c050'); p(2, 1, 4, 1, '#c0e0ff'); p(8, 1, 4, 1, '#e8d0ff'); p(5, 3, 4, 1, '#fff0b0'); p(6, 8, 2, 3, '#f0c050'); },
  spike: (p) => { p(1, 10, 12, 3, '#74502c'); p(1, 10, 12, 1, '#a87444'); for (const [x, h] of [[2, 6], [6, 8], [10, 6]]) { p(x, 10 - h, 1, h, '#ffffff'); p(x + 1, 11 - h, 1, h - 1, '#98a4b4'); p(x - 1, 8, 1, 2, '#c0c8d4'); } },
  fire: (p) => { p(6, 0, 2, 3, '#f07040'); p(4, 3, 6, 3, '#f07040'); p(2, 5, 10, 6, '#e05028'); p(3, 11, 8, 2, '#b83034'); p(5, 6, 4, 6, '#f8b048'); p(6, 8, 2, 4, '#fff0b0'); p(10, 3, 1, 2, '#f8b048'); p(3, 3, 1, 1, '#f8b048'); },
  ice: (p, l) => { l(7, 1, 7, 12, '#e0f0fc', 1); l(2, 4, 12, 9, '#a8d8fc', 1); l(12, 4, 2, 9, '#a8d8fc', 1); p(6, 6, 3, 2, '#ffffff'); p(5, 2, 1, 1, '#a8d8fc'); p(9, 2, 1, 1, '#a8d8fc'); p(5, 11, 1, 1, '#a8d8fc'); p(9, 11, 1, 1, '#a8d8fc'); },
  tar: (p) => { p(2, 7, 10, 5, '#3c2c20'); p(1, 8, 12, 3, '#3c2c20'); p(3, 7, 6, 1, '#8c6c48'); p(4, 3, 2, 5, '#3c2c20'); p(9, 5, 2, 3, '#3c2c20'); p(4, 3, 1, 2, '#8c6c48'); p(3, 9, 2, 1, '#c8a468'); p(8, 10, 3, 1, '#5c4430'); },
  curse: (p) => { p(4, 1, 6, 1, '#d49cfc'); p(4, 12, 6, 1, '#d49cfc'); p(1, 4, 1, 6, '#d49cfc'); p(12, 4, 1, 6, '#d49cfc'); p(2, 2, 2, 2, '#d49cfc'); p(10, 2, 2, 2, '#d49cfc'); p(2, 10, 2, 2, '#d49cfc'); p(10, 10, 2, 2, '#d49cfc'); p(4, 4, 6, 4, '#f0ead4'); p(5, 8, 4, 2, '#f0ead4'); p(5, 5, 1, 2, '#481c74'); p(8, 5, 1, 2, '#481c74'); },
  gold: (p) => { p(4, 2, 6, 10, '#f0c050'); p(3, 3, 8, 8, '#f0c050'); p(4, 3, 2, 7, '#fce48c'); p(6, 5, 2, 4, '#a86c18'); },
  fight: (p, l) => { l(2, 2, 10, 10, '#d4dce4', 1); l(3, 2, 11, 10, '#98a8b8', 1); l(11, 2, 3, 10, '#d4dce4', 1); p(1, 10, 3, 3, '#8c6038'); p(10, 10, 3, 3, '#8c6038'); },
  elite: (p) => { p(3, 3, 8, 6, '#f07060'); p(1, 1, 2, 4, '#f0ead4'); p(11, 1, 2, 4, '#f0ead4'); p(4, 9, 6, 3, '#c04038'); p(4, 5, 2, 2, C.ink); p(8, 5, 2, 2, C.ink); },
  boss: (p) => { p(2, 3, 10, 7, '#e04050'); p(1, 0, 2, 4, '#f0ead4'); p(11, 0, 2, 4, '#f0ead4'); p(3, 1, 8, 2, '#f0c050'); p(3, 5, 3, 2, '#fce078'); p(8, 5, 3, 2, '#fce078'); p(4, 10, 6, 2, '#a02838'); p(5, 9, 1, 2, '#f0ead4'); p(8, 9, 1, 2, '#f0ead4'); },
};
/** 작은 다트판. gone(각도 0..1)이 참인 곳은 비운다 */
function wheel(p, gone) { for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) { const q = Math.hypot(x - 6.5, y - 6.5), a = (Math.atan2(x - 6.5, 6.5 - y) / 6.2832 + 1) % 1; if (q < 7 && !gone(a)) p(x, y, 1, 1, q > 5.8 ? '#f0c050' : q < 1.6 ? '#ffffff' : ['#5aa8f0', '#e8e0d0', '#e06050', '#e8e0d0', '#5cb060', '#e8e0d0', '#b878f0', '#e8e0d0'][Math.floor(a * 8)]); } }
export function icon(id, x, y, s = 1) {
  const p = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + a * s, y + b * s, w * s, h * s); };
  const l = (x0, y0, x1, y1, c, w) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let i = 0; i <= n; i++) p(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), w, w, c); };
  I[id](p, l);
}

// ---- 카드 ------------------------------------------------------------------------------------------------------
export const infoOf = (c) => (c.t === 'unit' ? UNITS[c.id] : TRAPS[c.id]);
/** 유닛 초상 또는 함정 아이콘을 w x h 칸에 그린다 */
export function thumb(c, x, y, w, h, o = {}) {
  const s = o.scale ?? 1;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  if (c.t === 'unit') portrait(ctx, c.job ?? c.id, c.g, x + w / 2 - 2 * s, y + h - 1 + (h < 44 * s ? Math.min(8, 44 * s - h) : 0), s, { swing: o.swing ?? -1 });
  else { const k = Math.max(1, Math.floor(Math.min(w, h) / 15)); rect(x + (w - 14 * k) / 2 - 2, y + (h - 14 * k) / 2 - 2, 14 * k + 4, 14 * k + 4, tone(infoOf(c).color, -0.5)); icon(c.id, Math.round(x + (w - 14 * k) / 2), Math.round(y + (h - 14 * k) / 2), k); }
  ctx.restore();
}

/** 세트마다의 그림(18칸). 겹마다 [x, y, 폭, 높이, 색]들을 한 덩어리로 보고 잉크 테두리를 두른다 */
const O = '#14101c', EMBLEM = {
  multi: [[[10, 1, 5, 4, '#c08c28'], [9, 2, 7, 2, '#c08c28'], [8, 6, 9, 8, '#c08c28']], [[3, 4, 5, 4, '#ffe070'], [2, 5, 7, 2, '#ffe070'], [1, 9, 9, 8, '#ffc830'], [1, 9, 9, 2, '#ffe070'], [4, 5, 1, 2, O], [6, 5, 1, 2, O]]],                          // 똑같은 두 사람
  spirit: [[[1, 4, 4, 5, '#e8fffc'], [2, 9, 3, 3, '#b8f4f0'], [13, 4, 4, 5, '#e8fffc'], [13, 9, 3, 3, '#b8f4f0']], [[6, 4, 6, 10, '#58e8e0'], [5, 5, 8, 8, '#58e8e0'], [8, 14, 2, 2, '#38b0b8'], [6, 5, 3, 2, '#e0fffc'], [7, 8, 1, 2, O], [10, 8, 1, 2, O]], [[6, 1, 6, 1, '#ffe070']]],          // 날개 달린 빛
  rise: [[[8, 1, 2, 2, '#ffe070'], [7, 3, 4, 3, '#ffe070'], [1, 6, 16, 2, '#ffe070'], [2, 8, 14, 1, '#ffd040'], [3, 9, 12, 2, '#ffd040'], [4, 11, 10, 2, '#f0b030'], [3, 13, 5, 2, '#f0b030'], [10, 13, 5, 2, '#f0b030'], [2, 15, 3, 1, '#f0b030'], [13, 15, 3, 1, '#f0b030'], [8, 6, 2, 8, '#d8308c'], [7, 7, 4, 1, '#d8308c'], [6, 8, 6, 1, '#d8308c'], [5, 9, 8, 1, '#d8308c']]],          // 별과 위쪽 화살표
  chain: [[[1, 5, 5, 2, '#a8d0ff'], [1, 11, 5, 2, '#5c94e0'], [0, 6, 2, 6, '#a8d0ff'], [5, 6, 2, 6, '#5c94e0'], [12, 5, 5, 2, '#a8d0ff'], [12, 11, 5, 2, '#5c94e0'], [11, 6, 2, 6, '#a8d0ff'], [16, 6, 2, 6, '#5c94e0']], [[4, 8, 10, 2, '#ffffff']]],          // 이어진 사슬 고리
  phoenix: [[[1, 2, 2, 6, '#ff5030'], [2, 5, 3, 5, '#ff7030'], [4, 8, 3, 4, '#ff7030'], [15, 2, 2, 6, '#ff5030'], [13, 5, 3, 5, '#ff7030'], [11, 8, 3, 4, '#ff7030'], [3, 6, 1, 3, '#ffe070'], [14, 6, 1, 3, '#ffe070']], [[7, 2, 4, 12, '#ff9830'], [6, 13, 2, 4, '#ff5030'], [10, 13, 2, 4, '#ff5030'], [8, 14, 2, 3, '#ffb040'], [8, 6, 2, 7, '#ffe070'], [8, 1, 2, 1, '#ffe070'], [8, 3, 1, 1, O], [10, 4, 2, 1, '#ffe070']]],          // 날개를 편 불새
};
export function emblem(id, x, y, s = 1) { for (const l of EMBLEM[id]) { for (const [a, b, w, h] of l) rect(x + (a - 1) * s, y + (b - 1) * s, (w + 2) * s, (h + 2) * s, O); for (const [a, b, w, h, c] of l) rect(x + a * s, y + b * s, w * s, h * s, c); } }
