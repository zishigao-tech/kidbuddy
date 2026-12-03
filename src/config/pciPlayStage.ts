/**
 * PCI 四大核心类目的可视化互动演示状态逻辑（纯函数，零 DOM 依赖，便于 node 单测）。
 */
import type { KidCompanionId } from './aiMembers';

export type PciStageKind = 'sensory' | 'pretend' | 'life' | 'coop' | 'music' | 'reading';

export const COMPANION_TO_PCI_STAGE: Record<KidCompanionId, PciStageKind> = {
  'kid-curious-doctor': 'sensory',
  'kid-story-fairy': 'pretend',
  'kid-math-bear': 'life',
  'kid-drawing-bunny': 'coop',
};

const EXTRA_STAGE_KINDS: Record<string, PciStageKind> = {
  'music-duet': 'music',
  'reading-corner': 'reading',
};

export function pciStageKindFor(chatId: string): PciStageKind | null {
  return (
    (COMPANION_TO_PCI_STAGE as Record<string, PciStageKind | undefined>)[chatId] ??
    EXTRA_STAGE_KINDS[chatId] ??
    null
  );
}

// ── 1. 感官互动：泡泡停顿（预备 → 等待眼神 → 漂浮戳破）+ 躲猫猫换动物 ──
export type BubblePhase = 'ready' | 'pause' | 'floating' | 'celebrate';

export interface BubbleItem {
  id: number;
  x: number;
  y: number;
  r: number;
  color: string;
  delayMs: number;
  popped: boolean;
}

const BUBBLE_PRESETS: Omit<BubbleItem, 'popped'>[] = [
  { id: 1, x: 18, y: 52, r: 28, color: '#60A5FA', delayMs: 0 },
  { id: 2, x: 35, y: 34, r: 34, color: '#38BDF8', delayMs: 220 },
  { id: 3, x: 52, y: 58, r: 30, color: '#A78BFA', delayMs: 420 },
  { id: 4, x: 69, y: 36, r: 32, color: '#F472B6', delayMs: 140 },
  { id: 5, x: 84, y: 56, r: 26, color: '#34D399', delayMs: 320 },
];

export function createBubbles(): BubbleItem[] {
  return BUBBLE_PRESETS.map((b) => ({ ...b, popped: false }));
}

export function popBubble(bubbles: BubbleItem[], id: number): BubbleItem[] {
  return bubbles.map((b) => (b.id === id ? { ...b, popped: true } : b));
}

export function remainingBubbles(bubbles: BubbleItem[]): number {
  return bubbles.filter((b) => !b.popped).length;
}

export interface PeekAnimal {
  id: string;
  emoji: string;
  name: string;
  sound: string;
}

export const PEEK_ANIMALS: PeekAnimal[] = [
  { id: 'bear', emoji: '🐻', name: '小熊', sound: '哇——小熊找到你啦！' },
  { id: 'bunny', emoji: '🐰', name: '小兔', sound: '蹦蹦跳！小兔出来啦！' },
  { id: 'cat', emoji: '🐱', name: '小猫', sound: '喵呜！小猫看见你咯！' },
  { id: 'duck', emoji: '🦆', name: '小鸭', sound: '嘎嘎！小鸭探出头啦！' },
];

export function nextPeekIndex(current: number): number {
  return (current + 1) % PEEK_ANIMALS.length;
}

// ── 2. 假想变变变：小车加一点小变化（含动手步骤 & 3-2-1 停顿倒数） ──
export type PretendSceneId = 'drive' | 'wash' | 'fuel' | 'rocket';

export interface PretendScene {
  id: PretendSceneId;
  label: string;
  emoji: string;
  maxSteps: number;
  actionLabel: (step: number) => string;
  cue: (step: number) => string;
  tip: string;
  prompt: string;
}

export const PRETEND_SCENES: PretendScene[] = [
  {
    id: 'drive',
    label: '嘀嘀开过来',
    emoji: '🚗',
    maxSteps: 3,
    actionLabel: (step) => (step >= 3 ? '🔄 重新出发' : `🚗 点小车开一步（${step}/3）`),
    cue: (step) =>
      step === 0
        ? '嘀嘀！小红车停在起点，点一下让它往前开！'
        : step < 3
          ? `嘀嘀——小红车往前开啦！（第 ${step} 步）等宝贝看过来再点！`
          : '哇！开到终点啦！要不要给小车加一个新变化？',
    tip: 'PCI 起始步：先跟着孩子的节奏一起推车，每次往前开一步都停顿 1 秒等眼神。',
    prompt: '我们正在玩推小汽车，怎么给它加一个简单又好玩的小变化？',
  },
  {
    id: 'wash',
    label: '变身洗车房',
    emoji: '🚿',
    maxSteps: 3,
    actionLabel: (step) =>
      step === 0 ? '🫧 搓第一把泡泡' : step === 1 ? '🫧 再多搓点泡泡' : step === 2 ? '🚿 停一下…哗啦冲干净！' : '🔄 再洗一次',
    cue: (step) =>
      step === 0
        ? '哎呀小车沾满泥啦！快点按钮帮它搓泡泡！'
        : step === 1
          ? '好多软绵绵的泡泡呀！再搓一把盖满车身！'
          : step === 2
            ? '泡泡堆满啦！（停 2 秒等宝贝看过来）准备——哗啦冲水咯！'
            : '哇✨ 小车洗得亮晶晶的，香喷喷！',
    tip: 'PCI 小变化 ①：在冲水前故意停住 2 秒，让孩子用手心当海绵擦一擦或说「冲水」。',
    prompt: '小汽车开进洗车房搓满泡泡又冲干净啦，接下来我们怎么演下去？',
  },
  {
    id: 'fuel',
    label: '加油站停一停',
    emoji: '⛽',
    maxSteps: 3,
    actionLabel: (step) => (step >= 3 ? '🔄 重新加油' : `⛽ 咕嘟加油（${step}/3格）`),
    cue: (step) =>
      step === 0
        ? '哎呀！小车没油抛锚不动啦……谁来帮它加点油？'
        : step < 3
          ? `咕嘟、咕嘟！加了 ${step} 格油，还差一点点，继续加吗？`
          : '叮咚！3 格油全部加满啦！引擎发动——嗡嗡出发！',
    tip: 'PCI 小变化 ②：故意让车「走不动停住」，制造真实需求等孩子递油枪或说「加油」。',
    prompt: '小汽车没油停在路边了，帮我们设计一段加油站的假装对话吧！',
  },
  {
    id: 'rocket',
    label: '变飞船起飞',
    emoji: '🚀',
    maxSteps: 3,
    actionLabel: (step) =>
      step === 0 ? '3️⃣ 准备倒数：三！' : step === 1 ? '2️⃣ 继续倒数：二！' : step === 2 ? '1️⃣ 停住等眼神…点这里起飞！' : '🔄 降落再来一次',
    cue: (step) =>
      step === 0
        ? '变变变！小车长出大翅膀啦！准备倒数——'
        : step === 1
          ? '三——！飞船引擎开始抖动啦！'
          : step === 2
            ? '二——、一……（停 2 秒！看宝贝眼神，等他说「飞！」）'
            : '咻——🚀 小车飞船冲进星星云朵里啦！！',
    tip: 'PCI 小变化 ③：倒数到「一……」时一定停顿 2 秒，把最爽的「飞！」留给孩子接！',
    prompt: '小红车变成飞船倒数三二一起飞啦，在云朵上会遇到什么好玩的事？',
  },
];

export function advancePretendStep(current: number, maxSteps: number): number {
  return current >= maxSteps ? 0 : current + 1;
}

// ── 3. 生活小玩家：收拾玩具飞进箱子 + 洗手四步（搓泡泡 3 下） ──
export type LifeMode = 'tidy' | 'wash';

export interface LifeStepItem {
  id: string;
  emoji: string;
  label: string;
  cue: string;
}

export const LIFE_TIDY_ITEMS: LifeStepItem[] = [
  { id: 'ball', emoji: '⚽', label: '足球', cue: '咻！足球滚回玩具箱的家啦！' },
  { id: 'bear', emoji: '🧸', label: '小熊', cue: '抱小熊躺进玩具箱盖被子咯！' },
  { id: 'car', emoji: '🚗', label: '小车', cue: '嘀嘀，小车开进箱子车库啦！' },
  { id: 'block', emoji: '🧱', label: '积木', cue: '积木排排队跳进箱子啦！' },
];

export const LIFE_WASH_STEPS: LifeStepItem[] = [
  { id: 'wet', emoji: '💧', label: '冲湿小手', cue: '哗啦啦，先让小手变成湿湿的小鱼！' },
  { id: 'soap', emoji: '🫧', label: '搓 3 下泡泡', cue: '搓一搓手心手背，搓够 3 下变出泡泡手套！' },
  { id: 'rinse', emoji: '🌊', label: '冲走泡泡', cue: '哗啦！小泡泡顺着水流说拜拜！' },
  { id: 'dry', emoji: '🧻', label: '擦干小手', cue: '毛巾抱一抱，香香干干的小手完成啦！' },
];

export function toggleDoneId(doneIds: string[], id: string): string[] {
  return doneIds.includes(id) ? doneIds : [...doneIds, id];
}

// ── 4. 轮流合作：你一次 · 我一次 搭高楼（含 2 秒自动接拍等待） ──
export type TurnOwner = 'kid' | 'partner';

export interface CoopBlock {
  level: number;
  owner: TurnOwner;
  color: string;
}

export const MAX_TOWER_HEIGHT = 6;
export const PARTNER_WAIT_MS = 2000;
const KID_COLORS = ['#FF7A9A', '#FB923C', '#FBBF24'];
const PARTNER_COLORS = ['#60A5FA', '#34D399', '#A78BFA'];

export interface CoopTowerState {
  blocks: CoopBlock[];
  turn: TurnOwner;
}

export function createCoopTower(): CoopTowerState {
  return { blocks: [], turn: 'kid' };
}

export function placeCoopBlock(state: CoopTowerState, actor: TurnOwner): CoopTowerState {
  if (state.blocks.length >= MAX_TOWER_HEIGHT || state.turn !== actor) return state;
  const level = state.blocks.length + 1;
  const palette = actor === 'kid' ? KID_COLORS : PARTNER_COLORS;
  const color = palette[Math.floor(state.blocks.length / 2) % palette.length];
  return {
    blocks: [...state.blocks, { level, owner: actor, color }],
    turn: actor === 'kid' ? 'partner' : 'kid',
  };
}

// ── 5. 对话实时驱动舞台：把孩子/家长与 AI 的对话实时转成舞台动作或动态情景卡 ──
export interface DynamicScenePreset {
  id: string;
  title: string;
  backdrop: string;
  props: string[];
  actionLabel: string;
  pattern: RegExp;
}

export const DYNAMIC_SCENE_PRESETS: DynamicScenePreset[] = [
  {
    id: 'doctor',
    title: '假装小医生看病',
    backdrop: 'from-rose-50 to-sky-50',
    props: ['🩺', '🐻', '🩹', '💊'],
    actionLabel: '🩺 听听心跳 · 贴创可贴',
    pattern: /看病|医生|发烧|打针|听诊器|医院|感冒|创可贴/,
  },
  {
    id: 'supermarket',
    title: '超市小侦探买东西',
    backdrop: 'from-amber-50 to-emerald-50',
    props: ['🛒', '🍎', '🍌', '🥛'],
    actionLabel: '🛒 滴！放进购物车',
    pattern: /超市|买菜|购物|收银|买水果|买东西|结账/,
  },
  {
    id: 'cooking',
    title: '小小厨房做美食',
    backdrop: 'from-orange-50 to-yellow-50',
    props: ['👩‍🍳', '🍕', '🍳', '🍓'],
    actionLabel: '🍳 翻一翻 · 哇好香！',
    pattern: /做饭|厨房|披萨|面条|煮|炒菜|蛋糕|过生日|做吃的/,
  },
  {
    id: 'train',
    title: '呜呜开小火车',
    backdrop: 'from-sky-50 to-indigo-50',
    props: ['🚂', '🚃', '🚉', '🎫'],
    actionLabel: '🚂 呜——火车进站停一下！',
    pattern: /火车|地铁|公交|轨道|高铁|车站/,
  },
  {
    id: 'camp',
    title: '纸箱秘密基地',
    backdrop: 'from-violet-50 to-amber-50',
    props: ['📦', '⛺', '🔦', '⭐'],
    actionLabel: '⛺ 钻进秘密基地探险！',
    pattern: /纸箱|秘密基地|帐篷|露营|山洞|城堡/,
  },
  {
    id: 'guess',
    title: '你做我猜互动台',
    backdrop: 'from-pink-50 to-violet-50',
    props: ['🎭', '👀', '🤔', '🎉'],
    actionLabel: '🎉 猜对啦！换下一个动作',
    pattern: /你做我猜|你画我猜|猜动物|猜一猜|模仿动作/,
  },
  {
    id: 'brush',
    title: '刷牙穿衣小冒险',
    backdrop: 'from-cyan-50 to-sky-50',
    props: ['🪥', '😁', '👟', '🧥'],
    actionLabel: '✨ 闯关完成这一步！',
    pattern: /刷牙|穿衣|穿鞋|系鞋带|洗澡|理发|睡觉/,
  },
  {
    id: 'clap',
    title: '节律拍手停顿游戏',
    backdrop: 'from-sky-50 to-teal-50',
    props: ['👏', '🥁', '🎵', '✋'],
    actionLabel: '👏 拍拍——停！轮到你接一拍',
    pattern: /拍手|节奏|节律|拍腿|跺脚|举高高|转圈|秋千/,
  },
];

export type StageSignal =
  | { type: 'sensory_bubbles'; phase: 'pause' | 'floating' | 'pop'; label: string }
  | { type: 'sensory_peekaboo'; reveal: boolean; label: string }
  | { type: 'pretend_scene'; sceneId: PretendSceneId; step?: number; label: string }
  | { type: 'life_tidy'; itemId?: string; label: string }
  | { type: 'life_wash'; stepId?: 'wet' | 'soap' | 'rinse' | 'dry'; label: string }
  | { type: 'coop_place'; actor: TurnOwner; label: string }
  | { type: 'coop_reset'; label: string }
  | { type: 'music_song'; songId: string; lineIndex: number; label: string }
  | { type: 'dynamic'; scene: DynamicScenePreset; excerpt: string; label: string };

/** 从最新对话里提取简短一句作为舞台口令，避免整段长文塞满演示区 */
export function extractStageExcerpt(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const firstSentence = cleaned.split(/(?<=[。！？!?])/)[0] ?? cleaned;
  return firstSentence.length > 44 ? `${firstSentence.slice(0, 42)}…` : firstSentence;
}

/** 高频儿童事物/动物/交通/食物/场景词 → 实时道具 Emoji，覆盖任意随机话题 */
const TOPIC_EMOJI_LEXICON: Array<[RegExp, string]> = [
  [/恐龙|霸王龙/, '🦕'],
  [/奥特曼|超人|英雄/, '🦸'],
  [/小熊|熊/, '🐻'],
  [/兔子|小兔/, '🐰'],
  [/小猫|猫咪|猫/, '🐱'],
  [/小狗|狗狗|狗/, '🐶'],
  [/小鸭|鸭子/, '🦆'],
  [/大象/, '🐘'],
  [/狮子|老虎/, '🦁'],
  [/猴子/, '🐵'],
  [/熊猫/, '🐼'],
  [/企鹅/, '🐧'],
  [/长颈鹿/, '🦒'],
  [/小鸟|鸟|鹦鹉/, '🐦'],
  [/小鱼|金鱼|鲸鱼|鲨鱼|鱼/, '🐠'],
  [/螃蟹|虾/, '🦀'],
  [/蝴蝶|蜜蜂|虫/, '🦋'],
  [/青蛙|乌龟/, '🐸'],
  [/飞机|直升机/, '✈️'],
  [/轮船|小船|帆船|船/, '🚢'],
  [/消防车/, '🚒'],
  [/警车/, '🚓'],
  [/救护车/, '🚑'],
  [/公交|巴士/, '🚌'],
  [/自行车|单车|滑板/, '🚲'],
  [/太空|星球|宇宙|宇航员/, '🪐'],
  [/机器人/, '🤖'],
  [/魔法|魔杖|巫师/, '🪄'],
  [/公主|王子|皇冠/, '👑'],
  [/城堡/, '🏰'],
  [/海盗|宝藏/, '🏴‍☠️'],
  [/滑梯|游乐园|摩天轮/, '🎡'],
  [/公园|草地|森林|大树|树/, '🌳'],
  [/海边|沙滩|大海/, '🏖️'],
  [/花|向日葵|种花|浇水/, '🌻'],
  [/下雨|雨伞|雨/, '🌧️'],
  [/下雪|雪人|雪/, '⛄'],
  [/太阳|晴天/, '☀️'],
  [/月亮|星星|夜晚/, '🌙'],
  [/彩虹/, '🌈'],
  [/气球|热气球/, '🎈'],
  [/球|篮球|踢球|传球/, '🏀'],
  [/拼图/, '🧩'],
  [/画画|涂色|颜料|蜡笔/, '🎨'],
  [/唱歌|音乐|乐器|钢琴|鼓/, '🎵'],
  [/跳舞/, '💃'],
  [/故事|绘本|看书|书/, '📖'],
  [/蛋糕|生日/, '🎂'],
  [/冰淇淋|雪糕/, '🍦'],
  [/苹果/, '🍎'],
  [/香蕉/, '🍌'],
  [/西瓜/, '🍉'],
  [/草莓/, '🍓'],
  [/葡萄/, '🍇'],
  [/面包|汉堡|三明治/, '🥪'],
  [/牛奶|奶茶|果汁|喝水|水杯/, '🧃'],
  [/糖果|饼干|点心|零食/, '🍪'],
  [/捉迷藏|找/, '🔎'],
  [/洗澡|游泳|水/, '💦'],
  [/吃饭|喂|勺子/, '🥄'],
];

const KIND_FALLBACK_STYLE: Record<PciStageKind, { backdrop: string; props: string[]; actionLabel: string }> = {
  sensory: {
    backdrop: 'from-sky-50 to-indigo-50',
    props: ['🫧', '👀', '👏', '✨'],
    actionLabel: '👀 停 2 秒等眼神 · 一起演下一拍！',
  },
  pretend: {
    backdrop: 'from-violet-50 to-fuchsia-50',
    props: ['🎭', '🪄', '⭐', '🎉'],
    actionLabel: '🪄 变变变 · 加一个小变化！',
  },
  life: {
    backdrop: 'from-amber-50 to-orange-50',
    props: ['🏠', '🙌', '🧺', '🌟'],
    actionLabel: '✅ 完成这一步 · 夸夸小帮手！',
  },
  coop: {
    backdrop: 'from-rose-50 to-sky-50',
    props: ['🤝', '👆', '⏳', '🎉'],
    actionLabel: '🤝 你一次我一次 · 轮到下一拍！',
  },
  music: {
    backdrop: 'from-emerald-50 to-teal-50',
    props: ['🎵', '🎤', '🎶', '⭐'],
    actionLabel: '🎤 停一下等宝贝用声音接唱下一句！',
  },
  reading: {
    backdrop: 'from-sky-50 to-cyan-50',
    props: ['📚', '🎤', '👀', '🌟'],
    actionLabel: '🎤 宝贝自己读完啦，翻到下一页！',
  },
};

/** 纯应付/无新意的短句不触发切换，保留当前舞台 */
const TRIVIAL_REPLY_RE = /^(?:嗯+|哦+|好+|好的|行|可以|是的|对|哈哈+|嘻嘻+|谢谢|拜拜|再见|你好|嗨|hi|ok)[。！？!?.～~]*$/i;

/** 明确的「确认开始游戏」信号：日常闲聊不触发展示，确认开玩时才展开舞台 */
const GAME_START_RE = /开始玩|游戏开始|开始吧|开始咯|开始啦|我们来玩|我们一起玩|一起玩吧|就玩这个|玩一局|玩这个|玩个.+游戏|准备好了|开始互动|开始演示/;

export function isGameStartIntent(text: string): boolean {
  return GAME_START_RE.test((text || '').trim());
}

function extractDynamicTitle(text: string): string {
  const cleaned = text
    .replace(/^(?:我想|我要|我们来|我们一起|给我|帮我|陪我|可以|要不要|那就|好呀|太好了|哇)[，,、\s]*/g, '')
    .replace(/[。！？!?.～~]+$/g, '')
    .trim();
  const short = (cleaned || text.trim()).split(/[，,。！？!?]/)[0]?.trim() || '即时互动游戏';
  return short.length > 14 ? `${short.slice(0, 13)}…` : short;
}

/** 针对任意随机对话内容实时构造动态互动情景卡 */
export function buildDynamicSceneFromText(kind: PciStageKind, text: string): DynamicScenePreset {
  const fallback = KIND_FALLBACK_STYLE[kind];
  const matched: string[] = [];
  for (const [re, emoji] of TOPIC_EMOJI_LEXICON) {
    if (re.test(text) && !matched.includes(emoji)) {
      matched.push(emoji);
      if (matched.length >= 4) break;
    }
  }
  const props = [...matched];
  for (const p of fallback.props) {
    if (props.length >= 4) break;
    if (!props.includes(p)) props.push(p);
  }
  return {
    id: `free-${kind}-${matched.join('') || 'play'}`,
    title: extractDynamicTitle(text),
    backdrop: fallback.backdrop,
    props,
    actionLabel: fallback.actionLabel,
    pattern: /.*/,
  };
}

/**
 * 根据当前类目与最新一条对话内容，推断舞台应实时同步的演示动作。
 * 优先级：本类目原生精细舞台 → 8 套精选情景 → 任意随机话题实时动态剧场（保证随机说啥都能立刻变）。
 */
export function detectStageSignal(
  kind: PciStageKind,
  text: string,
  speaker: 'kid' | 'ai',
): StageSignal | null {
  const t = (text || '').trim();
  if (t.length < 2 || TRIVIAL_REPLY_RE.test(t)) return null;

  // 1. 优先匹配当前类目的原生互动舞台动作
  if (kind === 'sensory') {
    if (/躲猫猫|藏起来|藏到哪|捂住/.test(t)) {
      return { type: 'sensory_peekaboo', reveal: false, label: '已切到躲猫猫 · 藏好啦' };
    }
    if (/找到啦|找到你|打开小手|出来啦/.test(t)) {
      return { type: 'sensory_peekaboo', reveal: true, label: '躲猫猫 · 小手打开啦！' };
    }
    if (/戳破|啵|点泡泡/.test(t)) {
      return { type: 'sensory_bubbles', phase: 'pop', label: '啵！戳破一颗泡泡' };
    }
    if (/吹泡泡|泡泡/.test(t)) {
      const wantPause = /停顿|等一等|预备/.test(t);
      return {
        type: 'sensory_bubbles',
        phase: wantPause ? 'pause' : 'floating',
        label: wantPause ? '吹泡泡 · 停顿等待中' : '吹出 5 颗大泡泡！',
      };
    }
  }

  if (kind === 'pretend') {
    if (/洗车|泡泡澡|冲水|泥巴|擦泡泡/.test(t)) {
      const step = /冲水|冲干净|亮晶晶/.test(t) ? 3 : /泡泡/.test(t) ? 2 : 1;
      return { type: 'pretend_scene', sceneId: 'wash', step, label: '场景切换：变身洗车房' };
    }
    if (/加油|没油|抛锚|油枪/.test(t)) {
      const step = /加满|出发/.test(t) ? 3 : 1;
      return { type: 'pretend_scene', sceneId: 'fuel', step, label: '场景切换：加油站停一停' };
    }
    if (/飞船|火箭|起飞|飞上天|翅膀|倒数|三.*二.*一/.test(t)) {
      const step = /起飞|飞上天|咻/.test(t) ? 3 : /倒数|三.*二.*一/.test(t) ? 2 : 1;
      return { type: 'pretend_scene', sceneId: 'rocket', step, label: '场景切换：变飞船起飞' };
    }
    if (/小汽车|小红车|嘀嘀|推车/.test(t)) {
      return { type: 'pretend_scene', sceneId: 'drive', step: 1, label: '场景切换：小红车出发' };
    }
  }

  if (kind === 'life') {
    if (/洗手|冲湿|搓泡泡|擦干|毛巾/.test(t)) {
      const stepId = /擦干|毛巾/.test(t)
        ? 'dry'
        : /冲走|冲干净/.test(t)
          ? 'rinse'
          : /搓/.test(t)
            ? 'soap'
            : /冲湿|湿/.test(t)
              ? 'wet'
              : undefined;
      return { type: 'life_wash', stepId, label: '场景切换：洗手四步歌' };
    }
    if (/收拾|玩具箱|收玩具|送.*回家/.test(t) || /足球|小熊|小车|积木/.test(t)) {
      const itemId = /足球|球/.test(t)
        ? 'ball'
        : /小熊|玩偶/.test(t)
          ? 'bear'
          : /小车|汽车/.test(t)
            ? 'car'
            : /积木/.test(t)
              ? 'block'
              : undefined;
      if (itemId || /收拾|玩具箱|收玩具/.test(t)) {
        return {
          type: 'life_tidy',
          itemId,
          label: itemId ? '送一件玩具进箱子啦！' : '场景切换：送玩具回箱子',
        };
      }
    }
  }

  if (kind === 'coop') {
    if (/推倒|重搭|再来一局|重新搭/.test(t)) {
      return { type: 'coop_reset', label: '哗啦推倒 · 重新一起搭！' };
    }
    if (/搭高楼|搭积木|放一块|轮到|叠上去/.test(t)) {
      return {
        type: 'coop_place',
        actor: speaker === 'kid' ? 'kid' : 'partner',
        label: speaker === 'kid' ? '宝贝落上一块积木！' : '伙伴落上一块积木！',
      };
    }
  }

  if (kind === 'music') {
    if (/一闪一闪|亮晶晶|满天都是|小星星|放光明/.test(t)) {
      const lineIndex = /满天都是|小星星/.test(t) ? 2 : /一闪一闪|亮晶晶/.test(t) ? 1 : 0;
      return { type: 'music_song', songId: 'star', lineIndex, label: '听出来啦：《小星星》' };
    }
    if (/两只老虎|跑得快|没有眼睛|没有尾巴|真奇怪/.test(t)) {
      const lineIndex = /没有眼睛|没有尾巴/.test(t) ? 2 : /两只老虎|跑得快/.test(t) ? 1 : 0;
      return { type: 'music_song', songId: 'tiger', lineIndex, label: '听出来啦：《两只老虎》' };
    }
    if (/门前大桥下|游过一群鸭|数一数|二四六七八|数鸭子|咕嘎/.test(t)) {
      const lineIndex = /数一数|二四六七八/.test(t) ? 2 : /门前大桥下|游过一群鸭/.test(t) ? 1 : 0;
      return { type: 'music_song', songId: 'duck', lineIndex, label: '听出来啦：《数鸭子》' };
    }
  }

  // 2. 命中 8 套精选情景预设
  for (const scene of DYNAMIC_SCENE_PRESETS) {
    if (scene.pattern.test(t)) {
      return {
        type: 'dynamic',
        scene,
        excerpt: extractStageExcerpt(t),
        label: `实时情景：${scene.title}`,
      };
    }
  }

  // 3. 万能兜底：任意随机话题都能即时生成专属可视化道具剧场
  const freeScene = buildDynamicSceneFromText(kind, t);
  return {
    type: 'dynamic',
    scene: freeScene,
    excerpt: extractStageExcerpt(t),
    label: `实时生成：${freeScene.title}`,
  };
}

// ── 6. AI 实时编排任意随机游戏的 3 步 PCI 可视化互动剧本 ──
export interface AiStageStep {
  emoji: string;
  /** 孩子/大人可以点的大按钮动作名（4-10 字） */
  action: string;
  /** 这一步对着孩子念的一句简短活泼口令 */
  cue: string;
  /** 这一步给家长的 PCI 带玩要点 */
  tip: string;
}

export interface AiStagePlan {
  title: string;
  goal: string;
  steps: AiStageStep[];
}

const KIND_PCI_FOCUS: Record<PciStageKind, string> = {
  sensory: '感官互动与共同注意（跟随孩子主导、面对面感官趣味、停顿 2 秒等眼神）',
  pretend: '假想变变变与玩法拓展（在熟悉玩法里加一个小变化、角色扮演接梗）',
  life: '生活文化融入（把真实生活场景变成有趣小任务、让孩子获得帮忙成就感）',
  coop: '轮流等待与合作规则（你一次我一次、短时等待 2 秒、一起完成与接纳输赢）',
  music: '纯声音对唱与留白接唱（严禁要求拍手、跺脚等任何肢体动作，只引导孩子用声音跟唱、接押韵词或哼出旋律）',
  reading: '小朋友自主朗读互动（主角是孩子自己开口读，AI 绝不抢读整段；每次只给 1 句简短大字句让孩子读，读完真诚夸奖再接下一句）',
};

// ── 7. 音乐对唱屋曲库（含简谱频率伴奏） ──
export interface DuetLine {
  lead: string;
  reply: string;
  melody: number[];
}

export interface DuetSong {
  id: string;
  emoji: string;
  title: string;
  lines: DuetLine[];
}

export const DUET_SONGS: DuetSong[] = [
  {
    id: 'star',
    emoji: '⭐',
    title: '小星星',
    lines: [
      { lead: '一闪一闪……', reply: '亮晶晶！', melody: [523, 523, 784, 784, 880, 880, 784] },
      { lead: '满天都是……', reply: '小星星！', melody: [698, 698, 659, 659, 587, 587, 523] },
      { lead: '挂在天空……', reply: '放光明！', melody: [784, 784, 698, 698, 659, 659, 587] },
    ],
  },
  {
    id: 'tiger',
    emoji: '🐯',
    title: '两只老虎',
    lines: [
      { lead: '两只老虎，两只老虎……', reply: '跑得快！', melody: [523, 587, 659, 523, 523, 587, 659, 523] },
      { lead: '一只没有眼睛，一只没有……', reply: '尾巴！', melody: [659, 698, 784, 659, 698, 784] },
      { lead: '真奇怪……', reply: '真奇怪！', melody: [784, 880, 784, 698, 659, 523] },
    ],
  },
  {
    id: 'duck',
    emoji: '🦆',
    title: '数鸭子',
    lines: [
      { lead: '门前大桥下，游过一群……', reply: '鸭！', melody: [659, 659, 587, 523, 587, 659, 784] },
      { lead: '快来快来数一数……', reply: '二四六七八！', melody: [784, 784, 659, 587, 523, 587, 659] },
      { lead: '咕嘎咕嘎，真呀……', reply: '真多呀！', melody: [523, 587, 659, 784, 659, 587, 523] },
    ],
  },
];

// ── 8. 一起读书角：适合小朋友自己开口朗读的 3 页大字短句 ──
export interface ReadingPage {
  emoji: string;
  text: string;
  question: string;
}

export interface ReadingBook {
  id: string;
  emoji: string;
  title: string;
  pages: ReadingPage[];
}

export const READING_BOOKS: ReadingBook[] = [
  {
    id: 'carrot',
    emoji: '🐰',
    title: '小兔找萝卜',
    pages: [
      { emoji: '🐰🌱', text: '小白兔 背着篮子 出门找萝卜', question: '请宝贝大声读出来 读完点卡片翻页' },
      { emoji: '🥕💪', text: '一二三 嘿哟嘿哟 大萝卜拔出来啦', question: '请宝贝自己读这一句' },
      { emoji: '🐰🐻🥕', text: '小白兔把红萝卜 分了一半给小熊吃', question: '读完啦 你真是个棒棒的小主播' },
    ],
  },
  {
    id: 'umbrella',
    emoji: '🌈',
    title: '彩虹雨伞',
    pages: [
      { emoji: '🌧️🐥', text: '滴答滴答 下雨啦 小黄鸭撑开彩虹伞', question: '慢慢把这一句读出来' },
      { emoji: '🐸☂️', text: '小青蛙跳过来 我也想躲在伞下面', question: '请宝贝自己读这一句' },
      { emoji: '☀️🌈', text: '雨停啦 太阳出来啦 天上挂着大彩虹', question: '整本都自己读完啦 真厉害' },
    ],
  },
  {
    id: 'strawberry',
    emoji: '🍓',
    title: '小熊分草莓',
    pages: [
      { emoji: '🐻🧺', text: '小熊在花园里 摘了三颗红红的大草莓', question: '请宝贝自己大声读出来' },
      { emoji: '🐱🍓', text: '小熊遇见小猫 给你吃一颗甜草莓', question: '请宝贝自己读这一句' },
      { emoji: '🐻🐱🐰✨', text: '大家一人一颗一起吃 草莓变得更甜啦', question: '自己读完一整本 真棒' },
    ],
  },
];

// ── 9. 一起读书角气泡拆分：把引导语与要读的正文视觉分开 ──
export interface ReadingBubbleParts {
  lead: string;
  readText: string;
  tail: string;
}

const READING_LEAD_RE = /请跟我|跟我一起|跟我读|读得真|太棒|真棒|真清楚|真好听|下一句|一起读|读给我听|第一句|这一句|来读|我来接|听出来|我接着唱|唱得真|接唱|接下一句|合唱|这首歌/;
const READING_TAIL_RE = /轮到你|请你读|大声读|试着读|读一遍|慢慢读|读给我听|接着唱|你来唱/;

export interface MelodyNote {
  /** 0 表示休止符 */
  freq: number;
  beats: number;
}

/** C 大调中音 1–7 频率（以 C5=523Hz 为基准，适合儿歌清脆八音盒音色） */
const BASE_DEGREE_FREQ: Record<string, number> = {
  '1': 523.25,
  '2': 587.33,
  '3': 659.25,
  '4': 698.46,
  '5': 783.99,
  '6': 880.0,
  '7': 987.77,
};

const SOLFEGE_MAP: Record<string, string> = {
  do: '1',
  re: '2',
  mi: '3',
  fa: '4',
  sol: '5',
  so: '5',
  la: '6',
  si: '7',
  ti: '7',
};

function cleanJianpuSource(raw: string): string {
  let text = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '\n')
    .replace(/```[a-z]*\s*([\s\S]*?)```/gi, '$1')
    .replace(/1\s*=\s*[#b♯♭]?[A-Ga-g][#b♯♭]?/g, ' ')
    .replace(/\b\d+\s*\/\s*\d+\b/g, ' ')
    .replace(/\b(?:bpm|tempo)\s*[:=]?\s*\d+/gi, ' ')
    .replace(/第\s*\d+\s*[句段行拍小节]/g, ' ');

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/^[^0-7A-Za-z([.,i]*[:：]\s*/, '').trim())
    .filter(Boolean);
  if (lines.length > 1) {
    let best = lines[0];
    let bestScore = -Infinity;
    for (const line of lines) {
      const musicHits = (line.match(/[1-7]|do|re|mi|fa|sol?|la|[st]i/gi) || []).length;
      const hanHits = (line.match(/[\u4e00-\u9fff]/g) || []).length;
      const score = musicHits * 2 - hanHits * 3;
      if (score > bestScore) {
        bestScore = score;
        best = line;
      }
    }
    text = best;
  } else {
    text = lines[0] ?? '';
  }

  return text
    .replace(/\b(do|re|mi|fa|sol|so|la|si|ti)\b/gi, (m) => SOLFEGE_MAP[m.toLowerCase()] ?? m)
    .replace(/[\u4e00-\u9fff]+/g, ' ')
    .replace(/[|｜/\\，。！？!?：:；;~～]+/g, ' ')
    .trim();
}

/** 把一行简谱（支持空格分隔、连写八分音符 `65`、粘连延音 `5-`、高低音 `1'`/`5.`/`L5`/`H1`/`i` 与唱名）解析成音符序列 */
export function parseJianpuToNotes(raw: string): MelodyNote[] {
  if (!raw || typeof raw !== 'string') return [];
  const cleaned = cleanJianpuSource(raw);
  if (!cleaned) return [];

  const chunks = cleaned.split(/\s+/).filter(Boolean);
  const notes: MelodyNote[] = [];

  for (const chunk of chunks) {
    if (/^[-—]+$/.test(chunk)) {
      if (notes.length > 0) {
        notes[notes.length - 1].beats = Math.min(4, notes[notes.length - 1].beats + chunk.length);
      }
      continue;
    }

    const tokenRe = /([LH.,(])?([0-7i])(['’^*⁺̇.,)_=]|̣)?(-+|—+)?/g;
    const matches: Array<{ prefix: string; deg: string; suffix: string; dashes: string }> = [];
    let m: RegExpExecArray | null;
    while ((m = tokenRe.exec(chunk)) !== null) {
      matches.push({ prefix: m[1] || '', deg: m[2], suffix: m[3] || '', dashes: m[4] || '' });
    }
    if (matches.length === 0) continue;

    const grouped = matches.length >= 2;
    for (const item of matches) {
      const hasEighthMark = item.suffix === '_' || item.suffix === '=';
      const baseBeats = grouped || hasEighthMark ? 0.5 : 1;
      const beats = Math.min(4, baseBeats + item.dashes.length);

      if (item.deg === '0') {
        notes.push({ freq: 0, beats });
      } else {
        const isHighI = item.deg === 'i';
        const base = BASE_DEGREE_FREQ[isHighI ? '1' : item.deg];
        if (!base) continue;
        let freq = base;
        if (isHighI || item.prefix === 'H' || /['’^*⁺̇]/.test(item.suffix)) {
          freq = base * 2;
        } else if (/[L.,(]/.test(item.prefix) || /[.,)̣]/.test(item.suffix)) {
          freq = base / 2;
        }
        notes.push({ freq: Math.round(freq * 100) / 100, beats });
      }
      if (notes.length >= 28) break;
    }
    if (notes.length >= 28) break;
  }

  return notes.filter((n) => n.freq > 0).length >= 3 ? notes : [];
}

/** 把音符序列格式化回简洁易读的简谱字符串，方便在音乐气泡中直观展示 */
export function notesToJianpuText(notes: MelodyNote[]): string {
  const entries = Object.entries(BASE_DEGREE_FREQ);
  return notes
    .map((n) => {
      if (n.freq <= 0) return '0';
      let best = '1';
      let bestDiff = Infinity;
      for (const [deg, base] of entries) {
        for (const [mult, mark] of [
          [0.5, '.'],
          [1, ''],
          [2, "'"],
        ] as const) {
          const diff = Math.abs(base * mult - n.freq);
          if (diff < bestDiff) {
            bestDiff = diff;
            best = `${deg}${mark}`;
          }
        }
      }
      const extra = Math.max(0, Math.floor(n.beats) - 1);
      return extra > 0 ? `${best} ${'- '.repeat(extra).trim()}` : best;
    })
    .join(' ');
}

/** 高频儿歌分句真实简谱表（仅匹配歌词正文，不匹配引导语歌名，避免误配到别的乐句） */
const KNOWN_SONG_JIANPU: Array<[RegExp, string]> = [
  [/一闪一闪|亮晶晶/, '1 1 5 5 6 6 5 -'],
  [/满天都是小星星/, '4 4 3 3 2 2 1 -'],
  [/挂在天空|放光明|好像许多小眼睛/, '5 5 4 4 3 3 2 -'],
  [/两只老虎|跑得快/, '1 2 3 1 1 2 3 1'],
  [/一只没有眼睛|一只没有耳朵|一只没有尾巴/, '3 4 5 - 3 4 5 -'],
  [/真奇怪/, '56 54 3 1 56 54 3 1'],
  [/门前大桥下|游过一群鸭/, '33 21 2 3 5 -'],
  [/快来快来数一数|二四六七八/, '55 32 1 2 3 -'],
  [/咕嘎咕嘎|真呀真多呀/, '1 2 3 5 3 2 1 -'],
  [/数不清到底|多少鸭/, '66 53 5 3 2 -'],
  [/世上只有妈妈好/, "6 - 5 3 5 1' 6 5 -"],
  [/有妈的孩子像块宝/, '3 5 6 6 5 3 2 -'],
  [/投进妈妈的怀抱/, '2 3 5 5 6 3 2 1'],
  [/幸福享不了/, '5. 3 2 1 6. -'],
  [/小燕子|穿花衣/, '3 5 6 3 5 2'],
  [/年年春天来这里/, '1 2 3 5 6 5 -'],
  [/我问燕子你为啥来/, '6 5 3 5 6 5 3 2'],
  [/这里的春天最美丽/, '1 2 3 5 3 2 1 2 3 1 -'],
  [/黑黑的天空低垂|亮亮的繁星相随/, '3 3 3 4 5 3 2 -'],
  [/虫儿飞|你在思念谁/, '1 1 1 2 3 3 7. -'],
  [/天上的星星流泪|地上的玫瑰枯萎/, '6. 3 2 - 6. 3 2 -'],
  [/冷风吹|只要有你陪/, '6. 3 2 1 1 -'],
  [/我有一只小毛驴|从来也不骑|手里拿着小皮鞭|心里正得意/, "11 13 55 55 66 61' 5 -"],
  [/心血来潮|骑着去赶集|哗啦啦啦|摔了一身泥/, '44 46 33 33 22 25 1 -'],
  [/拔萝卜|嘿哟嘿哟/, '3 3 2 1 2 3 1 -'],
  [/拔不动|老太婆|小姑娘|小黄狗|小花猫/, '5 5 3 2 1 2 3 -'],
  [/祝你生日快乐|生日快乐/, '5.5. 6. 5. 1 7. -'],
  [/找呀找呀找朋友/, '5 6 5 6 5 6 5'],
  [/找到一个好朋友/, "5 1' 7 6 5 3 5"],
  [/敬个礼呀|握握手/, '6 5 4 3 2 5 3'],
  [/你是我的好朋友/, '5 3 2 3 1 -'],
  [/新年好呀|祝贺大家新年好/, '11 1 5. 33 3 1 13 5 5 43 2 -'],
  [/我们唱歌|我们跳舞/, '23 4 4 32 3 1 13 2 5. 7.2 1 -'],
  [/我是一个粉刷匠|粉刷本领强/, '53 53 53 1 24 32 5 -'],
  [/把那新房子|刷得很漂亮|哎呀我的小鼻子|变呀变了样/, '53 53 53 1 24 32 1 -'],
  [/刷了房顶又刷墙|刷子飞舞忙/, '22 44 31 5 24 32 5 -'],
  [/太阳当空照|花儿对我笑/, '1 2 3 1 5 6 5 6 5 3'],
  [/小鸟说早早早|背上小书包/, '6 5 3 2 3 1 5. 6. 1 2 3 2 1 -'],
  [/小兔子乖乖|把门儿开开/, '5 3 5 3 5 6 5 3 2 3'],
  [/快点儿开开|我要进来/, '5 3 2 1 2 3 2 1 -'],
  [/不开不开我不开|妈妈没回来/, '1 2 3 5 6 5 3 2 3 5 3 2 1 -'],
  [/丢呀丢呀丢手绢|放在小朋友的后边/, '5 6 5 3 5 3 2 1 2 3 5 6 5 -'],
  [/大家不要告诉他|快点快点捉住他/, '6 5 3 2 3 5 3 2 1 2 3 1 -'],
  [/听我说谢谢你|温暖了四季/, '3 2 1 2 3 5 3 2 1 6. 1 2 3 2 -'],
  [/谢谢你感谢有你|世界更美丽/, '5 3 2 1 2 3 5 6 5 3 2 1 -'],
  [/洋娃娃和小熊跳舞|跳呀跳呀一二一/, '1 2 3 4 5 5 54 3 4 4 43 2 1 3 5 -'],
  [/春天在哪里/, '5 3 5 3 1 - 6 5 3 5 2 -'],
  [/青翠的山林里/, '3 5 6 5 3 2 1 2 3 5 -'],
  [/一棵葡萄树|绿地刚发芽/, '5 5 3 5 6 5 3 2 1 2 3 5 3 2 1 -'],
  [/重重的壳呀|一步一步地往上爬/, '3 5 6 6 5 3 2 3 5 3 2 1 2 3 1 -'],
  [/abcdefg|hijklmn/i, '1 1 5 5 6 6 5 - 4 4 3 3 2 2 1 -'],
];

function normalizeLyric(text: string): string {
  return (text || '').replace(/[\s，,。！？!?、~～·…\-—]+/g, '');
}

/** 仅按歌词正文匹配本地高频儿歌真实简谱；未命中返回 null，交给 AI 现场查谱 */
export function matchKnownSongNotes(lyric: string): MelodyNote[] | null {
  const norm = normalizeLyric(lyric);
  if (!norm) return null;
  for (const [re, jianpu] of KNOWN_SONG_JIANPU) {
    if (re.test(norm)) {
      const notes = parseJianpuToNotes(jianpu);
      if (notes.length > 0) return notes;
    }
  }
  return null;
}

/** 兼容旧调用：返回频率数组 */
export function matchKnownSongMelody(text: string): number[] | null {
  const notes = matchKnownSongNotes(text);
  return notes ? notes.filter((n) => n.freq > 0).map((n) => Math.round(n.freq)) : null;
}

/** 保留兼容：未命中本地曲库时返回一段轻快五声音阶伴奏 */
export function matchSongMelody(text: string): number[] {
  return matchKnownSongMelody(text) ?? [523, 587, 659, 784, 659, 523];
}

/** 构造极短查谱提示词：让大模型为任意歌曲的这一句歌词返回一行简谱 */
export function buildJianpuPrompt(lyric: string, context?: string): string {
  return [
    '你是专业音乐老师。请写出下面这句歌词对应的真实主旋律简谱（移调到 C 大调）。',
    context?.trim() ? `歌曲/前句参考：${context.trim().slice(0, 80)}` : '',
    `要配曲调的这句歌词：${lyric.trim()}`,
    "严格规则：只输出一行用空格隔开的简谱，不要输出歌名、调号(如1=C)、拍号(如4/4)或任何汉字解释。中音用 1-7，高音加撇如 1'，低音加点如 5.，延音用 -，休止用 0。例如：6 5 3 5 1' 6 5 -",
  ]
    .filter(Boolean)
    .join('\n');
}

/** 把「请跟我一起读 / 正文 / 轮到你读啦」拆开，普通欢迎语返回 null 保持常规气泡 */
export function splitReadingBubble(content: string): ReadingBubbleParts | null {
  const lines = (content || '')
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return null;

  let lead = '';
  let tail = '';
  const body = [...lines];

  if (body.length >= 2 && READING_LEAD_RE.test(body[0])) {
    lead = body.shift()!;
  }
  if (body.length >= 2 && READING_TAIL_RE.test(body[body.length - 1])) {
    tail = body.pop()!;
  }
  if (!lead && !tail) return null;
  const readText = body.join(' ').trim();
  if (!readText) return null;
  return { lead, readText, tail };
}

export function buildAiStagePlanPrompt(kind: PciStageKind, kidText: string, aiReply?: string): string {
  return [
    '你是资深 PCI（游戏与生活文化介入）儿童游戏设计师。',
    `当前类目重点：${KIND_PCI_FOCUS[kind]}。`,
    `刚才孩子/家长说：「${kidText.trim()}」`,
    aiReply?.trim() ? `AI 伙伴刚回复：「${aiReply.trim().slice(0, 140)}」` : '',
    '请紧扣这个随机游戏本身，设计一套【刚好 3 步】的可点击互动演示剧本：',
    '- 第 1 步：进入游戏、建立共同注意；',
    '- 第 2 步：制造好玩的停顿（故意停 2 秒等孩子看过来/出声/伸手）；',
    '- 第 3 步：爆发好玩结果、欢呼并自然引出下一轮。',
    '严格只输出一个 JSON 对象，不要任何解释或多余文字，格式如下：',
    '{"title":"游戏名(8字内)","goal":"本局PCI核心目标(12字内)","steps":[{"emoji":"1个贴切emoji","action":"步骤动作名(4-10字)","cue":"对孩子说的一句短口令(24字内)","tip":"给家长的PCI一句话提示(28字内)"}]}',
  ]
    .filter(Boolean)
    .join('\n');
}

export function parseAiStagePlan(raw: string): AiStagePlan | null {
  if (!raw || typeof raw !== 'string') return null;
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : raw).trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1)) as Partial<AiStagePlan>;
    const title = typeof parsed.title === 'string' ? parsed.title.trim() : '';
    const goal = typeof parsed.goal === 'string' ? parsed.goal.trim() : '';
    if (!title || !Array.isArray(parsed.steps) || parsed.steps.length < 3) return null;
    const steps: AiStageStep[] = [];
    for (const item of parsed.steps.slice(0, 3)) {
      if (!item || typeof item !== 'object') return null;
      const s = item as Partial<AiStageStep>;
      const emoji = typeof s.emoji === 'string' && s.emoji.trim() ? s.emoji.trim() : '✨';
      const action = typeof s.action === 'string' ? s.action.trim() : '';
      const cue = typeof s.cue === 'string' ? s.cue.trim() : '';
      const tip = typeof s.tip === 'string' ? s.tip.trim() : '';
      if (!action || !cue) return null;
      steps.push({ emoji, action, cue, tip: tip || '跟随孩子节奏，停 2 秒等眼神回应。' });
    }
    return { title, goal: goal || 'PCI 互动游戏', steps };
  } catch {
    return null;
  }
}
