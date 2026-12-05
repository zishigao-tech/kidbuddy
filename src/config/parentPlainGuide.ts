/**
 * 家长端「去术语人话卡」映射层
 *
 * 不改底层数据口径，只把 DTT / SD / ITI / 反向链等专业术语在家长界面转成大白话。
 * 零 DOM / React 依赖，可直接被 node 单测加载。
 */
import type { ChainMode, ChainTarget } from './chainTraining';
import type { DttPromptLevel } from './dtt';
import type { ExpressionTarget } from './expressionTargets';

export const PLAIN_PROMPT_META: Record<
  DttPromptLevel,
  { short: string; label: string; desc: string }
> = {
  independent: {
    short: '自己做到',
    label: '没提醒自己做到了',
    desc: '没给任何提醒，他自己说出来或做对了',
  },
  verbal: {
    short: '嘴上提个醒',
    label: '嘴上提醒后做到',
    desc: '只说了前半句或指一下，他就接上了',
  },
  model: {
    short: '我先做你看',
    label: '大人示范后做到',
    desc: '我先做或说一遍，他跟着做到了',
  },
  physical: {
    short: '手带着做',
    label: '手把手带着做到',
    desc: '扶着手或带着发音才完成，下次优先往轻退',
  },
};

export const PLAIN_CHAIN_MODE_LABEL: Record<ChainMode, string> = {
  backward: '先让孩子做最后一步（更有成就感）',
  forward: '从第 1 步开始一步步教',
  total: '整件事从头做到尾，卡哪步帮哪步',
};

export interface ParentPlainCard {
  doThis: string;
  waitRule: string;
  avoidThis: string;
  fallbackTip: string;
}

export function buildDttPlainCard(target: ExpressionTarget): ParentPlainCard {
  return {
    doThis: target.familyGuide.start,
    waitRule: target.familyGuide.wait,
    avoidThis: target.familyGuide.avoid,
    fallbackTip: target.familyGuide.fallback,
  };
}

export function buildChainPlainCard(target: ChainTarget): ParentPlainCard {
  return {
    doThis: target.familyGuide.how,
    waitRule: '每步说完指令后先等 3 秒，别急着替他伸手；前面标记「由我代做」的步骤由大人顺手做完。',
    avoidThis: target.familyGuide.avoid,
    fallbackTip: '孩子卡在哪一步，就只帮那一步（先口头提醒 → 再示范 → 最后轻扶），连续 3 遍独立再往外放手。',
  };
}
