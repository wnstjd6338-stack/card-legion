// 그림 점검용: 모든 캐릭터를 한 화면에. lineup.html?act=0..2
import { createApp, setFrame } from '../engine/pixelcore.js';
import { act } from '../game/stageart.js';
import { pose, portrait, GROUND } from '../game/art.js';
setFrame(640, 360);
const n = Number(new URLSearchParams(location.search).get('act') ?? 0), A = act(n);
const row = [['shield', 0], ['shield', 3], ['archer', 0], ['archer', 3], ['mage', 0], ['mage', 3], ['assassin', 0], ['assassin', 3]], foes = ['goblin', 'bones', 'shaman', 'orc', 'knight', 'goblinE', 'orcE', 'shamanE', 'knightE', 'general', 'ogre', 'demon'];
const scene = {
  camera: { x: 0, y: 0 },
  enter() { GROUND.shade = GROUND.of[n]; app0.renderer.setEnvironment(A.env); app0.renderer.preloadPalette(A.palette); app0.setLayers(A.baked); },
  update() {},
  render(r) {
    const sw = [-1, 0.3, 0.55];
    for (let k = 0; k < 3; k++) row.forEach(([c, g], i) => pose(c, g, { swing: sw[k], t: 0.4 }).draw(r, 24 + i * 40, 238 + k * 40, 0.4 - k * 0.01));
    let x = 340; foes.forEach((f, i) => { pose(f, 0, { face: -1, swing: i % 2 ? 0.3 : -1, t: 0.4 }).draw(r, x, 262, 0.38); x += i > 3 ? 66 : 34; });
    for (const l of A.lights) r.addLight(l);
  },
};
let app0;
app0 = await createApp({ canvas: document.getElementById('view'), width: 640, height: 360, seed: 3, scenes: { s: (a) => { app0 = a; return scene; } }, initial: 's', rendererOptions: { passes: { gi: false, shafts: false }, depth: A.B.stack.depth } });
app0.start();


// 카드 배율로 크게
const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 300; Object.assign(cv.style, { position: 'fixed', left: 0, top: 0, width: '1280px', height: '300px', background: '#282238' }); document.body.append(cv);
const cx = cv.getContext('2d'); row.forEach(([c, g], i) => portrait(cx, c, g, 76 + i * 158, 140, 4)); foes.forEach((f, i) => portrait(cx, f, 0, 90 + i * 170, 290, i > 4 ? 2 : 4, { face: -1 }));
const pick = new URLSearchParams(location.search).get('units');
if (pick) { cv.height = 720; cv.style.height = '720px'; cx.fillStyle = '#5c8c44'; cx.fillRect(0, 0, 1280, 720); pick.split(',').forEach((id, i) => { const g = Number(id.match(/\d$/)?.[0] ?? 0), k = id.replace(/\d$/, ''); [-1, 0.2, 0.4, 0.5, 0.9].forEach((s, j) => portrait(cx, k, g, 80 + j * 125 + (i % 2) * 640, 230 + Math.floor(i / 2) * 240, 3, { swing: s, t: 0.4 })); }); }