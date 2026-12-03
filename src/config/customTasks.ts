/**
 * 老师 / 家长自定义题目持久化（按模块 scope + targetId 存在本机 localStorage）。
 *
 * 零外部运行时依赖（仅类型 import），便于 node 直接 transpile 单测。
 * 限制：shortcut: 存在 localStorage 仅限本机浏览器/WebView，换设备或清缓存不迁移，如需多端同步再迁入 SQLite。
 */
import type { ExpressionTarget, ExpressionTask, SettingId } from './expressionTargets';

export type CustomTaskBook = Record<string, ExpressionTask[]>;

const VALID_SCENES: SettingId[] = ['desk', 'floor', 'home', 'outdoor'];
const DEFAULT_HINT = '按目标口径给最小提示';
const DEFAULT_CHECKS = ['独立做到', '表达清楚'];

export function customTasksKey(scope: string): string {
  return `${scope}.customTasks`;
}

function normalizeScenes(raw: unknown, fallback: SettingId[] = ['desk']): SettingId[] {
  const list = Array.isArray(raw)
    ? Array.from(new Set(raw.filter((s): s is SettingId => VALID_SCENES.includes(s as SettingId))))
    : [];
  if (list.length > 0) return list.slice(0, 2);
  return fallback.length > 0 ? fallback.slice(0, 2) : ['desk'];
}

export function parseChecksInput(raw: string): string[] {
  const items = raw
    .split(/[\n、，,;；]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (items.length >= 2) return items.slice(0, 5);
  if (items.length === 1) return [items[0], '表达清楚'];
  return [...DEFAULT_CHECKS];
}

export function normalizeCustomTaskBook(raw: unknown): CustomTaskBook {
  const out: CustomTaskBook = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [targetId, list] of Object.entries(raw as Record<string, unknown>)) {
    if (!targetId || !Array.isArray(list)) continue;
    const cleaned: ExpressionTask[] = [];
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const t = item as Partial<ExpressionTask>;
      const id = typeof t.id === 'string' ? t.id.trim() : '';
      const ask = typeof t.ask === 'string' ? t.ask.trim() : '';
      if (!id || !ask) continue;
      const hint = typeof t.hint === 'string' && t.hint.trim() ? t.hint.trim() : DEFAULT_HINT;
      const checks = Array.isArray(t.checks)
        ? t.checks.map((c) => String(c).trim()).filter(Boolean)
        : [];
      cleaned.push({
        id,
        ask,
        hint,
        checks: checks.length >= 2 ? checks : [...DEFAULT_CHECKS],
        scenes: normalizeScenes(t.scenes),
        custom: true,
      });
    }
    if (cleaned.length > 0) out[targetId] = cleaned;
  }
  return out;
}

export function loadCustomTasks(scope: string): CustomTaskBook {
  try {
    const raw = localStorage.getItem(customTasksKey(scope));
    return raw ? normalizeCustomTaskBook(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

export function saveCustomTasks(scope: string, book: CustomTaskBook): void {
  try {
    localStorage.setItem(customTasksKey(scope), JSON.stringify(normalizeCustomTaskBook(book)));
  } catch {
    /* 存储满了就不落盘，本次会话仍可用 */
  }
}

export function customTasksFor(book: CustomTaskBook, targetId: string): ExpressionTask[] {
  return book[targetId] ?? [];
}

/** 合并内置题库与自定义题库（自定义题排在内置题后，均参与轮换与场景筛选） */
export function tasksWithCustom(target: Pick<ExpressionTarget, 'id' | 'tasks'>, book: CustomTaskBook): ExpressionTask[] {
  const extra = book[target.id];
  if (!extra || extra.length === 0) return target.tasks;
  return [...target.tasks, ...extra];
}

export interface CreateCustomTaskInput {
  ask: string;
  hint?: string;
  checksText?: string;
  scenes?: SettingId[];
  allowedScenes?: SettingId[];
}

export function addCustomTask(
  scope: string,
  book: CustomTaskBook,
  targetId: string,
  input: CreateCustomTaskInput,
): { book: CustomTaskBook; task: ExpressionTask } | { error: string } {
  const ask = (input.ask || '').trim();
  if (ask.length < 2) {
    return { error: '请填写至少 2 个字的题干' };
  }
  const allowed = input.allowedScenes && input.allowedScenes.length > 0 ? input.allowedScenes : VALID_SCENES;
  const pickedScenes = (input.scenes ?? []).filter((s) => allowed.includes(s));
  const scenes = normalizeScenes(pickedScenes.length > 0 ? pickedScenes : [allowed[0]], allowed);
  const task: ExpressionTask = {
    id: `${targetId}-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ask,
    hint: (input.hint || '').trim() || DEFAULT_HINT,
    checks: parseChecksInput(input.checksText || ''),
    scenes,
    custom: true,
  };
  const next: CustomTaskBook = {
    ...book,
    [targetId]: [...(book[targetId] ?? []), task],
  };
  saveCustomTasks(scope, next);
  return { book: next, task };
}

export function removeCustomTask(scope: string, book: CustomTaskBook, targetId: string, taskId: string): CustomTaskBook {
  const list = (book[targetId] ?? []).filter((t) => t.id !== taskId);
  const next: CustomTaskBook = { ...book };
  if (list.length > 0) {
    next[targetId] = list;
  } else {
    delete next[targetId];
  }
  saveCustomTasks(scope, next);
  return next;
}
