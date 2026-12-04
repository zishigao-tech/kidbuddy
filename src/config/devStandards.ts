/**
 * 中国特殊教育课程标准 × 儿童发展心理学分阶段量表对照表
 *
 * 依据两套公开体系建立索引（不抄录任何量表版权原题，仅标明对应课标领域、发展能区与月龄参考）：
 * 1. 教育部《培智学校义务教育课程标准（2016年版）》：
 *    生活语文 / 生活数学 / 生活适应 / 劳动技能（分低段 1–3 年级、中段 4–6 年级、高段 7–9 年级）
 * 2. 儿童发展心理学分阶段量表（四表参照，以 VB-MAPP 作为主分级）：
 *    - VB-MAPP（主分级）：L1 0–18 月 / L2 18–30 月 / L3 30–48 月+
 *    - 儿心量表（0–6 岁儿童神经心理发育量表）：大运动 / 精细动作 / 适应能力 / 语言 / 社会行为
 *    - 格塞尔发展量表（Gesell）：适应性 / 大运动 / 精细动作 / 语言 / 个人-社交
 *    - PEP-3 心理教育评定量表（孤独症儿童专用）：认知(CVP) / 表达性语言(EL) / 理解性语言(RL) /
 *      精细动作(FM) / 粗大动作(GM) / 视觉动作模仿(VMI) / 情感表达(AE) / 社交互动(SR) / 个人自理(PSC)
 *
 * 纯数据模块，无运行时外部依赖，可被 Node 单测直接加载。
 */

export type DevStageLevel = 1 | 2 | 3;

export type PeizhiSubject = '生活语文' | '生活数学' | '生活适应' | '劳动技能';

export type PeizhiGradeBand = '低段' | '中段' | '高段';

export interface DevStageMeta {
  level: DevStageLevel;
  code: 'L1' | 'L2' | 'L3';
  emoji: string;
  label: string;
  months: string;
  hint: string;
}

/** 主分级：VB-MAPP 三个发展阶段 */
export const DEV_STAGES: DevStageMeta[] = [
  {
    level: 1,
    code: 'L1',
    emoji: '🌱',
    label: 'L1 · 0–18月',
    months: '0–18 月',
    hint: '启蒙萌芽：发声、共同注意、手势/单词请求、动作模仿与早期自理',
  },
  {
    level: 2,
    code: 'L2',
    emoji: '🌿',
    label: 'L2 · 18–30月',
    months: '18–30 月',
    hint: '扩展联结：配对分类、特征功能、短句指令、基础问答与居家自理',
  },
  {
    level: 3,
    code: 'L3',
    emoji: '🌳',
    label: 'L3 · 30–48月+',
    months: '30–48 月+',
    hint: '综合泛化：连续叙事、时间数量因果、安全应急与社会适应',
  },
];

export function isDevStageLevel(value: unknown): value is DevStageLevel {
  return value === 1 || value === 2 || value === 3;
}

export function devStageMeta(level: DevStageLevel): DevStageMeta {
  return DEV_STAGES.find((s) => s.level === level) ?? DEV_STAGES[0];
}

export interface TargetStandard {
  /** 主分级：VB-MAPP 阶段 1 / 2 / 3 */
  vbStage: DevStageLevel;
  /** VB-MAPP 简标 */
  vbTag: string;
  /** 典型发展月龄参考（跨龄儿童按能力阶段选，不按实际年龄硬套） */
  ageMonths: string;
  /** 教育部《培智学校义务教育课程标准（2016年版）》对照 */
  peizhi: {
    subject: PeizhiSubject;
    gradeBand: PeizhiGradeBand;
    topic: string;
    /** 卡片短标，如「生活语文·低段」 */
    short: string;
  };
  /** 0–6 岁儿心量表参考 */
  erxin: string;
  /** 格塞尔发展量表 Gesell 参考 */
  gesell: string;
  /** PEP-3 心理教育评定量表参考 */
  pep3: string;
}

const pz = (
  subject: PeizhiSubject,
  gradeBand: PeizhiGradeBand,
  topic: string,
): TargetStandard['peizhi'] => ({
  subject,
  gradeBand,
  topic,
  short: `${subject}·${gradeBand}`,
});

export const TARGET_STANDARDS: Record<string, TargetStandard> = {
  // =========================================================================
  // 说说小课堂 · B 段（0–3 岁）
  // =========================================================================
  B1: {
    vbStage: 1,
    vbTag: 'Echoic L1',
    ageMonths: '6–12 月',
    peizhi: pz('生活语文', '低段', '倾听与说话·互动发声与语音模仿'),
    erxin: '语言能区 · 6–12 月（发声与音节串联）',
    gesell: '语言能区 · 语音互动与重复发声',
    pep3: '表达性语言 (EL) · 沟通前发声',
  },
  B2: {
    vbStage: 1,
    vbTag: 'Social L1',
    ageMonths: '9–15 月',
    peizhi: pz('生活语文', '低段', '倾听与说话·目光追随与共同关注'),
    erxin: '社会行为能区 · 9–15 月（共同注意与回应）',
    gesell: '个人-社交能区 · 追视指向与分享注意',
    pep3: '社交互动 (SR) · 共同注意',
  },
  B3: {
    vbStage: 1,
    vbTag: 'Mand L1',
    ageMonths: '10–18 月',
    peizhi: pz('生活语文', '低段', '倾听与说话·使用非言语手势表达意愿'),
    erxin: '语言 / 社会行为能区 · 10–18 月（指示与拒绝手势）',
    gesell: '个人-社交 / 语言能区 · 沟通性手势',
    pep3: '表达性语言 (EL) / 社交互动 (SR) · 手势请求',
  },
  B4: {
    vbStage: 1,
    vbTag: 'Listener L1',
    ageMonths: '10–18 月',
    peizhi: pz('生活语文', '低段', '倾听与说话·回应呼唤与听懂日常单步指令'),
    erxin: '语言能区 · 10–18 月（听名回应与单步指令理解）',
    gesell: '语言能区 · 言语理解基础',
    pep3: '理解性语言 (RL) · 听觉回应与单步指令',
  },
  B5: {
    vbStage: 1,
    vbTag: 'Mand L1',
    ageMonths: '12–18 月',
    peizhi: pz('生活语文', '低段', '倾听与说话·用词语主动表达基本需求'),
    erxin: '语言能区 · 12–18 月（有意义单词表达需求）',
    gesell: '语言能区 · 首个功能性词语',
    pep3: '表达性语言 (EL) · 功能性命名与请求',
  },

  // =========================================================================
  // 说说小课堂 · G 段（3–6 岁）
  // =========================================================================
  G1: {
    vbStage: 1,
    vbTag: 'Tact L1',
    ageMonths: '15–24 月',
    peizhi: pz('生活语文', '低段', '识字与说话·指认并说出常见物品与动作名称'),
    erxin: '语言能区 · 15–24 月（常见名词/动词命名）',
    gesell: '语言能区 · 实物与图片命名',
    pep3: '表达性语言 (EL) · 词汇命名',
  },
  G2: {
    vbStage: 2,
    vbTag: 'Linguistic L2',
    ageMonths: '24–36 月',
    peizhi: pz('生活语文', '低段', '倾听与说话·说完整短句描述眼前事物'),
    erxin: '语言能区 · 24–36 月（双词至简单完整句）',
    gesell: '语言能区 · 短句组合表达',
    pep3: '表达性语言 (EL) · 句法结构扩展',
  },
  G3: {
    vbStage: 2,
    vbTag: 'Listener L2',
    ageMonths: '24–36 月',
    peizhi: pz('生活语文', '低段', '倾听与说话·按顺序听懂并执行两步口头指令'),
    erxin: '语言 / 适应能力能区 · 24–36 月（连续两步指令）',
    gesell: '语言 / 适应性能区 · 顺序听觉执行',
    pep3: '理解性语言 (RL) · 两步连续指令',
  },
  G4: {
    vbStage: 2,
    vbTag: 'Intraverbal L2',
    ageMonths: '30–42 月',
    peizhi: pz('生活语文', '低段', '倾听与说话·回答简单疑问并主动发问'),
    erxin: '语言能区 · 30–42 月（问答对话与主动提问）',
    gesell: '语言能区 · 疑问词理解与应答',
    pep3: '表达性语言 (EL) / 理解性语言 (RL) · 问答互动',
  },
  G5: {
    vbStage: 2,
    vbTag: 'Mand/Social L2',
    ageMonths: '30–48 月',
    peizhi: pz('生活语文', '中段', '口语交际·礼貌问候、请求、求助与拒绝'),
    erxin: '社会行为 / 语言能区 · 30–48 月（情境语用沟通）',
    gesell: '个人-社交能区 · 日常社交用语',
    pep3: '社交互动 (SR) / 表达性语言 (EL) · 实用沟通',
  },

  // =========================================================================
  // 说说小课堂 · K 段（6–12 岁）
  // =========================================================================
  K1: {
    vbStage: 3,
    vbTag: 'Intraverbal L3',
    ageMonths: '42–60 月',
    peizhi: pz('生活语文', '中段', '口语交际·按要素连贯讲述经历的一件事'),
    erxin: '语言能区 · 42–60 月（连贯叙述事件经过）',
    gesell: '语言能区 · 叙事与时间串联',
    pep3: '表达性语言 (EL) / 认知 (CVP) · 连续叙事',
  },
  K2: {
    vbStage: 2,
    vbTag: 'Mand L2',
    ageMonths: '30–48 月',
    peizhi: pz('生活适应', '低段', '自我保护与交往·用语言明确拒绝与维护物品边界'),
    erxin: '社会行为能区 · 30–48 月（规则边界与言语拒绝）',
    gesell: '个人-社交能区 · 自我主张与冲突处理',
    pep3: '社交互动 (SR) / 情感表达 (AE) · 恰当拒绝',
  },
  K3: {
    vbStage: 2,
    vbTag: 'Mand L2',
    ageMonths: '36–54 月',
    peizhi: pz('生活适应', '中段', '社会交往·遇到困难主动寻找合适对象求助'),
    erxin: '社会行为能区 · 36–54 月（主动寻求成人协助）',
    gesell: '个人-社交能区 · 情境求助能力',
    pep3: '社交互动 (SR) / 表达性语言 (EL) · 主动求助',
  },
  K4: {
    vbStage: 3,
    vbTag: 'Intraverbal L3',
    ageMonths: '48–72 月',
    peizhi: pz('生活语文', '中段', '倾听与说话·听清口头通知并准确转述关键信息'),
    erxin: '语言 / 适应能力能区 · 48–72 月（听觉工作记忆与复述）',
    gesell: '语言 / 适应性能区 · 信息保持与转述',
    pep3: '理解性语言 (RL) / 认知 (CVP) · 听觉记忆复述',
  },
  K5: {
    vbStage: 3,
    vbTag: 'Intraverbal L3',
    ageMonths: '60–84 月',
    peizhi: pz('生活语文', '高段', '口语交际·电话或当面清晰说清身份、位置与需求'),
    erxin: '语言 / 社会行为能区 · 60 月+（脱境信息完整表达）',
    gesell: '语言 / 个人-社交能区 · 远距沟通表达',
    pep3: '表达性语言 (EL) / 社交互动 (SR) · 功能沟通泛化',
  },

  // =========================================================================
  // 认知理解 · C 系列（15 个目标）
  // =========================================================================
  C1: {
    vbStage: 2,
    vbTag: 'VP-MTS L2',
    ageMonths: '15–24 月',
    peizhi: pz('生活数学', '低段', '前数学概念·相同实物与图片一一配对'),
    erxin: '适应能力能区 · 15–24 月（相同物体视觉配对）',
    gesell: '适应性能区 · 视觉辨别与配对',
    pep3: '认知 (CVP) · 视觉配对',
  },
  C2: {
    vbStage: 2,
    vbTag: 'VP-MTS L2',
    ageMonths: '18–30 月',
    peizhi: pz('生活数学', '低段', '前数学概念·不同样式的同类物品配对'),
    erxin: '适应能力能区 · 18–30 月（非完全相同同类匹配）',
    gesell: '适应性能区 · 概念泛化配对',
    pep3: '认知 (CVP) · 视觉类别匹配',
  },
  C13: {
    vbStage: 1,
    vbTag: 'Imitation L1',
    ageMonths: '9–18 月',
    peizhi: pz('生活适应', '低段', '感知与动作·观察并模仿身体及物品操作动作'),
    erxin: '大运动 / 精细动作能区 · 9–18 月（动作与操作模仿）',
    gesell: '大运动 / 适应性能区 · 动作模仿',
    pep3: '视觉动作模仿 (VMI) · 单步至两步动作模仿',
  },
  C3: {
    vbStage: 2,
    vbTag: 'LR L2',
    ageMonths: '24–36 月',
    peizhi: pz('生活数学', '低段', '分类与整理·按共同类别归类常见物品'),
    erxin: '适应能力能区 · 24–36 月（物品归类归纳）',
    gesell: '适应性能区 · 概念分类',
    pep3: '认知 (CVP) · 类别归属',
  },
  C4: {
    vbStage: 2,
    vbTag: 'LRFFC L2',
    ageMonths: '24–36 月',
    peizhi: pz('生活数学', '低段', '图形与特征·辨认并按颜色挑选常见物品'),
    erxin: '适应能力能区 · 24–36 月（基本颜色辨识）',
    gesell: '适应性能区 · 颜色配对与指认',
    pep3: '认知 (CVP) / 理解性语言 (RL) · 颜色特征识别',
  },
  C5: {
    vbStage: 2,
    vbTag: 'LRFFC L2',
    ageMonths: '24–36 月',
    peizhi: pz('生活数学', '低段', '图形与几何·辨认圆形、方形、三角形等常见图形'),
    erxin: '适应能力 / 精细动作能区 · 24–36 月（几何形状辨识）',
    gesell: '适应性能区 · 形状辨别与嵌入',
    pep3: '认知 (CVP) · 几何图形理解',
  },
  C6: {
    vbStage: 2,
    vbTag: 'LRFFC L2',
    ageMonths: '24–42 月',
    peizhi: pz('生活适应', '低段', '认识生活用品·理解常见日用品的用途'),
    erxin: '语言 / 适应能力能区 · 24–42 月（物品功能理解）',
    gesell: '语言 / 适应性能区 · 用途指认',
    pep3: '理解性语言 (RL) / 认知 (CVP) · 物品功能辨识',
  },
  C7: {
    vbStage: 2,
    vbTag: 'LR L2',
    ageMonths: '30–42 月',
    peizhi: pz('生活数学', '低段', '空间方位·辨认上下、里外、前后等基本方位'),
    erxin: '适应能力 / 语言能区 · 30–42 月（空间方位理解）',
    gesell: '适应性能区 · 空间关系定位',
    pep3: '理解性语言 (RL) / 认知 (CVP) · 方位指令',
  },
  C14: {
    vbStage: 2,
    vbTag: 'LRFFC L2',
    ageMonths: '30–48 月',
    peizhi: pz('生活适应', '低段', '自我认知与情绪·辨认高兴、难过、生气、害怕等基本情绪'),
    erxin: '社会行为能区 · 30–48 月（表情与基本情绪识别）',
    gesell: '个人-社交能区 · 情绪理解与共情萌芽',
    pep3: '情感表达 (AE) / 社交互动 (SR) · 情绪识别',
  },
  C8: {
    vbStage: 3,
    vbTag: 'Math L3',
    ageMonths: '36–54 月',
    peizhi: pz('生活数学', '低段', '数的认识·10 以内手口一致点数与按数取物'),
    erxin: '适应能力能区 · 36–54 月（点数与一一对应）',
    gesell: '适应性能区 · 数概念与按数取物',
    pep3: '认知 (CVP) · 计数与数量对应',
  },
  C9: {
    vbStage: 3,
    vbTag: 'LRFFC L3',
    ageMonths: '36–54 月',
    peizhi: pz('生活数学', '低段', '常见的量·比较物体大小、长短与多少'),
    erxin: '适应能力能区 · 36–54 月（相对大小长短比较）',
    gesell: '适应性能区 · 维度比较判断',
    pep3: '认知 (CVP) · 相对属性比较',
  },
  C10: {
    vbStage: 3,
    vbTag: 'VP-MTS L3',
    ageMonths: '42–60 月',
    peizhi: pz('生活数学', '中段', '规律与序列·按大小或规律依次排列'),
    erxin: '适应能力能区 · 42–60 月（序列排列与规律延续）',
    gesell: '适应性能区 · 序列建构',
    pep3: '认知 (CVP) · 序列与规律推理',
  },
  C11: {
    vbStage: 3,
    vbTag: 'LRFFC L3',
    ageMonths: '42–60 月',
    peizhi: pz('生活数学', '中段', '分类与比较·找出同类特征与不同之处'),
    erxin: '适应能力 / 语言能区 · 42–60 月（异同辨析）',
    gesell: '适应性能区 · 比较与辨异',
    pep3: '认知 (CVP) · 同异属性判断',
  },
  C12: {
    vbStage: 3,
    vbTag: 'LRFFC L3',
    ageMonths: '48–72 月',
    peizhi: pz('生活语文', '中段', '思维与表达·理解日常因果关系与排除推理'),
    erxin: '适应能力 / 语言能区 · 48–72 月（因果逻辑推理）',
    gesell: '适应性 / 语言能区 · 问题因果判断',
    pep3: '认知 (CVP) / 理解性语言 (RL) · 因果推理',
  },
  C15: {
    vbStage: 3,
    vbTag: 'Math L3',
    ageMonths: '48–72 月',
    peizhi: pz('生活数学', '中段', '常见的量·认识早中晚、先后时序与整点钟面'),
    erxin: '适应能力能区 · 48–72 月（时间作息与先后概念）',
    gesell: '适应性能区 · 时间顺序与钟面启蒙',
    pep3: '认知 (CVP) · 时序与日常时间认知',
  },

  // =========================================================================
  // 生活小课堂 · A 组（生活技能，12 条链）
  // =========================================================================
  A1: {
    vbStage: 1,
    vbTag: '自理 L1',
    ageMonths: '12–18 月',
    peizhi: pz('生活适应', '低段', '饮食自理·双手稳妥扶杯饮水'),
    erxin: '精细动作 / 社会行为能区 · 12–18 月（用杯饮水）',
    gesell: '精细动作 / 个人-社交能区 · 独立持杯喝水',
    pep3: '个人自理 (PSC) · 饮水自理',
  },
  A2: {
    vbStage: 1,
    vbTag: '自理 L1',
    ageMonths: '9–15 月',
    peizhi: pz('生活适应', '低段', '饮食自理·抓握小块食物送入口中咀嚼'),
    erxin: '精细动作 / 社会行为能区 · 9–15 月（手指抓食）',
    gesell: '精细动作 / 个人-社交能区 · 自主进食萌芽',
    pep3: '个人自理 (PSC) / 精细动作 (FM) · 抓食进食',
  },
  A3: {
    vbStage: 1,
    vbTag: '自理 L1',
    ageMonths: '12–24 月',
    peizhi: pz('生活适应', '低段', '穿衣自理·穿脱衣物时主动伸手抬脚配合'),
    erxin: '社会行为 / 大运动能区 · 12–24 月（穿衣身体配合）',
    gesell: '个人-社交能区 · 穿脱配合动作',
    pep3: '个人自理 (PSC) · 穿衣协作',
  },
  A4: {
    vbStage: 1,
    vbTag: '自理 L1',
    ageMonths: '18–24 月',
    peizhi: pz('生活适应', '低段', '如厕自理·觉察如厕需求并主动表示'),
    erxin: '社会行为能区 · 18–24 月（如厕信号表示）',
    gesell: '个人-社交能区 · 大小便提示表达',
    pep3: '个人自理 (PSC) · 如厕沟通准备',
  },
  A5: {
    vbStage: 2,
    vbTag: '自理 L2',
    ageMonths: '24–36 月',
    peizhi: pz('生活适应', '低段', '个人卫生·按正确步骤独立洗手并擦干'),
    erxin: '社会行为 / 精细动作能区 · 24–36 月（洗手擦干流程）',
    gesell: '个人-社交能区 · 基础卫生习惯',
    pep3: '个人自理 (PSC) · 个人清洁步骤',
  },
  A6: {
    vbStage: 2,
    vbTag: '自理 L2',
    ageMonths: '24–36 月',
    peizhi: pz('劳动技能', '低段', '整理收纳·玩完后将玩具分类归位'),
    erxin: '社会行为能区 · 24–36 月（物品归位整理）',
    gesell: '个人-社交能区 · 听从要求收拾玩具',
    pep3: '个人自理 (PSC) · 居家整理习惯',
  },
  A7: {
    vbStage: 2,
    vbTag: '自理 L2',
    ageMonths: '30–48 月',
    peizhi: pz('生活适应', '低段', '穿衣自理·分辨左右并独立穿脱鞋'),
    erxin: '精细动作 / 社会行为能区 · 30–48 月（穿脱鞋袜）',
    gesell: '个人-社交 / 精细动作能区 · 自主穿脱鞋',
    pep3: '个人自理 (PSC) / 精细动作 (FM) · 穿脱鞋履',
  },
  A12: {
    vbStage: 2,
    vbTag: '劳动 L2',
    ageMonths: '36–54 月',
    peizhi: pz('劳动技能', '低段', '家务劳动·用抹布按序擦净桌面并归位'),
    erxin: '精细动作 / 社会行为能区 · 36–54 月（简单家务参与）',
    gesell: '个人-社交 / 精细动作能区 · 双手协同家务劳动',
    pep3: '个人自理 (PSC) / 精细动作 (FM) · 家务清洁链条',
  },
  A8: {
    vbStage: 3,
    vbTag: '自理 L3',
    ageMonths: '48–72 月',
    peizhi: pz('生活适应', '中段', '个人卫生·挤牙膏、分区域刷牙与漱口'),
    erxin: '精细动作 / 社会行为能区 · 48–72 月（独立刷牙）',
    gesell: '个人-社交能区 · 口腔清洁自理',
    pep3: '个人自理 (PSC) · 日常洗漱流程',
  },
  A9: {
    vbStage: 3,
    vbTag: '劳动 L3',
    ageMonths: '60–84 月',
    peizhi: pz('劳动技能', '中段', '学习整理·对照课表核对并收拾书包'),
    erxin: '适应能力 / 社会行为能区 · 60 月+（按清单计划整理）',
    gesell: '适应性 / 个人-社交能区 · 学龄物品自我管理',
    pep3: '个人自理 (PSC) / 认知 (CVP) · 任务核对执行',
  },
  A10: {
    vbStage: 3,
    vbTag: '适应 L3',
    ageMonths: '72–96 月',
    peizhi: pz('生活数学', '中段', '人民币与购物·20 元以内选购、付款与核对找零'),
    erxin: '适应能力 / 社会行为能区 · 6 岁+（社区购物与钱币使用）',
    gesell: '适应性 / 个人-社交能区 · 社区功能适应',
    pep3: '认知 (CVP) / 个人自理 (PSC) · 社区实用技能',
  },
  A11: {
    vbStage: 3,
    vbTag: '自理 L3',
    ageMonths: '72–96 月',
    peizhi: pz('生活适应', '高段', '个人卫生·独立完成淋浴清洗与擦干穿衣'),
    erxin: '社会行为 / 大运动能区 · 6 岁+（完整个人洗浴自理）',
    gesell: '个人-社交能区 · 高阶身体卫生自理',
    pep3: '个人自理 (PSC) · 独立个人照料',
  },

  // =========================================================================
  // 生活小课堂 · P 组（解决问题与安全适应，6 条链）
  // =========================================================================
  P1: {
    vbStage: 1,
    vbTag: 'Mand L1',
    ageMonths: '10–18 月',
    peizhi: pz('生活适应', '低段', '需求沟通·够不到时主动引导成人协助'),
    erxin: '社会行为能区 · 10–18 月（借助成人解决困难）',
    gesell: '个人-社交能区 · 工具性社交求助',
    pep3: '社交互动 (SR) · 早期求助行为',
  },
  P2: {
    vbStage: 2,
    vbTag: 'Listener L2',
    ageMonths: '18–30 月',
    peizhi: pz('生活适应', '低段', '安全与规则·听到制止口令立即停手等待'),
    erxin: '社会行为 / 语言能区 · 18–30 月（遵守禁令与短暂等待）',
    gesell: '个人-社交能区 · 行为抑制与规则响应',
    pep3: '理解性语言 (RL) / 社交互动 (SR) · 规则界限服从',
  },
  P3: {
    vbStage: 2,
    vbTag: 'Mand L2',
    ageMonths: '24–36 月',
    peizhi: pz('生活适应', '低段', '社会交往·遇阻时停下发脾气并开口说「帮我」'),
    erxin: '语言 / 社会行为能区 · 24–36 月（用言语替代哭闹求助）',
    gesell: '个人-社交 / 语言能区 · 言语求助替代',
    pep3: '表达性语言 (EL) / 情感表达 (AE) · 替代性求助',
  },
  P4: {
    vbStage: 2,
    vbTag: 'Social L2',
    ageMonths: '30–48 月',
    peizhi: pz('生活适应', '低段', '人际交往·物品被拿走时用言语协商索回'),
    erxin: '社会行为能区 · 30–48 月（同伴冲突言语应对）',
    gesell: '个人-社交能区 · 物品所有权与同伴协商',
    pep3: '社交互动 (SR) / 情感表达 (AE) · 冲突调节',
  },
  P5: {
    vbStage: 3,
    vbTag: '安全 L3',
    ageMonths: '48–72 月',
    peizhi: pz('生活适应', '中段', '安全防护·与家人走散后原地等待并向穿制服人员求助'),
    erxin: '社会行为能区 · 48–72 月（社区安全与防走失应对）',
    gesell: '个人-社交能区 · 公共场所安全策略',
    pep3: '社交互动 (SR) / 个人自理 (PSC) · 安全自护流程',
  },
  P6: {
    vbStage: 3,
    vbTag: '安全 L3',
    ageMonths: '60–84 月',
    peizhi: pz('生活适应', '高段', '安全与应急·面对烫伤、停电等突发情况执行安全第一步'),
    erxin: '适应能力 / 社会行为能区 · 60 月+（突发危险第一步反应）',
    gesell: '适应性 / 个人-社交能区 · 应急问题解决',
    pep3: '认知 (CVP) / 个人自理 (PSC) · 应急安全执行',
  },
};

export function getTargetStandard(targetId: string | undefined): TargetStandard | undefined {
  if (!targetId) return undefined;
  return TARGET_STANDARDS[targetId];
}

/** 课时记录 Markdown 导出用的一行对照摘要（放在正文，不改动 meta 块字段） */
export function formatStandardSummary(targetId: string): string {
  const std = TARGET_STANDARDS[targetId];
  if (!std) return '';
  const stage = devStageMeta(std.vbStage);
  return `培智课标：${std.peizhi.short}（${std.peizhi.topic}）｜主分级：VB-MAPP ${stage.code}（${stage.months}，${std.vbTag}）｜发展参考：${std.ageMonths}（儿心：${std.erxin}；Gesell：${std.gesell}；PEP-3：${std.pep3}）`;
}

/** 卡片悬停提示 / 老师备课详情：四量表 + 培智课标完整对照 */
export function formatStandardTooltip(targetId: string): string {
  const std = TARGET_STANDARDS[targetId];
  if (!std) return '';
  const stage = devStageMeta(std.vbStage);
  return [
    `【培智课标（2016）】${std.peizhi.short} · ${std.peizhi.topic}`,
    `【主分级 VB-MAPP】${stage.code}（${stage.months}）· ${std.vbTag}`,
    `【典型月龄参考】${std.ageMonths}（跨龄按能力水平选段）`,
    `【儿心量表 0–6岁】${std.erxin}`,
    `【格塞尔 Gesell】${std.gesell}`,
    `【PEP-3】${std.pep3}`,
  ].join('\n');
}
