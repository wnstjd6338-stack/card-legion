// 배경 3막: 숲(1-4), 황혼의 폐허(5-7), 마왕성(8-10). 설계는 tools/makeplans.mjs에 있다.
import { blockoutScene, buildPalette, registerPalette, hexToLinear, withUrlEnv, bakeScene, shapeOf, formOf, materialOf, paintSurface } from '../engine/pixelcore.js';
import { RAMPS, GROUND } from './art.js';
import PLANS from './plans.js';
import { arena, COLORS } from './arena.js';

const SIZE = [640, 360];
/** 바닥의 작은 것들: 풀포기와 꽃, 깨진 돌, 타일의 금 */
function detail(i) {
  return { name: 'detail', paint(ctx) {
    const pb = ctx.layers.surface; let k = 4242 + i; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
    pb.brush({ z: 0.5, occ: 0, emis: 0, ztest: false });
    for (let n = 0; n < [230, 90, 60][i]; n++) {
      const y = 200 + Math.floor(rnd() ** 0.8 * 156), x = Math.floor(rnd() * 640), big = y > 250 ? 1 : 0, road = y > 228 && y < 282;
      if (i === 0) {
        if (road) { if (rnd() < 0.3) { pb.rect(x, y, 3 + big, 1, 0xc0a878); pb.rect(x, y + 1, 3 + big, 1, 0x786040); } continue; }
        const c = rnd() < 0.5 ? 0x507840 : 0x84a858;
        pb.rect(x, y - 2 - big, 1, 3 + big, c); pb.rect(x + 2, y - 1 - big, 1, 2 + big, c); pb.rect(x - 2, y - 1, 1, 2, c);
        if (rnd() < 0.1) pb.rect(x, y - 4 - big, 2, 2, rnd() < 0.5 ? 0xe8d070 : 0xd88088);
      } else {
        const a = i === 1 ? [0x544450, 0x907c88] : [0x403850, 0x746890]; let cx = x, cy = y;
        if (rnd() < 0.5) for (let j = 0; j < 4 + big * 3; j++) { pb.rect(cx, cy, 2, 1, a[0]); cx += 2; cy += rnd() < 0.4 ? 1 : rnd() < 0.3 ? -1 : 0; }
        else { pb.rect(x, y, 4 + big * 2, 2, a[1]); pb.rect(x, y + 2, 4 + big * 2, 1, a[0]); }
      }
    }
  } };
}

const made = [];
/** 한 막의 배경 (처음 부를 때 굽고 보관한다) */
export function act(i, field = false) {
  const key = field ? i + 3 : i; if (made[key]) return made[key];                                 // field = 위에서 본 전장, 아니면 대기화면의 풍경
  const plan = PLANS[i];
  const B = blockoutScene(plan, { view: SIZE, figures: false, quiet: false, paint: { shapeOf, formOf, materialOf, paintSurface } }), name = `act${key}`;
  registerPalette(name, buildPalette({ colors: field ? COLORS[i] : B.colors, ramps: [...RAMPS, [GROUND.of[key]]], merge: 0.012 }));
  const env = withUrlEnv(B.stack.apply({ ...B.env, palette: name, areas: [], bloom: { halo: 0 }, lights: { dither: 0.02 } }));
  const lights = field ? [] : B.lamps.map((l) => ({ ...l, color: hexToLinear(l.color), kind: 'point', soft: true, intensity: 0.55 }));
  return (made[key] = { B, env, lights, palette: name, baked: bakeScene({ layers: B.stack.layers, stages: [...B.stages, field ? arena(i) : detail(i)], view: SIZE, size: B.size, seed: B.seed }) });
}
export const FIRST = () => act(0);
