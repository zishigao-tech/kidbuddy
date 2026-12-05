/**
 * 先修依赖 DAG 与答错自动回溯引擎
 *
 * 覆盖全部 15 个语言表达目标（B1–K5）与 15 个认知理解目标（C1–C15）：
 * - hard 边：硬前置，当前目标未做到时自动沿未掌握的 hard 边回溯定位卡点
 * - soft 边：软关联，仅作教学参考，不触发强制拦截
 *
 * 零 DOM / React 依赖，可直接被 node 单测加载。
 */
import { EXPRESSION_TARGETS_BY_STAGE } from './expressionTargets';
import { COGNITION_TARGETS_BY_STAGE } from './cognitionTargets';

export type PrereqTrackId = 'expression' | 'cognition';

export interface PrereqEdge {
  from: string;
  to: string;
  strength: 'hard' | 'soft';
  reason: string;
}

const EXPRESSION_EDGES: PrereqEdge[] = [
  { from: 'B1', to: 'B2', strength: 'soft', reason: '对声音和人声有回应，更容易建立共同注意。' },
  { from: 'B2', to: 'B3', strength: 'hard', reason: '先看得到对方和物品，才能用指物或眼神手势来沟通。' },
  { from: 'B2', to: 'B4', strength: 'hard', reason: '建立共同注意后，听到叫名字才更容易转头对接。' },
  { from: 'B1', to: 'B5', strength: 'hard', reason: '开口请求建立在主动发声互动意愿的基础上。' },
  { from: 'B3', to: 'B5', strength: 'hard', reason: '先能用手势指向想要的东西，再一步步过渡到开口要。' },
  { from: 'B5', to: 'G1', strength: 'hard', reason: '先建立「说话有用」的请求动机，再铺开词汇命名。' },
  { from: 'G1', to: 'G2', strength: 'hard', reason: '词汇是句子材料，命名没铺开直接练句长易变成仿说。' },
  { from: 'B4', to: 'G3', strength: 'hard', reason: '听懂叫名字有反应，才能稳定接住两步听者指令。' },
  { from: 'B5', to: 'G3', strength: 'soft', reason: '基础沟通配合有助于提升听指令的响应度。' },
  { from: 'G1', to: 'G4', strength: 'hard', reason: '对话问答没有实物可指，必须排在词汇命名之后。' },
  { from: 'G3', to: 'G4', strength: 'hard', reason: '听懂带顺序的指令是理解问答内容的重要前置。' },
  { from: 'G2', to: 'G5', strength: 'hard', reason: '在语用四类里切换意图，需要先会稳定说出短句。' },
  { from: 'G4', to: 'G5', strength: 'hard', reason: '能一问一答接住话茬，才谈得上发起和维持对话。' },
  { from: 'G2', to: 'K1', strength: 'hard', reason: '说清一件事需要先能稳定把词连成完整短句。' },
  { from: 'G4', to: 'K1', strength: 'hard', reason: '能围绕主题一问一答，才能进一步独立连贯叙事。' },
  { from: 'B5', to: 'K2', strength: 'hard', reason: '表达拒绝与索回，建立在主动表达需求的通路上。' },
  { from: 'G2', to: 'K2', strength: 'hard', reason: '需要用明确短句说清「不要/还给我」，减少肢体抢夺。' },
  { from: 'G5', to: 'K2', strength: 'soft', reason: '多语用场景切换有助于区分礼貌拒绝与请求。' },
  { from: 'B5', to: 'K3', strength: 'hard', reason: '主动求助本质上是向特定人发出请求。' },
  { from: 'G4', to: 'K3', strength: 'hard', reason: '遇到卡住时能听懂并回答对方追问，才能完成求助。' },
  { from: 'G5', to: 'K3', strength: 'soft', reason: '主动发起对话的习惯能加快求助启动。' },
  { from: 'G3', to: 'K4', strength: 'hard', reason: '听清并记住多步口头信息，才能准确转述通知。' },
  { from: 'K1', to: 'K4', strength: 'hard', reason: '先能自己按顺序讲清一件事，再转述别人交代的事。' },
  { from: 'K1', to: 'K5', strength: 'hard', reason: '脱离面对面线索在电话里讲清三要素，需要稳定叙事能力。' },
  { from: 'K3', to: 'K5', strength: 'hard', reason: '电话沟通突发或求助需具备主动求助意识。' },
  { from: 'K4', to: 'K5', strength: 'soft', reason: '复述关键要素的习惯有助于电话里抓重点。' },
];

const COGNITION_EDGES: PrereqEdge[] = [
  { from: 'C13', to: 'C1', strength: 'soft', reason: '基础动作模仿能帮助建立配合与桌面注视习惯。' },
  { from: 'C1', to: 'C2', strength: 'hard', reason: '同类不同样式配对建立在「相同视觉配对」通路上。' },
  { from: 'C2', to: 'C3', strength: 'hard', reason: '先认出不同样式算同类，才能把多件物品归类。' },
  { from: 'C1', to: 'C4', strength: 'hard', reason: '辨认颜色属性前，需先完成基础视觉比对与挑选动作。' },
  { from: 'C2', to: 'C4', strength: 'soft', reason: '忽略样式差异有助于抽取单一颜色特征。' },
  { from: 'C1', to: 'C5', strength: 'hard', reason: '形状特征辨认建立在基础视觉比对能力上。' },
  { from: 'C4', to: 'C5', strength: 'soft', reason: '先练过颜色单一属性，更容易迁移到形状属性。' },
  { from: 'C2', to: 'C6', strength: 'hard', reason: '理解物品功能前，需先认识常见同类物品。' },
  { from: 'C5', to: 'C6', strength: 'soft', reason: '形状线索常辅助判断物品的用途。' },
  { from: 'C1', to: 'C7', strength: 'hard', reason: '理解上下里外方位前，需先建立桌面视觉扫视与听者反应。' },
  { from: 'C13', to: 'C7', strength: 'soft', reason: '身体空间模仿有助于理解方位词。' },
  { from: 'C1', to: 'C8', strength: 'hard', reason: '按数取物需先具备稳定的逐一视觉确认与拿取动作。' },
  { from: 'C3', to: 'C8', strength: 'soft', reason: '会归堆分清物品类别，数数时更不容易混拿。' },
  { from: 'C2', to: 'C9', strength: 'hard', reason: '比较大小长短需要先认出两件属于同一类事物。' },
  { from: 'C5', to: 'C9', strength: 'soft', reason: '形状边界感知有助于判断大小长短差异。' },
  { from: 'C9', to: 'C10', strength: 'hard', reason: '把多个物体按大小或顺序排成一排，依赖两两比较能力。' },
  { from: 'C8', to: 'C10', strength: 'soft', reason: '数量序列意识有助于理解前后顺序。' },
  { from: 'C2', to: 'C11', strength: 'hard', reason: '判断相同与不同，建立在识别同类与异类的基础上。' },
  { from: 'C4', to: 'C11', strength: 'hard', reason: '说出或指出「哪里不同」需要提取颜色等具体特征。' },
  { from: 'C5', to: 'C11', strength: 'soft', reason: '形状特征常是辨别异同的关键维度。' },
  { from: 'C3', to: 'C12', strength: 'hard', reason: '做排除推理需要清晰的类别归属概念。' },
  { from: 'C6', to: 'C12', strength: 'hard', reason: '回答「为什么该用它」直接依赖对物品功能的理解。' },
  { from: 'C11', to: 'C12', strength: 'soft', reason: '能找出异同更容易理解排除法逻辑。' },
  { from: 'C2', to: 'C14', strength: 'hard', reason: '认识不同人脸上的开心难过，需具备跨样式归类泛化能力。' },
  { from: 'C13', to: 'C14', strength: 'soft', reason: '模仿面部表情动作有助于情绪识别。' },
  { from: 'C10', to: 'C15', strength: 'hard', reason: '理解早中晚与先做什么再做什么，建立在一般顺序排列上。' },
  { from: 'C12', to: 'C15', strength: 'soft', reason: '因果联系有助于把日常时间事件串成故事。' },
];

export function getPrereqEdges(track: PrereqTrackId): PrereqEdge[] {
  return track === 'cognition' ? COGNITION_EDGES : EXPRESSION_EDGES;
}

export function hardPrereqsOf(track: PrereqTrackId, targetId: string): PrereqEdge[] {
  return getPrereqEdges(track).filter((e) => e.to === targetId && e.strength === 'hard');
}

export function softPrereqsOf(track: PrereqTrackId, targetId: string): PrereqEdge[] {
  return getPrereqEdges(track).filter((e) => e.to === targetId && e.strength === 'soft');
}

export function isAcyclic(track: PrereqTrackId): boolean {
  const edges = getPrereqEdges(track);
  const adj = new Map<string, string[]>();
  const nodes = new Set<string>();
  for (const e of edges) {
    nodes.add(e.from);
    nodes.add(e.to);
    const list = adj.get(e.from);
    if (list) list.push(e.to);
    else adj.set(e.from, [e.to]);
  }
  const state = new Map<string, 1 | 2>(); // 1=visiting, 2=visited
  const hasCycle = (u: string): boolean => {
    state.set(u, 1);
    for (const v of adj.get(u) ?? []) {
      const s = state.get(v);
      if (s === 1) return true;
      if (!s && hasCycle(v)) return true;
    }
    state.set(u, 2);
    return false;
  };
  for (const n of nodes) {
    if (!state.get(n) && hasCycle(n)) return false;
  }
  return true;
}

export function orderedTrackIds(track: PrereqTrackId): string[] {
  const list = track === 'cognition' ? COGNITION_TARGETS_BY_STAGE : EXPRESSION_TARGETS_BY_STAGE;
  return list.map((t) => t.id);
}

export function backtrackOnFail(
  track: PrereqTrackId,
  targetId: string,
  passedIds: Set<string>,
): { nextId: string | null; reason: string; isRootCause: boolean } {
  const hard = hardPrereqsOf(track, targetId);
  const unpassed = hard.find((e) => !passedIds.has(e.from));
  if (unpassed) {
    return {
      nextId: unpassed.from,
      reason: unpassed.reason,
      isRootCause: false,
    };
  }
  const reason =
    hard.length === 0
      ? `${targetId} 已经是本线最基础起点，没有更早的硬前置，建议直接从这里开始练。`
      : `${targetId} 的前置硬基础已全部稳固，说明真正卡点就在 ${targetId} 本身！`;
  return {
    nextId: null,
    reason,
    isRootCause: true,
  };
}

export function suggestNextAfterPass(
  track: PrereqTrackId,
  passedIds: Set<string>,
  failedIds: Set<string>,
): { nextId: string | null; lockedRootCause: string | null; reason: string } {
  const ids = orderedTrackIds(track);
  const blocked = ids.find(
    (id) =>
      failedIds.has(id) &&
      !passedIds.has(id) &&
      hardPrereqsOf(track, id).every((e) => passedIds.has(e.from)),
  );
  if (blocked) {
    return {
      nextId: blocked,
      lockedRootCause: blocked,
      reason: `前置条件已打通，回到刚才卡住的 ${blocked}——这就是当前最需要优先突破的目标。`,
    };
  }

  const next = ids.find(
    (id) =>
      !passedIds.has(id) &&
      hardPrereqsOf(track, id).every((e) => passedIds.has(e.from)),
  );
  if (next) {
    return {
      nextId: next,
      lockedRootCause: null,
      reason: `前置基础已稳，顺着依赖图谱继续摸底下一个目标 ${next}。`,
    };
  }

  return {
    nextId: null,
    lockedRootCause: null,
    reason: '本条训练线全部目标都已过关！',
  };
}

export function defaultStartTarget(track: PrereqTrackId, passedIds: Set<string>): string {
  const anchor = track === 'cognition' ? 'C3' : 'G1';
  if (!passedIds.has(anchor)) return anchor;
  const ids = orderedTrackIds(track);
  const ready = ids.find(
    (id) =>
      !passedIds.has(id) &&
      hardPrereqsOf(track, id).every((e) => passedIds.has(e.from)),
  );
  return ready ?? ids[0];
}
