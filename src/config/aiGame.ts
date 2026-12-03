/**
 * 益智小游戏：猜动物、找不同、消消乐、拼图乐园。
 *
 * 规则判定与星星计算全部在本地完成，稳定、可测试，不依赖大模型是否“守规矩”。本模块零运行时依赖。
 */
import type { AgeBand, KidGameId } from './ageProfile';

export type { KidGameId } from './ageProfile';

export interface KidGameDefinition {
  id: KidGameId;
  name: string;
  emoji: string;
  description: string;
  howToPlay: string[];
  /** 默认由哪位伙伴主持 */
  hostCompanionId: string;
  ageBands: AgeBand[];
}

export const kidGames: KidGameDefinition[] = [
  {
    id: 'guess_animal',
    name: '猜动物',
    emoji: '🦁',
    description: '伙伴给出小提示，你来猜猜是哪种动物。',
    howToPlay: ['伙伴想好一种动物', '每次给你一个小提示', '猜不出来可以再要一个提示', '猜对就能得到星星'],
    hostCompanionId: 'kid-curious-doctor',
    ageBands: ['preschool', 'school'],
  },
  {
    id: 'spot_diff',
    name: '找不同',
    emoji: '🔍',
    description: '仔细比一比左右两幅画，点出不一样的地方。',
    howToPlay: ['看看左边和右边两幅图', '找到长得不一样的格子点一下', '找不到可以点「给个提示」', '全部找齐就能拿星星'],
    hostCompanionId: 'kid-math-bear',
    ageBands: ['preschool', 'school'],
  },
  {
    id: 'match_three',
    name: '消消乐',
    emoji: '🍬',
    description: '交换相邻的小水果，连成 3 个一样就能消除！',
    howToPlay: ['先点一个水果，再点旁边的水果交换', '横着或竖着连成 3 个一样就消除', '在步数内达到目标数量就过关', '不知道走哪步可以点「找一步」'],
    hostCompanionId: 'kid-story-fairy',
    ageBands: ['preschool', 'school'],
  },
  {
    id: 'puzzle',
    name: '拼图乐园',
    emoji: '🧩',
    description: '把散开的小图块放回原位，拼出完整的一幅画。',
    howToPlay: ['先看看整幅画长什么样', '点一块碎片，再点它该去的位置', '放错会自动弹回小筐，不扣分', '全部放对就拼好啦'],
    hostCompanionId: 'kid-drawing-bunny',
    ageBands: ['preschool', 'school'],
  },
  {
    id: 'gomoku',
    name: '五子棋',
    emoji: '⚫',
    description: '你执黑棋、伙伴执白棋，先连成一排就获胜！',
    howToPlay: ['你执黑棋先手，点棋盘格子落子', '横着、竖着或斜着连成目标颗数就赢', '下错了可以点「悔一步」重下', '不知道走哪可以点「给个建议」'],
    hostCompanionId: 'kid-drawing-bunny',
    ageBands: ['preschool', 'school'],
  },
];

export function getKidGame(id: KidGameId): KidGameDefinition {
  return kidGames.find((game) => game.id === id) || kidGames[0];
}

export function getGamesForAge(band: AgeBand): KidGameDefinition[] {
  return kidGames.filter((game) => game.ageBands.includes(band));
}

// ============ 关卡 ============

export interface KidGameLevel {
  id: string;
  gameId: KidGameId;
  levelNumber: number;
  title: string;
  /** 1（最简单）到 5 */
  difficulty: number;
  /** 猜动物：最多可用提示数；找不同：不同处数量；消消乐：目标消除数；拼图恒为 0 */
  targetRounds: number;
}

export const MAX_KID_LEVEL = 49;

const STAGE_SUFFIXES = ['', ' · 进阶', ' · 挑战', ' · 高手', ' · 达人', ' · 大师'] as const;

const baseLevelTitles: Record<KidGameId, string[]> = {
  guess_animal: ['农场好朋友', '森林小动物', '海洋世界', '草原探险', '极地旅行', '雨林秘境', '夜晚精灵', '昆虫王国', '动物大师'],
  spot_diff: ['森林野餐', '海底世界', '果园采摘', '太空探险', '农场清晨', '魔法花园', '动物派对', '甜品小屋', '冰雪乐园'],
  match_three: ['草莓果园', '柠檬派对', '蓝莓泡泡', '甜蜜糖果', '热带水果', '彩虹果汁', '森林浆果', '星光冰沙', '水果大师'],
  // 拼图每关一种画面，名字与 kidPuzzle 里的 scene.name + 阶段后缀必须一致（有测试卡着）
  puzzle: ['太阳小山', '小房子', '大树小鸟', '大海帆船', '彩虹云朵', '小汽车', '花朵花园', '月亮夜空', '生日蛋糕'],
  gomoku: ['新手棋盘', '小试牛刀', '林间对弈', '竹影棋局', '星光棋社', '云端擂台', '奇趣棋院', '智慧争锋', '棋艺大师'],
};

function levelTitleFor(gameId: KidGameId, level: number): string {
  const list = baseLevelTitles[gameId];
  const base = list[(level - 1) % list.length];
  const stageIdx = Math.min(STAGE_SUFFIXES.length - 1, Math.floor((level - 1) / list.length));
  return `${base}${STAGE_SUFFIXES[stageIdx]}`;
}

function clampLevel(levelNumber: number): number {
  return Math.max(1, Math.min(MAX_KID_LEVEL, Math.floor(Number(levelNumber) || 1)));
}

export function generateKidGameLevel(gameId: KidGameId, levelNumber: number, band: AgeBand): KidGameLevel {
  const level = clampLevel(levelNumber);
  const difficulty = Math.min(5, 1 + Math.floor((level - 1) / 10));
  const preschool = band === 'preschool';
  let targetRounds: number;
  if (gameId === 'guess_animal') {
    // 难度越高，可用提示越少；小龄始终保留更多提示
    targetRounds = Math.max(preschool ? 3 : 2, (preschool ? 5 : 4) - Math.floor((level - 1) / 16));
  } else if (gameId === 'spot_diff') {
    targetRounds = Math.min(preschool ? 5 : 7, (preschool ? 2 : 3) + Math.floor((level - 1) / 12));
  } else if (gameId === 'match_three') {
    targetRounds = (preschool ? 12 : 15) + Math.floor((level - 1) / 3) * (preschool ? 2 : 3);
  } else if (gameId === 'gomoku') {
    targetRounds = preschool && level <= 20 ? 4 : 5;
  } else {
    // 拼图没有“轮数”：盘面由 kidPuzzle.puzzleLevelFor 决定，星星按放错次数算
    targetRounds = 0;
  }
  return {
    id: `${gameId}-${level}`,
    gameId,
    levelNumber: level,
    title: levelTitleFor(gameId, level),
    difficulty,
    targetRounds,
  };
}

export function getKidGameLevels(gameId: KidGameId, band: AgeBand): KidGameLevel[] {
  return Array.from({ length: MAX_KID_LEVEL }, (_, index) => generateKidGameLevel(gameId, index + 1, band));
}

/**
 * 星星：成功至少 1 颗。猜动物用的提示越少星越多；动手类游戏有各自精细评星函数。
 */
export function starsForResult(
  level: KidGameLevel,
  result: { success: boolean; hintsUsed?: number; roundsCompleted?: number },
): 0 | 1 | 2 | 3 {
  if (level.gameId === 'guess_animal') {
    if (!result.success) return 0;
    const hints = Math.max(1, result.hintsUsed ?? 1);
    if (hints <= 1) return 3;
    if (hints <= 2) return 2;
    return 1;
  }
  return result.success ? 3 : 0;
}

// ============ 猜动物 ============

export interface AnimalCard {
  name: string;
  emoji: string;
  aliases: string[];
  hints: string[];
  /** 1 常见 / 2 较常见 / 3 少见 */
  tier: 1 | 2 | 3;
}

export const animalCards: AnimalCard[] = [
  { name: '小猫', emoji: '🐱', aliases: ['猫', '猫咪', '小猫咪'], hints: ['我会喵喵叫', '我喜欢吃小鱼', '我有长长的胡须', '我会用舌头洗脸'], tier: 1 },
  { name: '小狗', emoji: '🐶', aliases: ['狗', '狗狗', '小狗狗'], hints: ['我会汪汪叫', '我很喜欢啃骨头', '开心的时候我会摇尾巴', '我的鼻子特别灵'], tier: 1 },
  { name: '兔子', emoji: '🐰', aliases: ['小兔', '小兔子', '兔'], hints: ['我有一对长耳朵', '我喜欢吃胡萝卜', '我走路蹦蹦跳跳', '我的尾巴短短圆圆的'], tier: 1 },
  { name: '小鸭', emoji: '🦆', aliases: ['鸭子', '鸭', '小鸭子'], hints: ['我会嘎嘎叫', '我的嘴巴扁扁的', '我会在水里游泳', '我走路摇摇摆摆'], tier: 1 },
  { name: '熊猫', emoji: '🐼', aliases: ['大熊猫'], hints: ['我身上只有黑白两种颜色', '我最爱吃竹子', '我有黑黑的眼圈', '我是中国的国宝'], tier: 2 },
  { name: '长颈鹿', emoji: '🦒', aliases: [], hints: ['我的脖子特别特别长', '我能吃到大树顶上的叶子', '我身上有好看的花斑', '我住在非洲草原'], tier: 2 },
  { name: '大象', emoji: '🐘', aliases: ['象', '小象'], hints: ['我的鼻子长长的', '我有两只大大的耳朵', '我用鼻子喝水和洗澡', '我是陆地上最大的动物之一'], tier: 2 },
  { name: '企鹅', emoji: '🐧', aliases: ['小企鹅'], hints: ['我住在很冷很冷的地方', '我是鸟但是不会飞', '我游泳游得很好', '我看起来像穿着燕尾服'], tier: 2 },
  { name: '海豚', emoji: '🐬', aliases: ['小海豚'], hints: ['我住在大海里', '我很聪明还会跳出水面', '我用声音和同伴说话', '我不是鱼，是哺乳动物'], tier: 3 },
  { name: '袋鼠', emoji: '🦘', aliases: [], hints: ['我肚子上有一个口袋', '我跳得又高又远', '宝宝住在我的口袋里', '我住在澳大利亚'], tier: 3 },
  { name: '变色龙', emoji: '🦎', aliases: [], hints: ['我的颜色会变来变去', '我的舌头又长又快', '我的两只眼睛能分开转', '我喜欢趴在树枝上'], tier: 3 },
  { name: '蜗牛', emoji: '🐌', aliases: ['小蜗牛'], hints: ['我背着一座小房子', '我爬得很慢很慢', '下雨天我最喜欢出来', '我头上有两对触角'], tier: 3 },
];

export function getAnimalPool(level: KidGameLevel): AnimalCard[] {
  const maxTier = level.difficulty <= 1 ? 1 : level.difficulty <= 3 ? 2 : 3;
  return animalCards.filter((card) => card.tier <= maxTier);
}

export function pickAnimal(level: KidGameLevel, random: () => number = Math.random): AnimalCard {
  const pool = getAnimalPool(level);
  return pool[Math.floor(random() * pool.length) % pool.length];
}

function normalizeGuess(text: string): string {
  return (text || '')
    .replace(/[\s，。！？!?,.、~～]/g, '')
    .replace(/^(是不是|是|我猜是|我猜|应该是|答案是)/, '')
    .replace(/(吧|吗|呀|啊|呢|哦)+$/, '');
}

export function isAnimalGuessCorrect(guess: string, card: AnimalCard): boolean {
  const normalized = normalizeGuess(guess);
  if (!normalized) return false;
  return [card.name, ...card.aliases].some((name) => normalized === name || normalized.includes(name));
}

// ============ 伙伴主持 prompt ============

export interface GameHostState {
  /** 猜动物：答案（只给主持伙伴看） */
  animal?: AnimalCard;
  /** 猜动物：已经给出的提示 */
  hintsGiven?: string[];
  /** 当前第几轮（从 1 开始） */
  round?: number;
}

export function buildGameHostPrompt(level: KidGameLevel, state: GameHostState = {}): string {
  if (level.gameId === 'guess_animal') {
    return [
      '你在主持「猜动物」游戏，你和小朋友是一队的，目标是让小朋友开心地猜出来。',
      state.animal ? `答案是「${state.animal.name}」，在小朋友猜对之前绝对不能说出答案和它的别名。` : '',
      state.hintsGiven?.length ? `已经给过的提示：${state.hintsGiven.join('；')}。` : '',
      '小朋友猜错时先鼓励，再换个角度描述一下；猜对时热情地夸奖他。不要自己出新的提示，提示由游戏给出。',
    ].filter(Boolean).join('\n');
  }
  if (level.gameId === 'spot_diff') {
    return [
      `你在陪小朋友玩找不同「${level.title}」，一共要找出 ${level.targetRounds} 处不同。`,
      '请鼓励小朋友一行一行仔细对比左右两幅图，不要直接说出答案位置。',
    ].join('\n');
  }
  if (level.gameId === 'match_three') {
    return [
      `你在陪小朋友玩消消乐「${level.title}」，目标消除 ${level.targetRounds} 个水果。`,
      '请鼓励小朋友寻找可以连成 3 个相同水果的相邻格子。',
    ].join('\n');
  }
  if (level.gameId === 'gomoku') {
    return [
      `你在和小朋友下五子棋「${level.title}」，先连成 ${level.targetRounds} 颗就赢。`,
      '请友好地陪小朋友轮流落子并鼓励他观察横、竖、斜方向的连线。',
    ].join('\n');
  }
  return [
    `你在陪小朋友玩拼图「${level.title}」，一共 ${state.round ?? 0} 块。`,
    '拼图由孩子自己动手完成，你只负责在旁边鼓励、提醒他先看颜色和形状，不要直接告诉他哪块放哪里。',
  ].join('\n');
}
