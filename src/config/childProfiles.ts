/**
 * 多娃档案管理与全局当前孩子切换
 *
 * 零 DOM / React 依赖（除受保护的 localStorage 读写），可直接被 node 单测加载。
 * 以唯一、去首尾空格的昵称（最长 16 字）作为主键，与现有 ExpressionSession.student 完全兼容。
 */
import { loadBookFrom, type ExpressionBook } from './kidExpression';
import { quickLogBookKey, quickLogScope } from './quickLog';

export interface ChildProfile {
  name: string;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

const PROFILES_KEY = 'kidbuddy.profiles.v1';
const ACTIVE_CHILD_KEY = 'kidbuddy.activeChild.v1';
const QUICK_PREFS_KEY = 'kidbuddy.quick.prefs.v1';
const MAX_NAME_LEN = 16;

function cleanName(raw: string): string {
  return raw.trim().slice(0, MAX_NAME_LEN);
}

function readStoredProfiles(): ChildProfile[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const map = new Map<string, ChildProfile>();
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const name = cleanName(String((item as Partial<ChildProfile>).name ?? ''));
      if (!name) continue;
      const createdAt = Number((item as Partial<ChildProfile>).createdAt) || Date.now();
      const updatedAt = Number((item as Partial<ChildProfile>).updatedAt) || createdAt;
      const note = typeof (item as Partial<ChildProfile>).note === 'string'
        ? (item as Partial<ChildProfile>).note!.trim().slice(0, 40)
        : undefined;
      map.set(name, {
        name,
        ...(note ? { note } : {}),
        createdAt,
        updatedAt,
      });
    }
    return [...map.values()].sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

function writeStoredProfiles(profiles: ChildProfile[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles));
  } catch {
    // ignore storage errors
  }
}

export function discoverStudentsFromBooks(books: ExpressionBook[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const book of books) {
    for (const s of book.sessions) {
      const name = cleanName(s.student || '');
      if (name && !seen.has(name)) {
        seen.add(name);
        out.push(name);
      }
    }
  }
  return out;
}

function loadAllModuleBooks(): ExpressionBook[] {
  return [
    loadBookFrom(quickLogBookKey('expression')),
    loadBookFrom(quickLogBookKey('cognition')),
    loadBookFrom(quickLogBookKey('life')),
  ];
}

export function loadChildProfiles(fallbackName = '小朋友'): ChildProfile[] {
  const stored = readStoredProfiles();
  const map = new Map<string, ChildProfile>(stored.map((p) => [p.name, p]));
  const discovered = discoverStudentsFromBooks(loadAllModuleBooks());
  const now = Date.now();

  for (const name of discovered) {
    if (!map.has(name)) {
      map.set(name, { name, createdAt: now, updatedAt: now });
    }
  }

  const cleanedFallback = cleanName(fallbackName) || '小朋友';
  if (map.size === 0) {
    map.set(cleanedFallback, { name: cleanedFallback, createdAt: now, updatedAt: now });
  }

  return [...map.values()].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function upsertChildProfile(name: string, note?: string): ChildProfile[] {
  const cleaned = cleanName(name);
  if (!cleaned) return loadChildProfiles();
  const list = readStoredProfiles();
  const now = Date.now();
  const idx = list.findIndex((p) => p.name === cleaned);
  const cleanNote = note?.trim().slice(0, 40);

  if (idx >= 0) {
    list[idx] = {
      ...list[idx],
      ...(cleanNote !== undefined ? (cleanNote ? { note: cleanNote } : { note: undefined }) : {}),
      updatedAt: now,
    };
  } else {
    list.push({
      name: cleaned,
      ...(cleanNote ? { note: cleanNote } : {}),
      createdAt: now,
      updatedAt: now,
    });
  }
  const sorted = list.sort((a, b) => b.updatedAt - a.updatedAt);
  writeStoredProfiles(sorted);
  return sorted;
}

export function removeChildProfile(name: string): ChildProfile[] {
  const cleaned = cleanName(name);
  const current = readStoredProfiles();
  if (current.length <= 1) return loadChildProfiles();
  const next = current.filter((p) => p.name !== cleaned);
  writeStoredProfiles(next);
  return loadChildProfiles();
}

export function getActiveChildName(fallbackName = '小朋友'): string {
  try {
    if (typeof localStorage !== 'undefined') {
      const direct = cleanName(localStorage.getItem(ACTIVE_CHILD_KEY) || '');
      if (direct) return direct;

      for (const mod of ['expression', 'cognition', 'life'] as const) {
        const scoped = cleanName(localStorage.getItem(`${quickLogScope(mod)}.student`) || '');
        if (scoped) return scoped;
      }
    }
  } catch {
    // ignore
  }
  return cleanName(fallbackName) || '小朋友';
}

export function setActiveChildName(name: string): string {
  const cleaned = cleanName(name) || '小朋友';
  upsertChildProfile(cleaned);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ACTIVE_CHILD_KEY, cleaned);
      for (const mod of ['expression', 'cognition', 'life'] as const) {
        localStorage.setItem(`${quickLogScope(mod)}.student`, cleaned);
      }
      const rawQuick = localStorage.getItem(QUICK_PREFS_KEY);
      if (rawQuick) {
        const parsed = JSON.parse(rawQuick) as Record<string, unknown>;
        parsed.student = cleaned;
        localStorage.setItem(QUICK_PREFS_KEY, JSON.stringify(parsed));
      }
    }
  } catch {
    // ignore storage errors
  }
  return cleaned;
}
