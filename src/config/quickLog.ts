/**
 * 手机 / 平板单手快记 · 共享纯逻辑模型
 *
 * 零 DOM / React 依赖（除受保护的 localStorage 偏好读写），可直接被 node 单测加载。
 * 保存后的会话直接写入对应的 kidbuddy.*.book.v1 账本，和桌面带练台 100% 同构。
 */
import {
  composeThreeLines,
  nextSessionNo,
  pickHighlight,
  suggestScore,
  todayIso,
  type ExpressionBook,
  type ExpressionRound,
  type ExpressionSession,
  type ExpressionSubject,
} from './kidExpression';
import {
  EXPRESSION_TARGETS_BY_STAGE,
  getExpressionTarget,
  isSettingId,
  type ExpressionTarget,
  type SettingId,
} from './expressionTargets';
import { COGNITION_TARGETS_BY_STAGE, getCognitionTarget } from './cognitionTargets';
import { CHAIN_TARGETS, getChainTarget } from './chainTargets';
import {
  composeChainThreeLines,
  sessionChainStats,
  suggestChainScore,
  type ChainRun,
} from './chainRecord';
import { dttToAchievement, type DttOutcome, type DttPromptLevel } from './dtt';

export type QuickModuleId = 'expression' | 'cognition' | 'life';

export interface QuickTargetOption {
  id: string;
  name: string;
  moduleId: QuickModuleId;
  summary: string;
  isChain: boolean;
  stepCount?: number;
  band: string;
  difficulty: number;
}

export interface QuickDttEntry {
  id: string;
  outcome: DttOutcome;
  promptLevel: DttPromptLevel | null;
  skipped?: boolean;
  note?: string;
}

export interface QuickLogPrefs {
  moduleId: QuickModuleId;
  targetId: string;
  student: string;
  by: ExpressionSubject;
  setting: SettingId;
}

const QUICK_PREFS_KEY = 'kidbuddy.quick.prefs.v1';

export function quickLogBookKey(moduleId: QuickModuleId): string {
  if (moduleId === 'cognition') return 'kidbuddy.cognition.book.v1';
  if (moduleId === 'life') return 'kidbuddy.life.book.v1';
  return 'kidbuddy.expression.book.v1';
}

export function quickLogScope(moduleId: QuickModuleId): string {
  if (moduleId === 'cognition') return 'kidbuddy.cognition';
  if (moduleId === 'life') return 'kidbuddy.life';
  return 'kidbuddy.expression';
}

export function listQuickTargets(moduleId: QuickModuleId): QuickTargetOption[] {
  if (moduleId === 'life') {
    return CHAIN_TARGETS.map((t) => ({
      id: t.id,
      name: t.name,
      moduleId: 'life',
      summary: t.summary,
      isChain: true,
      stepCount: t.steps.length,
      band: t.band,
      difficulty: t.difficulty,
    }));
  }
  const source = moduleId === 'cognition' ? COGNITION_TARGETS_BY_STAGE : EXPRESSION_TARGETS_BY_STAGE;
  return source.map((t) => ({
    id: t.id,
    name: t.name,
    moduleId,
    summary: t.summary,
    isChain: false,
    band: t.band,
    difficulty: t.difficulty,
  }));
}

function getDttTarget(moduleId: 'expression' | 'cognition', targetId: string): ExpressionTarget | undefined {
  return moduleId === 'cognition' ? getCognitionTarget(targetId) : getExpressionTarget(targetId);
}

function cleanTopic(name: string, fallbackId: string): string {
  const cleaned = name.replace(/[「」（）()·\s]/g, '');
  return (cleaned || fallbackId).slice(0, 8);
}

export function buildQuickDttSession(params: {
  moduleId: 'expression' | 'cognition';
  targetId: string;
  student: string;
  by: ExpressionSubject;
  setting?: SettingId;
  materials?: Record<string, string>;
  entries: QuickDttEntry[];
  note?: string;
  book: ExpressionBook;
  now?: Date;
}): ExpressionSession {
  const target = getDttTarget(params.moduleId, params.targetId);
  if (!target) {
    throw new Error(`未找到目标：${params.targetId}`);
  }
  const student = params.student.trim() || '小朋友';
  const tasks = target.tasks;
  const repeatCounters = new Map<string, number>();

  const rounds: ExpressionRound[] = params.entries.map((entry, idx) => {
    const task = tasks[idx % tasks.length];
    const taskId = task?.id ?? `${target.id}-q${idx + 1}`;
    const repeatIndex = (repeatCounters.get(taskId) ?? 0) + 1;
    repeatCounters.set(taskId, repeatIndex);

    const promptLevel: DttPromptLevel | null =
      entry.skipped || entry.outcome !== 'correct'
        ? null
        : entry.promptLevel ?? 'independent';

    const achievement = entry.skipped
      ? null
      : dttToAchievement({
          outcome: entry.outcome,
          promptLevel: promptLevel ?? 'physical',
        });

    return {
      taskId,
      ask: task?.ask ?? target.opener,
      answer: entry.note?.trim() ?? '',
      checks: task?.checks ?? [],
      checksHit: [],
      achievement,
      outcome: entry.skipped ? null : entry.outcome,
      promptLevel,
      repeatIndex,
      ...(entry.skipped ? { skipped: true } : {}),
    };
  });

  const threeLines = composeThreeLines({ rounds, targetId: target.id, by: params.by }, target);
  const score = suggestScore(rounds);
  const highlight = pickHighlight(rounds);
  const cleanNote = params.note?.trim() ?? '';

  const materials: Record<string, string> = {};
  if (params.materials) {
    for (const [k, v] of Object.entries(params.materials)) {
      if (v.trim()) materials[k] = v.trim();
    }
  }

  return {
    id: `quick-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    student,
    date: todayIso(params.now),
    sessionNo: nextSessionNo(params.book, student),
    topic: cleanTopic(target.name, target.id),
    targetId: target.id,
    by: params.by,
    rounds,
    score,
    threeLines,
    highlight,
    nextStep: cleanNote,
    ...(Object.keys(materials).length > 0 ? { materials } : {}),
    ...(params.setting ? { setting: params.setting } : {}),
    createdAt: params.now ? params.now.getTime() : Date.now(),
  };
}

export function buildQuickChainSession(params: {
  targetId: string;
  student: string;
  by: ExpressionSubject;
  runs: ChainRun[];
  note?: string;
  book: ExpressionBook;
  now?: Date;
}): ExpressionSession {
  const target = getChainTarget(params.targetId);
  if (!target) {
    throw new Error(`未找到链式目标：${params.targetId}`);
  }
  const student = params.student.trim() || '小朋友';
  const stats = sessionChainStats(target, params.runs);
  const score = suggestChainScore(stats);
  const threeLines = composeChainThreeLines(target, params.runs);
  const cleanNote = params.note?.trim() ?? '';

  return {
    id: `quick-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    student,
    date: todayIso(params.now),
    sessionNo: nextSessionNo(params.book, student),
    topic: cleanTopic(target.name, target.id),
    targetId: target.id,
    by: params.by,
    rounds: [],
    runs: params.runs,
    score,
    threeLines,
    highlight: '',
    nextStep: cleanNote,
    createdAt: params.now ? params.now.getTime() : Date.now(),
  };
}

export function loadQuickPrefs(fallbackStudent = '小朋友'): QuickLogPrefs {
  const defaults: QuickLogPrefs = {
    moduleId: 'expression',
    targetId: EXPRESSION_TARGETS_BY_STAGE[0]?.id ?? 'B5',
    student: fallbackStudent.trim() || '小朋友',
    by: '教师',
    setting: 'desk',
  };
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = localStorage.getItem(QUICK_PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<QuickLogPrefs>;
    const moduleId: QuickModuleId =
      parsed.moduleId === 'cognition' || parsed.moduleId === 'life' || parsed.moduleId === 'expression'
        ? parsed.moduleId
        : 'expression';
    const options = listQuickTargets(moduleId);
    const targetId =
      typeof parsed.targetId === 'string' && options.some((o) => o.id === parsed.targetId)
        ? parsed.targetId
        : options[0]?.id ?? defaults.targetId;
    return {
      moduleId,
      targetId,
      student: typeof parsed.student === 'string' && parsed.student.trim() ? parsed.student.trim() : defaults.student,
      by: parsed.by === '家长' ? '家长' : '教师',
      setting: isSettingId(parsed.setting) ? parsed.setting : 'desk',
    };
  } catch {
    return defaults;
  }
}

export function saveQuickPrefs(prefs: QuickLogPrefs): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(QUICK_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}
