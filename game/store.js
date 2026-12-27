import { adopt } from './rules.js';
// 설정과 특성 저장. 저장소가 막힌 창(앱 미리보기 등)에서도 게임은 돌아간다: 그때는 이 창이 열려 있는 동안만 기억한다.
const KEY = 'card-legion.save';
const FRESH = () => ({ volume: 3, speed: 1, shake: true, nums: true, meter: true, souls: 0, traits: {}, best: 0, clears: 0, run: null, tut: false, rev: 2 });

let disk = null;
try { disk = globalThis.localStorage; disk.setItem(KEY + '.t', '1'); disk.removeItem(KEY + '.t'); } catch { disk = null; }

/** 저장이 되는 창인가 */
export const canSave = !!disk;
export const save = FRESH();
try { Object.assign(save, JSON.parse(disk?.getItem(KEY) ?? '{}')); } catch { /* 깨진 저장은 버린다 */ }
if ([3, 4, 5, 6, 7, 8, 9, 10].includes(save.run?.v)) { try { save.run = adopt(save.run); } catch { save.run = null; } }
if (save.traits.hp) { for (let i = 1; i <= save.traits.hp; i++) save.souls += i; delete save.traits.hp; }          // 없어진 '단련' 특성에 쓴 영혼석을 돌려준다
if (save.run && save.run.v !== 11) save.run = null;

export function keep() { try { disk?.setItem(KEY, JSON.stringify(save)); } catch { /* 저장 공간이 없어도 게임은 계속 */ } }
export function wipe() { const { volume, speed, shake, nums, meter } = save; Object.assign(save, FRESH(), { volume, speed, shake, nums, meter }); keep(); }