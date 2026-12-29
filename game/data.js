// 게임 수치 전부. 밸런스는 이 파일만 고치면 된다. (시뮬레이션: node tools/sim.mjs)

/** 직업. ready = 지금 고를 수 있다. as = 초당 공격 횟수, range = 창이 닿는 거리(px), crit = 치명타 확률. shield는 예전 방패병의 이름표로, 그림과 맞추려고 그대로 쓴다 */
export const UNITS = {
  shield: { name: '창병', ready: true, hp: 260, atk: 20, as: 1.25, range: 84, speed: 92, crit: 0.05, color: '#3c64b0', desc: '긴 창으로 앞의 적을 한꺼번에 꿰뚫는다' },
  archer: { name: '궁수', color: '#44803c', desc: '멀리서 화살을 쏜다' },
  mage: { name: '마법사', color: '#603c98', desc: '넓은 범위에 마법을 쓴다' },
  assassin: { name: '도적', color: '#55557a', desc: '적의 뒤를 노려 치명타를 넣는다' },
  healer: { name: '힐러', color: '#a08c54', desc: '빛으로 싸우며 스스로를 치유한다' },
};
export const CLASSES = Object.keys(UNITS);

/** 카드 등급: lv 1, 2, 3 이상 */
export const GRADES = ['일반', '희귀', '전설'], GRADE_COLORS = ['#aab4c0', '#5aa8f0', '#f0b040'];
export const gradeOf = (lv) => Math.min(3, lv) - 1;
/** 강화 카드 한 장의 몫: 등급마다 */
const WORTH = [1, 2, 3.5];
export const worthOf = (lv) => WORTH[gradeOf(lv)];

const pc = (v) => `${Number((v * 100).toFixed(1))}%`;
/** 강화 카드: 쓰면 끝까지 남는 능력치. v = 일반 한 장의 값 (희귀 2배, 전설 3.5배). mul이면 곱으로 줄어든다 */
export const STATS = {
  hp: { name: '단련', icon: 'hp', color: '#a03440', v: 0.15, say: (v) => `최대 체력 +${pc(v)}` },
  atk: { name: '예리함', icon: 'atk', color: '#a8602c', v: 0.14, say: (v) => `공격력 +${pc(v)}` },
  as: { name: '신속', icon: 'as', color: '#a08428', v: 0.08, say: (v) => `공격 속도 +${pc(v)}` },
  crit: { name: '급소', icon: 'eye', color: '#94386c', v: 0.05, say: (v) => `치명타 확률 +${pc(v)}` },
  critd: { name: '파괴', icon: 'burst', color: '#b04424', v: 0.25, say: (v) => `치명타 피해 +${pc(v)}` },
  armor: { name: '철갑', icon: 'shield', color: '#506480', v: 0.04, mul: true, say: (v) => `받는 피해 -${pc(v)}` },
  regen: { name: '재생', icon: 'leaf', color: '#3c7c44', v: 0.004, say: (v) => `초마다 체력 ${pc(v)} 회복` },
  steal: { name: '흡혈', icon: 'fang', color: '#7c2444', v: 0.015, say: (v) => `준 피해의 ${pc(v)}만큼 회복` },
  cool: { name: '집중', icon: 'clock', color: '#2c6c84', v: 0.05, mul: true, say: (v) => `스킬 재사용 시간 -${pc(v)}` },
  skill: { name: '비전', icon: 'soul', color: '#5c3c98', v: 0.15, say: (v) => `스킬 피해 +${pc(v)}` },
  area: { name: '장창', icon: 'spear', color: '#3c64a0', v: 0.07, say: (v) => `공격과 스킬의 범위 +${pc(v)}` },
  ward: { name: '결의', icon: 'ward', color: '#8c7430', v: 0.1, say: (v) => `전투를 시작할 때 체력의 ${pc(v)} 보호막` },
};
export const STAT_IDS = Object.keys(STATS);

/** 액티브 스킬. 저절로 쓴다. cd = 재사용 시간(초), v = 공격력에 곱하는 피해 (모든 타격을 더한 값), near = 적이 이만큼 가까우면 쓴다. 레벨마다 피해 +35%, 재사용 시간 -6% */
export const SKILLS = {
  whirl: { job: 'shield', name: '회오리 창', icon: 'whirl', color: '#2c84a8', cd: 6, v: 3.2, near: 84, desc: '창을 휘두르며 돌아 둘레의 모든 적을 다섯 번 벤다' },
  dash: { job: 'shield', name: '섬광 돌진', icon: 'dash', color: '#a88428', cd: 6.5, v: 3, near: 260, desc: '빛처럼 달려 지나는 길의 모든 적을 꿰뚫는다' },
  rain: { job: 'shield', name: '창의 비', icon: 'rain', color: '#4c5cb4', cd: 9, v: 9, near: 420, desc: '하늘에서 빛의 창 열 자루가 쏟아진다' },
  quake: { job: 'shield', name: '대지 가르기', icon: 'quake', color: '#8c5c30', cd: 8, v: 2.6, near: 110, desc: '땅을 내리찍어 앞의 적들을 띄우고 1.2초 기절시킨다' },
  dragon: { job: 'shield', name: '용의 숨결', icon: 'dragon', color: '#b03c24', cd: 11, v: 5, near: 300, desc: '불의 용이 전장을 가로지르며 모든 것을 태운다' },
  flurry: { job: 'shield', name: '천 갈래 창', icon: 'flurry', color: '#98406c', cd: 7, v: 6, near: 96, desc: '눈에 보이지 않는 속도로 앞을 열두 번 찌른다' },
  bolt: { job: 'shield', name: '벼락창', icon: 'bolt', color: '#6c44b4', cd: 7.5, v: 2.4, near: 240, desc: '창끝의 벼락이 적 여섯에게 차례로 옮겨붙는다' },
  frost: { job: 'shield', name: '서리 가시', icon: 'ice', color: '#3c84a8', cd: 9, v: 2.4, near: 200, desc: '얼음 가시가 솟아 앞의 적들을 1.4초 얼린다' },
  guard: { job: 'shield', name: '황금 수호', icon: 'guard', color: '#a87c24', cd: 11, v: 1.5, near: 120, desc: '체력의 25%만큼 보호막을 얻고, 4초 동안 받은 피해를 되돌려준다' },
};
export const SKILL_IDS = Object.keys(SKILLS), SLOTS = 2;
export const skillPower = (lv) => 1 + 0.35 * (lv - 1), skillWait = (id, lv) => SKILLS[id].cd * Math.max(0.55, 0.94 ** (lv - 1));

export const RANKS = { S: '#ff5c80', A: '#f0a838', B: '#b070f0', C: '#60b860' };
/** 유물: 정예와 보스를 이기면 셋 가운데 하나를 고른다. 하나씩만 가진다 */
export const RELICS = {
  revive: { rank: 'S', name: '불사조의 깃털', icon: 'phoenix', desc: '전투마다 한 번, 쓰러지면 불길로 폭발하며 체력 50%로 되살아난다' },
  mirror: { rank: 'S', name: '또 하나의 나', icon: 'mirror', desc: '능력치 50%의 분신이 함께 싸운다. 스킬도 따라 쓴다' },
  necro: { rank: 'S', name: '망자의 서', icon: 'necro', desc: '쓰러뜨린 적이 능력치 30%의 아군으로 되살아나 싸운다 (보스 제외, 여섯까지)' },
  sand: { rank: 'S', name: '시간의 모래', icon: 'sand', desc: '스킬을 쓸 때 30% 확률로 바로 다시 쓸 수 있다' },
  titan: { rank: 'S', name: '거신의 심장', icon: 'titan', desc: '몸이 거대해진다. 최대 체력 2배, 모든 범위 +30%' },
  twin: { rank: 'S', name: '쌍룡창', icon: 'twin', desc: '기본 공격이 언제나 두 번 나간다' },
  thunder: { rank: 'A', name: '천둥 인장', icon: 'bolt', desc: '네 번째 공격마다 벼락이 적 셋에게 떨어진다' },
  chalice: { rank: 'A', name: '피의 성배', icon: 'grail', desc: '준 피해의 5%만큼 체력을 회복한다' },
  scythe: { rank: 'A', name: '처형자의 낫', icon: 'scythe', desc: '체력이 15% 아래로 떨어진 적을 바로 처형한다 (보스 제외)' },
  ember: { rank: 'A', name: '불타는 창날', icon: 'fire', desc: '기본 공격이 적을 3초 동안 불태운다' },
  icicle: { rank: 'A', name: '서리 심장', icon: 'ice', desc: '기본 공격이 15% 확률로 적을 얼린다' },
  gale: { rank: 'A', name: '폭풍의 눈', icon: 'whirl', desc: '5초마다 돌풍이 둘레의 적을 때리고 밀쳐 낸다' },
  rage: { rank: 'A', name: '광전사의 투구', icon: 'boss', desc: '체력이 줄어들수록 공격력이 오른다 (최대 +80%)' },
  sage: { rank: 'A', name: '현자의 돌', icon: 'soul', desc: '스킬 피해 +40%' },
  thorn: { rank: 'B', name: '가시 갑옷', icon: 'spike', desc: '받은 피해의 두 배를 때린 적에게 되돌려준다' },
  bulwark: { rank: 'B', name: '수호의 방패', icon: 'shield', desc: '전투를 시작할 때 최대 체력의 30%만큼 보호막' },
  hawk: { rank: 'B', name: '매의 눈', icon: 'eye', desc: '치명타 확률 +15%' },
  boots: { rank: 'B', name: '바람 장화', icon: 'boots', desc: '공격 속도 +15%, 이동 속도 +30%' },
  gears: { rank: 'B', name: '태엽 시계', icon: 'clock', desc: '스킬 재사용 시간 -15%' },
  powder: { rank: 'B', name: '화약 주머니', icon: 'bomb', desc: '적이 쓰러질 때 터져 둘레의 적을 다치게 한다' },
  drum: { rank: 'B', name: '전쟁의 북', icon: 'drum', desc: '전투를 시작하고 8초 동안 공격력 +40%' },
  slayer: { rank: 'B', name: '거인 사냥꾼', icon: 'elite', desc: '정예와 보스에게 주는 피해 +30%' },
  pouch: { rank: 'B', name: '모험가의 가방', icon: 'offer', desc: '정예와 보스를 이길 때마다 카드 한 장을 더 얻는다' },
  lance: { rank: 'B', name: '용기병의 창', icon: 'spear', desc: '모든 범위 +20%' },
  heart: { rank: 'C', name: '붉은 목걸이', icon: 'hp', desc: '최대 체력 +18%' },
  blade: { rank: 'C', name: '낡은 숫돌', icon: 'atk', desc: '공격력 +15%' },
  feather: { rank: 'C', name: '흰 깃털', icon: 'as', desc: '공격 속도 +10%' },
  herb: { rank: 'C', name: '약초 꾸러미', icon: 'leaf', desc: '초마다 최대 체력의 0.6%를 회복한다' },
  plate: { rank: 'C', name: '무쇠 조각', icon: 'ward', desc: '받는 피해 -8%' },
  claw: { rank: 'C', name: '맹수의 발톱', icon: 'burst', desc: '치명타 피해 +35%' },
  clover: { rank: 'C', name: '네잎클로버', icon: 'luck', desc: '희귀와 전설 카드가 더 자주 나온다' },
  dice: { rank: 'C', name: '행운의 주사위', icon: 'again', desc: '유물을 고를 때 한 번 더 다시 뽑을 수 있다' },
};
export const RELIC_IDS = Object.keys(RELICS);
/** 유물 등급이 나올 확률 [S, A, B, C]. 뒤 장일수록 조금씩 좋아진다 */
export const RELIC_ODDS = { elite: [0.03, 0.17, 0.35, 0.45], boss: [0.2, 0.45, 0.35, 0] };

/** 카드 등급이 나올 확률: [라운드, 일반, 희귀, 전설]. 사이의 라운드는 이어서 계산한다 */
export const CARD_ODDS = [[1, [0.86, 0.14, 0]], [10, [0.68, 0.28, 0.04]], [20, [0.5, 0.4, 0.1]], [30, [0.35, 0.47, 0.18]]];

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
/** 적 능력치 배율: round = 1..30. 체력과 공격력에 곱한다. base = 첫 라운드 배율, grow = 라운드마다 곱해지는 값, bend = 뒤로 갈수록 완만해지는 정도 (카드의 힘은 더하기로 쌓이므로 적도 조금씩 느리게 세진다), elite, boss = 정예전, 보스전 배율, many = 적의 수 */
export const TUNE = { base: 0.59, grow: 1.18, bend: 0.95, elite: 0.6, boss: 0.45, many: 4 };
export const enemyMul = (round, [base, grow, bend]) => base * grow ** (round - 1) ** bend;

/** 라운드의 종류 */
export const NODES = {
  fight: { name: '전투', color: '#c8b8a0', desc: '몰려오는 몬스터를 물리친다' },
  elite: { name: '정예', color: '#f07060', desc: '강한 정예가 무리를 이끌고 온다. 이기면 유물을 얻는다' },
  boss: { name: '보스', color: '#e04050', desc: '이기면 목숨을 하나 되찾고 귀한 유물을 얻는다' },
};

/** 대기화면 특성: 영혼석으로 배우고, 다음 도전부터 계속 적용된다. cost = 단계별 가격 */
export const TRAITS = {
  hp: { name: '단련', icon: 'hp', cost: [1, 2, 3, 4, 5], desc: (l) => `최대 체력 +${l * 4}%` },
  atk: { name: '예리함', icon: 'atk', cost: [1, 2, 3, 4, 5], desc: (l) => `공격력 +${l * 4}%` },
  as: { name: '민첩', icon: 'as', cost: [1, 2, 3, 4, 5], desc: (l) => `공격 속도 +${l * 3}%` },
  luck: { name: '밑천', icon: 'offer', cost: [2, 3, 4], desc: (l) => `도전을 시작할 때 카드 +${l}장` },
  reroll: { name: '여유', icon: 'echo', cost: [3, 5], desc: (l) => `유물 다시 뽑기 +${l}회` },
  pick: { name: '안목', icon: 'again', cost: [8], desc: (l) => `라운드를 이길 때마다 카드 +${l}장` },
  heart: { name: '불굴', icon: 'ward', cost: [8], desc: (l) => `목숨 +${l}` },
  relic: { name: '유산', icon: 'grail', cost: [10], desc: (l) => `무작위 유물 ${l}개로 시작` },
};
export const SOULS = { elite: 2, boss: 3 };

export const RULES = {
  hearts: 3, cards: { fight: 2, elite: 3, boss: 4, lose: 1 },               // 라운드를 이기면 떨어지는 카드 수, lose = 졌을 때
  skillCard: 0.28, luck: 0.6, enrageAt: 60,                                 // skillCard = 카드가 스킬일 확률, luck = 네잎클로버가 높은 등급의 확률을 올리는 정도, enrageAt = 이 시각부터 적이 점점 세진다
  necro: 6, relics: 3,                                                      // 되살린 적의 최대 수, 고를 유물 수
};
