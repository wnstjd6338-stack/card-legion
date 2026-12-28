import { VERSION } from './rules.js';
// 설정과 특성 저장. 저장소가 막힌 창(앱 미리보기 등)에서도 게임은 돌아간다: 그때는 이 창이 열려 있는 동안만 기억한다.
const KEY = 'card-legion.save';
const FRESH = () => ({ volume: 3, speed: 1, shake: true, nums: true, meter: true, souls: 0, traits: {}, best: 0, clears: 0, run: null, guide: true, rev: 3 });

let disk = null;
try { disk = globalThis.localStorage; disk.setItem(KEY + '.t', '1'); disk.removeItem(KEY + '.t'); } catch { disk = null; }

/** 저장이 되는 창인가 */
export const canSave = !!disk;
export const save = FRESH();
try { const old = JSON.parse(disk?.getItem(KEY) ?? '{}'); if (old.best && !(old.rev >= 3)) Object.assign(old, { best: Math.ceil(old.best / 2), rev: 3 }); Object.assign(save, old); } catch { /* 깨진 저장은 버린다 */ }                // rev 3: 60라운드에서 30라운드로 줄면서 최고 기록도 반으로 고친다
if (save.run?.v !== VERSION) save.run = null;                                      // 규칙이 크게 달라지기 전의 도전은 이어 할 수 없다. 영혼석과 특성, 기록은 남는다
delete save.tut;

export function keep() { try { disk?.setItem(KEY, JSON.stringify(save)); } catch { /* 저장 공간이 없어도 게임은 계속 */ } }
export function wipe() { const { volume, speed, shake, nums, meter } = save; Object.assign(save, FRESH(), { volume, speed, shake, nums, meter }); keep(); }