// 캐릭터 조립과 동작. sprites.js의 도트를 다리·몸·머리·팔·무기로 나눠 프레임마다 다시 짜 맞추고 검은 외곽선을 두른다.
// 한 칸 = 2px. 만든 프레임은 저장해 두고 다시 쓴다.
import { BASE, BODY, ROBE, HEAD, FOE } from './sprites.js';
import { lord, D, FEET, MID } from './demon.js';
import { materialId } from '../engine/pixelcore.js';

export const CELL = 2;
/** 캐릭터는 배경 조명에 물들지 않고 그린 색 그대로 보인다 */
const FLAT = materialId({ unlit: true });
const INK = 0x0c0a10, num = (s) => parseInt(s.slice(1), 16);
/** 등급 색: 장식에만 들어간다 */
const TRIM = [['#a0a8b0', '#6c727c'], ['#60c050', '#2c7834'], ['#48a0e8', '#2468b0'], ['#a858e8', '#7030a8'], ['#f0b838', '#b07020'], ['#ff6088', '#a02850']];
const pal = (d) => ({ ...BASE, ...d });
const lines = (t) => t.replace(/^\n/, '').split('\n').filter((l) => l.length);

// ---- 활: 시위가 풀린 모습과 당긴 모습 ------------------------------------------------------------------------------
const BOW = `
Tyy....
w.yYY..
w...YY.
w....Y.
w....YY
w....YY
w....Y.
w...YY.
w.yYY..
Tyy....`;
const DRAWN = `
....Tyy....
...w..yYY..
...w....YY.
..w......Y.
.wYYYYYYYYYW
..w......YY
..w......Y.
...w....YY.
...w..yYY..
....Tyy....`;

/**
 * 무기 규격: { grid, at: [열, 줄], grip: [열, 줄] }. 손 = at + grip, 돌릴 때는 grip이 축이다.
 * arm: 앞팔. cols/rows = 몸 그림에서 지울 팔, from = 어깨, w = 굵기, c = 소매 [밝음, 어두움], skin = 손
 * legs = 맨 아래 몇 줄이 다리인가, split = 두 다리를 나누는 열, head = 머리 줄 수
 */
const HERO = {
  // 창병 (저장된 도전과 맞추려고 이름표는 예전 그대로 shield)
  shield: (g) => ({ main: HEAD.shield + BODY, head: 10, legs: 2, split: 6, pal: pal({ a: '#26407c', A: '#3c64b0', T: TRIM[g][0], t: TRIM[g][1] }), act: 'lance', throws: true,
    hat: [[`
..MMM
MMMMm
MMmm.
m....`, 0, -3]],
    arm: { cols: [9, 10], rows: [11, 15], from: [8, 12], w: 2, c: ['A', 'a'], skin: ['f', 's'], always: true },
    weapon: { at: [10, -5], grip: [2, 19], grid: `
..W..
.KWW.
.KWW.
KKWWW
KKWWW
.KKW.
..K..
.tTT.
.MMM.
.mYM.
..Ym.
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..T..` } }),
  archer: (g) => ({ main: HEAD.archer + BODY, head: 10, legs: 2, split: 6, act: 'bow',
    pal: pal({ a: '#28502c', A: '#44803c', j: '#8c4420', J: '#bc6830', T: TRIM[g][0], t: TRIM[g][1], ...(g >= 3 ? { q: '#b07020', Q: '#f0b838' } : { q: BASE.y, Q: BASE.Y }) }),
    back: { at: [-1, 9], grid: `
.T.T.
TtTt.
yYyY.
.yYyY
.yYyY
..yYy` },
    arm: { cols: [9, 10], rows: [11, 15], from: [8, 12], w: 2, c: ['A', 'a'], skin: ['f', 's'] }, weapon: { at: [10, 9], grip: [5, 4], grid: BOW, metal: g >= 3 } }),
  mage: (g) => ({ main: HEAD.mage + ROBE, head: 13, legs: 1, split: 6, act: 'cast', glow: ['#c8f0fc', '#58b0e8'], pal: pal({ a: '#3c2464', A: '#603c98', c: '#c8f0fc', C: '#58b0e8', T: TRIM[g][0], t: TRIM[g][1] }),
    arm: { cols: [9, 10], rows: [14, 18], from: [8, 15], w: 2, c: ['A', 'a'], skin: ['f', 's'], always: true },
    weapon: { at: [11, 6], grip: [2, 11], grid: `
.tTt.
tTWTt
TWcCT
tTCTt
.tTt.
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..y..` } }),
  assassin: (g) => { const M = g ? TRIM[g][0] : BASE.M, m = g ? TRIM[g][1] : BASE.m; return { main: HEAD.assassin + BODY, head: 10, legs: 2, split: 6, act: 'stab', throws: true,
    pal: pal({ a: '#262638', A: '#3e3e58', r: m, b: '#1c1c28', B: '#303044', M, m, T: TRIM[g][0], t: TRIM[g][1] }),
    back: { at: [-5, 9], wave: 1, grid: `
.....MM
.MMMMMM
MMMmmm.
mm.....` },
    arm: { cols: [9, 10], rows: [11, 15], from: [8, 12], w: 2, c: ['A', 'a'], skin: ['f', 's'] },
    weapon: { at: [9, 11], grip: [0, 4], grid: `
...W
..WK
.WK.
TK..
.T..` },
    off: { at: [1, 14], grid: `
fT..
TK..
.WK.
..WK` } }; },
  healer: (g) => ({ main: HEAD.healer + ROBE, head: 10, legs: 1, split: 6, act: 'cast', glow: ['#fce48c', '#f0b838'], pal: pal({ a: '#c8bc9c', A: '#ece4cc', h: '#8c5c34', H: '#b88450', c: '#fce48c', C: '#f0b838', T: TRIM[g][0], t: TRIM[g][1] }),
    arm: { cols: [9, 10], rows: [11, 15], from: [8, 12], w: 2, c: ['A', 'a'], skin: ['f', 's'], always: true },
    weapon: { at: [11, 3], grip: [2, 11], grid: `
..T..
.TcT.
TcwcT
.TcT.
..T..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..y..` } }),
};

// ---- 전직: 원래 직업에 색, 무기, 머리 장식(hat: [그림, 열, 줄])을 바꿔 입힌다 ------------------------------------------------
const FLAME = { c: '#fce48c', C: '#f07858' }, DAGGER = HERO.assassin(3).weapon.grid;
const job = (base, patch, o = {}) => () => { const S = HERO[base](4); return { ...S, ...o, pal: { ...S.pal, ...patch }, back: o.back === undefined ? S.back : o.back, weapon: { ...S.weapon, ...o.weapon }, arm: { ...S.arm, ...o.arm } }; };
Object.assign(HERO, {
  sniper: job('archer', { a: '#1c1c28', A: '#48586c', j: '#4c3830', J: '#6c5040', C: '#58b0e8' }, { act: 'gun', hat: [[`
xxKKx
.xkCx`, 5, 7]], weapon: { at: [6, 11], grip: [5, 2], metal: false, pal: { ...BASE, T: '#f0b838' }, grid: `
......xKKx.........
.yYYYkkKkkkkkkkkkkT
yYYYYkKKKKKKKKKKKKT
yYYyykTk...........
yy...y.............` } }),
  rapid: job('archer', { a: '#44702c', A: '#70a43c', j: '#b07020', J: '#f0b838' }, { hat: [[`
MMMMMMMMMM
.mm.......`, 1, 5], [`
MM.
.MM
m..`, -2, 5]] }),
  cannon: job('archer', { a: '#8c4420', A: '#bc6830', j: '#4c3830', J: '#6c5040' }, { act: 'gun', hat: [[`
...kKKKk...
..kKKKKKK..
.kKKWWKKKK.
.kKKKKKKKK.
xkkkkkkkkkx`, 0, 1]], back: null, weapon: { at: [6, 9], grip: [4, 5], metal: false, pal: { ...BASE, T: '#f0b838', C: '#f07858' }, grid: `
.xxxxxxxxxx..
xkkKKKKKKTxx.
xkKWWWWWKTkxx
xkKKKKKKKTkCx
xkkkkkkkkTkxx
.xxxxxxxxxxx.
...yY........` } }),
  volcano: job('mage', { a: '#6c1c24', A: '#a83038', h: '#6c2c28', H: '#bc6830', ...FLAME }, { glow: ['#fce48c', '#f07858'], hat: [[`
..C...
.CcC..
CCccC.
.CcwC.`, 0, -3]] }),
  blizzard: job('mage', { a: '#1c4c70', A: '#3080b0', h: '#98a8bc', H: '#d4dee8', c: '#f4f0e0', C: '#58b0e8' }, { glow: ['#f4f0e0', '#58b0e8'], hat: [[`
W...W...W
WK.WWW.KW
.KWWcWWK.`, 2, 4]] }),
  warlock: job('mage', { a: '#1c1c28', A: '#3e3e58', h: '#481c74', H: '#7030a8', c: '#d4f49c', C: '#74a83c' }, { glow: ['#d4f49c', '#74a83c'], hat: [[`
O.........O
Oo.......oO
oOo.....oOo
.oO.....Oo.`, 1, 2]] }),
  shielder: job('shield', { a: '#c8bc9c', A: '#ece4cc' }, { hat: [[`
.....OO
..OOOOo
OOOOOo.
.Oooo..`, -3, 0]], weapon: { at: [9, -7], grip: [3, 21], pal: { ...BASE, T: '#f0b838', t: '#b07020', Y: '#f0b838', y: '#b07020', A: '#3c64b0', a: '#26407c' }, grid: `
...W...
..KWW..
..KWW..
..KWW..
T.KWW.T
TTKWWTT
.tTTTt.
..AAA..
..AAAA.
..aAAAA
..YAaAA
..YaAA.
..Y.a..
..Y....
..Y....
..Y....
..Y....
..Y....
..Y....
..Y....
..Y....
..Y....
..Y....
..Y....
..Y....
..Y....
..T....` } }),
  avenger: job('shield', { a: '#5c1c20', A: '#943034', k: '#28303c', K: '#48586c', W: '#8094ac' }, { hat: [[`
.M.M.M.
MMMMMMM
.mmmmm.`, 2, -2]], weapon: { at: [9, -6], grip: [3, 20], pal: { ...BASE, Y: '#4c3830', y: '#34343c' }, grid: `
...W...
...W...
..KW..W
W.KWWWW
WWKMWWW
.WKMWW.
W.KMW..
WWKMWW.
.WWMWWW
..KKW..
...M...
..MMm..
...Y...
...Y...
...Y...
...Y...
...Y...
...Y...
...Y...
...Y...
...Y...
...Y...
...Y...
...Y...
...Y...
...W...` } }),
  sante: job('shield', { a: '#26407c', A: '#3c64b0' }, { hat: [[`
MMMMMMMMM
MM.......
m........`, 1, 5]], weapon: { at: [10, 1], grip: [2, 13], pal: { ...BASE, T: '#f0b838', t: '#b07020' }, grid: `
..W..
.KWW.
.KWW.
KKWWW
.KKW.
..K..
.TTT.
..M..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..Y..
..T..` }, off: { at: [-3, 2], grid: `
..W..
.KWW.
.KWW.
KKWWW
.KKW.
..K..
.TTT.
..M..
..Y..
..Y..
..Y..
..Y..
..fs.
..Y..
..Y..
..Y..
..Y..
..T..` } }),
  thief: job('assassin', { a: '#583828', A: '#80543c', M: '#70a43c', m: '#44702c' }, { back: { at: [-5, 8], wave: 0, pal: { ...BASE, T: '#f0b838' }, grid: `
...Yy..
..TTT..
.yYYYy.
yYYTYYy
yYTTTYy
yYYTYYy
.yyyyy.` } }),
  ninja: job('assassin', { a: '#1c1c28', A: '#28303c', M: '#cc4038', m: '#902430' }, { off: null, hat: [[`
KWWWWWK
kKKKKKk`, 4, 3]], weapon: { at: [9, 12], grip: [3, 3], grid: `
...W...
..KW...
...KKWW
WWKxK..
..KK...
...WK..
...W...` } }),
  shadow: job('assassin', { a: '#2c1848', A: '#50307c', M: '#a858e8', m: '#7030a8', E: '#d4f49c', f: '#2c1848', s: '#1c1c28', T: '#a858e8' }, {}),
  priest: job('healer', { a: '#c8bc9c', A: '#f4f0e0', r: '#f0b838', T: '#f0b838', t: '#b07020' }, { hat: [[`
...T...
..TwT..
.TwTwT.
TwTTTwT
TwwTwwT
tTTTTTt`, 3, -4], [`
.TTTTTTTTT.
T.........T`, 1, -7]] }),
  buffer: job('healer', { a: '#902430', A: '#cc4038', r: '#f0b838', h: '#4c3830', H: '#6c5040', T: '#f0b838' }, { weapon: { at: [11, 0], grip: [0, 14], pal: { ...BASE, T: '#f0b838' }, grid: `
T.........
YMMMMMMMM.
YMMMTMMMMM
YMMTTTMMM.
YMTTTTTMMM
YMMMTMMMM.
YMMMTMMMMM
YmmmmmmmM.
Y.........
Y.........
Y.........
Y.........
Y.........
Y.........
Y.........
Y.........
Y.........
y.........` } }),
});

// ---- 6성: 재료가 된 직업들의 무기와 장식을 물려받는다 ---------------------------------------------------------------------
const GOLD = { T: '#f0b838', t: '#b07020' };
Object.assign(HERO, {
  // 황금 사슴뿔 관에 바람 망토, 빛줄기를 메긴 활
  divine: job('archer', { a: '#1c5c4c', A: '#38a078', j: '#c8bc9c', J: '#f4f0e0', C: '#a8f8d0', w: '#ffffff', ...GOLD }, { hat: [[`
T..T.....T..T
TT.T.....T.TT
.TTT..w..TTT.
...TT.C.TT...
....TTTTT....
....tTCTt....`, -1, -4]], back: { at: [-8, 6], wave: 2, pal: { ...BASE, ...GOLD, a: '#1c5c4c', A: '#38a078', c: '#f4fff8', C: '#a8f8d0' }, grid: `
c.C...........
Cc.C..........
.TcCc.........
..TTcTAAAAAAA.
...TTTAAAAAAA.
....aAAAAAAAA.
...aAAAAAAAAA.
..aAAAAAAAAA..
.aAAAAAAAAA...
aAAACAAAAA....
CaACcCAAA.....
.CcC.CcCC.....
..C...C.......` }, weapon: { metal: false, pal: { ...BASE, ...GOLD, y: '#b07020', Y: '#fce48c', w: '#a8f8d0', W: '#ffffff' } } }),
  // 용뿔 투구와 용의 날개, 불꽃을 머금은 용창
  dragon: job('shield', { a: '#4c1418', A: '#a02830', k: '#28202c', K: '#584050', W: '#a08090', H: '#a02830', h: '#4c1418', r: '#f0b838', C: '#f07858', c: '#fce48c', ...GOLD }, { hat: [[`
TT.........
.TTT.....TT
..TTT..TTT.
...tTTTTt..
..CTTcTT...`, -1, -3]], back: { at: [-11, 0], wave: 0, pal: { ...BASE, ...GOLD, a: '#4c1418', A: '#a02830', B: '#d84838' }, grid: `
T...............
TT..............
.TB...........T.
.TBB.........TB.
..TBBB......TBB.
.TBAABB....TBAB.
TBAAAABB..TBAAB.
BAAAaAABBTBAAB..
BAAaaAAABBAAaB..
BAa.aaAAABAAa...
Ba...aAAAAAa....
B....aa.AAa.....
.....a..Aa......
........a.......` }, weapon: { at: [8, -9], grip: [4, 23], pal: { ...BASE, ...GOLD, Y: '#584050', y: '#28202c', c: '#fce48c', C: '#f07858', R: '#d84838' }, grid: `
....C....
...CcC...
...CcC...
..CcwcC..
..RcwcR..
..RcwcR..
C.RcwcR.C
CCRcwcRCC
.CTRcRTC.
.TTTTTTT.
T.tTRTt.T
...TTT...
....Y....
....Y....
....T....
....Y....
....Y....
....Y....
....Y....
....Y....
....Y....
....Y....
....Y....
....Y....
....Y....
....Y....
....T....` } }),
  // 쌍창병의 창 두 자루를 등에 지고, 시프의 두건에 황금 가면
  master: job('assassin', { a: '#1c1c28', A: '#2c1848', M: '#ff6088', m: '#a02850', r: '#f0b838', E: '#fce48c', ...GOLD }, { hat: [[`
T.........T
TT.......TT
.TT.....TT.
..TTTTTTT..
...tTMTt...`, 1, -2]], back: { at: [-8, -3], pal: { ...BASE, ...GOLD, M: '#ff6088', m: '#a02850' }, grid: `
.WW..............WW
.WWW............WWW
..KWW..........WWK.
...KWT........TWK..
....TTY......YTT...
......Y.....Y......
.......Y...Y.......
........Y.Y........
.........Y.........
........Y.Y........
.......Y...Y.......
......Y.....Y......
.MMMMMMM.....Y.....
MMMMMMMMMM....Y....
MMmmmmMMMM.....Y...
Mm...mmmmm.........
m..................` }, weapon: { at: [9, 9], grip: [0, 6], pal: { ...BASE, ...GOLD, M: '#ff6088', w: '#fff0f4' }, grid: `
.....w
....wM
...wMM
..wMM.
.TMM..
TTT...
.T....` }, off: { at: [-1, 13], grid: `
.fT...
TTM...
.TMM..
..MMM.
...MMW
....WW` } }),
  // 프리스트의 후광, 버퍼의 깃발창, 날개 달린 투구
  valkyrie: job('shield', { a: '#c8bc9c', A: '#f4f0e0', k: '#b07020', K: '#f0b838', W: '#fce48c', H: '#e0b050', h: '#b07020', r: '#cc4038', ...GOLD }, { hat: [[`
..W....
.WW....
WWWo...
WWoo...
.Woo...
..oo...`, -2, -1], [`
.TTTTTTT.
T.......T
.TTTTTTT.`, 2, -5]], back: { at: [-9, 3], pal: { ...BASE, o: '#c8bc9c', O: '#ece4cc' }, grid: `
.WW.........................
.WwW.....................W..
WWwwW...................WwW.
WwwwwW.................WwwW.
.WwwwwW...............WwwwW.
WWwwwwwW.............WwwwW..
WwwwwwwwW...........WwwwwW..
.WwwwwwwwW.........WwwwwW...
..OwwwwwwwW.......WwwwwO....
.OOwwwwwwwW......WwwwwO.....
..OOwwwwwwW......WwwOO......
....OOwwwwW......WOO........
...oOOOOwwW.................
.....ooOOW..................` }, weapon: { at: [9, -7], grip: [3, 21], pal: { ...BASE, ...GOLD, Y: '#f0b838', y: '#b07020' }, grid: `
...W....
..WwW...
..WwW...
..WwW...
T.WwW.T.
TTTwTTT.
.TTMTT..
..tTt...
...YMMMM
...YMMMMM
...YMMTMM
...YMTTTM
...YMMTMM
...YMMMM.
...YMM...
...Y.....
...Y.....
...Y.....
...Y.....
...Y.....
...Y.....
...Y.....
...Y.....
...Y.....
...T.....` } }),
  // 흑마법사의 로브에 역병 의사의 부리 가면, 초록 불이 든 등불 지팡이
  plague: job('mage', { a: '#181c20', A: '#2c3c34', h: '#1c1c28', H: '#2c3c34', c: '#e4fcb0', C: '#74a83c', f: '#c8bc9c', s: '#9c8c70', n: '#c8bc9c', T: '#74a83c', t: '#44702c', r: '#74a83c' }, { glow: ['#d4f49c', '#74a83c'], hat: [[`
OOOOOO....
OxxOOOOO..
OxCOoOOOOO
OxxOooooOO
.ooo....oo`, 5, 9]], back: { at: [-4, 12], wave: 2, pal: { ...BASE, a: '#181c20', A: '#2c3c34', C: '#74a83c' }, grid: `
...aAAAA
..aAAAAA
..aAAAAA
.aAAAAAA
.aAAAAAA
.aAACAAA
aAAAAAAA
aAA.AACA
aA..AAAA
.a..aA.A` }, weapon: { at: [10, 2], grip: [2, 15], pal: { ...BASE, c: '#e4fcb0', C: '#74a83c', T: '#54645c' }, grid: `
..OOO...
.OOOOO..
.OxOxO..
.OOOOO..
..OxO...
..YYYYT.
..Y..tT.
..Y.tTTT
..Y.TCcT
..Y.TccT
..Y.TCCT
..Y..TT.
..Y.....
..Y.....
..Y.....
..Y.....
..Y.....
..Y.....
..Y.....
..y.....` } }),
  // 볼케이노의 불꽃 왕관, 포병의 갑옷, 머리 위를 도는 운석
  meteor: job('mage', { a: '#5c1c20', A: '#a83038', h: '#fc5840', H: '#f07858', r: '#f0b838', ...GOLD, ...FLAME }, { glow: ['#fce48c', '#f07858'], hat: [[`
.C.....C.....
.CC...CcC...C
CCcC.CCccC.CC
CccCCCccwcCcC
.CcwccwwwccC.
..tTTTMTTTt..`, 0, -5]], back: { at: [-8, 0], pal: { ...BASE, ...FLAME, x: '#4c3830', X: '#8c4420' }, grid: `
...................C..
..................CcC.
C................CcXXC
.CC..............CXXxX
CcCcC.............XxxX
.CccXXx............XX.
..CXXXxx..............
..CXxXXx..............
...xXXx...............
......................
......................
CC....................
.CcCXx................
..CXXx................
...xx.................` }, weapon: { at: [10, 1], grip: [3, 16], pal: { ...BASE, ...GOLD, ...FLAME }, grid: `
...C...
.C.CC..
.CCcC.C
CCccCCC
CcwwcC.
CcwwwcC
CcwwwcC
.CcwcC.
TTCCCTT
.TTTTT.
..tTt..
...Y...
...Y...
...Y...
...Y...
...Y...
...Y...
...Y...
...Y...
...Y...
...y...` } }),
  // 블리자드의 얼음에 파수꾼의 갑옷, 털 망토와 얼음 왕관
  frost: job('shield', { a: '#1c4c70', A: '#3080b0', k: '#3080b0', K: '#78c0f0', W: '#f4f0e0', H: '#d4dee8', h: '#98a8bc', r: '#d4dee8', c: '#f4f0e0', C: '#58b0e8', T: '#d4dee8', t: '#78c0f0' }, { act: 'cast', throws: false, glow: ['#f4f0e0', '#58b0e8'], hat: [[`
....W....
W..WcW..W
Wc.WcW.cW
WccWcWccW
.WcccccW.
.KKKKKKK.`, 2, -4]], back: { at: [-5, 9], wave: 2, pal: { ...BASE, a: '#1c4c70', A: '#3080b0' }, grid: `
..WwWwWwWwWw
.WwwwwwwwwwW
.aAAAAAAAAA.
.aAAAAAAAA..
aaAAAAAAAA..
aAAAAAAAAA..
aAAAAAAAAA..
aAAAAAAAA...
WwWwWwWw....
.W.W.W......` }, weapon: { at: [9, -5], grip: [3, 19], pal: { ...BASE, c: '#f4f0e0', C: '#58b0e8', B: '#a8d8fc' }, grid: `
...c...
..cBc..
..cBC..
.ccBCC.
.cBBBC.
c.cBC.C
cc.B.CC
cBcBCBC
.cBBBC.
..CBC..
...K...
...K...
...K...
...K...
...K...
...K...
...K...
...K...
...K...
...K...
...K...
...K...
...K...
...C...` } }),
});

/** 시안의 적 그림(본체와 무기)에 관절 정보를 붙인다 */
const foe = (name, i, o) => () => { const F = FOE[name], m = F[i], w = F[i + 1]; return { main: m[0], pal: { ...w[3], ...m[3] }, ...o, back: i ? { grid: F[0][0], at: [F[0][1], F[0][2]], pal: F[0][3], wave: 2 } : undefined, weapon: { grid: w[0], at: o.at ?? [w[1], w[2]], grip: o.grip, pal: w[3] } }; };
const ENEMY = {
  goblin: foe('고블린', 0, { head: 7, legs: 2, split: 6, act: 'swing', at: [10, 4], grip: [0, 4], reach: 7, arm: { cols: [8, 9], rows: [8, 9], from: [7, 8], w: 1, c: ['G', 'g'], skin: ['G', 'g'], always: true } }),
  bones: foe('해골 궁수', 0, { head: 9, legs: 2, split: 6, act: 'bow', grip: [5, 4], arm: { cols: [10, 10], rows: [9, 12], from: [8, 9], w: 1, c: ['O', 'o'], skin: ['O', 'o'] } }),
  shaman: foe('주술사', 0, { head: 9, legs: 1, split: 6, act: 'cast', glow: ['#d4f49c', '#74a83c'], grip: [2, 9], arm: { cols: [8, 9], rows: [10, 13], from: [7, 10], w: 2, c: ['A', 'a'], skin: ['G', 'g'], always: true } }),
  orc: foe('오크', 0, { head: 10, legs: 2, split: 7, act: 'swing', grip: [4, 8], reach: 11, arm: { cols: [10, 11], rows: [11, 15], from: [9, 11], w: 2, c: ['G', 'g'], skin: ['G', 'g'], always: true } }),
  knight: foe('흑기사', 1, { head: 10, legs: 2, split: 6, act: 'swing', at: [10, 5], grip: [3, 9], reach: 11, arm: { cols: [9, 10], rows: [11, 14], from: [8, 11], w: 2, c: ['X', 'x'], skin: ['X', 'x'], always: true } }),
  ogre: foe('오우거 대장', 0, { head: 14, legs: 2, split: 10, act: 'swing', grip: [3, 11], reach: 12, scale: 1.5, arm: { cols: [17, 19], rows: [15, 21], from: [15, 16], w: 3, c: ['G', 'g'], skin: ['G', 'g'], always: true } }),
};

/** 정예와 중간 보스: 크기와 색만 다르다 */
const big = (from, scale, tint) => () => { const S = ENEMY[from](); return { ...S, scale, pal: { ...S.pal, ...tint }, weapon: { ...S.weapon, pal: { ...S.weapon.pal, ...tint } }, back: S.back && { ...S.back, pal: { ...S.back.pal, ...tint } } }; };
Object.assign(ENEMY, {
  goblinE: big('goblin', 1.5, { a: '#6c1c24', A: '#a83038', g: '#54601c', G: '#8c9c30', L: '#c0c850' }), orcE: big('orc', 1.4, { a: '#5c1c20', A: '#943034', g: '#3c4450', G: '#64748c', L: '#98a8bc' }),
  shamanE: big('shaman', 1.5, { a: '#2c1848', A: '#50307c', g: '#3c5c60', G: '#609094' }), knightE: big('knight', 1.4, { m: '#1c4c70', M: '#3080b0', x: '#28303c', X: '#48586c', V: '#8094ac' }),
  goblinK: big('goblin', 2.2, { a: '#50307c', A: '#7030a8', g: '#54601c', G: '#8c9c30', L: '#c0c850' }), shamanK: big('shaman', 2.1, { a: '#1c1c28', A: '#481c74', g: '#3c5c60', G: '#609094' }), ogreK: big('ogre', 1.8, { a: '#28303c', A: '#48586c', g: '#6c1c24', G: '#a83038', L: '#e85048' }),
  general: big('knight', 2, { m: '#80500c', M: '#d89c28', x: '#241820', X: '#4c2c38', V: '#7c4c58' }),
});

// ---- 칸 다루기 ----------------------------------------------------------------------------------------------------
/** 칸 묶음: Map(키 → 색). 키 = 줄 * 512 + 열 (음수 허용을 위해 128을 더해 둔다) */
const key = (x, y) => (y + 128) * 512 + x + 128, kx = (k) => (k % 512) - 128, ky = (k) => Math.floor(k / 512) - 128;
/** 문자 그림을 배율에 맞춰 [열, 줄, 글자] 목록으로 */
function cells(text, s = 1) { const L = lines(text), H = Math.round(L.length * s), W = Math.round(Math.max(...L.map((l) => l.length)) * s), out = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const ch = L[Math.floor(y / s)]?.[Math.floor(x / s)]; if (ch && ch !== '.') out.push([x, y, ch]); } return out; }
/** 층 하나를 외곽선과 함께 화면 칸에 얹는다 */
function lay(sheet, layer, ink = INK) {
  for (const k of layer.keys()) for (const d of [1, -1, 512, -512]) if (!layer.has(k + d)) sheet.set(k + d, ink);
  for (const [k, c] of layer) sheet.set(k, c);
}
/** grip을 축으로 a만큼 돌려 (hx, hy)에 놓는다. 빈틈이 없도록 거꾸로 찾는다 */
function turned(list, [gx, gy], a, hx, hy, P) {
  const src = new Map(list.map(([x, y, ch]) => [key(x, y), ch])), out = new Map(), R = 30, c = Math.cos(a), s = Math.sin(a);
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const ch = src.get(key(Math.round(x * c + y * s) + gx, Math.round(-x * s + y * c) + gy)); if (ch) out.set(key(hx + x, hy + y), num(P[ch])); }
  return out;
}
/** 어깨에서 손까지 팔 */
function limb(A, hx, hy, P) {
  const m = new Map(), [x0, y0] = A.from, w = A.w, n = Math.max(Math.abs(hx - x0), Math.abs(hy - y0), 1), h = Math.max(2, w);
  for (let i = 0; i <= n; i++) for (let a = 0; a < w; a++) for (let b = 0; b < w; b++) m.set(key(Math.round(x0 + ((hx - x0) * i) / n) + a, Math.round(y0 + ((hy - y0) * i) / n) + b), num(P[A.c[b && b === w - 1 ? 1 : 0]]));
  for (let a = 0; a < h; a++) for (let b = 0; b < h; b++) m.set(key(hx + a - (h >> 1), hy + b - (h >> 1)), num(P[A.skin[b === h - 1 ? 1 : 0]]));
  return m;
}

// ---- 동작표 -------------------------------------------------------------------------------------------------------
/** 공격 6장면: 준비, 치켜들기, 힘 모으기, 명중(0.45), 뻗은 채, 거두기 */
const beat = (s) => (s < 0.14 ? 0 : s < 0.3 ? 1 : s < 0.45 ? 2 : s < 0.62 ? 3 : s < 0.8 ? 4 : 5);
/** 무기를 쥔 손의 이동 [열, 줄, 각도] */
const MOVE = {
  swing: [[-1, -1, -0.3], [-1, -6, -0.2], [-1, -9, -0.4], [1, -1, 1.1], [1, 1, 1.6], [0, 0, 0.6]],
  stab: [[-1, 0, 0], [-3, -2, -0.4], [-4, -2, 0.75], [4, -2, 0.78], [4, -2, 0.78], [1, 0, 0.3]],
  cast: [[0, -1, 0], [-1, -3, -0.15], [-1, -4, -0.2], [2, -2, 0.5], [2, -1, 0.5], [0, 0, 0.2]],
  lance: [[-1, -1, 0.15], [-3, -4, 1.0], [-5, -5, 1.3], [5, -3, 1.5], [4, -2, 1.5], [0, 0, 0.2]],
  bash: [[-1, 0, 0], [-2, -1, 0], [-2, -1, 0], [5, -2, 0], [4, -2, 0], [1, 0, 0]],
  gun: [[0, 0, 0], [0, -1, 0], [0, -1, 0], [-3, -2, -0.18], [-2, -1, -0.1], [0, 0, 0]],
  bow: [[1, -1, 0], [2, -1, 0], [2, -1, 0], [2, -1, 0], [2, -1, 0], [1, 0, 0]],
};
const HEADX = [0, -1, -1, 1, 1, 0], STANCE = [0, 0, 1, 2, 2, 1];
/** 몸 전체가 앞뒤로 나가는 px */
const LUNGE = [-1, -3, -5, 6, 5, 2];
/** 걸음 8장면: 벌림 → 모음(뒷발 들기) → 벌림 → 모음(앞발 들기) */
const STRIDE = [-2, -1, 1, -1, -2, -1, 1, -1], LIFT = [0, 1, 1, 0, 0, 2, 2, 0];

/** 배율을 적용한 규격 (한 번만 만든다) */
const specs = new Map(), NONE = { s: 1 };
function spec(kind, g) {
  const id = kind + g; if (kind === 'demon') return NONE; if (specs.has(id)) return specs.get(id);
  const S = (HERO[kind] ?? ENEMY[kind])(g), s = S.scale ?? 1, r = (v) => Math.round(v * s), main = cells(S.main, s), rows = r(lines(S.main).length), A = S.arm, W = S.weapon;
  const X = { ...S, s, main, rows, head: r(S.head), legs: r(S.legs), split: r(S.split), mid: r(Math.round(Math.max(...lines(S.main).map((l) => l.length)) / 2)),
    arm: { ...A, cols: [r(A.cols[0]), r(A.cols[1] + 1) - 1], rows: [r(A.rows[0]), r(A.rows[1] + 1) - 1], from: A.from.map(r), w: r(A.w) },
    weapon: { ...W, pal: W.metal ? { ...S.pal, y: S.pal.q, Y: S.pal.Q } : W.pal ?? S.pal, list: cells(W.grid, s), at: W.at.map(r), grip: W.grip.map(r) } };
  specs.set(id, X); return X;
}

/** 한 장면의 칸 */
function build(kind, g, mode, n, rage) {
  const S = spec(kind, g), sheet = new Map(), hit = mode === 'a', f = hit ? n : -1, k = S.s;
  const d = mode === 'w' ? Math.round(STRIDE[n] * k) : hit ? -Math.round(STANCE[f] * 0.5 * k) : 0, step = mode === 'w', dip = step ? (Math.abs(STRIDE[n]) === 2 ? 1 : 0) : hit && f > 2 && f < 5 ? 1 : 0;
  const nod = mode === 'i' && n > 1 ? 1 : 0, hx = hit ? Math.round(HEADX[f] * k) : 0, body = S.rows - S.legs, wave = mode === 'i' || step ? n % 4 : f % 4;
  // 뒤에 걸친 것: 목도리, 망토, 화살통
  if (S.back) { const B = S.back, P = B.pal ?? S.pal, m = new Map(), L = cells(B.grid, k), far = Math.max(...L.map((c) => c[B.wave === 2 ? 1 : 0])); for (const [x, y, ch] of L) { const u = B.wave === 1 ? far - x : B.wave === 2 ? y : 0, o = Math.round(Math.sin(wave * 1.57 + u * 0.7) * Math.min(1, u / 4)); m.set(key(x + B.at[0] - (B.wave === 2 ? o : 0), y + B.at[1] + dip + (B.wave === 1 ? o : 0)), num(P[ch])); } lay(sheet, m); }
  const W = S.weapon, sway = step && n > 2 && n < 7 ? 1 : 0, move = hit ? MOVE[S.act][f] : [0, 0, 0], wx = W.at[0] + W.grip[0] + Math.round(move[0] * k) - sway, wy = W.at[1] + W.grip[1] + Math.round(move[1] * k) + dip + nod, over = S.act === 'swing' && (f === 1 || f === 2);
  if (over) lay(sheet, turned(W.list, W.grip, move[2], wx, wy, W.pal));               // 치켜든 무기는 머리 뒤로
  // 본체: 다리 → 몸 → 머리 순으로 한 층에 겹친다
  const m = new Map(), own = S.arm.always || hit, [c0, c1] = S.arm.cols, [r0, r1] = S.arm.rows;
  for (const [x, y, ch] of S.main) if (y >= body) { const back = x < S.split, t = back ? d : -d, lift = step && LIFT[n] === (back ? 1 : 2) ? 1 : 0; m.set(key(x + Math.round((t * (y - body + 1)) / S.legs), y - lift), num(S.pal[ch])); }
  for (const [x, y, ch] of S.main) if (y < body && y >= S.head && !(own && x >= c0 && x <= c1 && y >= r0 && y <= r1)) m.set(key(x, y + dip), num(S.pal[ch]));
  for (const [x, y, ch] of S.main) if (y < S.head) { let c = S.pal[ch]; if (mode === 'b' && ch === 'E' && S.main.some(([a, b, e]) => a === x && b === y + 1 && e === 'E')) c = S.pal.f; m.set(key(x + hx, y + dip + nod), num(c)); }
  lay(sheet, m);
  for (const [grid, hx0, hy0] of S.hat ?? []) { const o = new Map(); for (const [x, y, ch] of cells(grid)) o.set(key(x + hx0 + hx, y + hy0 + dip + nod), num(S.pal[ch])); lay(sheet, o); }
  if (S.off) { const o = new Map(); for (const [x, y, ch] of cells(S.off.grid)) o.set(key(x + S.off.at[0] - (f === 3 || f === 4 ? 2 : 0), y + S.off.at[1] + dip - (hit && f < 3 ? 1 : 0)), num(S.pal[ch])); lay(sheet, o); }
  // 무기와 앞팔
  const arm = { ...S.arm, from: [S.arm.from[0], S.arm.from[1] + dip] };
  if (S.act === 'bow' && (f === 1 || f === 2)) {                          // 시위를 당긴다
    const o = new Map(), pull = f === 1 ? 1 : 0; for (const [x, y, ch] of cells(DRAWN)) o.set(key(x + wx - 9 + (ch === 'w' && y > 0 && y < 9 && pull ? 1 : 0), y + wy - 4), num(W.pal[ch]));
    lay(sheet, limb(arm, wx, wy, S.pal)); lay(sheet, o); lay(sheet, limb({ ...arm, from: [S.arm.from[0] - 3, S.arm.from[1] + dip] }, wx - 8, wy + 1, S.pal));
  } else {
    if (S.act === 'bash' && hit) lay(sheet, limb(arm, wx, wy, S.pal));
    // 던진 무기는 잠깐 손을 떠난다
    if (!over && !(S.throws && (f === 3 || f === 4))) lay(sheet, turned(W.list, W.grip, move[2], wx, wy, W.pal));
    if (own && S.act !== 'bash') lay(sheet, limb(arm, wx - (S.act === 'bow' ? 1 : 0), wy, S.pal));
  }
  // 궤적과 마법 빛
  if (f === 3 && S.reach) { const R = S.reach * k; for (let y = -R; y <= R + 2; y++) for (let x = 0; x <= R; x++) { const q = Math.hypot(x, y), a = Math.atan2(y, x), th = (a + 1.35) / 2.1; if (th > 0 && th < 1 && q <= R && q > R - 0.8 - th * 2.6 * k) sheet.set(key(S.arm.from[0] + Math.round(2 * k) + x, S.arm.from[1] + y), q > R - 1.2 ? 0xf4f0e0 : 0xd4dee8); } }
  if (f === 3 && S.throws) for (let i = 0; i < 6; i++) sheet.set(key(wx + 6 + i, wy - 1), i < 4 ? 0xf4f0e0 : 0xd4dee8);
  if (S.act === 'cast' && f > 0 && f < 5) { const a = move[2], h = W.grip[1] - 2 * k, ox = wx + Math.round(Math.sin(a) * h), oy = wy - Math.round(Math.cos(a) * h), r = f === 3 ? 5 : f === 2 ? 4 : 3; for (let i = 3; i <= r; i++) for (const [x, y] of [[i, 0], [-i, 0], [0, i], [0, -i]]) sheet.set(key(ox + x, oy + y), num(S.glow[i === r ? 1 : 0])); if (f === 3) for (const [x, y] of [[3, 3], [-3, 3], [3, -3], [-3, -3]]) sheet.set(key(ox + x, oy + y), num(S.glow[1])); }
  if (S.act === 'gun' && f === 3) for (const [x, y, w, h, c] of [[0, -1, 5, 3, 0xfce48c], [1, 0, 6, 1, 0xf4f0e0], [0, -3, 2, 7, 0xf07858]]) for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) sheet.set(key(wx + 12 + x + a, wy - 3 + y + b), c);
  return shift(sheet, -S.mid, -S.rows);
}
/** 2성부터 등급 색으로 몸 전체에 테두리를 두른다 */
const RING = TRIM.map(([c], g) => (g ? num(c) : 0));
function ringed(m, g) { if (!g) return m; const o = new Map(); for (const k of m.keys()) for (const d of [1, -1, 512, -512]) if (!m.has(k + d) && ky(k + d) <= 0) o.set(k + d, RING[g]); for (const [k, c] of m) o.set(k, c); return o; }
const shift = (m, dx, dy) => { const o = new Map(); for (const [k, c] of m) o.set(k + dx + dy * 512, c); return o; };

/** 마왕의 한 장면 */
function buildLord(mode, n, rage) {
  if (mode === 'd') {                                                       // 무릎 꿇고 불꽃처럼 흩어진다
    const m = paintLord({ big: true, bob: [0, 2, 5, 6][n], head: [[0, 1, 2, 2][n], [0, 1, 3, 4][n]], f: n }), o = new Map();
    for (const [q, c] of m) { const x = kx(q), y = ky(q), h = Math.abs(Math.sin(x * 12.9 + y * 78.2) * 43758.5) % 1; if (y > 0) continue; if (n < 3 || h > 0.55 - y * -0.006) o.set(key(x, y), c); else if (h < 0.12) o.set(key(x + 2, y - 5), 0x7c4cb8); }
    return o;
  }
  const hit = mode === 'a', st = mode === 'w' ? STRIDE[n] * 2 : hit ? -[0, 0, 1, 2, 2, 1][n] : 0;
  const o = { big: rage || (hit && n > 0 && n < 5), step: st, bob: mode === 'w' ? (Math.abs(STRIDE[n]) === 2 ? 1 : 0) : hit ? [0, -1, -1, 1, 1, 0][n] : 0, head: hit ? [[0, -1, -2, 2, 2, 0][n], 0] : [0, mode === 'i' && n > 1 ? 1 : 0],
    staff: hit ? [-1, -4, -6, 1, 1, 0][n] : mode === 'w' ? -(LIFT[n] ? 1 : 0) : 0, cast: hit ? [1, 1, 1, 2, 2, 0][n] : 0, liftL: mode === 'w' && LIFT[n] === 1 ? 2 : 0, liftR: mode === 'w' && LIFT[n] === 2 ? 2 : 0, f: hit ? n % 4 : n % 4 };
  return paintLord(o);
}
function paintLord(o) {
  const sheet = new Map();
  for (const { g, ink, dx, dy } of lord(o)) { const m = new Map(); g.forEach((row, y) => row.forEach((c, x) => { if (c) m.set(key(x + dx, y + dy), num(c)); })); lay(sheet, m, ink ? num(ink) : INK); }
  return shift(sheet, -MID, -FEET);
}

/** 뒤로 넘어간다: 1 = 휘청, 2 = 기울어짐, 3 = 누움 */
function fallen(m, n) {
  const o = new Map();
  if (n === 1) { for (const [k, c] of m) o.set(key(kx(k) + Math.round(ky(k) * 0.2), ky(k)), c); return o; }
  if (n === 2) { const a = -0.85, c = Math.cos(a), s = Math.sin(a), R = 80; for (let y = -R; y <= 6; y++) for (let x = -R; x <= 40; x++) { const v = m.get(key(Math.round(x * c + y * s), Math.round(-x * s + y * c))); if (v !== undefined) o.set(key(x + 6, Math.min(0, y - 3)), v); } return o; }
  let low = -99, wide = 0; for (const k of m.keys()) { low = Math.max(low, -kx(k)); wide = Math.min(wide, ky(k)); }
  for (const [k, c] of m) o.set(key(ky(k) - (wide >> 1), -kx(k) - low), c);
  return o;
}

/** 칸 묶음 → 사각형 목록 [x, y, w, h, 색]. 옆과 아래로 같은 색을 이어 붙인다 */
function rects(m) {
  const runs = [], ks = [...m.keys()].sort((a, b) => a - b); let open = new Map(), row = null, cur = null, now = new Map();
  const close = () => { if (cur) { const id = `${cur[0]},${cur[2]},${cur[4]}`, up = open.get(id); if (up) { up[3]++; now.set(id, up); } else { runs.push(cur); now.set(id, cur); } } cur = null; };
  for (const k of ks) { const x = kx(k), y = ky(k), c = m.get(k); if (y !== row) { close(); open = y === row + 1 ? now : new Map(); now = new Map(); row = y; } if (cur && cur[0] + cur[2] === x && cur[4] === c) cur[2]++; else { close(); cur = [x, y, 1, 1, c]; } }
  close();
  return runs.flatMap(([x, y, w, h, c]) => [x, y - 1, w, h, c]);                                    // 발밑 외곽선이 땅에 닿게 한 칸 올린다
}
const frames = new Map();
function frame(kind, g, mode, n, rage) {
  const id = `${kind}${g}${mode}${n}${rage ? 'r' : ''}`; let F = frames.get(id);
  if (!F) { const boss = kind === 'demon', of = (a, b) => (boss ? buildLord(a, b, rage) : build(kind, g, a, b)); F = rects(ringed(mode === 'd' && !boss ? fallen(of(n === 1 ? 'i' : 'b', 0), n) : of(mode, n), kind in HERO ? g : 0)); frames.set(id, F); }
  return F;
}

/** 발밑 그림자 색: 배경마다 다르다 */
export const GROUND = { shade: 0x5c5a34, of: [0x5c5a34, 0x4c3034, 0x2e2444] };
/** 그림에 쓰는 모든 색: 배경 팔레트에 그대로 넣는다 */
export const RAMPS = (() => {
  const s = new Set([INK, 0x1e1234, 0xf4f0e0, 0xd4dee8, 0xfff4e8]), add = (P) => { for (const v of Object.values(P)) if (typeof v === 'string') s.add(num(v)); };
  for (const k of Object.keys(HERO)) for (let g = 0; g < 5; g++) { const S = HERO[k](g); add(S.pal); if (S.weapon.pal) add(S.weapon.pal); if (S.back?.pal) add(S.back.pal); if (S.glow) add(S.glow); } for (const k of Object.keys(ENEMY)) { const S = ENEMY[k](); add(S.pal); add(S.weapon.pal); if (S.glow) add(S.glow); if (S.back) add(S.back.pal); }
  for (const c of 'hHJcCenNuUwdRZaAiq') s.add(num(D[c]));
  for (const c of [0xcc3c3c, 0xe8b038, 0xfce48c, 0x5c3c24, 0x8c6038, 0xb48854, 0xf07858, RING[5]]) s.add(c);          // 모닥불
  return [[...s]];
})();

export const bodyOf = (kind, g = 0) => ({ size: kind === 'demon' ? 124 : (spec(kind, g).rows + 1) * CELL });

/**
 * 한 순간의 모습. swing: -1 또는 0..1 (0.45에 명중), walk: -1 또는 0..1, down: 0..1 쓰러짐, rage: 마왕의 분노
 * @returns {{ draw(r: any, x: number, y: number, z: number): void, paint(t: any, x: number, y: number, col?: number): void }}
 */
export function pose(kind, g, { t = 0, walk = -1, swing = -1, face = 1, down = 0, rage = false, size = 1 }) {
  const boss = kind === 'demon' || spec(kind, 0).s > 1;
  let mode = 'i', n = Math.floor(t * 3) % 4, push = 0;
  if (down > 0) { mode = 'd'; n = down < 0.35 ? 1 : down < 0.75 ? 2 : 3; }
  else if (swing >= 0) { mode = 'a'; n = beat(swing); push = LUNGE[n] * (boss ? 1.6 : ['bow', 'gun'].includes(spec(kind, 0).act) ? -0.3 : 1); }
  else if (walk >= 0) { mode = 'w'; n = Math.floor(walk * 8) % 8; }
  else if (kind !== 'demon' && (t * 0.37 + kind.length * 0.13) % 1 > 0.955) { mode = 'b'; n = 0; }
  const F = frame(kind, kind in HERO ? g : 0, mode, n, rage && kind === 'demon'), dx = Math.round(push * size), k = CELL * size, e = (v) => Math.round(v * k);   // 칸의 경계를 반올림해 틈 없이 도트에 맞춘다
  const paint = (q, x, y, col) => { for (let i = 0; i < F.length; i += 5) { const a = e(F[i]), w = e(F[i] + F[i + 2]) - a, b = e(F[i + 1]), h = e(F[i + 1] + F[i + 3]) - b; q.rect(x + (face < 0 ? -a - dx - w : a + dx), y + b, w, h, col ?? F[i + 4]); } };
  const wide = (kind === 'demon' ? 76 : Math.round(22 * spec(kind, 0).s * (kind.startsWith('ogre') ? 1.5 : 1))) * (n === 3 && mode === 'd' && kind !== 'demon' ? 1.6 : 1);
  return { paint, draw(r, x, y, z) { const w = Math.round(wide * size), sx = Math.round(x - w / 2), b = r.batch; b.style({ z: z + 0.002, occ: 0, emis: 0 }); b.rect(sx + 3, y - 3, w - 6, 6, GROUND.shade); b.rect(sx, y - 1, w, 3, GROUND.shade); b.style({ z, occ: 0, emis: 0, mat: FLAT }); paint(b, x, y); b.style({ mat: 0 }); } };
}

/** 2D 캔버스에 초상화를 그린다 (카드용). scale = 배율 */
export function portrait(ctx, kind, g, x, y, scale, o = {}) {
  pose(kind, g, { t: 0, ...o }).paint({ rect(px, py, w, h, col) { ctx.fillStyle = `#${col.toString(16).padStart(6, '0')}`; ctx.fillRect(x + px * scale, y + py * scale, w * scale, h * scale); } }, 0, 0);
}

/** 마왕은 한 장면을 만드는 데 오래 걸린다: 마왕전 전에 한 프레임에 하나씩 미리 만들어 둔다 */
const todo = [false, true].flatMap((rage) => [['i', 4], ['w', 8], ['a', 6], ['d', 4]].flatMap(([m, n]) => Array.from({ length: n }, (_, i) => [m, i, rage]))).filter(([m, i]) => m !== 'd' || i);
export function warmUp() { const j = todo.shift(); if (j) frame('demon', 0, ...j); }