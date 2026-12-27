// 게임 수치 전부. 밸런스는 이 파일만 고치면 된다. (시뮬레이션: node tools/sim.mjs)

export const GRADES = ['노말', '언커먼', '레어', '유니크', '전설', '신화'];
export const GRADE_COLORS = ['#aab4c0', '#6cc850', '#5aa8f0', '#b878f0', '#f0b040', '#ff6088'];
/** 등급을 별 개수로 */
export const starsOf = (g) => '★'.repeat(g + 1);
/** 등급 돌림판: 1성부터 5성까지 나올 확률. 5성은 전직한 유닛이다 */
export const GRADE_ODDS = [0.5, 0.33, 0.1, 0.05, 0.02];
/** 등급별 능력치 배율. 둘을 합쳐 하나가 되므로 배율의 제곱이 2를 넘어야 합칠 이유가 생긴다 */
export const GRADE_MUL = [1, 1.55, 2.4, 3.7, 5.6, 12];

/** 유닛. 모두 제자리에서 쏘고 다치지 않는다. as = 초당 공격 횟수, range = 사거리(px). shield는 예전 방패병의 이름표로, 저장된 도전과 맞추려고 그대로 쓴다 */
export const UNITS = {
  shield: { name: '창병', atk: 15, as: 0.75, range: 165, color: '#3c64b0',
    desc: '창을 던져 둘을 꿰뚫고 잠시 느리게 만든다', skill: '레어부터 꿰뚫기: 4번째 창은 넷을 꿰뚫고 기절시킨다' },
  archer: { name: '궁수', atk: 13, as: 0.95, range: 210, color: '#44803c',
    desc: '멀리서 화살을 쏜다', skill: '레어부터 속사: 4번째 공격마다 3연사' },
  mage: { name: '마법사', atk: 20, as: 0.5, range: 175, splash: 30, color: '#603c98',
    desc: '범위 마법을 쓴다', skill: '레어부터 화염구: 폭발 범위 1.6배, 화상' },
  assassin: { name: '도적', atk: 13, as: 1.4, range: 140, crit: 0.25, color: '#55557a',
    desc: '사거리는 짧지만 단검을 빠르게 던진다', skill: '레어부터 그림자 일격: 처치하면 다음 공격이 치명타' },
  healer: { name: '성직자', atk: 12, as: 0.7, range: 185, bless: 0.25, color: '#a08c54',
    desc: '가까운 아군을 축복해 공격 속도를 올린다', skill: '레어부터 큰 축복: 4번째 행동마다 주변 아군 모두 축복' },
};
/** 5성 직업: 돌림판에서 5성이 나오거나 4성 둘을 합치면 고른다. k = 원래 직업 능력치에 곱하는 값, 나머지는 덮어쓰는 값 */
export const JOBS = {
  sniper: { base: 'archer', name: '저격수', k: { atk: 4.6, as: 0.36 }, range: 400, desc: '느리지만 묵직한 한 발. 체력이 가장 많은 적부터 노린다' },
  rapid: { base: 'archer', name: '속사수', k: { atk: 0.62, as: 2.6 }, desc: '눈 깜짝할 사이에 화살을 쏟아붓는다' },
  cannon: { base: 'archer', name: '포병', k: { atk: 1.5, as: 0.6 }, range: 240, splash: 52, desc: '포탄이 넓게 터진다. 몰려다니는 잡몹에게 강하다' },
  volcano: { base: 'mage', name: '볼케이노', k: { atk: 1.55, as: 0.85 }, range: 220, splash: 56, desc: '하늘에서 메테오를 떨어뜨리고 적을 불태운다' },
  blizzard: { base: 'mage', name: '블리자드', k: { atk: 1.05, as: 1.1 }, range: 200, splash: 46, desc: '맞은 적을 느리게 하고, 3번째 공격마다 얼려 버린다' },
  warlock: { base: 'mage', name: '흑마법사', k: { atk: 1.15 }, range: 200, splash: 44, hexed: 0.3, desc: '맞은 적이 4초 동안 피해를 30% 더 받는다' },
  shielder: { base: 'shield', name: '파수꾼', k: { atk: 1.4 }, desc: '6초마다 깃발창을 내리찍어 주변 적에게 피해를 주고 1.2초 기절시킨다' },
  avenger: { base: 'shield', name: '어벤저', k: { atk: 1.35, as: 1.1 }, desc: '처치할 때마다 공격력 +5%. 웨이브가 끝날 때까지 최대 +150%' },
  sante: { base: 'shield', name: '쌍창병', k: { atk: 0.95, as: 2.2 }, crit: 0.2, desc: '창 두 자루를 번갈아 쉴 새 없이 던진다' },
  thief: { base: 'assassin', name: '도둑', k: { atk: 1.45 }, desc: '직접 처치할 때마다 금화를 훔친다 (정예 5, 보스 10)' },
  ninja: { base: 'assassin', name: '어쌔신', k: { atk: 0.95, as: 0.95 }, range: 210, crit: 0.4, desc: '멀리까지 수리검을 던진다. 적 하나를 더 꿰뚫는다' },
  shadow: { base: 'assassin', name: '시프', k: { atk: 1.1 }, desc: '9초마다 분신 둘을 불러 6초 동안 함께 단검을 던진다' },
  priest: { base: 'healer', name: '프리스트', k: { atk: 1.15 }, bless: 0.32, desc: '한 번에 셋을 더 크게 축복한다' },
  buffer: { base: 'healer', name: '버퍼', k: {}, bless: 0.15, desc: '모든 아군의 공격력 +30% (겹치지 않음). 축복은 조금 약하다' },
};
/** 6성 직업: 돌림판에서는 나오지 않고, 정해진 5성 직업 셋(parts)을 합쳐야만 얻는다. role = 맡는 일 */
export const FUSIONS = {
  master: { base: 'assassin', name: '마스터 어쌔신', role: '연속 공격', parts: ['sante', 'rapid', 'shadow'], k: { atk: 0.45, as: 4.2 }, range: 230, crit: 0.35, desc: '7초마다 분신 셋을 부르고, 창과 단검과 수리검을 눈에 보이지 않는 속도로 쏟아낸다' },
  valkyrie: { base: 'healer', name: '발키리', role: '버프', parts: ['priest', 'buffer', 'avenger'], k: { atk: 1.5, as: 1.3 }, range: 240, bless: 0.5, desc: '모든 아군의 공격력 +50%. 4초마다 모든 아군을 축복해 공격 속도도 50% 올린다' },
  plague: { base: 'mage', name: '재앙술사', role: '디버프', parts: ['warlock', 'thief', 'ninja'], k: { atk: 0.8, as: 1.7 }, range: 260, splash: 62, hexed: 0.6, desc: '맞은 적은 중독되고 피해를 60% 더 받는다. 7초마다 모든 적에게 저주를 퍼뜨리고, 처치하면 금화를 훔친다' },
  meteor: { base: 'mage', name: '메테오 마스터', role: '범위 공격', parts: ['volcano', 'cannon', 'sniper'], k: { atk: 1.5, as: 1.1 }, range: 460, splash: 84, desc: '전장 어디든 거대한 메테오를 떨어뜨린다. 4번째 공격마다 메테오 다섯 개가 더 쏟아진다' },
  frost: { base: 'mage', name: '서리 군주', role: '기절·둔화', parts: ['blizzard', 'shielder', 'warlock'], k: { atk: 1.5, as: 1.7 }, range: 250, splash: 62, desc: '맞은 적을 느리게 하고 3번째 공격마다 얼린다. 9초마다 눈보라로 모든 적을 1.8초 얼린다' },
};
Object.assign(JOBS, FUSIONS);
/** 이 5성 직업이 들어가는 6성 조합 */
export const fusionsWith = (job) => Object.keys(FUSIONS).filter((f) => FUSIONS[f].parts.includes(job));
export const jobsOf = (cls) => Object.keys(JOBS).filter((j) => JOBS[j].base === cls && !FUSIONS[j]);
export const CLASSES = Object.keys(UNITS);

const pc = (v) => `${Math.round(v * 100)}%`;
/** 장비. 어느 유닛이든 RULES.gear개까지 차고, 한 번 차면 유닛을 팔 때만 돌아온다. 같은 것을 여러 개 차면 더해진다. v = 등급별 수치 */
export const GEAR = {
  atk: { name: '강철 검', color: '#a04838', v: [0.25, 0.4, 0.65, 1], desc: (v) => `공격력 +${pc(v)}` },
  as: { name: '바람 장갑', color: '#a07c2c', v: [0.2, 0.32, 0.5, 0.8], desc: (v) => `공격 속도 +${pc(v)}` },
  crit: { name: '매의 눈', color: '#8c5c2c', v: [0.15, 0.22, 0.34, 0.5], desc: (v) => `치명타(2배 피해) 확률 +${pc(v)}` },
  range: { name: '망원경', color: '#3c6c8c', v: [0.2, 0.3, 0.45, 0.7], desc: (v) => `사거리 +${pc(v)}` },
  giant: { name: '거인 사냥꾼', color: '#8c3050', v: [0.35, 0.55, 0.85, 1.3], desc: (v) => `보스와 정예에게 주는 피해 +${pc(v)}` },
  echo: { name: '메아리 반지', color: '#6c4890', v: [0.18, 0.28, 0.42, 0.65], desc: (v) => `공격할 때 ${pc(v)} 확률로 한 번 더` },
  bolt: { name: '번개 구슬', color: '#3c5ca0', v: [0.15, 0.22, 0.33, 0.5], desc: (v) => `공격할 때 ${pc(v)} 확률로 적 3명에게 번개` },
  jolt: { name: '천둥 망치', color: '#5c6478', v: [0.1, 0.15, 0.23, 0.35], desc: (v) => `공격할 때 ${pc(v)} 확률로 0.8초 기절` },
  chill: { name: '서리 목걸이', color: '#3c84a8', v: [0.25, 0.35, 0.5, 0.75], desc: (v) => `공격할 때 ${pc(v)} 확률로 2초 둔화` },
  execute: { name: '사신의 낫', color: '#54545c', v: [0.12, 0.18, 0.27, 0.4], desc: (v) => `체력 ${pc(v)} 이하 적을 즉시 처치 (보스 제외)` },
  aura: { name: '지휘 깃발', color: '#a03c2c', v: [0.12, 0.18, 0.27, 0.4], desc: (v) => `주변 아군의 공격력 +${pc(v)}` },
  drum: { name: '전쟁 북', color: '#7c5030', v: [0.12, 0.18, 0.27, 0.4], desc: (v) => `주변 아군의 공격 속도 +${pc(v)}` },
  luck: { name: '행운 주머니', color: '#6c7c30', v: [0.08, 0.12, 0.18, 0.28], desc: (v) => `처치할 때 ${pc(v)} 확률로 금화 +1` },
};
/** 디버프. 전투 중 적에게 끌어다 쓰고 사라진다. 놓은 곳 주변(R)의 적 모두에게 걸린다 */
export const DEBUFFS = {
  R: 46,
  freeze: { name: '빙결', color: '#3c84a8', v: [2, 3, 4.5, 7], desc: (v) => `${v}초 동안 얼린다 (보스는 절반)` },
  slow: { name: '둔화', color: '#4c5c94', v: [6, 9, 13, 20], desc: (v) => `${v}초 동안 이동 속도 60% 감소` },
  poison: { name: '맹독', color: '#4c7c2c', v: [0.2, 0.3, 0.45, 0.7], desc: (v) => `5초 동안 최대 체력의 ${pc(v)} 피해 (보스는 1/4)` },
  vuln: { name: '취약', color: '#94386c', v: [0.3, 0.45, 0.7, 1.1], desc: (v) => `12초 동안 받는 피해 +${pc(v)}` },
};
export const DEBUFF_IDS = Object.keys(DEBUFFS).filter((k) => k !== 'R');

/** 유물: 도전 내내 적용된다. 시작할 때 한 번, 10웨이브 보스를 잡을 때마다 한 번 유물 돌림판을 돌린다 */
export const RELICS = {
  double: { name: '두 배의 축복', icon: 'pin', color: '#a070d0', desc: '직업 돌림판 둘레에 화살표를\n하나 더 꽂아 유닛 둘을 받는다.\n등급은 둘이 똑같다' },
  hourglass: { name: '얼어붙은 모래시계', desc: '적이 등장하면 5초 동안\n이동 속도 60% 감소', color: '#70c8e8' },
  crown: { name: '지휘관의 왕관', desc: '전장에 세울 수 있는\n유닛 +3', color: '#f0c050' },
  piggy: { name: '황금 저금통', desc: '웨이브를 막고\n받는 금화 +50%', color: '#f0a0a0' },
  starter: { name: '스타터 팩', desc: '무작위 3성 유닛\n2마리를 바로 받는다', color: '#58a0e0' },
  glitch: { name: '기능 고장', desc: '5% 확률로 돌림판이 고장 나\n원하는 칸에 멈출 수 있다', color: '#e07040' },
};

/** 적. cost = 편성 점수, base = 같은 행동을 하는 적, elite = 정예 */
export const ENEMIES = {
  goblin: { name: '고블린', cost: 1, hp: 60, speed: 42, armor: 0 },
  bones: { name: '해골 궁수', cost: 1.3, hp: 48, speed: 28, armor: 0 },
  orc: { name: '오크', cost: 2.6, hp: 190, speed: 27, armor: 0.1 },
  shaman: { name: '주술사', cost: 2.2, hp: 95, speed: 26, armor: 0, heal: 0.08 },
  knight: { name: '흑기사', cost: 4, hp: 270, speed: 32, armor: 0.3 },
  goblinE: { name: '고블린 두목', base: 'goblin', elite: true, hp: 420, speed: 40, armor: 0.1 },
  orcE: { name: '오크 학살자', base: 'orc', elite: true, hp: 600, speed: 28, armor: 0.15 },
  shamanE: { name: '대주술사', base: 'shaman', elite: true, hp: 600, speed: 24, armor: 0.1, heal: 0.14 },
  knightE: { name: '흑기사 단장', base: 'knight', elite: true, hp: 1150, speed: 34, armor: 0.35 },
  goblinK: { name: '고블린 왕', base: 'goblin', hp: 1100, speed: 26, armor: 0.05, boss: true, slam: 6, summon: [0.6], calls: { goblin: 4 } },
  shamanK: { name: '저주의 대주술사', base: 'shaman', hp: 1500, speed: 20, armor: 0.1, heal: 0.12, boss: true, meteor: 5, summon: [0.5], calls: { bones: 3 } },
  ogreK: { name: '피의 오우거', base: 'ogre', hp: 2300, speed: 22, armor: 0.2, boss: true, slam: 5, summon: [0.5], calls: { orc: 2 } },
  ogre: { name: '오우거 대장', hp: 1900, speed: 20, armor: 0.1, boss: true, slam: 5.5 },
  general: { name: '흑철 대장군', base: 'knight', hp: 2300, speed: 24, armor: 0.3, boss: true, slam: 6.5, summon: [0.6], calls: { knight: 2 } },
  demon: { name: '마왕', hp: 2500, speed: 22, armor: 0.2, boss: true, slam: 6, meteor: 4.5, summon: [0.7, 0.4], calls: { goblin: 2, bones: 2 } },
};

/** 챕터. 20웨이브씩. bosses = [10웨이브, 20웨이브], pool = [적, 나오기 시작하는 웨이브], budget = 편성 점수 [첫 웨이브, 웨이브마다 +] */
export const CHAPTERS = [
  { name: '어둠의 숲', bosses: ['goblinK', 'ogre'], guard: { goblin: 3 }, elites: ['goblinE', 'orcE'], pool: [['goblin', 0], ['bones', 2], ['orc', 6]], budget: [2, 0.42] },
  { name: '황혼의 폐허', bosses: ['shamanK', 'general'], guard: { bones: 3 }, elites: ['orcE', 'shamanE'], pool: [['goblin', 0], ['bones', 0], ['orc', 0], ['shaman', 2], ['knight', 8]], budget: [7, 0.35] },
  { name: '마왕성', bosses: ['ogreK', 'demon'], guard: { knight: 2 }, elites: ['shamanE', 'knightE'], pool: [['bones', 0], ['orc', 0], ['shaman', 0], ['knight', 0]], budget: [10, 0.4] },
];
export const ROWS = 20;
/** 10웨이브마다 되풀이되는 순서 */
export const CYCLE = ['fight', 'fight', 'fight', 'elite', 'shop', 'fight', 'fight', 'fight', 'elite', 'boss'];
export const TOTAL = CHAPTERS.length * ROWS;
/** 적 능력치 배율: round = 1..60. 체력에 곱한다. base = 첫 웨이브 배율, grow = 웨이브마다 곱해지는 값, late = 6성이 나오기 시작하는 36웨이브 뒤부터 더 곱해지는 값, elite, boss = 정예전, 보스전 배율, many = 적의 수, hp = 보스가 아닌 적의 체력에 더 곱하는 값 */
export const TUNE = { base: 0.9, grow: 1.06, late: 1.05, elite: 0.95, boss: 1.4, many: 7, hp: 2.3 };
export const enemyMul = (round) => TUNE.base * TUNE.grow ** (round - 1) * TUNE.late ** Math.max(0, round - 36);

/** 웨이브의 종류 */
export const NODES = {
  fight: { name: '전투', color: '#c8b8a0', desc: '몬스터가 길을 돌며 쌓인다. 가득 차기 전에 잡는다' },
  elite: { name: '정예', color: '#f07060', desc: '강한 정예가 무리를 이끌고 온다' },
  shop: { name: '상인', color: '#f0c050', desc: '싸우는 도중에 큰 가방을 멘 상인이 찾아온다' },
  boss: { name: '보스', color: '#e04050', desc: '제한 시간 안에 잡으면 유물 돌림판을 돌리고 목숨을 하나 되찾는다' },
};

/** 대기화면 특성: 영혼석으로 배우고, 다음 도전부터 계속 적용된다. cost = 단계별 가격 */
export const TRAITS = {
  atk: { name: '예리함', icon: 'atk', cost: [1, 2, 3, 4, 5], desc: (l) => `모든 아군 공격력 +${l * 4}%` },
  as: { name: '민첩', icon: 'as', cost: [1, 2, 3, 4, 5], desc: (l) => `모든 아군 공격 속도 +${l * 3}%` },
  luck: { name: '행운', icon: 'gold', cost: [2, 3, 4], desc: (l) => `도전을 시작할 때 금화 +${l * 20}` },
  reroll: { name: '여유', icon: 'echo', cost: [3, 5], desc: (l) => `상점 진열 ${l}회 무료 교체` },
  pick: { name: '보급', icon: 'count', cost: [8], desc: (l) => `처음 ${l * 3}번은 무료로 돌린다` },
  heart: { name: '불굴', icon: 'ward', cost: [8], desc: (l) => `목숨 +${l}` },
  relic: { name: '유산', icon: 'grail', cost: [10], desc: () => '시작할 때 유물 하나 더' },
};
export const SOULS = { elite: 1, boss: 3 };

/** 금화 강화: 등급대마다 따로 올리고, 그 등급의 모든 유닛(나중에 얻는 유닛도)의 공격력이 오른다. add = 단계마다 더하는 공격력, cost = 첫 단계 가격, step = 단계마다 비싸지는 값 */
export const FORGE = [
  { name: '1~2성 강화', from: 0, to: 1, add: 0.12, cost: 10, step: 5 },
  { name: '3~5성 강화', from: 2, to: 4, add: 0.1, cost: 25, step: 16 },
  { name: '6성 강화', from: 5, to: 5, add: 0.15, cost: 40, step: 20 },
];
export const FORGE_MAX = 10;

export const RULES = {
  hearts: 3, relics: 3, glitch: 0.05, startGold: 30, comeback: 3, bench: 12, crowd: 40, linger: 12, bossTime: 90,    // glitch = '기능 고장'으로 돌림판이 멈출 확률, comeback = 목숨을 잃었을 때 받는 금화 (돌림판을 이만큼 돌릴 값), crowd = 길에 이만큼 쌓이면 목숨을 잃는다, linger = 마지막 무리가 나온 뒤 웨이브가 끝나기까지의 시간, bossTime = 보스를 잡아야 하는 시간
  spin: { cost: 5, every: 2 },                                 // 돌림판 값: 처음에는 5, 두 번 돌릴 때마다 1씩 오른다
  gold: { fight: 16, shop: 16, elite: 34, boss: 65, round: 0.7, sell: 3 },    // 웨이브를 막으면 받는 금화. round = 웨이브 번호마다 더하는 값
  gear: 3, bag: 10, joltCd: 3,                                 // 유닛 하나가 차는 장비 수, 장비 보관함의 칸 수 (꽉 차면 살 수 없다), 장비로 기절한 적이 다시 기절하기까지의 시간
  stock: { gear: 3, debuff: 2 }, restock: 10,                  // 상점에 놓이는 수, 진열을 바꾸는 값 (바꿀 때마다 +10)
  price: { gear: [12, 22, 40, 72], debuff: [8, 14, 26, 48] },  // 등급별 가격
};
/** 전장에 세울 수 있는 유닛 수 */
export const fieldCap = (round) => 6 + Math.floor((round - 1) / 5);
