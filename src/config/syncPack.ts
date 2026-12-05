/**
 * 单娃 .supportbuddy 增量合并同步包引擎（兼容历史 .kidbuddy 格式）
 *
 * 用于「个体老师 ↔ 居家家长」在微信中互传单个孩子的训练记录并无冲突并入同一条课时线，
 * 真正跑通跨主体（教师 + 家长）「待复核」与同主体连续两次 2 分「已稳定」判定。
 *
 * 零 DOM / React 依赖（除受保护的 localStorage 读写），可直接被 node 单测加载。
 */
import {
  emptyBook,
  loadBookFrom,
  normalizeBook,
  saveBookTo,
  targetStat,
  todayIso,
  type ExpressionBook,
  type ExpressionSession,
  type ExpressionSubject,
  type StabilityStatus,
} from './kidExpression';

export type SyncModuleKey = 'expression' | 'cognition' | 'life';

export const SYNC_BOOK_KEYS: Record<SyncModuleKey, string> = {
  expression: 'kidbuddy.expression.book.v1',
  cognition: 'kidbuddy.cognition.book.v1',
  life: 'kidbuddy.life.book.v1',
};

export interface SyncPackBooks {
  expression: ExpressionSession[];
  cognition: ExpressionSession[];
  life: ExpressionSession[];
}

export type SyncPackFormat = 'supportbuddy-sync-pack' | 'kidbuddy-sync-pack';

export interface SupportBuddySyncPack {
  format: SyncPackFormat;
  schemaVersion: 1;
  exportedAt: number;
  exportedBy: ExpressionSubject;
  student: string;
  teacherSignature?: string;
  sinceDate?: string;
  books: SyncPackBooks;
  checksum: string;
}

export type KidBuddySyncPack = SupportBuddySyncPack;

export interface SyncStabilityChange {
  moduleId: SyncModuleKey;
  targetId: string;
  before: StabilityStatus;
  after: StabilityStatus;
}

export interface SyncModuleDelta {
  added: number;
  updated: number;
  skipped: number;
}

export interface SyncMergePreview {
  student: string;
  exportedBy: ExpressionSubject;
  exportedAt: number;
  added: number;
  updated: number;
  skipped: number;
  perModule: Record<SyncModuleKey, SyncModuleDelta>;
  stabilityChanges: SyncStabilityChange[];
}

export function computePackChecksum(student: string, books: SyncPackBooks): string {
  const payload = JSON.stringify({ student, books });
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function syncPackFileName(student: string, date: string = todayIso()): string {
  const safe = (t: string) => t.replace(/[\\/:*?"<>|\s]/g, '').slice(0, 24) || '儿童';
  return `${safe(student)}_同步记录包_${date}.supportbuddy`;
}

function filterStudentSessions(
  book: ExpressionBook,
  student: string,
  sinceDate?: string,
): ExpressionSession[] {
  const filtered = book.sessions.filter(
    (s) => s.student === student && (!sinceDate || s.date >= sinceDate),
  );
  return normalizeBook({ sessions: filtered }).sessions;
}

export function buildSyncPack(params: {
  student: string;
  exportedBy: ExpressionSubject;
  books: {
    expression: ExpressionBook;
    cognition: ExpressionBook;
    life: ExpressionBook;
  };
  sinceDate?: string;
  teacherSignature?: string;
  now?: number;
}): SupportBuddySyncPack {
  const student = params.student.trim() || '小朋友';
  const books: SyncPackBooks = {
    expression: filterStudentSessions(params.books.expression, student, params.sinceDate),
    cognition: filterStudentSessions(params.books.cognition, student, params.sinceDate),
    life: filterStudentSessions(params.books.life, student, params.sinceDate),
  };
  const sig = params.teacherSignature?.trim().slice(0, 24);
  return {
    format: 'supportbuddy-sync-pack',
    schemaVersion: 1,
    exportedAt: params.now ?? Date.now(),
    exportedBy: params.exportedBy,
    student,
    ...(sig ? { teacherSignature: sig } : {}),
    ...(params.sinceDate ? { sinceDate: params.sinceDate } : {}),
    books,
    checksum: computePackChecksum(student, books),
  };
}

export function serializeSyncPack(pack: SupportBuddySyncPack): string {
  return JSON.stringify(pack, null, 2);
}

export function parseSyncPack(
  raw: string,
): { ok: true; pack: SupportBuddySyncPack } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: '文件不是有效的 JSON 格式，无法解析。' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: '同步包内容格式无效。' };
  }
  const p = parsed as Partial<SupportBuddySyncPack>;
  if ((p.format !== 'supportbuddy-sync-pack' && p.format !== 'kidbuddy-sync-pack') || p.schemaVersion !== 1) {
    return { ok: false, error: '不是受支持的 Support Buddy v1 同步记录包。' };
  }
  if (typeof p.student !== 'string' || !p.student.trim()) {
    return { ok: false, error: '同步包缺少孩子姓名信息。' };
  }
  if (!p.books || typeof p.books !== 'object') {
    return { ok: false, error: '同步包缺少课时数据字段。' };
  }
  const rawBooks = p.books as Partial<SyncPackBooks>;
  if (
    !Array.isArray(rawBooks.expression) ||
    !Array.isArray(rawBooks.cognition) ||
    !Array.isArray(rawBooks.life)
  ) {
    return { ok: false, error: '同步包内模块列表结构不完整。' };
  }
  if (typeof p.checksum !== 'string' || !p.checksum) {
    return { ok: false, error: '同步包缺少校验码，文件可能已损坏。' };
  }

  const booksToCheck: SyncPackBooks = {
    expression: rawBooks.expression,
    cognition: rawBooks.cognition,
    life: rawBooks.life,
  };
  const expectedChecksum = computePackChecksum(p.student, booksToCheck);
  if (p.checksum !== expectedChecksum) {
    return { ok: false, error: '同步包校验失败：文件在传输中可能被截断或修改。' };
  }

  const student = p.student.trim();
  const cleanBook = (list: ExpressionSession[]) =>
    normalizeBook({ sessions: list }).sessions.filter((s) => s.student === student);

  const normalizedBooks: SyncPackBooks = {
    expression: cleanBook(rawBooks.expression),
    cognition: cleanBook(rawBooks.cognition),
    life: cleanBook(rawBooks.life),
  };

  return {
    ok: true,
    pack: {
      format: 'supportbuddy-sync-pack',
      schemaVersion: 1,
      exportedAt: Number(p.exportedAt) || Date.now(),
      exportedBy: p.exportedBy === '家长' ? '家长' : '教师',
      student,
      ...(typeof p.teacherSignature === 'string' && p.teacherSignature.trim()
        ? { teacherSignature: p.teacherSignature.trim().slice(0, 24) }
        : {}),
      ...(typeof p.sinceDate === 'string' && p.sinceDate ? { sinceDate: p.sinceDate } : {}),
      books: normalizedBooks,
      checksum: p.checksum,
    },
  };
}

function sessionRevision(s: ExpressionSession): number {
  return s.updatedAt ?? s.createdAt ?? 0;
}

function sessionDensity(s: ExpressionSession): number {
  return s.rounds.filter((r) => !r.skipped && r.achievement !== null).length + (s.runs?.length ?? 0);
}

export function mergeSingleBook(
  local: ExpressionBook,
  incoming: ExpressionSession[],
): { book: ExpressionBook; added: number; updated: number; skipped: number } {
  const byId = new Map<string, ExpressionSession>();
  for (const s of local.sessions) {
    byId.set(s.id, s);
  }

  let added = 0;
  let updated = 0;
  let skipped = 0;

  for (const inc of incoming) {
    const cur = byId.get(inc.id);
    if (!cur) {
      byId.set(inc.id, inc);
      added += 1;
      continue;
    }
    const incRev = sessionRevision(inc);
    const curRev = sessionRevision(cur);
    const shouldReplace =
      incRev > curRev || (incRev === curRev && sessionDensity(inc) > sessionDensity(cur));

    if (shouldReplace) {
      byId.set(inc.id, inc);
      updated += 1;
    } else {
      skipped += 1;
    }
  }

  return {
    book: normalizeBook({ sessions: [...byId.values()] }),
    added,
    updated,
    skipped,
  };
}

export function previewMergeSyncPack(
  pack: SupportBuddySyncPack,
  localBooks: {
    expression: ExpressionBook;
    cognition: ExpressionBook;
    life: ExpressionBook;
  },
): {
  preview: SyncMergePreview;
  merged: {
    expression: ExpressionBook;
    cognition: ExpressionBook;
    life: ExpressionBook;
  };
} {
  const keys: SyncModuleKey[] = ['expression', 'cognition', 'life'];
  const perModule = {} as Record<SyncModuleKey, SyncModuleDelta>;
  const merged = {} as {
    expression: ExpressionBook;
    cognition: ExpressionBook;
    life: ExpressionBook;
  };
  const stabilityChanges: SyncStabilityChange[] = [];

  for (const k of keys) {
    const localBook = localBooks[k] ?? emptyBook();
    const incoming = pack.books[k];
    const res = mergeSingleBook(localBook, incoming);
    merged[k] = res.book;
    perModule[k] = { added: res.added, updated: res.updated, skipped: res.skipped };

    const touchedTargets = [...new Set(incoming.map((s) => s.targetId))];
    for (const targetId of touchedTargets) {
      const before = targetStat(localBook, pack.student, targetId).status;
      const after = targetStat(res.book, pack.student, targetId).status;
      if (before !== after) {
        stabilityChanges.push({ moduleId: k, targetId, before, after });
      }
    }
  }

  return {
    preview: {
      student: pack.student,
      exportedBy: pack.exportedBy,
      exportedAt: pack.exportedAt,
      added: perModule.expression.added + perModule.cognition.added + perModule.life.added,
      updated: perModule.expression.updated + perModule.cognition.updated + perModule.life.updated,
      skipped: perModule.expression.skipped + perModule.cognition.skipped + perModule.life.skipped,
      perModule,
      stabilityChanges,
    },
    merged,
  };
}

export function loadAllLocalBooks(): {
  expression: ExpressionBook;
  cognition: ExpressionBook;
  life: ExpressionBook;
} {
  return {
    expression: loadBookFrom(SYNC_BOOK_KEYS.expression),
    cognition: loadBookFrom(SYNC_BOOK_KEYS.cognition),
    life: loadBookFrom(SYNC_BOOK_KEYS.life),
  };
}

export function saveAllLocalBooks(books: {
  expression: ExpressionBook;
  cognition: ExpressionBook;
  life: ExpressionBook;
}): void {
  saveBookTo(SYNC_BOOK_KEYS.expression, books.expression);
  saveBookTo(SYNC_BOOK_KEYS.cognition, books.cognition);
  saveBookTo(SYNC_BOOK_KEYS.life, books.life);
}
