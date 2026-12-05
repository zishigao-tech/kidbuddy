import { useMemo, useState } from 'react';
import type { LessonModule } from '@/config/lessonModules';
import {
  backtrackOnFail,
  defaultStartTarget,
  hardPrereqsOf,
  softPrereqsOf,
  suggestNextAfterPass,
  type PrereqTrackId,
} from '@/config/prereqGraph';

export function PrereqCheckModal({
  module,
  stableIds,
  onStartTarget,
  onClose,
}: {
  module: LessonModule;
  stableIds: string[];
  onStartTarget: (targetId: string) => void;
  onClose: () => void;
}) {
  const track: PrereqTrackId = module.id;
  const initialPassed = useMemo(() => new Set(stableIds), [stableIds]);

  const [passedIds, setPassedIds] = useState<Set<string>>(() => new Set(initialPassed));
  const [failedIds, setFailedIds] = useState<Set<string>>(() => new Set());
  const [currentId, setCurrentId] = useState<string>(() => defaultStartTarget(track, initialPassed));
  const [trail, setTrail] = useState<string[]>(() => [defaultStartTarget(track, initialPassed)]);
  const [lockedRootCause, setLockedRootCause] = useState<string | null>(null);
  const [note, setNote] = useState<string>(
    '选定或直接测试当前目标：如果孩子做不到，点「没做到」系统会沿硬前置自动往回找真正卡点。',
  );

  const currentTarget = module.getTarget(currentId);
  const hardEdges = hardPrereqsOf(track, currentId);
  const softEdges = softPrereqsOf(track, currentId);

  const handlePass = () => {
    const nextPassed = new Set(passedIds);
    nextPassed.add(currentId);
    const nextFailed = new Set(failedIds);
    nextFailed.delete(currentId);
    setPassedIds(nextPassed);
    setFailedIds(nextFailed);

    const res = suggestNextAfterPass(track, nextPassed, nextFailed);
    setNote(res.reason);
    if (res.lockedRootCause) {
      setLockedRootCause(res.lockedRootCause);
      setCurrentId(res.lockedRootCause);
      setTrail((prev) => [...prev, res.lockedRootCause!]);
    } else if (res.nextId) {
      setLockedRootCause(null);
      setCurrentId(res.nextId);
      setTrail((prev) => [...prev, res.nextId!]);
    }
  };

  const handleFailBacktrack = () => {
    const nextFailed = new Set(failedIds);
    nextFailed.add(currentId);
    const nextPassed = new Set(passedIds);
    nextPassed.delete(currentId);
    setFailedIds(nextFailed);
    setPassedIds(nextPassed);

    const res = backtrackOnFail(track, currentId, nextPassed);
    setNote(res.reason);
    if (res.isRootCause) {
      setLockedRootCause(currentId);
    } else if (res.nextId) {
      setLockedRootCause(null);
      setCurrentId(res.nextId);
      setTrail((prev) => [...prev, res.nextId!]);
    }
  };

  const resetCheck = () => {
    const freshPassed = new Set(initialPassed);
    const start = defaultStartTarget(track, freshPassed);
    setPassedIds(freshPassed);
    setFailedIds(new Set());
    setCurrentId(start);
    setTrail([start]);
    setLockedRootCause(null);
    setNote('已重置摸底。从当前目标试一试，做不到点「没做到」自动沿硬先修回溯。');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 pb-[max(16px,env(safe-area-inset-bottom))]"
      data-testid="prereq-check-modal"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-[28px] bg-white p-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-slate-800">
              🧭 5 分钟摸底 · {module.title}先修回溯
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              接新娃或家长刚上手不知道从哪开始？测一下当前目标，答错自动沿硬前置找真正起点（零幻觉可解释）。
            </p>
          </div>
          <button
            type="button"
            aria-label="关闭摸底弹窗"
            onClick={onClose}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xl font-bold text-slate-600"
          >
            ✕
          </button>
        </div>

        <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto">
          {/* 快速选起始目标 */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <span className="text-xs font-extrabold text-slate-500">自选起点测试</span>
            <select
              aria-label="选择测试目标"
              value={currentId}
              onChange={(e) => {
                const nextId = e.target.value;
                setCurrentId(nextId);
                setLockedRootCause(null);
                setTrail((prev) => (prev[prev.length - 1] === nextId ? prev : [...prev, nextId]));
              }}
              className="h-12 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800"
            >
              {module.targets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id} · {t.name} {passedIds.has(t.id) ? '(已稳/通过)' : ''}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={resetCheck}
              className="h-12 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 hover:bg-slate-100"
            >
              重置
            </button>
          </div>

          {/* 摸底轨迹 */}
          {trail.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-bold text-slate-400">测试轨迹：</span>
              {trail.map((id, idx) => (
                <span key={`${id}-${idx}`} className="inline-flex items-center gap-1">
                  {idx > 0 && <span className="text-slate-300">→</span>}
                  <span
                    className={`rounded-lg px-2 py-0.5 font-extrabold ${
                      id === lockedRootCause
                        ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-300'
                        : id === currentId
                          ? `${module.accent.solid} text-white`
                          : passedIds.has(id)
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {id}
                  </span>
                </span>
              ))}
            </div>
          )}

          {/* 当前测试卡 */}
          {currentTarget && (
            <div
              className={`rounded-[24px] border-2 p-4 ${
                lockedRootCause === currentId
                  ? 'border-amber-300 bg-amber-50/70'
                  : `${module.accent.softBorder} bg-white`
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full ${module.accent.soft} px-2.5 py-0.5 text-xs font-black ${module.accent.textStrong}`}>
                  {currentTarget.id}
                </span>
                <span className="text-lg font-black text-slate-900">{currentTarget.name}</span>
                {lockedRootCause === currentId && (
                  <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-extrabold text-white">
                    🎯 锁定卡点
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{currentTarget.summary}</p>

              <div className="mt-3 rounded-2xl border border-slate-200/80 bg-slate-50 p-3">
                <div className="text-[11px] font-extrabold text-slate-500">现场快速试 1–2 次（对孩子说）</div>
                <div className="mt-1 text-base font-black text-slate-900">「{currentTarget.opener}」</div>
              </div>

              {(hardEdges.length > 0 || softEdges.length > 0) && (
                <div className="mt-3 space-y-1.5 text-xs">
                  {hardEdges.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold text-slate-500">硬前置：</span>
                      {hardEdges.map((e) => (
                        <span
                          key={e.from}
                          title={e.reason}
                          className={`rounded-lg px-2 py-0.5 font-bold ${
                            passedIds.has(e.from)
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {e.from} {passedIds.has(e.from) ? '✓' : '未测/未稳'}
                        </span>
                      ))}
                    </div>
                  )}
                  {softEdges.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-slate-400">软参考：</span>
                      {softEdges.map((e) => (
                        <span key={e.from} title={e.reason} className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-500">
                          {e.from}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 诊断解释 */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold leading-relaxed text-slate-700">
            {note}
          </div>
        </div>

        {/* 操作区 */}
        <div className="mt-4 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="prereq-fail-backtrack"
              onClick={handleFailBacktrack}
              className="h-12 rounded-2xl border border-rose-200 bg-rose-50 text-sm font-extrabold text-rose-700 transition hover:bg-rose-100"
            >
              ❌ 没做到 → 回溯前置
            </button>
            <button
              type="button"
              data-testid="prereq-pass-next"
              onClick={handlePass}
              className="h-12 rounded-2xl border border-emerald-200 bg-emerald-50 text-sm font-extrabold text-emerald-700 transition hover:bg-emerald-100"
            >
              ✅ 能独立做到
            </button>
          </div>
          <button
            type="button"
            data-testid="prereq-start-target"
            onClick={() => onStartTarget(currentId)}
            className={`flex h-12 w-full items-center justify-center rounded-2xl ${module.accent.solid} text-sm font-black text-white shadow-sm`}
          >
            🎯 就从 {currentId} {currentTarget?.name ?? ''} 开始练 →
          </button>
        </div>
      </div>
    </div>
  );
}
