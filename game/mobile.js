// 휴대폰: 세로로 들고 있으면 눕히라고 안내하고, 전체 화면으로 바꾼다.
import * as ui from './ui.js';

let box = null, ok = false;                                    // ok = 세로로 계속하겠다고 했다
const upright = () => ui.touch && innerHeight > innerWidth;
/** 안내가 떠 있는가. 그동안 전투는 멈춘다 */
export const turning = () => !ok && upright();

/** 전체 화면을 켜고 끈다. 켤 때 되는 기기에서는 가로로 고정한다 */
export async function goFull() {
  try { if (document.fullscreenElement) return void (await document.exitFullscreen()); await document.documentElement.requestFullscreen(); await screen.orientation?.lock?.('landscape'); } catch { /* 막힌 기기: 손으로 눕히면 된다 */ }
}
const CSS = `
#turn { position: fixed; inset: 0; z-index: 9; display: none; place-content: center; justify-items: center; gap: 14px; background: #171224; color: #f0ead8; font: 15px/1.6 sans-serif; text-align: center; padding: 24px; touch-action: manipulation; }
#turn.on { display: grid; } #turn b { color: #f0c050; font-size: 23px; }
#turn i { width: 62px; height: 108px; margin: 26px; box-sizing: border-box; border: 6px solid #a07848; border-bottom-width: 16px; background: #74a850; box-shadow: 0 0 0 4px #14101c; animation: turn 2.6s steps(9) infinite; }
#turn button { min-width: 230px; min-height: 48px; border: 3px solid #e0a848; background: #8c4a2c; color: #fff0d8; font: bold 16px sans-serif; box-shadow: 0 0 0 3px #14101c; } #turn button + button { background: #3c3460; border-color: #a08cc8; font-weight: normal; }
@keyframes turn { 0%, 20% { transform: rotate(0); } 60%, 100% { transform: rotate(-90deg); } }`;
export function mountTurn() {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style); box = document.createElement('div'); box.id = 'turn';
  box.innerHTML = '<i></i><b>가로로 돌려 주세요</b><span>휴대폰을 눕히면 화면이 훨씬 커집니다</span><button>전체 화면으로 눕히기</button><button>세로로 계속하기</button>'; document.body.append(box);
  const [full, stay] = box.querySelectorAll('button'); full.hidden = !(document.fullscreenEnabled && screen.orientation?.lock); full.onclick = goFull; stay.onclick = () => { ok = true; show(); };
  const show = () => { if (!upright()) ok = false; box.classList.toggle('on', turning()); }; ui.onFit(show); show();
}
