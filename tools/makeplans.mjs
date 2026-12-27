// 배경 3막의 설계를 game/plans.js로 변환: node tools/makeplans.mjs <픽셀코어 스킬 폴더>
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const { planFromBrief, validatePlan } = await import(pathToFileURL(process.argv[2] + '/scripts/lib/plan.mjs').href);
const W = 640, H = 360, SIZE = [W, H];
const box = (x, y, w, h) => [x / W, y / H, w / W, h / H];
const out = (...p) => p.map(([x, y]) => [x / W, y / H]);
const HORIZON = 0.42;

/** 뾰족하거나 둥근 산/수풀 윤곽 */
function ridge(y, amp, step, seed, foot = 214) {
  const p = [[0, foot]]; let k = seed;
  for (let x = 0; x <= W; x += step) { k = (k * 16807) % 2147483647; p.push([x, y - (k % 1000) / 1000 * amp]); }
  p.push([W, foot]);
  return out(...p);
}
const ground = (tone, pattern) => ({ id: 'ground', plane: 'play', box: box(-12, 196, W + 24, 178), tone, form: { kind: 'plane', pitch: 62, horizon: HORIZON }, pattern, cast: 'none', edge: { kind: 'wobble', amp: 0.008, cell: 0.06 } });
const tree = (i, x, top, w, leaf, bark) => [
  { id: `trunk${i}`, plane: 'mid', box: box(x - 5, top + 40, 10, 212 - top - 40), tone: bark, form: { kind: 'round', of: 'cylinder' }, pattern: 'grain', group: 'trunk' },
  { id: `leafA${i}`, plane: 'mid', kind: 'ellipse', box: box(x - w / 2, top, w, 62), tone: leaf, form: 'relief', pattern: 'clumps', edge: { kind: 'scallop', amp: 0.02, cell: 0.05 }, group: 'leaf' },
  { id: `leafB${i}`, plane: 'mid', kind: 'ellipse', box: box(x - w * 0.72, top + 26, w * 0.8, 44), tone: leaf, form: 'relief', pattern: 'clumps', edge: { kind: 'scallop', amp: 0.02, cell: 0.05 }, group: 'leaf' },
];
const pillar = (i, x, top, w, tone, plane = 'mid') => [
  { id: `pillar${i}`, plane, box: box(x, top, w, 212 - top), tone, form: { kind: 'round', of: 'cylinder', ridged: { along: 'u', period: 0.02, profile: 'round' } }, pattern: 'courses', edge: { kind: 'chip', amp: 0.01, cell: 0.05 }, group: 'pillar' },
  { id: `base${i}`, plane, box: box(x - 4, 200, w + 8, 14), tone, form: 'flat', pattern: 'none', group: 'base' },
];

const ACTS = [
  { // 숲: 늦은 아침
    planes: ['mid', 'far'],
    shapes: [
      { id: 'sky', plane: 'sky', box: [0, 0, 1, 0.62], tone: 0x94c4cc, form: 'flat' },
      { id: 'peaks', plane: 'far', outline: ridge(118, 60, 74, 77), tone: 0x6c94a0, form: 'relief' },
      { id: 'woods', plane: 'far', outline: ridge(166, 26, 22, 31), tone: 0x5c8c70, form: 'relief', pattern: 'clumps' },
      ...tree(1, 70, 52, 104, 0x3c7444, 0x5c4430), ...tree(2, 232, 88, 74, 0x4c8048, 0x5c4430), ...tree(3, 566, 44, 116, 0x3c7444, 0x5c4430), ...tree(4, 424, 96, 66, 0x548850, 0x5c4430),
      { id: 'hedge', plane: 'mid', outline: ridge(192, 14, 20, 911, 216), tone: 0x447848, form: 'relief', pattern: 'clumps', edge: { kind: 'scallop', amp: 0.012, cell: 0.03 } },
      ground(0x6c8c48, { kind: 'marks', cell: 0.02 }),
      { id: 'path', plane: 'play', outline: out([-12, 236], [160, 228], [360, 238], [W + 12, 228], [W + 12, 276], [420, 284], [200, 272], [-12, 282]), tone: 0xa08858, form: { kind: 'plane', pitch: 62, horizon: HORIZON }, pattern: { kind: 'marks', cell: 0.02 }, cast: 'none', edge: { kind: 'wobble', amp: 0.012, cell: 0.08 } },
    ],
    light: { key: { azimuth: 125, elevation: 48, color: 0xfff0cc, intensity: 1.15 }, fill: { near: 0.48, far: 0.55 }, haze: { color: 0xb4d4d4, from: 0.12, to: 0.55 }, lamps: [], mirrors: [] },
  },
  { // 황혼의 폐허
    planes: ['mid', 'far'],
    shapes: [
      { id: 'sky', plane: 'sky', box: [0, 0, 1, 0.62], tone: 0xc88478, form: 'flat' },
      { id: 'sun', plane: 'sky', kind: 'ellipse', box: box(396, 96, 56, 56), tone: 0xf8d898, form: 'flat', unlit: true, cast: 'none' },
      { id: 'peaks', plane: 'far', outline: ridge(136, 56, 58, 1234), tone: 0x7c5c80, form: 'relief' },
      { id: 'keep', plane: 'far', outline: out([250, 212], [250, 128], [262, 128], [262, 112], [272, 112], [272, 128], [300, 128], [300, 96], [312, 80], [324, 96], [324, 134], [352, 134], [352, 212]), tone: 0x38283c, form: 'flat', pattern: 'none' },
      { id: 'wallL', plane: 'mid', outline: out([0, 214], [0, 134], [38, 134], [44, 146], [78, 148], [92, 170], [128, 174], [140, 214]), tone: 0x6c5868, form: 'flat', pattern: { kind: 'courses', cell: 0.03 }, edge: { kind: 'chip', amp: 0.012, cell: 0.05 } },
      { id: 'wallR', plane: 'mid', outline: out([500, 214], [512, 178], [546, 172], [560, 150], [W, 144], [W, 214]), tone: 0x6c5868, form: 'flat', pattern: { kind: 'courses', cell: 0.03 }, edge: { kind: 'chip', amp: 0.012, cell: 0.05 } },
      ...pillar(1, 168, 76, 24, 0x84707c), ...pillar(2, 460, 112, 22, 0x84707c), ...pillar(3, 590, 60, 26, 0x84707c),
      ground(0x74606c, { kind: 'marks', cell: 0.02 }),
      { id: 'bowlL', plane: 'mid', box: box(108, 180, 18, 8), tone: 0x3c3040, form: 'flat', cast: 'none' },
      { id: 'fireL', plane: 'mid', kind: 'ellipse', box: box(110, 166, 14, 16), tone: 0xf8a848, form: 'flat', role: 'light', cast: 'none' },
      { id: 'bowlR', plane: 'mid', box: box(524, 180, 18, 8), tone: 0x3c3040, form: 'flat', cast: 'none' },
      { id: 'fireR', plane: 'mid', kind: 'ellipse', box: box(526, 166, 14, 16), tone: 0xf8a848, form: 'flat', role: 'light', cast: 'none' },
    ],
    light: { key: { azimuth: 40, elevation: 34, color: 0xffc090, intensity: 1.15 }, fill: { near: 0.44, far: 0.52 }, haze: { color: 0xc08c90, from: 0.12, to: 0.55 }, lamps: [{ x: 117 / W, y: 172 / H, radius: 0.3, color: 0xff9c48, plane: 'mid' }, { x: 533 / W, y: 172 / H, radius: 0.3, color: 0xff9c48, plane: 'mid' }], mirrors: [] },
  },
  { // 마왕성: 벽으로 닫힌 홀, 푸른 달빛 창과 붉은 불
    planes: ['mid', 'far'],
    shapes: [
      { id: 'sky', plane: 'sky', box: [0, 0, 1, 0.62], tone: 0x3c3458, form: 'flat' },
      { id: 'back', plane: 'far', box: box(0, 0, W, 214), tone: 0x4c4468, form: 'flat', pattern: { kind: 'courses', cell: 0.045 } },
      ...[116, 248, 372, 500].map((x, i) => ({ id: `win${i}`, plane: 'far', outline: out([x - 14, 150], [x - 14, 74], [x, 52], [x + 14, 74], [x + 14, 150]), tone: 0x88b4d8, form: 'flat', pattern: { kind: 'panels', cell: 0.03 }, role: 'light', emis: 60, cast: 'none', group: 'win' })),
      ...pillar(1, 26, 0, 32, 0x5c5474), ...pillar(2, 168, 0, 30, 0x5c5474), ...pillar(3, 440, 0, 30, 0x5c5474), ...pillar(4, 580, 0, 32, 0x5c5474),
      { id: 'banner', plane: 'mid', outline: out([290, 30], [332, 30], [332, 128], [311, 144], [290, 128]), tone: 0xa02c38, form: { kind: 'plane', pitch: 0, ridged: { along: 'u', period: 0.03, profile: 'round' } }, pattern: 'none', moves: { op: 'warp', field: 'wind', amp: 0.008, pin: [0.5, 0] } },
      ground(0x5c5070, { kind: 'marks', cell: 0.02 }),
      { id: 'carpet', plane: 'play', outline: out([0, 238], [W, 238], [W, 270], [0, 270]), tone: 0x8c2c3c, form: { kind: 'plane', pitch: 62, horizon: HORIZON }, pattern: 'none', cast: 'none' },
      ...[104, 256, 366, 516].map((x, i) => ({ id: `fire${i}`, plane: 'mid', kind: 'ellipse', box: box(x - 5, 168, 10, 13), tone: 0xf87848, form: 'flat', role: 'light', cast: 'none', group: 'fire' })),
      ...[104, 256, 366, 516].map((x, i) => ({ id: `stand${i}`, plane: 'mid', box: box(x - 2, 181, 4, 30), tone: 0x3c3450, form: 'flat', cast: 'none', group: 'stand' })),
    ],
    light: { key: { azimuth: 115, elevation: 42, color: 0xc0c8ff, intensity: 0.95 }, fill: { near: 0.42, far: 0.42 }, haze: { color: 0x483c68, from: 0.1, to: 0.4 }, lamps: [104, 256, 366, 516].map((x) => ({ x: x / W, y: 174 / H, radius: 0.3, color: 0xff7040, plane: 'mid' })), mirrors: [] },
  },
];


const plans = ACTS.map((a) => planFromBrief({ size: SIZE, scene: [1, 1], backdrop: true, ...a, motion: [], regions: [] }, { size: SIZE }));
plans.forEach((p, i) => console.log('act', i, validatePlan(p)));
fs.writeFileSync(new URL('../game/plans.js', import.meta.url), '// tools/makeplans.mjs가 만든 파일\nexport default ' + JSON.stringify(plans) + ';\n');
