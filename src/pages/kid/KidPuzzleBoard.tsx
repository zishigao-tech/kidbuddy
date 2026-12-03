import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MAX_KID_LEVEL } from '@/config/aiGame';
import {
  createPuzzleRun,
  isPuzzleSolved,
  pieceBackground,
  placePuzzlePiece,
  puzzleCheer,
  puzzleLevelFor,
  puzzlePlacedCount,
  puzzleStars,
  takePuzzlePieceBack,
  type PuzzleBand,
  type PuzzleRun,
} from '@/config/kidPuzzle';
import { useKid, type KidCompanion } from './KidContext';
import { CompanionAvatar } from './components/ChatBubble';
import { StarRow } from './components/StarRow';

/** 一整块拼图的样子：用 background-position 从整图里“取景”出这一格 */
function pieceStyle(level: ReturnType<typeof puzzleLevelFor>, pieceId: number) {
  return pieceBackground(level.scene, pieceId, level.rows, level.cols);
}

export function PuzzleSession({
  levelNumber,
  band,
  host,
  onReplay,
}: {
  levelNumber: number;
  band: PuzzleBand;
  host: KidCompanion;
  onReplay: () => void;
}) {
  const navigate = useNavigate();
  const { recordGame } = useKid();
  const level = useMemo(() => puzzleLevelFor(levelNumber, band), [levelNumber, band]);
  const [run, setRun] = useState<PuzzleRun>(() => createPuzzleRun(level.pieces));
  const [selected, setSelected] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [wrongSlot, setWrongSlot] = useState<number | null>(null);
  const [preview, setPreview] = useState(false);
  const [result, setResult] = useState<{ stars: number; starsGained: number } | null>(null);
  const [dragging, setDragging] = useState<{ pieceId: number; x: number; y: number } | null>(null);
  const [hoverSlot, setHoverSlot] = useState<number | null>(null);
  const dragStartRef = useRef<{ pieceId: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const attemptRef = useRef<(pieceId: number, slot: number) => void>(() => {});

  const placed = puzzlePlacedCount(run);
  const cheer = result ? '拼好啦！' : puzzleCheer(placed, level.pieces, mistakes);
  const nextLevel = level.levelNumber < MAX_KID_LEVEL ? level.levelNumber + 1 : null;

  // 高亮“放错了”的格子，400ms 后自己消失
  useEffect(() => {
    if (wrongSlot === null) return;
    const timer = window.setTimeout(() => setWrongSlot(null), 450);
    return () => window.clearTimeout(timer);
  }, [wrongSlot]);

  // 看整图 4 秒后自动收起，避免孩子一直盯着底图抄
  useEffect(() => {
    if (!preview) return;
    const timer = window.setTimeout(() => setPreview(false), 4000);
    return () => window.clearTimeout(timer);
  }, [preview]);

  const finish = (stars: number) => {
    const starsGained = recordGame({
      gameId: 'puzzle',
      levelId: level.id,
      levelNumber: level.levelNumber,
      stars,
    });
    setResult({ stars, starsGained });
  };

  const attempt = (pieceId: number, slot: number) => {
    if (result) return;
    const outcome = placePuzzlePiece(run, pieceId, slot);
    if (!outcome.correct) {
      setMistakes((value) => value + 1);
      setWrongSlot(slot);
      setSelected(null);
      return;
    }
    setRun(outcome.run);
    setSelected(null);
    if (isPuzzleSolved(outcome.run)) finish(puzzleStars(level, { mistakes, hintsUsed }));
  };
  attemptRef.current = attempt;

  // 用 Pointer 事件实现跨平台跟手拖拽，绕开 macOS Tauri WKWebView 吞掉原生 HTML5 drop 的限制
  useEffect(() => {
    const findSlotUnder = (x: number, y: number): number | null => {
      const els = document.elementsFromPoint(x, y);
      for (const el of els) {
        const attr = (el as HTMLElement).dataset?.puzzleSlot;
        if (attr !== undefined) {
          const n = Number(attr);
          if (Number.isInteger(n)) return n;
        }
      }
      return null;
    };

    const onMove = (e: PointerEvent) => {
      const start = dragStartRef.current;
      if (!start) return;
      if (!start.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) >= 6) {
        start.moved = true;
        suppressClickRef.current = true;
      }
      if (start.moved) {
        setDragging({ pieceId: start.pieceId, x: e.clientX, y: e.clientY });
        setHoverSlot(findSlotUnder(e.clientX, e.clientY));
      }
    };

    const onUp = (e: PointerEvent) => {
      const start = dragStartRef.current;
      if (!start) return;
      dragStartRef.current = null;
      if (start.moved) {
        const slot = findSlotUnder(e.clientX, e.clientY);
        setDragging(null);
        setHoverSlot(null);
        if (slot !== null) {
          attemptRef.current(start.pieceId, slot);
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const handleSlot = (slot: number) => {
    if (result) return;
    if (run.board[slot] !== null) {
      // 已经放上去的块，点一下拿回小筐
      setRun(takePuzzlePieceBack(run, slot));
      return;
    }
    if (selected === null) return;
    attempt(selected, slot);
  };

  const reshuffle = () => {
    if (result) return;
    setRun(createPuzzleRun(level.pieces));
    setSelected(null);
  };

  const openPreview = () => {
    if (result) return;
    setHintsUsed((value) => value + 1);
    setPreview(true);
  };

  const pct = level.pieces > 0 ? Math.round((placed / level.pieces) * 100) : 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="kid-puzzle" data-level={level.levelNumber}>
      {/* 顶部悬浮栏 */}
      <div className="mx-auto w-full max-w-5xl shrink-0 px-4 pb-2">
        <div className="flex items-center gap-3 rounded-[24px] border border-white/90 bg-white/90 px-3 py-2 shadow-sm backdrop-blur-md">
          <Link
            to="/games/puzzle"
            aria-label="返回"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-xl font-bold text-slate-700 hover:bg-slate-200"
          >
            ←
          </Link>
          <CompanionAvatar companion={host} size={42} />
          <h1 className="min-w-0 flex-1 truncate text-lg font-black text-slate-800 sm:text-xl">
            第 {level.levelNumber} 关 · {level.emoji} {level.title}
          </h1>
          <span
            className="shrink-0 rounded-full bg-amber-50 px-3.5 py-1.5 text-sm font-black text-amber-700 ring-1 ring-amber-200/80"
            data-testid="puzzle-status"
          >
            已拼 {placed} / {level.pieces} 块
          </span>
        </div>
      </div>

      {/* 主区域：宽屏左盘面 + 右碎片筐与控制区，一屏完成无需来回滚 */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
        <div className="mx-auto flex h-full max-w-5xl flex-col items-center justify-center gap-4 md:grid md:grid-cols-[minmax(0,1fr)_320px] md:items-center md:gap-5">
          {/* 左：自适应正方形拼图底板 */}
          <div className="flex w-full items-center justify-center">
            <div className="w-[min(100%,380px,calc(100dvh-290px))] min-w-[260px] rounded-[28px] border-2 border-amber-200/80 bg-white/95 p-2.5 shadow-md sm:p-3 md:w-[min(100%,480px,calc(100dvh-132px))]">
              <div
                className="relative aspect-square w-full overflow-hidden rounded-[22px] bg-slate-50 shadow-inner"
                data-testid="puzzle-board"
              >
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 opacity-[0.2]"
                  style={{
                    backgroundImage: pieceStyle(level, 0).backgroundImage,
                    backgroundSize: '100% 100%',
                  }}
                />
                <div
                  className="absolute inset-0 grid gap-1 p-1"
                  style={{
                    gridTemplateColumns: `repeat(${level.cols}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${level.rows}, minmax(0, 1fr))`,
                  }}
                >
                  {run.board.map((pieceId, slot) => {
                    const isWrong = wrongSlot === slot;
                    const filled = pieceId !== null;
                    const isHover = !filled && hoverSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => handleSlot(slot)}
                        data-puzzle-slot={slot}
                        aria-label={filled ? `第 ${slot + 1} 格已放好，点一下取回` : `第 ${slot + 1} 格，空`}
                        data-testid={`puzzle-slot-${slot}`}
                        data-filled={filled ? '1' : '0'}
                        className={`h-full w-full min-h-12 overflow-hidden rounded-xl border-2 transition ${
                          filled
                            ? 'border-white bg-white shadow-sm'
                            : isWrong
                              ? 'border-rose-400 bg-rose-100/80 ring-2 ring-rose-200'
                              : isHover
                                ? 'scale-[1.03] border-amber-500 bg-amber-100/80 ring-4 ring-amber-200'
                                : selected !== null || dragging !== null
                                  ? 'border-dashed border-amber-400/90 bg-amber-50/40 hover:bg-amber-100/60'
                                  : 'border-dashed border-slate-300/90 bg-white/45 hover:bg-white/70'
                        }`}
                        style={filled ? pieceStyle(level, pieceId) : undefined}
                      >
                        {filled ? <span className="sr-only">{`第 ${slot + 1} 块`}</span> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* 右：进度 + 伙伴鼓励 + 碎片小筐 + 工具按钮 */}
          <div className="flex w-full max-w-[420px] flex-col gap-3 md:max-h-[calc(100dvh-132px)] md:max-w-none">
            <div className="rounded-[24px] border border-amber-200/75 bg-white/95 p-3.5 shadow-sm">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-extrabold text-slate-500">🧩 拼图进度</span>
                <span className="text-sm font-black text-amber-600">
                  {placed} / {level.pieces} 块
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-amber-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-slate-400">
                <span>网格 {level.rows} × {level.cols}</span>
                <span>放错 {mistakes} 次</span>
              </div>
            </div>

            <div
              className="rounded-[22px] border border-slate-200/70 bg-white/90 px-4 py-2.5 text-sm font-bold text-slate-600 shadow-sm"
              data-testid="puzzle-cheer"
            >
              <span className="mr-1.5" aria-hidden>{host.meta.emoji}</span>
              {cheer}
            </div>

            {!result && (
              <>
                <div className="flex min-h-0 flex-col rounded-[26px] border border-slate-200/80 bg-white/95 p-3.5 shadow-sm">
                  <div className="mb-2 flex items-center justify-between px-0.5 text-xs font-extrabold text-slate-500">
                    <span>🧺 小筐里的碎片（点选或拖动）</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">剩 {run.tray.length} 块</span>
                  </div>
                  <div
                    className="flex max-h-48 flex-wrap justify-center gap-2 overflow-y-auto py-1 md:max-h-56"
                    data-testid="puzzle-tray"
                  >
                    {run.tray.map((pieceId) => (
                      <button
                        key={pieceId}
                        type="button"
                        draggable
                        onDragStart={(event) => event.preventDefault()}
                        onPointerDown={(event) => {
                          if (result) return;
                          suppressClickRef.current = false;
                          dragStartRef.current = { pieceId, x: event.clientX, y: event.clientY, moved: false };
                        }}
                        onClick={() => setSelected((prev) => {
                          if (suppressClickRef.current) {
                            suppressClickRef.current = false;
                            return prev;
                          }
                          return prev === pieceId ? null : pieceId;
                        })}
                        aria-label={`碎片 ${pieceId + 1}`}
                        aria-pressed={selected === pieceId}
                        data-testid={`puzzle-piece-${pieceId}`}
                        style={{ ...pieceStyle(level, pieceId), touchAction: 'none' }}
                        className={`h-14 w-14 min-h-12 shrink-0 cursor-grab select-none overflow-hidden rounded-xl border-2 shadow-sm transition active:scale-95 active:cursor-grabbing ${
                          dragging?.pieceId === pieceId
                            ? 'opacity-35 ring-2 ring-amber-300'
                            : selected === pieceId
                              ? 'scale-105 border-amber-400 ring-4 ring-amber-200'
                              : 'border-white hover:border-amber-200'
                        }`}
                      />
                    ))}
                  </div>
                  {run.tray.length === 0 && (
                    <p className="py-2 text-center text-sm font-bold text-slate-400">碎片都放上去啦～</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={openPreview}
                    data-testid="puzzle-preview"
                    className="h-14 rounded-2xl border border-indigo-200 bg-white text-sm font-extrabold text-indigo-600 shadow-sm transition hover:bg-indigo-50 active:scale-[0.99]"
                  >
                    👀 看整幅画
                  </button>
                  <button
                    type="button"
                    onClick={reshuffle}
                    data-testid="puzzle-reshuffle"
                    className="h-14 rounded-2xl border border-slate-200 bg-white text-sm font-bold text-slate-600 shadow-sm transition hover:bg-slate-50 active:scale-[0.99]"
                  >
                    🔀 重新打乱
                  </button>
                </div>
              </>
            )}

            {result && (
              <div
                className="flex flex-col items-center gap-3 rounded-[28px] border-2 border-amber-200/80 bg-white p-5 text-center shadow-lg"
                data-testid="game-result"
              >
                <div className="text-2xl font-black text-slate-800">{result.stars > 0 ? '拼好啦！' : '没关系，再来一次！'}</div>
                <StarRow count={result.stars} size={40} />
                {result.starsGained > 0 && <div className="text-sm font-bold text-amber-600">获得 {result.starsGained} 颗新星星</div>}
                <div className="mt-1 grid w-full grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={onReplay}
                    className="h-14 rounded-2xl border border-slate-200 bg-slate-50 text-base font-bold text-slate-700 hover:bg-slate-100"
                  >
                    再玩一次
                  </button>
                  {result.stars > 0 && nextLevel ? (
                    <button
                      type="button"
                      data-testid="next-level"
                      onClick={() => navigate(`/games/puzzle/${nextLevel}`)}
                      className="h-14 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-base font-extrabold text-white shadow-sm"
                    >
                      下一关 →
                    </button>
                  ) : (
                    <Link
                      to="/games/puzzle"
                      className="flex h-14 items-center justify-center rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-base font-extrabold text-white shadow-sm"
                    >
                      选关卡
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {dragging && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-50 h-20 w-20 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border-2 border-amber-400 shadow-2xl ring-4 ring-amber-200/70"
          style={{
            left: dragging.x,
            top: dragging.y,
            ...pieceStyle(level, dragging.pieceId),
          }}
        />
      )}

      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-6 backdrop-blur-sm"
          role="dialog"
          aria-label="整幅画预览"
          data-testid="puzzle-preview-modal"
          onClick={() => setPreview(false)}
        >
          <div
            className="w-full max-w-sm rounded-[32px] border border-white/80 bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="aspect-square w-full rounded-2xl border border-slate-100 shadow-inner"
              style={{
                backgroundImage: pieceStyle(level, 0).backgroundImage,
                backgroundSize: '100% 100%',
              }}
            />
            <p className="mt-3 text-center text-sm font-bold text-slate-600">记住它的样子，待会儿就靠你啦～</p>
            <button
              type="button"
              onClick={() => setPreview(false)}
              className="mt-3 h-14 w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-base font-extrabold text-white shadow-sm"
            >
              记住啦，继续拼！
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
