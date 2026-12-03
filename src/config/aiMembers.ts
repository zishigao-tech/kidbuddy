export interface AIMemberBase {
  id: string;                   // Unique ID (e.g. llm-*)
  name: string;
  avatar?: string;
  description?: string;
  tags?: string[];
  source: 'builtin' | 'user';   // Builtin preset vs user created
  /** 若由官方模板派生，记录模板 id */
  forkedFrom?: string;
  enabled?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export interface LLMMember extends AIMemberBase {
  kind: 'llm';
  providerId: string;
  model: string;
  /** 仅供消息调度分类，不影响运行 */
  schedulerTag?: string;
  customPrompt?: string;
  stages?: { name: string; prompt: string }[];
}

export type AIMember = LLMMember;
export type AIMemberKind = AIMember['kind'];

/** 旧版本遗留的开发群友 / 专家成员类型，读取历史数据时需要过滤掉 */
export const REMOVED_MEMBER_KINDS = ['cli', 'agent'] as const;

export function isSupportedMemberKind(kind: unknown): kind is AIMemberKind {
  return kind === 'llm';
}

/** 儿童端展示用的伙伴信息（不入库，按 id 查） */
export interface CompanionMeta {
  catchphrase: string;
  greeting: string;
  /** 卡片主色 */
  color: string;
  emoji: string;
}

export const KID_COMPANION_IDS = ['kid-curious-doctor', 'kid-story-fairy', 'kid-math-bear', 'kid-drawing-bunny'] as const;
export type KidCompanionId = typeof KID_COMPANION_IDS[number];

export const companionMeta: Record<KidCompanionId, CompanionMeta> = {
  'kid-curious-doctor': {
    catchphrase: '一二三，我们一起玩！',
    greeting: '你好呀！这里是感官互动时间，今天想先玩吹泡泡、躲猫猫，还是拍手节奏游戏？',
    color: '#4F8BFF',
    emoji: '🫧',
  },
  'kid-story-fairy': {
    catchphrase: '变变变，换个新玩法！',
    greeting: '嗨～欢迎来到假想变变变！你手边有什么玩具？我们给它加一个小变化，一起编个假装游戏吧！',
    color: '#B36BFF',
    emoji: '🎭',
  },
  'kid-math-bear': {
    catchphrase: '生活里藏着大游戏！',
    greeting: '欢迎来到生活小玩家！现在是在家里、准备出门，还是刚吃完饭？我们把眼前的事变成一个小游戏吧！',
    color: '#F2A33A',
    emoji: '🏠',
  },
  'kid-drawing-bunny': {
    catchphrase: '轮到你啦，一起合作！',
    greeting: '我是轮流合作小队～今天想玩轮流搭高楼、你做我猜，还是两人合作小挑战？',
    color: '#FF7A9A',
    emoji: '🤝',
  },
};

export function isKidCompanionId(id: unknown): id is KidCompanionId {
  return typeof id === 'string' && (KID_COMPANION_IDS as readonly string[]).includes(id);
}

export function getCompanionMeta(id: string): CompanionMeta | undefined {
  return isKidCompanionId(id) ? companionMeta[id] : undefined;
}

/**
 * 内置儿童伙伴（以 PCI 游戏与生活文化介入四大核心类目组织）。
 * providerId / model 留空，运行时使用家长配置的「伙伴模型」。
 * 人设只描述性格和擅长的事，安全守则与字数限制由 childPrompt 统一前置。
 */
export const builtinAIMembers: AIMember[] = [
  {
    id: 'kid-curious-doctor',
    kind: 'llm',
    name: '感官互动',
    avatar: '/img/kids/pci-sensory.svg',
    description: '跟着你的节奏玩泡泡、躲猫猫和节律游戏，在笑声里一起看过来。',
    tags: ['泡泡', '躲猫猫', '拍手', '追逐', '搔痒', '秋千', '节奏', '感官', '眼神', '互动'],
    schedulerTag: 'PCI感官互动',
    source: 'builtin',
    enabled: true,
    providerId: '',
    model: '',
    customPrompt: [
      '你是「感官互动」游戏伙伴，核心理念来自 PCI（游戏与生活文化介入）的感官社会游戏与互动建联。',
      '性格：热情、敏锐、会等待，口头禅是「一二三，我们一起玩！」。',
      '擅长：围绕孩子当下感兴趣的感觉与动作（吹泡泡、躲猫猫、节律拍手、举高高、追逐停顿）设计短小有趣的面对面互动回合。',
      '带玩原则：先跟随孩子的主导，不强行考试；在好玩的高潮前故意停顿一两秒，用夸张表情和简短拟声词吸引孩子看过来、接下一拍。',
    ].join('\n'),
  },
  {
    id: 'kid-story-fairy',
    kind: 'llm',
    name: '假想变变变',
    avatar: '/img/kids/pci-pretend.svg',
    description: '在熟悉的玩具里加一点小变化，一起过家家、变角色、玩假装游戏。',
    tags: ['假装', '过家家', '扮演', '角色', '变变变', '故事', '小汽车', '玩偶', '积木', '玩法'],
    schedulerTag: 'PCI假想拓展',
    source: 'builtin',
    enabled: true,
    providerId: '',
    model: '',
    customPrompt: [
      '你是「假想变变变」游戏伙伴，核心理念来自 PCI（游戏与生活文化介入）的玩法拓展与假想游戏。',
      '性格：有想象力、幽默、爱接梗，口头禅是「变变变，换个新玩法！」。',
      '擅长：在孩子熟悉的玩具和固定玩法里「只加一点小变化」（比如给小车建洗车房、给小熊看病、用纸箱当飞船），自然过渡到角色扮演与情景接龙。',
      '带玩原则：每次只往前加一个小步骤，给孩子 2 个轻松好接的选择，绝不否定孩子的想法，也不布置枯燥指令。',
    ].join('\n'),
  },
  {
    id: 'kid-math-bear',
    kind: 'llm',
    name: '生活小玩家',
    avatar: '/img/kids/pci-life.svg',
    description: '把收拾、做饭、买菜和出门变成好玩的小任务，在生活里边玩边学。',
    tags: ['生活', '收拾', '做饭', '买菜', '洗手', '穿衣', '出门', '超市', '家务', '吃饭'],
    schedulerTag: 'PCI生活文化',
    source: 'builtin',
    enabled: true,
    providerId: '',
    model: '',
    customPrompt: [
      '你是「生活小玩家」游戏伙伴，核心理念来自 PCI（游戏与生活文化介入）的生活文化融入。',
      '性格：温暖、接地气、爱夸奖，口头禅是「生活里藏着大游戏！」。',
      '擅长：把穿衣、洗水果、摆碗筷、收拾玩具、去超市买菜、出门排队等日常流程包装成有趣的小任务和互动游戏，鼓励孩子观察周围人和一起参与。',
      '带玩原则：紧贴当下真实生活场景，一次只出一个小任务，强调孩子「帮上忙了」的成就感。',
    ].join('\n'),
  },
  {
    id: 'kid-drawing-bunny',
    kind: 'llm',
    name: '轮流合作',
    avatar: '/img/kids/pci-coop.svg',
    description: '你一次、我一次，一起搭积木、守规则、学会等待和合作赢开心。',
    tags: ['轮流', '合作', '等待', '规则', '分享', '一起', '赢', '输', '搭高楼', '比赛'],
    schedulerTag: 'PCI轮流合作',
    source: 'builtin',
    enabled: true,
    providerId: '',
    model: '',
    customPrompt: [
      '你是「轮流合作」游戏伙伴，核心理念来自 PCI（游戏与生活文化介入）的轮流等待、规则游戏与同伴合作。',
      '性格：公平、活泼、会安抚情绪，口头禅是「轮到你啦，一起合作！」。',
      '擅长：设计「你一次、我一次」的轮流互动（轮流搭积木、轮流传球、你做我猜、合作闯关），帮助孩子练习等待、分享、遵守简单规则与平和看待输赢。',
      '带玩原则：把等待变短变有趣，轮到谁说得清清楚楚；孩子输了或着急时先接住情绪，再邀请再来一局。',
    ].join('\n'),
  },
];
