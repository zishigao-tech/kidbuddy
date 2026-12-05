import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getChainTarget } from '@/config/chainTargets';
import {
  CHAIN_MODE_META,
  chainPlan,
  chainStats,
  type ChainMode,
  type ChainStepRecord,
} from '@/config/chainTraining';
import type { ChainRun } from '@/config/chainRecord';
import { getCognitionTarget } from '@/config/cognitionTargets';
import type { DeliveryCardTheme } from '@/config/deliveryCard';
import {
  DTT_WAIT_MS,
  computeDttStats,
  dttMasteryHint,
  dttToAchievement,
  type DttOutcome,
  type DttPromptLevel,
} from '@/config/dtt';
import {
  SETTINGS,
  getExpressionTarget,
  type SettingId,
} from '@/config/expressionTargets';
import {
  addSessionTo,
  loadBookFrom,
  sessionsOf,
  suggestScore,
  type ExpressionRound,
  type ExpressionSession,
} from '@/config/kidExpression';
import { getActiveChildName, setActiveChildName } from '@/config/childProfiles';
import { loadKidMemory } from '@/config/kidMemory';
import {
  PLAIN_PROMPT_META,
  buildChainPlainCard,
  buildDttPlainCard,
} from '@/config/parentPlainGuide';
import {
  buildQuickChainSession,
  buildQuickDttSession,
  listQuickTargets,
  loadQuickPrefs,
  quickLogBookKey,
  saveQuickPrefs,
  type QuickDttEntry,
  type QuickLogPrefs,
  type QuickModuleId,
} from '@/config/quickLog';
import { ChildSwitcherBar } from '@/pages/kid/components/ChildSwitcherBar';
import { RecordExportSheet } from '@/pages/kid/components/RecordExportSheet';
import { SyncPackModal } from '@/pages/kid/components/SyncPackModal';

type ChainCellState = 'independent' | 'verbal' | 'model' | 'physical' | 'failed' | 'skipped';

const CHAIN_CELL_CYCLE: ChainCellState[] = [
  'independent',
  'verbal',
  'model',
  'physical',
  'failed',
  'skipped',
];

const CHAIN_CELL_META: Record<ChainCellState, { label: string; cls: string }> = {
  independent: { label: '独立', cls: 'border-emerald-300 bg-emerald-50 text-emerald-800' },
  verbal: { label: '口头', cls: 'border-amber-300 bg-amber-50 text-amber-800' },
  model: { label: '示范', cls: 'border-orange-300 bg-orange-50 text-orange-800' },
  physical: { label: '手把手', cls: 'border-rose-300 bg-rose-50 text-rose-800' },
  failed: { label: '未做到', cls: 'border-rose-400 bg-rose-100 text-rose-900' },
  skipped: { label: '跳过', cls: 'border-dashed border-slate-300 bg-slate-100 text-slate-500' },
};

const MODULE_TABS: Array<{ id: QuickModuleId; label: string; emoji: string; accent: string; theme: DeliveryCardTheme; title: string }> = [
  { id: 'expression', label: '表达', emoji: '💬', accent: 'bg-rose-500', theme: 'rose', title: '说说小课堂' },
  { id: 'cognition', label: '认知', emoji: '🧩', accent: 'bg-indigo-500', theme: 'indigo', title: '认知理解' },
  { id: 'life', label: '生活链', emoji: '🧸', accent: 'bg-sky-500', theme: 'sky', title: '生活小能手' },
];

function entryChip(e: QuickDttEntry): { text: string; cls: string } {
  if (e.skipped) return { text: '⏭跳', cls: 'bg-slate-200 text-slate-600' };
  if (e.outcome !== 'correct') return { text: '✕错', cls: 'bg-rose-100 text-rose-700' };
  if (e.promptLevel === 'verbal') return { text: '🟡口', cls: 'bg-amber-100 text-amber-800' };
  if (e.promptLevel === 'model') return { text: '🟠示', cls: 'bg-orange-100 text-orange-800' };
  if (e.promptLevel === 'physical') return { text: '🔴手', cls: 'bg-rose-100 text-rose-700' };
  return { text: '✅独', cls: 'bg-emerald-100 text-emerald-800' };
}

function toStepRecords(
  targetSteps: number[],
  map: Record<number, ChainCellState>,
): ChainStepRecord[] {
  return targetSteps.map((order) => {
    const state = map[order] ?? 'independent';
    if (state === 'skipped') return { order, promptLevel: 'independent', done: false, skipped: true };
    if (state === 'failed') return { order, promptLevel: 'physical', done: false };
    return { order, promptLevel: state, done: true };
  });
}

export default function QuickLogPage() {
  const [prefs, setPrefs] = useState<QuickLogPrefs>(() =>
    loadQuickPrefs(getActiveChildName(loadKidMemory().nickname || '小朋友')),
  );
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [showMeta, setShowMeta] = useState(false);
  const [showSync, setShowSync] = useState(false);

  // DTT 状态
  const [entries, setEntries] = useState<QuickDttEntry[]>([]);
  const [quoteDraft, setQuoteDraft] = useState('');
  const [materialDraft, setMaterialDraft] = useState('');
  const [nextNote, setNextNote] = useState('');
  const [waitState, setWaitState] = useState<'idle' | 'running' | 'done'>('idle');
  const [waitPct, setWaitPct] = useState(0);
  const waitTimerRef = useRef<number | null>(null);

  // 链式状态
  const chainTarget = useMemo(
    () => (prefs.moduleId === 'life' ? getChainTarget(prefs.targetId) : undefined),
    [prefs.moduleId, prefs.targetId],
  );
  const [chainMode, setChainMode] = useState<ChainMode>('backward');
  const [chainMastered, setChainMastered] = useState(0);
  const [stepStates, setStepStates] = useState<Record<number, ChainCellState>>({});
  const [boardDirty, setBoardDirty] = useState(false);
  const [runs, setRuns] = useState<ChainRun[]>([]);

  // 保存后的交付弹窗
  const [exporting, setExporting] = useState<{
    session: ExpressionSession;
    history: ExpressionSession[];
    theme: DeliveryCardTheme;
    moduleTitle: string;
    accentClass: string;
  } | null>(null);

  useEffect(() => {
    saveQuickPrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (waitTimerRef.current !== null) window.clearInterval(waitTimerRef.current);
    };
  }, []);

  const targets = useMemo(() => listQuickTargets(prefs.moduleId), [prefs.moduleId]);
  const activeTab = MODULE_TABS.find((t) => t.id === prefs.moduleId) ?? MODULE_TABS[0];

  const dttTarget = useMemo(() => {
    if (prefs.moduleId === 'cognition') return getCognitionTarget(prefs.targetId);
    if (prefs.moduleId === 'expression') return getExpressionTarget(prefs.targetId);
    return undefined;
  }, [prefs.moduleId, prefs.targetId]);

  const stopWaitTimer = () => {
    if (waitTimerRef.current !== null) {
      window.clearInterval(waitTimerRef.current);
      waitTimerRef.current = null;
    }
    setWaitState('idle');
    setWaitPct(0);
  };

  const startWaitTimer = () => {
    if (waitTimerRef.current !== null) window.clearInterval(waitTimerRef.current);
    const started = Date.now();
    setWaitState('running');
    setWaitPct(0);
    waitTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - started;
      const pct = Math.min(100, Math.round((elapsed / DTT_WAIT_MS) * 100));
      setWaitPct(pct);
      if (elapsed >= DTT_WAIT_MS) {
        if (waitTimerRef.current !== null) {
          window.clearInterval(waitTimerRef.current);
          waitTimerRef.current = null;
        }
        setWaitState('done');
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(40);
        }
      }
    }, 60);
  };

  const switchModule = (moduleId: QuickModuleId) => {
    const nextTargets = listQuickTargets(moduleId);
    const firstId = nextTargets[0]?.id ?? prefs.targetId;
    setPrefs((p) => ({ ...p, moduleId, targetId: firstId }));
    setEntries([]);
    setRuns([]);
    setStepStates({});
    setBoardDirty(false);
    stopWaitTimer();
    if (moduleId === 'life') {
      const ct = getChainTarget(firstId);
      setChainMode(ct?.defaultMode ?? 'backward');
      setChainMastered(0);
    }
  };

  const selectTarget = (targetId: string) => {
    setPrefs((p) => ({ ...p, targetId }));
    setEntries([]);
    setRuns([]);
    setStepStates({});
    setBoardDirty(false);
    stopWaitTimer();
    if (prefs.moduleId === 'life') {
      const ct = getChainTarget(targetId);
      setChainMode(ct?.defaultMode ?? 'backward');
      setChainMastered(0);
    }
  };

  // DTT 操作
  const addDttEntry = (outcome: DttOutcome, promptLevel: DttPromptLevel | null, skipped = false) => {
    stopWaitTimer();
    const note = quoteDraft.trim();
    setEntries((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        outcome,
        promptLevel,
        ...(skipped ? { skipped: true } : {}),
        ...(note ? { note } : {}),
      },
    ]);
    if (note) setQuoteDraft('');
  };

  const undoDtt = () => {
    setEntries((prev) => prev.slice(0, -1));
  };

  const dttStats = useMemo(
    () =>
      computeDttStats(
        entries
          .filter((e) => !e.skipped)
          .map((e) => ({ outcome: e.outcome, promptLevel: e.promptLevel })),
      ),
    [entries],
  );
  const dttHint = dttMasteryHint(dttStats);
  const dttSuggest = useMemo(() => {
    const rounds: Pick<ExpressionRound, 'skipped' | 'achievement'>[] = entries.map((e) => ({
      skipped: e.skipped,
      achievement: e.skipped
        ? null
        : dttToAchievement({ outcome: e.outcome, promptLevel: e.promptLevel ?? 'physical' }),
    }));
    return suggestScore(rounds as ExpressionRound[]);
  }, [entries]);

  // 链式操作
  const plan = useMemo(() => {
    if (!chainTarget) return null;
    return chainPlan(chainTarget, { mode: chainMode, mastered: chainMastered });
  }, [chainTarget, chainMode, chainMastered]);

  const currentChainStats = useMemo(() => {
    if (!chainTarget || !plan) return null;
    const recs = toStepRecords(plan.targetSteps, stepStates);
    return chainStats(chainTarget, recs, plan.targetSteps);
  }, [chainTarget, plan, stepStates]);

  const cycleStep = (order: number) => {
    setBoardDirty(true);
    setStepStates((prev) => {
      const cur = prev[order] ?? 'independent';
      const next = CHAIN_CELL_CYCLE[(CHAIN_CELL_CYCLE.indexOf(cur) + 1) % CHAIN_CELL_CYCLE.length];
      return { ...prev, [order]: next };
    });
  };

  const commitChainRun = () => {
    if (!plan) return;
    const run: ChainRun = {
      mode: chainMode,
      mastered: chainMastered,
      steps: toStepRecords(plan.targetSteps, stepStates),
    };
    setRuns((prev) => [...prev, run]);
    setStepStates({});
    setBoardDirty(false);
  };

  const saveAndDeliver = () => {
    const bookKey = quickLogBookKey(prefs.moduleId);
    const book = loadBookFrom(bookKey);

    let session: ExpressionSession;
    if (prefs.moduleId === 'life') {
      if (!chainTarget || !plan) return;
      const finalRuns =
        runs.length === 0 || boardDirty
          ? [
              ...runs,
              {
                mode: chainMode,
                mastered: chainMastered,
                steps: toStepRecords(plan.targetSteps, stepStates),
              },
            ]
          : runs;
      session = buildQuickChainSession({
        targetId: chainTarget.id,
        student: prefs.student,
        by: prefs.by,
        runs: finalRuns,
        note: nextNote,
        book,
      });
      setRuns([]);
      setStepStates({});
      setBoardDirty(false);
    } else {
      if (entries.length === 0) return;
      const matSlotKey = dttTarget?.materials[0]?.key ?? 'item';
      const materials = materialDraft.trim() ? { [matSlotKey]: materialDraft.trim() } : undefined;
      session = buildQuickDttSession({
        moduleId: prefs.moduleId,
        targetId: prefs.targetId,
        student: prefs.student,
        by: prefs.by,
        setting: prefs.setting,
        materials,
        entries,
        note: nextNote,
        book,
      });
      setEntries([]);
    }

    const updated = addSessionTo(bookKey, book, session);
    setNextNote('');
    setExporting({
      session,
      history: sessionsOf(updated, session.student).filter((s) => s.targetId === session.targetId),
      theme: activeTab.theme,
      moduleTitle: activeTab.title,
      accentClass: activeTab.accent,
    });
  };

  return (
    <div
      className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col bg-slate-50 text-slate-800"
      data-testid="quick-log-page"
    >
      {/* 顶栏 */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 px-3 py-2.5 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <Link
            to={`/${prefs.moduleId}`}
            className="flex h-12 items-center gap-1 rounded-2xl bg-slate-100 px-3 text-xs font-extrabold text-slate-700"
          >
            ← 带练台
          </Link>
          <div className="text-center">
            <div className="text-base font-black tracking-tight text-slate-900">⚡ 单手快记</div>
            <div className="text-[11px] font-bold text-slate-400">
              {prefs.student || '小朋友'} · {prefs.by}
            </div>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
              online ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-100 text-amber-800'
            }`}
          >
            {online ? '离线可用' : '离线记账中'}
          </span>
        </div>

        {/* 模块切换 + 目标选择 */}
        <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1">
          {MODULE_TABS.map((tab) => {
            const active = tab.id === prefs.moduleId;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`quick-tab-${tab.id}`}
                onClick={() => switchModule(tab.id)}
                className={`h-12 rounded-xl text-xs font-extrabold transition ${
                  active ? `${tab.accent} text-white shadow-sm` : 'text-slate-600'
                }`}
              >
                {tab.emoji} {tab.label}
              </button>
            );
          })}
        </div>

        <div className="mt-2 flex items-center gap-2">
          <select
            aria-label="选择训练目标"
            value={prefs.targetId}
            onChange={(e) => selectTarget(e.target.value)}
            className="h-12 min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none focus:border-slate-400"
          >
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.id} · {t.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowMeta((v) => !v)}
            className="h-12 shrink-0 rounded-2xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700"
          >
            {showMeta ? '收起设定' : '⚙️ 档案/场景'}
          </button>
        </div>

        {showMeta && (
          <div className="mt-2 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <ChildSwitcherBar
              student={prefs.student}
              onSelectStudent={(name) => {
                const active = setActiveChildName(name);
                setPrefs((p) => ({ ...p, student: active }));
              }}
              onOpenSync={() => setShowSync(true)}
              accentClass={activeTab.accent}
              testId="quick-student"
            />
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-500">谁带练</span>
              <div className="flex gap-1">
                {(['教师', '家长'] as const).map((subj) => (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setPrefs((p) => ({ ...p, by: subj }))}
                    className={`h-12 rounded-xl px-3 text-xs font-extrabold ${
                      prefs.by === subj ? 'bg-slate-800 text-white' : 'border border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {subj}
                  </button>
                ))}
              </div>
            </div>

            {prefs.moduleId !== 'life' && (
              <>
                <div>
                  <span className="font-bold text-slate-500">训练场景</span>
                  <div className="mt-1 grid grid-cols-4 gap-1.5">
                    {SETTINGS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setPrefs((p) => ({ ...p, setting: s.id as SettingId }))}
                        className={`h-12 rounded-xl text-xs font-bold ${
                          prefs.setting === s.id
                            ? `${activeTab.accent} text-white`
                            : 'border border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        {s.emoji} {s.label}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  maxLength={32}
                  value={materialDraft}
                  onChange={(e) => setMaterialDraft(e.target.value)}
                  placeholder="可选：现场教具（如 泡泡水 / 红色积木）"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700"
                />
              </>
            )}
          </div>
        )}
      </header>

      {/* 中段记录工作区 */}
      <main className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {prefs.moduleId !== 'life' ? (
          <>
            {prefs.by === '家长' && dttTarget && (() => {
              const plain = buildDttPlainCard(dttTarget);
              return (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-3 text-xs leading-relaxed text-amber-950">
                  <div className="font-black text-amber-900">🏡 家长陪练口诀</div>
                  <div className="mt-1"><b>怎么做：</b>{plain.doThis}</div>
                  <div className="mt-0.5"><b>别踩坑：</b>{plain.avoidThis}</div>
                </div>
              );
            })()}

            {/* 实时统计 */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>
                  已判定 <b className="text-slate-800">{dttStats.total}</b> 试次
                  {entries.filter((e) => e.skipped).length > 0
                    ? ` · 跳过 ${entries.filter((e) => e.skipped).length}`
                    : ''}
                </span>
                <span>
                  独立率 <b className="text-emerald-700">{Math.round(dttStats.independentRate * 100)}%</b> · 建议{' '}
                  <b className="text-slate-900">{dttSuggest === null ? '—' : `${dttSuggest} 分`}</b>
                </span>
              </div>
              {dttHint && (
                <div className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                  💡 {dttHint}
                </div>
              )}
            </div>

            {/* 3 秒等待窗进度条 */}
            {waitState !== 'idle' && (
              <div
                className={`rounded-2xl border p-3 ${
                  waitState === 'done'
                    ? 'border-amber-300 bg-amber-50 text-amber-900'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span>
                    {waitState === 'done'
                      ? '⏰ 3 秒已到：仍无反应可按计划给辅助'
                      : '⏱️ 3 秒等待窗（不催问、不递眼神）'}
                  </span>
                  <span>{Math.min(3, ((waitPct / 100) * 3)).toFixed(1)}s</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full transition-all duration-75 ${
                      waitState === 'done' ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                    style={{ width: `${waitPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* 已记试次气泡 */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
              <div className="text-xs font-extrabold text-slate-600">本节试次流水</div>
              {entries.length === 0 ? (
                <p className="py-5 text-center text-xs text-slate-400">
                  直接用下方大拇指按钮单手点记每次反应，下课一键出微信长图
                </p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {entries.map((e, i) => {
                    const chip = entryChip(e);
                    return (
                      <span
                        key={e.id}
                        className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-extrabold ${chip.cls}`}
                      >
                        <span>{i + 1}.</span>
                        <span>{chip.text}</span>
                        {e.note && <span className="max-w-[90px] truncate font-medium">「{e.note}」</span>}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 原话与下次备注 */}
            <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
              <input
                type="text"
                maxLength={60}
                value={quoteDraft}
                onChange={(e) => setQuoteDraft(e.target.value)}
                placeholder="可选：记一句孩子原话（会附到下一笔试次上）"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 outline-none focus:border-slate-400"
              />
              <input
                type="text"
                maxLength={80}
                value={nextNote}
                onChange={(e) => setNextNote(e.target.value)}
                placeholder="可选：今晚回家配合 / 下次调整（1 句话）"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 outline-none focus:border-slate-400"
              />
            </div>
          </>
        ) : (
          chainTarget &&
          plan && (
            <>
              {prefs.by === '家长' && (() => {
                const plain = buildChainPlainCard(chainTarget);
                return (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-3 text-xs leading-relaxed text-amber-950">
                    <div className="font-black text-amber-900">🏡 家长陪练口诀</div>
                    <div className="mt-1"><b>怎么带：</b>{plain.doThis}</div>
                    <div className="mt-0.5"><b>别踩坑：</b>{plain.avoidThis}</div>
                  </div>
                );
              })()}

              {/* 链式排法与已会步数 */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-1">
                    {(['backward', 'forward', 'total'] as ChainMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setChainMode(m);
                          setStepStates({});
                          setBoardDirty(false);
                        }}
                        className={`h-12 rounded-xl px-2.5 text-xs font-extrabold ${
                          chainMode === m ? 'bg-sky-500 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {CHAIN_MODE_META[m].short}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="减少已掌握步数"
                      onClick={() => setChainMastered((m) => Math.max(0, m - 1))}
                      className="h-12 w-12 rounded-xl bg-slate-100 text-base font-black text-slate-700"
                    >
                      −
                    </button>
                    <span className="min-w-[54px] text-center text-xs font-extrabold text-slate-700">
                      会 {chainMastered}/{chainTarget.steps.length}
                    </span>
                    <button
                      type="button"
                      aria-label="增加已掌握步数"
                      onClick={() =>
                        setChainMastered((m) => Math.min(chainTarget.steps.length, m + 1))
                      }
                      className="h-12 w-12 rounded-xl bg-slate-100 text-base font-black text-slate-700"
                    >
                      +
                    </button>
                  </div>
                </div>
                <p className="mt-2 rounded-xl bg-sky-50 px-3 py-2 text-xs font-bold text-sky-900">
                  {plan.line}
                </p>
                {currentChainStats && (
                  <div className="mt-2 flex items-center justify-between text-xs font-bold text-slate-500">
                    <span>已存 {runs.length} 遍</span>
                    <span>
                      {currentChainStats.firstPromptStep
                        ? `▲ 能力前沿：第 ${currentChainStats.firstPromptStep} 步`
                        : '✓ 本遍当前全独立'}
                    </span>
                  </div>
                )}
              </div>

              {/* 点按切换步骤辅助等级 */}
              <div className="space-y-2">
                {chainTarget.steps.map((step) => {
                  const isHelp = plan.helpSteps.includes(step.order);
                  if (isHelp) {
                    return (
                      <div
                        key={step.order}
                        className="flex min-h-14 items-center justify-between rounded-2xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-slate-400"
                      >
                        <span className="text-sm font-bold">
                          {step.order}. {step.name}
                        </span>
                        <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold">
                          大人代做
                        </span>
                      </div>
                    );
                  }
                  const state = stepStates[step.order] ?? 'independent';
                  const meta = CHAIN_CELL_META[state];
                  return (
                    <button
                      key={step.order}
                      type="button"
                      onClick={() => cycleStep(step.order)}
                      className={`flex min-h-14 w-full items-center justify-between rounded-2xl border-2 px-4 py-2.5 text-left transition active:scale-[0.99] ${meta.cls}`}
                    >
                      <div>
                        <div className="text-sm font-black">
                          {step.order}. {step.name}
                        </div>
                        <div className="text-[11px] opacity-80">指令：{step.sd} · 点按切辅助等级</div>
                      </div>
                      <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-extrabold shadow-sm">
                        {meta.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
                <input
                  type="text"
                  maxLength={80}
                  value={nextNote}
                  onChange={(e) => setNextNote(e.target.value)}
                  placeholder="可选：今晚回家重点练哪步（1 句话）"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 outline-none focus:border-slate-400"
                />
              </div>
            </>
          )
        )}
      </main>

      {/* 底部单手拇指操作区 */}
      <footer className="sticky bottom-0 z-20 border-t border-slate-200/80 bg-white/95 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-md">
        {prefs.moduleId !== 'life' ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="quick-dtt-independent"
                onClick={() => addDttEntry('correct', 'independent')}
                className="h-16 rounded-2xl bg-emerald-500 text-base font-black text-white shadow-sm active:translate-y-0.5"
              >
                ✅ {prefs.by === '家长' ? PLAIN_PROMPT_META.independent.short : '独立完成'}
              </button>
              <button
                type="button"
                data-testid="quick-dtt-verbal"
                onClick={() => addDttEntry('correct', 'verbal')}
                className="h-16 rounded-2xl bg-amber-500 text-base font-black text-white shadow-sm active:translate-y-0.5"
              >
                🟡 {prefs.by === '家长' ? PLAIN_PROMPT_META.verbal.short : '口头提示'}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => addDttEntry('correct', 'model')}
                className="h-14 rounded-2xl bg-orange-500 text-sm font-extrabold text-white shadow-sm active:translate-y-0.5"
              >
                🟠 {prefs.by === '家长' ? PLAIN_PROMPT_META.model.short : '示范后做'}
              </button>
              <button
                type="button"
                onClick={() => addDttEntry('correct', 'physical')}
                className="h-14 rounded-2xl bg-rose-500 text-sm font-extrabold text-white shadow-sm active:translate-y-0.5"
              >
                🔴 {prefs.by === '家长' ? PLAIN_PROMPT_META.physical.short : '手把手'}
              </button>
              <button
                type="button"
                onClick={() => addDttEntry(waitState === 'done' ? 'no_response' : 'incorrect', null)}
                className="h-14 rounded-2xl bg-slate-700 text-sm font-extrabold text-white shadow-sm active:translate-y-0.5"
              >
                ✕ 错/无反应
              </button>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={startWaitTimer}
                className="h-12 rounded-2xl border border-slate-200 bg-slate-100 px-3 text-xs font-extrabold text-slate-700"
              >
                ⏱️ 等3秒
              </button>
              <button
                type="button"
                onClick={() => addDttEntry('incorrect', null, true)}
                className="h-12 rounded-2xl border border-slate-200 bg-slate-100 px-3 text-xs font-extrabold text-slate-600"
              >
                ⏭ 跳过
              </button>
              <button
                type="button"
                disabled={entries.length === 0}
                onClick={undoDtt}
                className="h-12 rounded-2xl border border-slate-200 bg-slate-100 px-3 text-xs font-extrabold text-slate-600 disabled:opacity-40"
              >
                ↩️ 撤销
              </button>
              <button
                type="button"
                data-testid="quick-save-deliver"
                disabled={entries.length === 0}
                onClick={saveAndDeliver}
                className={`h-12 flex-1 rounded-2xl ${activeTab.accent} px-3 text-xs font-black text-white shadow-sm disabled:opacity-40`}
              >
                💾 存并出长图
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={commitChainRun}
              className="h-14 flex-1 rounded-2xl bg-slate-800 text-sm font-extrabold text-white shadow-sm active:translate-y-0.5"
            >
              ➕ 存第 {runs.length + 1} 遍
            </button>
            <button
              type="button"
              data-testid="quick-save-deliver"
              onClick={saveAndDeliver}
              className="h-14 flex-[1.3] rounded-2xl bg-sky-500 text-sm font-black text-white shadow-sm active:translate-y-0.5"
            >
              💾 存并出长图
            </button>
          </div>
        )}
      </footer>

      {exporting && (
        <RecordExportSheet
          session={exporting.session}
          history={exporting.history}
          accentTheme={exporting.theme}
          moduleTitle={exporting.moduleTitle}
          accentClass={exporting.accentClass}
          onClose={() => setExporting(null)}
        />
      )}

      {showSync && (
        <SyncPackModal
          student={prefs.student}
          subject={prefs.by}
          accentClass={activeTab.accent}
          onMerged={(importedStudent) => {
            const active = setActiveChildName(importedStudent);
            setPrefs((p) => ({ ...p, student: active }));
          }}
          onClose={() => setShowSync(false)}
        />
      )}
    </div>
  );
}
