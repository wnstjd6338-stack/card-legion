import { act } from '../game/stageart.js';
const i = Number(process.argv[2]), t = performance.now(); const a = act(i); console.log('act', i, Math.round(performance.now() - t), 'ms', 'warnings', a.B.warnings);
