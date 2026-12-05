/**
 * 认知理解 · 纯图模式 (hideChoiceText) 与防位置猜测轮换原型
 *
 * 零 DOM / React 依赖（除受保护的 localStorage 偏好读写），可直接被 node 单测加载。
 */
export const PURE_IMAGE_TARGET_IDS = new Set(['C1', 'C2', 'C3', 'C4', 'C5', 'C9', 'C11']);

export type PureImageGlyph = 'cube' | 'ball' | 'spoon' | 'cup' | 'star' | 'triangle';

export interface PureImageItem {
  id: string;
  name: string;
  glyph: PureImageGlyph;
  color: string;
}

export interface PureImageRound {
  sample: PureImageItem;
  choices: PureImageItem[];
  targetSlot: number;
}

const PRESETS: Array<{ sample: PureImageItem; distractors: [PureImageItem, PureImageItem] }> = [
  {
    sample: { id: 'cube', name: '红色积木', glyph: 'cube', color: '#D85A30' },
    distractors: [
      { id: 'ball', name: '紫色小球', glyph: 'ball', color: '#6366F1' },
      { id: 'spoon', name: '银色勺子', glyph: 'spoon', color: '#475569' },
    ],
  },
  {
    sample: { id: 'cup', name: '蓝色水杯', glyph: 'cup', color: '#0284C7' },
    distractors: [
      { id: 'star', name: '黄色星星', glyph: 'star', color: '#D97706' },
      { id: 'triangle', name: '绿色三角', glyph: 'triangle', color: '#059669' },
    ],
  },
  {
    sample: { id: 'star', name: '金色星星', glyph: 'star', color: '#D97706' },
    distractors: [
      { id: 'cube', name: '红色积木', glyph: 'cube', color: '#D85A30' },
      { id: 'cup', name: '蓝色水杯', glyph: 'cup', color: '#0284C7' },
    ],
  },
];

export function supportsPureImageMode(targetId: string | undefined): boolean {
  return Boolean(targetId && PURE_IMAGE_TARGET_IDS.has(targetId));
}

export function nextTargetSlot(prevSlot: number, optionCount: 2 | 3): number {
  const safePrev = Number.isFinite(prevSlot) ? Math.max(0, Math.floor(prevSlot)) : 0;
  return (safePrev + 1) % optionCount;
}

export function buildPureImageRound(
  targetSlot: number,
  optionCount: 2 | 3,
  presetIndex = 0,
): PureImageRound {
  const preset = PRESETS[Math.abs(presetIndex) % PRESETS.length];
  const clampedSlot = Math.max(0, Math.min(optionCount - 1, targetSlot));
  const choices: PureImageItem[] = [];
  let dIdx = 0;
  for (let i = 0; i < optionCount; i += 1) {
    if (i === clampedSlot) {
      choices.push(preset.sample);
    } else {
      choices.push(preset.distractors[dIdx]);
      dIdx += 1;
    }
  }
  return {
    sample: preset.sample,
    choices,
    targetSlot: clampedSlot,
  };
}

function hideTextKey(scope: string): string {
  return `${scope}.hideChoiceText`;
}

export function loadHideChoiceText(scope: string): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(hideTextKey(scope)) === '1';
  } catch {
    return false;
  }
}

export function saveHideChoiceText(scope: string, hide: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (hide) localStorage.setItem(hideTextKey(scope), '1');
    else localStorage.removeItem(hideTextKey(scope));
  } catch {
    // ignore storage errors
  }
}
