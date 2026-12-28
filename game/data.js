// 게임 수치 전부. 밸런스는 이 파일만 고치면 된다. (시뮬레이션: node tools/sim.mjs)

export const GRADES = ['노말', '언커먼', '레어', '유니크', '전설', '신화'];
export const GRADE_COLORS = ['#aab4c0', '#6cc850', '#5aa8f0', '#b878f0', '#f0b040', '#ff6088'];
/** 등급을 별 개수로 */
export const starsOf = (g) => '★'.repeat(g + 1);
/** 등급별 능력치 배율 */
export const GRADE_MUL = [1, 1.4, 1.95, 2.7, 3.7, 5.4];

/** 유닛. as = 초당 공격 횟수, range = 사거리(px). shield는 예전 방패병의 이름표로, 그림과 맞추려고 그대로 쓴다 */
export const UNITS = {
  shield: { name: '창병', hp: 150, atk: 11, as: 0.9, range: 30, speed: 36, armor: 0.2, color: '#3c64b0',
    desc: '맨 앞에서 적을 막고 긴 창으로 찌른다', skill: '레어부터 강타: 4번째 공격마다 기절' },
  archer: { name: '궁수', hp: 60, atk: 13, as: 0.95, range: 210, speed: 32, armor: 0, color: '#44803c',
    desc: '멀리서 화살을 쏜다', skill: '레어부터 속사: 4번째 공격마다 3연사' },
  mage: { name: '마법사', hp: 55, atk: 20, as: 0.5, range: 175, speed: 28, armor: 0, splash: 30, color: '#603c98',
    desc: '범위 마법을 쓴다', skill: '레어부터 화염구: 폭발 범위 1.6배, 화상' },
  assassin: { name: '도적', hp: 80, atk: 15, as: 1.6, range: 17, speed: 62, armor: 0, crit: 0.25, color: '#55557a',
    desc: '적을 함정으로 유인한 뒤 적 뒤로 순간이동한다', skill: '레어부터 그림자 일격: 처치하면 다음 공격이 치명타' },
  healer: { name: '힐러', hp: 65, atk: 12, as: 0.7, range: 185, speed: 28, armor: 0, mend: 1.5, color: '#a08c54',
    desc: '다친 아군을 치유한다', skill: '레어부터 축복: 4번째 행동마다 다친 아군 모두 치유' },
};
/** 5성과 6성 타일은 전직한 유닛이다. k = 원래 직업 능력치에 곱하는 값, 나머지는 덮어쓰는 값. top = 6성 */
export const JOBS = {
  sniper: { base: 'archer', name: '저격수', k: { atk: 4.6, as: 0.36 }, range: 400, desc: '느리지만 묵직한 한 발. 체력이 가장 많은 적부터 노린다' },
  rapid: { base: 'archer', name: '속사수', k: { atk: 0.62, as: 2.6 }, desc: '눈 깜짝할 사이에 화살을 쏟아붓는다' },
  cannon: { base: 'archer', name: '포병', k: { atk: 1.5, as: 0.6, hp: 1.2 }, range: 240, splash: 52, desc: '포탄이 넓게 터진다. 몰려오는 잡몹에게 강하다' },
  volcano: { base: 'mage', name: '볼케이노', k: { atk: 1.55, as: 0.85 }, range: 220, splash: 56, desc: '하늘에서 메테오를 떨어뜨리고 적을 불태운다' },
  blizzard: { base: 'mage', name: '블리자드', k: { atk: 1.05, as: 1.1 }, range: 200, splash: 46, desc: '맞은 적을 느리게 하고, 3번째 공격마다 얼려 버린다' },
  warlock: { base: 'mage', name: '흑마법사', k: { atk: 1.15 }, range: 200, splash: 44, hexed: 0.25, desc: '맞은 적은 4초 동안 약해지고 피해를 25% 더 받는다' },
  shielder: { base: 'shield', name: '파수꾼', k: { hp: 1.35 }, armor: 0.3, guard: 0.14, desc: '적을 도발해 자신을 때리게 하고, 6초마다 모든 아군에게 보호막을 준다' },
  avenger: { base: 'shield', name: '어벤저', k: { hp: 1.2, atk: 1.5 }, reflect: 1, desc: '맞을 때마다 받은 피해보다 더 크게 되돌려준다' },
  sante: { base: 'shield', name: '쌍창병', k: { hp: 0.95, atk: 2.6, as: 1.7 }, armor: 0.1, speed: 54, crit: 0.2, desc: '창 두 자루를 번갈아 쉴 새 없이 찌른다' },
  thief: { base: 'assassin', name: '도둑', k: { atk: 1.45, hp: 1.1 }, desc: '직접 처치할 때마다 금화를 훔친다 (정예 5, 보스 10)' },
  ninja: { base: 'assassin', name: '어쌔신', k: { atk: 0.8, as: 0.9 }, range: 210, speed: 40, crit: 0.4, desc: '멀리서 수리검을 던진다. 적 하나를 더 꿰뚫는다' },
  shadow: { base: 'assassin', name: '시프', k: { hp: 1.25, atk: 1.1 }, desc: '체력이 절반이 되면 은신해 적의 눈을 피하고 분신 둘을 부른다' },
  priest: { base: 'healer', name: '프리스트', k: { atk: 1.15 }, mend: 2.2, desc: '한 번에 셋을 크게 치유한다. 모든 아군이 받는 치유 +30%' },
  buffer: { base: 'healer', name: '버퍼', k: { hp: 1.2 }, mend: 0.9, desc: '모든 아군의 공격력 +30% (겹치지 않음). 치유도 조금 한다' },
  divine: { top: true, base: 'archer', name: '신궁', k: { hp: 1.5, atk: 1.25, as: 1.3 }, range: 400, crit: 0.25, desc: '빛의 화살이 적 셋을 꿰뚫는다. 4번째 공격마다 모든 적에게 화살비를 내린다' },
  dragon: { top: true, base: 'shield', name: '용기사', k: { hp: 1.7, atk: 2, as: 1.2 }, armor: 0.3, range: 36, reflect: 0.6, desc: '적을 도발하고 받은 피해를 되돌려준다. 6초마다 용의 불길로 앞의 적들을 태운다' },
  master: { top: true, base: 'assassin', name: '마스터 어쌔신', k: { hp: 1.3, atk: 0.4, as: 2.4 }, range: 200, crit: 0.35, desc: '7초마다 분신 셋을 부르고, 창과 단검과 수리검을 쉴 새 없이 쏟아낸다' },
  valkyrie: { top: true, base: 'healer', name: '발키리', k: { hp: 1.8, atk: 1.5, as: 1.2 }, range: 210, mend: 1.5, desc: '모든 아군의 공격력 +50%. 4초마다 모든 아군을 치유한다' },
  plague: { top: true, base: 'mage', name: '재앙술사', k: { hp: 1.4, atk: 0.7, as: 1.6 }, range: 230, splash: 56, hexed: 0.4, desc: '맞은 적은 중독되고 약해진다. 7초마다 모든 적에게 저주를 퍼뜨리고, 처치하면 금화를 훔친다' },
  meteor: { top: true, base: 'mage', name: '메테오 마스터', k: { hp: 1.3, atk: 1.4 }, range: 460, splash: 70, desc: '거대한 메테오를 떨어뜨린다. 4번째 공격마다 메테오 다섯 개가 더 쏟아진다' },
  frost: { top: true, base: 'mage', name: '서리 군주', k: { hp: 1.5, atk: 1.2, as: 1.5 }, range: 230, splash: 56, desc: '맞은 적을 느리게 하고 3번째 공격마다 얼린다. 9초마다 눈보라로 모든 적을 얼린다' },
};
/** 등급 g(4 = 5성, 5 = 6성)에서 나오는 직업 */
export const jobsAt = (g) => Object.keys(JOBS).filter((j) => !!JOBS[j].top === (g === 5));
export const CLASSES = Object.keys(UNITS);

/** 세트: 타일에 가끔 붙는다. 다트판에서 나란히 붙은 칸만 세고 2칸과 4칸에서 켜진다. v = [2칸, 4칸]의 값, tier = 짧은 설명 */
export const SETS = {
  multi: { name: '배율', color: '#ffd040', v: [2, 3], tier: ['유닛 2배', '유닛 3배'], desc: '나란히 붙은 칸만 센다. 이어진 칸에 꽂히면 유닛이 2배(2칸), 3배(4칸)로 나온다. x2, x3 칸과 곱해진다' },
  spirit: { name: '정령', color: '#58e8e0', v: [0.1, 0.2], dark: 0.15, tier: ['빛의 정령', '어둠의 정령'], desc: '나란히 붙은 칸만 센다. 2칸: 빛의 정령이 아군의 공격력과 공격 속도를 10% 올린다. 4칸: 20%로 강해지고, 어둠의 정령이 적의 공격력을 15% 낮추고 받는 피해를 15% 늘린다' },
  rise: { name: '승급', color: '#ff78c8', v: [1, 2], tier: ['별 +1', '별 +2'], desc: '나란히 붙은 칸만 센다. 이어진 칸에서 나오는 유닛의 별이 1개(2칸), 2개(4칸) 늘어난다. 6성까지' },
  chain: { name: '연쇄', color: '#4c94ff', v: [1, 2], tier: ['옆 칸도 꽂힘', '양옆 모두, 족보도'], desc: '나란히 붙은 칸만 센다. 이어진 칸에 꽂히면 시계 방향 옆 칸(2칸), 양쪽 옆 칸(4칸)에도 꽂힌 것처럼 유닛이 나온다. 4칸이면 옆 칸도 족보에 센다' },
  phoenix: { name: '불사조', color: '#ff8c2c', v: [1, 2], r: 56, dmg: 3, tier: ['쓰러지면 폭발', '한 번 부활'], desc: '나란히 붙은 칸만 센다. 이어진 칸에서 나온 유닛은 쓰러질 때 불길로 폭발한다(2칸). 4칸이면 폭발한 뒤 체력 절반으로 한 번 되살아난다' },
};
export const SET_IDS = Object.keys(SETS);

/** 족보: 이번 라운드에 던진 다트가 꽂힌 칸의 직업으로 센다. 조건이 맞은 것은 모두 함께 켜진다. 뒤로 갈수록 크게 알린다 */
export const HANDS = {
  pair: { name: '투페어', color: '#7cc860', hp: 1.2, gain: '모두 체력 +20%', desc: '두 직업에 다트 2발씩. 이번 라운드의 모든 아군 체력 +20%' },
  triple: { name: '트리플', color: '#f0b040', v: 1.5, gain: '공격력 +50%', desc: '같은 직업에 다트 3발. 이번 라운드 동안 그 직업의 공격력 +50%' },
  straight: { name: '스트레이트', color: '#58c8f0', ward: 0.6, as: 1.6, gain: '모두 보호막, 공격 속도 +60%', desc: '다섯 직업에 모두 한 발씩. 모든 아군이 최대 체력의 60%만큼 보호막을 얻고 공격 속도 +60%' },
  house: { name: '풀하우스', color: '#c078f8', gain: '이번 라운드만 모든 유닛 별 +1', desc: '트리플에 다른 직업 2발. 이번 라운드에만 모든 유닛 별 +1 (6성까지). 라운드가 끝나면 원래 등급으로 돌아간다' },
  four: { name: '포카드', color: '#ff5c70', hp: 5, atk: 3, gain: '거대 유닛 등장', desc: '같은 직업에 다트 4발. 체력 5배, 공격력 3배의 거대한 유닛이 하나 더 나온다' },
  five: { name: '파이브카드', color: '#fff0a0', gain: '거대 유닛 둘 더!', desc: '같은 직업에 다트 5발. 포카드의 거대한 유닛에 더해 둘이 더 나온다' },
};

const pc = (v) => `${Math.round(v * 100)}%`, sec = (v) => `${Number(v.toFixed(1))}초`;
/** 함정. 적이 밟으면 둘레 r 안의 적 모두에게 걸린다. RULES.trap.uses번 터지면 부서진다. 유물로 얻고, 가진 수만큼 전투마다 저절로 깔린다. v = 가시와 불은 최대 체력에 대한 피해 비율 (보스는 RULES.trap.boss배), 나머지는 지속 시간(초) */
export const TRAPS = {
  spike: { name: '가시 함정', color: '#6c6478', r: 34, v: 0.15, desc: '밟은 곳의 적들에게 최대 체력의 15% 피해' },
  fire: { name: '불 함정', color: '#a04424', r: 42, v: 0.2, desc: '밟은 곳의 적들을 불태워 3초 동안 최대 체력의 20% 피해' },
  ice: { name: '얼음 함정', color: '#3c84a8', r: 40, v: 1.6, desc: '밟은 곳의 적들을 1.6초 동안 얼린다' },
  tar: { name: '끈끈이 함정', color: '#84642c', r: 48, v: 5, desc: '밟은 곳의 적들을 5초 동안 60% 느리게 한다' },
  curse: { name: '저주 함정', color: '#7c3484', r: 48, v: 6, desc: '밟은 곳의 적들이 6초 동안 피해를 40% 더 받는다' },
};
export const TRAP_IDS = Object.keys(TRAPS);

/** 유물: 상점에서만 산다. legend = 보스를 이기면 고르는 전설 유물 (상점에는 없고 하나씩만). 겹쳐 살 수 있고 산 만큼 더해진다. max = 살 수 있는 수 (없으면 제한 없음). cost = 첫 가격 */
export const RELICS = {
  shield: { name: '수호의 방패', color: '#3c64a0', cost: 50, max: 3, desc: '전투 시작 때 아군 최대 체력의 20%만큼 보호막' },
  hp: { name: '거인의 심장', color: '#84243c', cost: 30, desc: '모든 아군 최대 체력 +10%' },
  atk: { name: '전사의 검', color: '#8c5c2c', cost: 30, desc: '모든 아군 공격력 +10%' },
  luck: { name: '네잎클로버', color: '#3c6c34', cost: 25, desc: '행운 +5%. 더 좋은 등급의 타일이 조금 더 자주 나온다' },
  double: { name: '쌍둥이 과녁', color: '#8c6420', cost: 25, max: 5, desc: 'x2 칸에 꽂힐 확률 +5%' },
  triple: { name: '세쌍둥이 과녁', color: '#8c2c34', cost: 30, max: 5, desc: 'x3 칸에 꽂힐 확률 +3%' },
  again: { name: '운명의 주사위', color: '#2c6478', cost: 35, desc: '타일을 고를 때 다시 뽑기 +1회' },
  offer: { name: '타일 상자', color: '#6c4890', cost: 60, max: 1, desc: '라운드가 끝날 때 고를 수 있는 타일 +1' },
  ...Object.fromEntries(TRAP_IDS.map((id) => [id, { name: TRAPS[id].name, color: TRAPS[id].color, cost: 40, max: 3, desc: `전투마다 길에 하나씩 저절로 깔린다. ${TRAPS[id].desc}` }])),
  echodart: { legend: true, name: '메아리 다트', color: '#2c4c9c', desc: 'x3 칸에 꽂히면 다트를 하나 돌려받는다' },
  oneway: { legend: true, name: '외길', color: '#8c3c24', desc: '다트판에 직업이 두 종류 이하면 모든 유닛 별 +1' },
  glass: { legend: true, name: '유리 군단', color: '#3c7c8c', desc: '모든 아군의 공격력 2배. 대신 체력이 절반' },
  trapper: { legend: true, name: '함정 장인', color: '#5c4c2c', desc: '다섯 가지 함정이 하나씩 더 깔린다. 모든 함정이 부서지지 않고 계속 터진다' },
  gambler: { legend: true, name: '도박사의 손', color: '#6c2470', desc: '라운드마다 다 던진 뒤, 꽂힌 다트 하나를 뽑아 다시 던질 수 있다' },
};
export const RELIC_IDS = Object.keys(RELICS).filter((id) => !RELICS[id].legend), LEGEND_IDS = Object.keys(RELICS).filter((id) => RELICS[id].legend);

/** 타일 등급이 나올 확률: [라운드, 1성부터 6성까지]. 사이의 라운드는 이어서 계산한다 */
export const TILE_ODDS = [[1, [0.8, 0.18, 0.02, 0, 0, 0]], [10, [0.42, 0.34, 0.17, 0.06, 0.01, 0]], [20, [0.15, 0.3, 0.3, 0.17, 0.07, 0.01]], [30, [0.05, 0.17, 0.3, 0.27, 0.16, 0.05]]];

/** 적. cost = 편성 점수, base = 같은 행동을 하는 적, elite = 정예 */
export const ENEMIES = {
  goblin: { name: '고블린', cost: 1, hp: 60, atk: 8, as: 1.1, range: 16, speed: 42, armor: 0 },
  bones: { name: '해골 궁수', cost: 1.3, hp: 48, atk: 10, as: 0.75, range: 185, speed: 28, armor: 0 },
  orc: { name: '오크', cost: 2.6, hp: 190, atk: 18, as: 0.7, range: 20, speed: 27, armor: 0.1 },
  shaman: { name: '주술사', cost: 2.2, hp: 95, atk: 13, as: 0.5, range: 165, speed: 26, armor: 0, heal: 0.08 },
  knight: { name: '흑기사', cost: 4, hp: 270, atk: 25, as: 0.75, range: 20, speed: 32, armor: 0.3 },
  goblinE: { name: '고블린 두목', base: 'goblin', elite: true, hp: 420, atk: 26, as: 1, range: 22, speed: 40, armor: 0.1 },
  orcE: { name: '오크 학살자', base: 'orc', elite: true, hp: 600, atk: 38, as: 0.7, range: 26, speed: 28, armor: 0.15 },
  shamanE: { name: '대주술사', base: 'shaman', elite: true, hp: 600, atk: 42, as: 0.7, range: 165, speed: 24, armor: 0.1, heal: 0.14 },
  knightE: { name: '흑기사 단장', base: 'knight', elite: true, hp: 1150, atk: 56, as: 0.8, range: 26, speed: 34, armor: 0.35 },
  goblinK: { name: '고블린 왕', base: 'goblin', hp: 1100, atk: 30, as: 0.8, range: 30, speed: 26, armor: 0.05, boss: true, slam: 6, summon: [0.6], calls: { goblin: 4 } },
  shamanK: { name: '저주의 대주술사', base: 'shaman', hp: 1300, atk: 42, as: 0.6, range: 165, speed: 20, armor: 0.1, heal: 0.12, boss: true, meteor: 5, summon: [0.5], calls: { bones: 3 } },
  ogreK: { name: '피의 오우거', base: 'ogre', hp: 2300, atk: 56, as: 0.55, range: 34, speed: 22, armor: 0.2, boss: true, slam: 5, summon: [0.5], calls: { orc: 2 } },
  ogre: { name: '오우거 대장', hp: 1900, atk: 46, as: 0.5, range: 32, speed: 20, armor: 0.1, boss: true, slam: 5.5 },
  general: { name: '흑철 대장군', base: 'knight', hp: 2300, atk: 58, as: 0.75, range: 34, speed: 24, armor: 0.3, boss: true, slam: 6.5, summon: [0.6], calls: { knight: 2 } },
  demon: { name: '마왕', hp: 2500, atk: 50, as: 0.65, range: 34, speed: 22, armor: 0.2, boss: true, slam: 6, meteor: 4.5, summon: [0.7, 0.4], calls: { goblin: 2, bones: 2 } },
};

/** 챕터. 10라운드씩. bosses = [5라운드, 10라운드], pool = [적, 나오기 시작하는 라운드], budget = 편성 점수 [첫 라운드, 라운드마다 +] */
export const CHAPTERS = [
  { name: '어둠의 숲', bosses: ['goblinK', 'ogre'], guard: { goblin: 2 }, elites: ['goblinE', 'orcE'], pool: [['goblin', 0], ['bones', 1], ['orc', 3]], budget: [2, 0.5] },
  { name: '황혼의 폐허', bosses: ['shamanK', 'general'], guard: { bones: 2 }, elites: ['orcE', 'shamanE'], pool: [['goblin', 0], ['bones', 0], ['orc', 0], ['shaman', 1], ['knight', 4]], budget: [6, 0.4] },
  { name: '마왕성', bosses: ['ogreK', 'demon'], guard: { knight: 1 }, elites: ['shamanE', 'knightE'], pool: [['bones', 0], ['orc', 0], ['shaman', 0], ['knight', 0]], budget: [8, 0.4] },
];
export const ROWS = 10;
/** 5라운드마다 되풀이되는 순서. 정예와 보스를 이기면 상점이 열린다 */
export const CYCLE = ['fight', 'fight', 'elite', 'fight', 'boss'];
export const TOTAL = CHAPTERS.length * ROWS;
/** 적 능력치 배율: round = 1..30. 체력과 공격력에 곱한다. base = 첫 라운드 배율, grow = 라운드마다 곱해지는 값, elite, boss = 정예전, 보스전 배율, many = 적의 수 */
export const TUNE = { base: 1.33, grow: 1.242, elite: 0.6, boss: 0.45, many: 2.4 };
export const enemyMul = (round, [base, grow]) => base * grow ** (round - 1);

/** 라운드의 종류 */
export const NODES = {
  fight: { name: '전투', color: '#c8b8a0', desc: '몰려오는 몬스터를 물리친다' },
  elite: { name: '정예', color: '#f07060', desc: '강한 정예가 무리를 이끌고 온다' },
  boss: { name: '보스', color: '#e04050', desc: '이기면 목숨을 하나 되찾는다' },
};

/** 대기화면 특성: 영혼석으로 배우고, 다음 도전부터 계속 적용된다. cost = 단계별 가격 */
export const TRAITS = {
  hp: { name: '단련', icon: 'hp', cost: [1, 2, 3, 4, 5], desc: (l) => `모든 아군 체력 +${l * 4}%` },
  atk: { name: '예리함', icon: 'atk', cost: [1, 2, 3, 4, 5], desc: (l) => `모든 아군 공격력 +${l * 4}%` },
  as: { name: '민첩', icon: 'as', cost: [1, 2, 3, 4, 5], desc: (l) => `모든 아군 공격 속도 +${l * 3}%` },
  luck: { name: '밑천', icon: 'gold', cost: [2, 3, 4], desc: (l) => `도전을 시작할 때 금화 +${l * 20}` },
  reroll: { name: '여유', icon: 'echo', cost: [3, 5], desc: (l) => `상점마다 진열 ${l}회 무료 교체` },
  pick: { name: '안목', icon: 'again', cost: [8], desc: (l) => `라운드마다 타일 다시 뽑기 +${l}회` },
  heart: { name: '불굴', icon: 'ward', cost: [8], desc: (l) => `목숨 +${l}` },
  relic: { name: '유산', icon: 'grail', cost: [10], desc: (l) => `무작위 유물 ${l}개로 시작` },
};
export const SOULS = { elite: 2, boss: 3 };

export const RULES = {
  hearts: 3, darts: 5, x2: 0.1, x3: 0.05, up: 0.2,       // x2, x3 = 두 배, 세 배 칸에 꽂힐 확률이자 그 칸이 판에서 차지하는 넓이, up = 낮은 등급의 같은 유닛 타일을 겹칠 때마다 오르는 능력치
  tiles: 3, setTile: 0.6, luckCap: 0.5, enrageAt: 60,                      // setTile = 타일에 세트가 붙을 확률, luckCap = 행운의 한계, enrageAt = 이 시각부터 적이 점점 세진다
  gold: { fight: 24, elite: 44, boss: 90, round: 1.6 },                     // 라운드를 이기면 받는 금화. round = 라운드 번호마다 더하는 값
  stock: 3, restock: 10, dear: 0.35,                                        // 상점에 놓이는 유물 수, 진열을 바꾸는 값 (바꿀 때마다 +10), 같은 유물을 가진 만큼 비싸지는 비율
  edit: { drop: 50, copy: 100 }, cells: [5, 15],                            // 상점에서 다트판의 칸을 지우는 값과 복사하는 값, 판에 남길 수 있는 칸 수의 범위
  legends: 3,                                                               // 한 도전에 가질 수 있는 전설 유물
  trap: { uses: 3, boss: 0.3, wait: 1.5, touch: 21, lure: 6, near: 50 },                                  // 함정이 터지는 횟수, 보스가 받는 피해 비율, 다시 준비되는 시간, 밟히는 거리, 도적이 적을 유인하며 기다리는 시간과 적이 이만큼 다가오면 뛰는 거리
};
