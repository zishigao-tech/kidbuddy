import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MAX_KID_LEVEL } from '@/config/aiGame';
import type { AgeBand } from '@/config/ageProfile';
import {
  MATCH_TILES,
  applyMatchSwap,
  areAdjacent,
  checkGomokuWin,
  createGomokuBoard,
  createMatchBoard,
  createSpotDiffLevel,
  findHintSwap,
  findMatchIndices,
  gomokuLevelFor,
  gomokuStars,
  matchThreeLevelFor,
  matchThreeStars,
  pickGomokuAiMove,
  spotDiffStars,
  suggestGomokuKidMove,
  type GomokuCell,
} from '@/config/kidMiniGames';
import { useKid, type KidCompanion } from './KidContext';
import { CompanionAvatar } from './components/ChatBubble';
import { StarRow } from './components/StarRow';

interface BoardSessionProps {
  levelNumber: number;
  band: AgeBand;
  host: KidCompanion;
  onReplay: () => void;
}

function ResultCard({
  gameId,
  stars,
  starsGained,
  nextLevel,
  wonTitle,
  onReplay,
}: {
  gameId: 'spot_diff' | 'match_three' | 'gomoku';
  stars: number;
  starsGained: number;
  nextLevel: number | null;
  wonTitle: string;
  onReplay: () => void;
}) {
  const navigate = useNavigate();
  return (
    <div
      className="mx-auto mt-4 flex max-w-md flex-col items-center gap-3 rounded-[32px] border-2 border-amber-200/80 bg-white p-6 text-center shadow-lg"
      data-testid="game-result"
    >
      <div className="text-3xl font-black text-slate-800">{stars > 0 ? wonTitle : '没关系，再来一次！'}</div>
      <StarRow count={stars} size={44} />
      {starsGained > 0 && <div className="text-base font-bold text-amber-600">获得 {starsGained} 颗新星星</div>}
      <div className="mt-2 grid w-full grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onReplay}
          className="h-14 rounded-2xl border border-slate-200 bg-slate-50 text-base font-bold text-slate-700 transition hover:bg-slate-100"
        >
          再玩一次
        </button>
        {stars > 0 && nextLevel ? (
          <button
            type="button"
            data-testid="next-level"
            onClick={() => navigate(`/games/${gameId}/${nextLevel}`)}
            className="h-14 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-base font-extrabold text-white shadow-sm"
          >
            下一关 →
          </button>
        ) : (
          <Link
            to={`/games/${gameId}`}
            className="flex h-14 items-center justify-center rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-base font-extrabold text-white shadow-sm"
          >
            选关卡
          </Link>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 1. 找不同（SpotDiffSession）
// ============================================================================

export function SpotDiffSession({ levelNumber, band, host, onReplay }: BoardSessionProps) {
  const { recordGame } = useKid();
  const [seedOffset, setSeedOffset] = useState(0);
  const level = useMemo(() => createSpotDiffLevel(levelNumber, band, seedOffset), [levelNumber, band, seedOffset]);
  const [found, setFound] = useState<number[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [wrongIdx, setWrongIdx] = useState<number | null>(null);
  const [hintIdx, setHintIdx] = useState<number | null>(null);
  const [result, setResult] = useState<{ stars: number; starsGained: number } | null>(null);

  const nextLevel = level.levelNumber < MAX_KID_LEVEL ? level.levelNumber + 1 : null;
  const totalDiffs = level.diffIndices.length;

  useEffect(() => {
    if (wrongIdx === null) return;
    const timer = window.setTimeout(() => setWrongIdx(null), 450);
    return () => window.clearTimeout(timer);
  }, [wrongIdx]);

  useEffect(() => {
    if (hintIdx === null) return;
    const timer = window.setTimeout(() => setHintIdx(null), 2600);
    return () => window.clearTimeout(timer);
  }, [hintIdx]);

  const handlePick = (idx: number) => {
    if (result || found.includes(idx)) return;
    if (level.diffIndices.includes(idx)) {
      const nextFound = [...found, idx];
      setFound(nextFound);
      if (hintIdx === idx) setHintIdx(null);
      if (nextFound.length >= totalDiffs) {
        const stars = spotDiffStars(mistakes, hintsUsed);
        const starsGained = recordGame({
          gameId: 'spot_diff',
          levelId: level.id,
          levelNumber: level.levelNumber,
          stars,
        });
        setResult({ stars, starsGained });
      }
    } else {
      setMistakes((m) => m + 1);
      setWrongIdx(idx);
    }
  };

  const triggerHint = () => {
    if (result) return;
    const remaining = level.diffIndices.filter((i) => !found.includes(i));
    if (!remaining.length) return;
    setHintsUsed((h) => h + 1);
    setHintIdx(remaining[0]);
  };

  const resetBoard = () => {
    setSeedOffset((s) => s + 1);
    setFound([]);
    setMistakes(0);
    setHintsUsed(0);
    setWrongIdx(null);
    setHintIdx(null);
    setResult(null);
  };

  const renderPanel = (title: string, badge: string, items: string[], side: 'left' | 'right') => (
    <div className={`rounded-[28px] border-2 border-white bg-gradient-to-br ${level.backdrop} p-3.5 shadow-md sm:p-4`}>
      <div className="mb-2.5 flex items-center justify-between px-1">
        <span className="text-sm font-black text-slate-700">{title}</span>
        <span className="rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-500 shadow-sm">
          {badge}
        </span>
      </div>
      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${level.cols}, minmax(0, 1fr))` }}
      >
        {items.map((emoji, idx) => {
          const isFound = found.includes(idx);
          const isWrong = wrongIdx === idx;
          const isHint = hintIdx === idx;
          return (
            <button
              key={`${side}-${idx}`}
              type="button"
              onClick={() => handlePick(idx)}
              data-testid={`spot-${side}-${idx}`}
              aria-label={`${title} 第 ${idx + 1} 格 ${emoji}`}
              className={`relative flex aspect-square min-h-14 items-center justify-center rounded-2xl border-2 text-3xl shadow-sm transition active:scale-95 sm:text-4xl ${
                isFound
                  ? 'border-emerald-400 bg-emerald-50 ring-2 ring-emerald-200'
                  : isWrong
                    ? 'border-rose-400 bg-rose-50'
                    : isHint
                      ? 'animate-pulse border-amber-400 bg-amber-50 ring-4 ring-amber-200'
                      : 'border-white/90 bg-white/90 hover:border-amber-200 hover:bg-white'
              }`}
            >
              <span aria-hidden>{emoji}</span>
              {isFound && (
                <span
                  aria-hidden
                  className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-xs font-black text-white shadow"
                >
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="kid-spot-diff" data-level={level.levelNumber}>
      <div className="mx-auto w-full max-w-5xl shrink-0 px-4 pb-2">
        <div className="flex items-center gap-3 rounded-[24px] border border-white/90 bg-white/90 px-3 py-2 shadow-sm backdrop-blur-md">
          <Link
            to="/games/spot_diff"
            aria-label="返回"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-xl font-bold text-slate-700 hover:bg-slate-200"
          >
            ←
          </Link>
          <CompanionAvatar companion={host} size={44} />
          <h1 className="min-w-0 flex-1 truncate text-xl font-black text-slate-800 sm:text-2xl">
            第 {level.levelNumber} 关 · {level.emoji} {level.title}
          </h1>
          <span className="shrink-0 rounded-full bg-emerald-50 px-3.5 py-1.5 text-sm font-black text-emerald-700 ring-1 ring-emerald-200/80" data-testid="spot-status">
            已找到 {found.length} / {totalDiffs}
          </span>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
        <div className="mx-auto max-w-5xl">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2" data-testid="spot-board">
            {renderPanel('🖼️ 左边的画', '原图', level.left, 'left')}
            {renderPanel('🔍 右边的画', `藏着 ${totalDiffs} 处不同`, level.right, 'right')}
          </div>

          <div className="mt-3 rounded-2xl bg-white/90 px-4 py-2.5 text-center text-sm font-bold text-slate-600 shadow-sm">
            <span className="mr-1.5" aria-hidden>{host.meta.emoji}</span>
            {result
              ? '太厉害啦！全部不同都被你的火眼金睛找出来啦！'
              : found.length === 0
                ? '一行一行仔细比一比，点左边或右边不一样的格子都可以哦～'
                : `好眼力！已经找到 ${found.length} 处啦，还差 ${totalDiffs - found.length} 处！`}
          </div>

          {result && (
            <ResultCard
              gameId="spot_diff"
              stars={result.stars}
              starsGained={result.starsGained}
              nextLevel={nextLevel}
              wonTitle="全部找出来啦！"
              onReplay={onReplay}
            />
          )}
        </div>
      </div>

      {!result && (
        <div className="mx-auto flex w-full max-w-5xl shrink-0 gap-3 px-4 pb-3">
          <button
            type="button"
            onClick={triggerHint}
            data-testid="spot-hint"
            className="h-14 flex-1 rounded-2xl border border-amber-200 bg-white text-base font-extrabold text-amber-700 shadow-sm transition hover:bg-amber-50"
          >
            💡 给个提示
          </button>
          <button
            type="button"
            onClick={resetBoard}
            data-testid="spot-refresh"
            className="h-14 flex-1 rounded-2xl border border-slate-200 bg-white text-base font-bold text-slate-600 shadow-sm transition hover:bg-slate-50"
          >
            🔀 换一组图
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. 消消乐（MatchThreeSession）
// ============================================================================

function playMatchChime(cascades: number) {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    const freqs = cascades > 1 ? [523, 659, 784, 1047] : [523, 659, 784];
    let t = ctx.currentTime + 0.01;
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
      t += 0.075;
    }
    window.setTimeout(() => void ctx.close(), 600);
  } catch {
    /* 静默忽略 */
  }
}

export function MatchThreeSession({ levelNumber, band, host, onReplay }: BoardSessionProps) {
  const { recordGame } = useKid();
  const level = useMemo(() => matchThreeLevelFor(levelNumber, band), [levelNumber, band]);
  const [board, setBoard] = useState<number[]>(() => createMatchBoard(level.rows, level.cols, level.kinds));
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [movesLeft, setMovesLeft] = useState(level.maxMoves);
  const [hintPair, setHintPair] = useState<[number, number] | null>(null);
  const [badPair, setBadPair] = useState<[number, number] | null>(null);
  const [clearingIndices, setClearingIndices] = useState<number[]>([]);
  const [clearBurst, setClearBurst] = useState<string | null>(null);
  const [animating, setAnimating] = useState(false);
  const [cheer, setCheer] = useState('按住水果往旁边拖动，或依次点两个相邻水果交换，连成 3 个就消除！');
  const [result, setResult] = useState<{ stars: number; starsGained: number } | null>(null);

  const dragRef = useRef<{ idx: number; x: number; y: number; triggered: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const settleTimerRef = useRef<number | null>(null);

  const nextLevel = level.levelNumber < MAX_KID_LEVEL ? level.levelNumber + 1 : null;
  const pct = Math.min(100, Math.round((score / level.targetScore) * 100));

  useEffect(() => {
    return () => {
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!hintPair) return;
    const timer = window.setTimeout(() => setHintPair(null), 2600);
    return () => window.clearTimeout(timer);
  }, [hintPair]);

  useEffect(() => {
    if (!badPair) return;
    const timer = window.setTimeout(() => setBadPair(null), 420);
    return () => window.clearTimeout(timer);
  }, [badPair]);

  const finishGame = (finalScore: number, remainingMoves: number) => {
    const stars = matchThreeStars(finalScore, level.targetScore, remainingMoves);
    const starsGained = recordGame({
      gameId: 'match_three',
      levelId: level.id,
      levelNumber: level.levelNumber,
      stars,
    });
    setResult({ stars, starsGained });
  };

  const trySwap = (fromIdx: number, toIdx: number) => {
    if (result || animating || !areAdjacent(fromIdx, toIdx, level.cols)) return;
    setSelected(null);
    setHintPair(null);

    const swapped = [...board];
    [swapped[fromIdx], swapped[toIdx]] = [swapped[toIdx], swapped[fromIdx]];
    const firstMatched = findMatchIndices(swapped, level.rows, level.cols);

    const outcome = applyMatchSwap(board, level.rows, level.cols, fromIdx, toIdx, level.kinds);
    if (!outcome.valid) {
      setBadPair([fromIdx, toIdx]);
      setCheer('这两个交换连不成 3 个一样哦，点「💡 找一步」我帮你看！');
      return;
    }

    // 第一阶段：先展示交换后连成一线的相同水果 + 消除高亮与浮层提示
    setAnimating(true);
    setBoard(swapped);
    setClearingIndices(firstMatched);
    setClearBurst(
      outcome.cascades > 1 ? `🔥 ${outcome.cascades} 连消 +${outcome.cleared}` : `✨ 消除 +${outcome.cleared}`,
    );
    playMatchChime(outcome.cascades);

    const nextScore = score + outcome.cleared;
    const nextMoves = Math.max(0, movesLeft - 1);

    // 第二阶段：420ms 后落位补齐新水果并更新分数
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      setBoard(outcome.board);
      setClearingIndices([]);
      setClearBurst(null);
      setScore(nextScore);
      setMovesLeft(nextMoves);
      setAnimating(false);

      if (outcome.cascades > 1) {
        setCheer(`哇！！${outcome.cascades} 连消，一口气消掉 ${outcome.cleared} 个！`);
      } else if (outcome.reshuffled) {
        setCheer(`消掉 ${outcome.cleared} 个！已经帮你自动刷新了一盘新水果～`);
      } else {
        setCheer(`太棒啦，消掉 ${outcome.cleared} 个！`);
      }

      if (nextScore >= level.targetScore) {
        finishGame(nextScore, nextMoves);
      } else if (nextMoves <= 0) {
        finishGame(nextScore, 0);
      }
    }, 420);
  };

  const handleTilePointerDown = (idx: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (result || animating) return;
    dragRef.current = { idx, x: e.clientX, y: e.clientY, triggered: false };
    suppressClickRef.current = false;
  };

  const handleBoardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.triggered || result || animating) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) < 18) return;

    const r = Math.floor(drag.idx / level.cols);
    const c = drag.idx % level.cols;
    let nr = r;
    let nc = c;
    if (Math.abs(dx) >= Math.abs(dy)) {
      nc += dx > 0 ? 1 : -1;
    } else {
      nr += dy > 0 ? 1 : -1;
    }
    drag.triggered = true;
    suppressClickRef.current = true;
    if (nr >= 0 && nr < level.rows && nc >= 0 && nc < level.cols) {
      trySwap(drag.idx, nr * level.cols + nc);
    }
  };

  const handleBoardPointerUp = () => {
    dragRef.current = null;
  };

  const handleTileClick = (idx: number) => {
    if (result || animating) return;
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (selected === null) {
      setSelected(idx);
      return;
    }
    if (selected === idx) {
      setSelected(null);
      return;
    }
    if (!areAdjacent(selected, idx, level.cols)) {
      setSelected(idx);
      return;
    }
    trySwap(selected, idx);
  };

  const showHint = () => {
    if (result || animating) return;
    const pair = findHintSwap(board, level.rows, level.cols);
    if (pair) {
      setHintPair(pair);
      setCheer('试试交换正在闪烁的那两个水果吧！');
    } else {
      setBoard(createMatchBoard(level.rows, level.cols, level.kinds));
      setCheer('帮你重新洗了一盘水果，继续消消乐吧！');
    }
  };

  const reshuffleBoard = () => {
    if (result || animating) return;
    setBoard(createMatchBoard(level.rows, level.cols, level.kinds));
    setSelected(null);
    setHintPair(null);
    setCheer('换了一盘新水果，找找哪三个能连在一起～');
  };

  const tileEmojiCls = level.cols >= 6 ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl';

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="kid-match-three" data-level={level.levelNumber}>
      <div className="mx-auto w-full max-w-4xl shrink-0 px-4 pb-2">
        <div className="flex items-center gap-3 rounded-[24px] border border-white/90 bg-white/90 px-3 py-2 shadow-sm backdrop-blur-md">
          <Link
            to="/games/match_three"
            aria-label="返回"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-xl font-bold text-slate-700 hover:bg-slate-200"
          >
            ←
          </Link>
          <CompanionAvatar companion={host} size={42} />
          <h1 className="min-w-0 flex-1 truncate text-lg font-black text-slate-800 sm:text-xl">
            第 {level.levelNumber} 关 · 🍬 {level.title}
          </h1>
          <span
            className="shrink-0 rounded-full bg-amber-50 px-3.5 py-1.5 text-sm font-black text-amber-700 ring-1 ring-amber-200/80"
            data-testid="match-moves"
          >
            剩 {movesLeft} 步
          </span>
        </div>
      </div>

      {/* 宽屏左右分栏（左方阵盘面 + 右进度/提示操作），窄屏自动上下叠放，均按视口高度自适应免滚动 */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
        <div className="mx-auto flex h-full max-w-4xl flex-col items-center justify-center gap-3 md:grid md:grid-cols-[minmax(0,1fr)_270px] md:items-center md:gap-5">
          {/* 消消乐正方形盘面：宽屏吃满剩余高度，窄屏自动缩放到一屏内 */}
          <div className="flex w-full items-center justify-center">
            <div
              className="relative aspect-square w-[min(100%,380px,calc(100dvh-285px))] min-w-[260px] select-none rounded-[28px] border-2 border-amber-200/80 bg-white/95 p-2.5 shadow-md sm:p-3 md:w-[min(100%,480px,calc(100dvh-132px))]"
              style={{ touchAction: 'none' }}
              data-testid="match-board"
              onPointerMove={handleBoardPointerMove}
              onPointerUp={handleBoardPointerUp}
              onPointerCancel={handleBoardPointerUp}
              onPointerLeave={handleBoardPointerUp}
            >
              {clearBurst && (
                <div
                  aria-live="polite"
                  className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
                >
                  <span className="animate-bounce rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2 text-lg font-black text-white shadow-xl ring-4 ring-white/80">
                    {clearBurst}
                  </span>
                </div>
              )}
              <div
                className="grid h-full w-full gap-1.5 sm:gap-2"
                style={{
                  gridTemplateColumns: `repeat(${level.cols}, minmax(0, 1fr))`,
                  gridTemplateRows: `repeat(${level.rows}, minmax(0, 1fr))`,
                }}
              >
                {board.map((kind, idx) => {
                  const tile = MATCH_TILES[kind] ?? MATCH_TILES[0];
                  const isSelected = selected === idx;
                  const isHint = hintPair !== null && (hintPair[0] === idx || hintPair[1] === idx);
                  const isBad = badPair !== null && (badPair[0] === idx || badPair[1] === idx);
                  const isClearing = clearingIndices.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onPointerDown={(e) => handleTilePointerDown(idx, e)}
                      onClick={() => handleTileClick(idx)}
                      data-testid={`match-tile-${idx}`}
                      aria-label={`${tile.label} 第 ${idx + 1} 格`}
                      aria-pressed={isSelected}
                      className={`relative flex h-full w-full min-h-12 select-none items-center justify-center rounded-2xl border-2 shadow-sm transition duration-200 active:scale-90 ${tileEmojiCls} ${
                        tile.tileCls
                      } ${
                        isBad
                          ? 'scale-95 border-rose-400 bg-rose-100 ring-4 ring-rose-200'
                          : isClearing
                            ? 'z-10 scale-110 border-emerald-400 bg-emerald-100 ring-4 ring-emerald-300'
                            : isSelected
                              ? 'scale-105 border-amber-500 ring-4 ring-amber-200'
                              : isHint
                                ? 'animate-bounce border-emerald-400 ring-4 ring-emerald-200'
                                : 'hover:brightness-95'
                      }`}
                    >
                      <span
                        className={`pointer-events-none leading-none transition duration-200 ${isClearing ? 'scale-125 opacity-60' : ''}`}
                        aria-hidden
                      >
                        {tile.emoji}
                      </span>
                      {isClearing && (
                        <span
                          aria-hidden
                          className="pointer-events-none absolute -right-1 -top-1 text-sm"
                        >
                          ✨
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 右侧信息与操作面板（窄屏自动排在盘面下方） */}
          <div className="flex w-full max-w-[380px] flex-col gap-3 md:max-w-none">
            {/* 目标进度卡 */}
            <div className="rounded-[24px] border border-amber-200/75 bg-white/95 p-4 shadow-sm" data-testid="match-status">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-extrabold text-slate-500">🎯 目标消除</span>
                <span className="text-lg font-black text-amber-600">
                  {score} <span className="text-xs font-bold text-slate-400">/ {level.targetScore} 个</span>
                </span>
              </div>
              <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-amber-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-400 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-slate-400">
                <span>盘面 {level.rows} × {level.cols}</span>
                <span>剩余 {movesLeft} 步</span>
              </div>
            </div>

            {/* 伙伴实时鼓励 */}
            <div className="rounded-[24px] border border-slate-200/70 bg-white/90 px-4 py-3 text-sm font-bold leading-relaxed text-slate-600 shadow-sm">
              <span className="mr-1.5" aria-hidden>{host.meta.emoji}</span>
              {cheer}
            </div>

            {!result && (
              <div className="grid grid-cols-2 gap-2.5 md:grid-cols-1">
                <button
                  type="button"
                  onClick={showHint}
                  data-testid="match-hint"
                  className="h-14 rounded-2xl border border-emerald-200 bg-white text-base font-extrabold text-emerald-700 shadow-sm transition hover:bg-emerald-50 active:scale-[0.99]"
                >
                  💡 找一步
                </button>
                <button
                  type="button"
                  onClick={reshuffleBoard}
                  data-testid="match-reshuffle"
                  className="h-14 rounded-2xl border border-slate-200 bg-white text-base font-bold text-slate-600 shadow-sm transition hover:bg-slate-50 active:scale-[0.99]"
                >
                  🔀 换一盘
                </button>
              </div>
            )}

            {result && (
              <ResultCard
                gameId="match_three"
                stars={result.stars}
                starsGained={result.starsGained}
                nextLevel={nextLevel}
                wonTitle="消除大成功！"
                onReplay={onReplay}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. 五子棋（GomokuSession）
// ============================================================================

function playStoneTap(isKid: boolean) {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isKid ? 320 : 440, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(isKid ? 140 : 190, ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.08);
    window.setTimeout(() => void ctx.close(), 220);
  } catch {
    /* 静默忽略 */
  }
}

export function GomokuSession({ levelNumber, band, host, onReplay }: BoardSessionProps) {
  const { recordGame } = useKid();
  const level = useMemo(() => gomokuLevelFor(levelNumber, band), [levelNumber, band]);
  const [board, setBoard] = useState<GomokuCell[]>(() => createGomokuBoard(level.size));
  const [history, setHistory] = useState<Array<{ board: GomokuCell[]; lastMove: number | null }>>([]);
  const [lastMove, setLastMove] = useState<number | null>(null);
  const [winLine, setWinLine] = useState<number[]>([]);
  const [thinking, setThinking] = useState(false);
  const [hintIdx, setHintIdx] = useState<number | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [cheer, setCheer] = useState(`你执黑棋先手，先连成 ${level.winLength} 颗就赢啦！`);
  const [result, setResult] = useState<{ stars: number; starsGained: number; outcome: 'win' | 'lose' | 'draw' } | null>(null);
  const aiTimerRef = useRef<number | null>(null);

  const nextLevel = level.levelNumber < MAX_KID_LEVEL ? level.levelNumber + 1 : null;
  const kidMoves = board.filter((c) => c === 1).length;

  useEffect(() => {
    return () => {
      if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (hintIdx === null) return;
    const timer = window.setTimeout(() => setHintIdx(null), 2600);
    return () => window.clearTimeout(timer);
  }, [hintIdx]);

  const finishMatch = (outcome: 'win' | 'lose' | 'draw', line: number[]) => {
    setWinLine(line);
    const stars = gomokuStars(outcome === 'win', hintsUsed);
    const starsGained = recordGame({
      gameId: 'gomoku',
      levelId: level.id,
      levelNumber: level.levelNumber,
      stars,
    });
    setResult({ stars, starsGained, outcome });
    if (outcome === 'win') setCheer('太厉害啦！连成一排获胜啦！');
    else if (outcome === 'draw') setCheer('棋盘下满啦，我们打成平手！再来一局吧～');
    else setCheer('哈哈这一局我先连成了，你下得很棒，再来一局赢回来！');
  };

  const handlePlace = (idx: number) => {
    if (result || thinking || board[idx] !== 0) return;
    setHintIdx(null);
    const prevSnapshot = { board: [...board], lastMove };
    const afterKid = [...board];
    afterKid[idx] = 1;
    setHistory((h) => [...h, prevSnapshot]);
    setBoard(afterKid);
    setLastMove(idx);
    playStoneTap(true);

    const kidWin = checkGomokuWin(afterKid, level.size, level.winLength);
    if (kidWin) {
      finishMatch('win', kidWin.line);
      return;
    }
    if (!afterKid.includes(0)) {
      finishMatch('draw', []);
      return;
    }

    // 伙伴短暂思考 360ms 后落白子，节奏自然不突兀
    setThinking(true);
    setCheer('嗯，让我看看下在哪里好呢……');
    aiTimerRef.current = window.setTimeout(() => {
      aiTimerRef.current = null;
      const aiIdx = pickGomokuAiMove(afterKid, level.size, level.winLength, level.aiSkill);
      if (aiIdx < 0) {
        setThinking(false);
        finishMatch('draw', []);
        return;
      }
      const afterAi = [...afterKid];
      afterAi[aiIdx] = 2;
      setBoard(afterAi);
      setLastMove(aiIdx);
      setThinking(false);
      playStoneTap(false);

      const aiWin = checkGomokuWin(afterAi, level.size, level.winLength);
      if (aiWin) {
        finishMatch('lose', aiWin.line);
        return;
      }
      if (!afterAi.includes(0)) {
        finishMatch('draw', []);
        return;
      }
      setCheer('我落好白棋啦，轮到你走黑棋！');
    }, 360);
  };

  const handleUndo = () => {
    if (thinking || result || history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setBoard(prev.board);
    setLastMove(prev.lastMove);
    setHintIdx(null);
    setCheer('帮你退回上一步啦，再想想下在哪儿～');
  };

  const handleHint = () => {
    if (thinking || result) return;
    const best = suggestGomokuKidMove(board, level.size, level.winLength);
    if (best >= 0) {
      setHintsUsed((n) => n + 1);
      setHintIdx(best);
      setCheer('看看闪烁的绿色圈圈，下那里很不错哦！');
    }
  };

  const handleRestart = () => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    setBoard(createGomokuBoard(level.size));
    setHistory([]);
    setLastMove(null);
    setWinLine([]);
    setThinking(false);
    setHintIdx(null);
    setHintsUsed(0);
    setResult(null);
    setCheer(`新开一局！先连成 ${level.winLength} 颗就获胜～`);
  };

  const gridPct = 100 / level.size;
  const halfCell = gridPct / 2;

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="kid-gomoku" data-level={level.levelNumber}>
      <div className="mx-auto w-full max-w-5xl shrink-0 px-4 pb-2">
        <div className="flex items-center gap-3 rounded-[24px] border border-white/90 bg-white/90 px-3 py-2 shadow-sm backdrop-blur-md">
          <Link
            to="/games/gomoku"
            aria-label="返回"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-xl font-bold text-slate-700 hover:bg-slate-200"
          >
            ←
          </Link>
          <CompanionAvatar companion={host} size={42} />
          <h1 className="min-w-0 flex-1 truncate text-lg font-black text-slate-800 sm:text-xl">
            第 {level.levelNumber} 关 · ⚫ {level.title}
          </h1>
          <span
            data-testid="gomoku-turn"
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold ring-1 sm:text-sm ${
              thinking
                ? 'bg-slate-100 text-slate-600 ring-slate-200'
                : 'bg-amber-50 text-amber-800 ring-amber-200/80'
            }`}
          >
            {result
              ? result.outcome === 'win'
                ? '🏆 你赢啦'
                : result.outcome === 'draw'
                  ? '🤝 平局'
                  : '⚪ 伙伴险胜'
              : thinking
                ? '⚪ 伙伴思考中…'
                : '⚫ 轮到你落子'}
          </span>
        </div>
      </div>

      {/* 宽屏左棋盘 + 右信息控制区，自适应视口高度免滚动 */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
        <div className="mx-auto flex h-full max-w-5xl flex-col items-center justify-center gap-4 md:grid md:grid-cols-[minmax(0,1fr)_280px] md:items-center md:gap-5">
          {/* 左：温润木纹棋盘 */}
          <div className="flex w-full items-center justify-center">
            <div
              data-testid="gomoku-board"
              className="relative aspect-square w-[min(100%,390px,calc(100dvh-285px))] min-w-[260px] select-none rounded-[28px] border-4 border-amber-700/25 bg-gradient-to-br from-[#F7DAA2] via-[#EFC781] to-[#E2B468] p-2.5 shadow-[0_10px_28px_-10px_rgba(180,83,9,0.3)] sm:p-3 md:w-[min(100%,490px,calc(100dvh-132px))]"
            >
              <div className="relative h-full w-full">
                {/* 精准网格交叉线 + 天元星位 */}
                <svg
                  viewBox="0 0 100 100"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  aria-hidden
                >
                  {Array.from({ length: level.size }, (_, i) => {
                    const pos = halfCell + i * gridPct;
                    return (
                      <g key={i} stroke="#78350F" strokeOpacity="0.42" strokeWidth="0.45">
                        <line x1={halfCell} y1={pos} x2={100 - halfCell} y2={pos} />
                        <line x1={pos} y1={halfCell} x2={pos} y2={100 - halfCell} />
                      </g>
                    );
                  })}
                  <circle cx="50" cy="50" r="1.2" fill="#78350F" fillOpacity="0.55" />
                </svg>

                {/* 交叉点可点落子网格（使用无障碍 role="button" 适配 7×7/9×9/11×11 不撑破） */}
                <div
                  className="relative grid h-full w-full"
                  style={{
                    gridTemplateColumns: `repeat(${level.size}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${level.size}, minmax(0, 1fr))`,
                  }}
                >
                  {board.map((cell, idx) => {
                    const isLast = lastMove === idx;
                    const isWin = winLine.includes(idx);
                    const isHint = hintIdx === idx && cell === 0;
                    const r = Math.floor(idx / level.size) + 1;
                    const c = (idx % level.size) + 1;
                    return (
                      <div
                        key={idx}
                        role="button"
                        tabIndex={cell === 0 && !result && !thinking ? 0 : -1}
                        data-testid={`gomoku-cell-${idx}`}
                        aria-label={`第 ${r} 行第 ${c} 列，${cell === 1 ? '黑棋' : cell === 2 ? '白棋' : '空位'}`}
                        onClick={() => handlePlace(idx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handlePlace(idx);
                          }
                        }}
                        className={`relative flex items-center justify-center rounded-full transition ${
                          cell === 0 && !result && !thinking ? 'cursor-pointer hover:bg-amber-900/10' : ''
                        }`}
                      >
                        {isHint && (
                          <span className="h-[68%] w-[68%] animate-pulse rounded-full border-2 border-emerald-500 bg-emerald-400/35 ring-4 ring-emerald-200/70" />
                        )}
                        {cell !== 0 && (
                          <span
                            className={`relative flex h-[80%] w-[80%] items-center justify-center rounded-full shadow-md transition ${
                              cell === 1
                                ? 'bg-gradient-to-br from-slate-600 via-slate-900 to-black ring-1 ring-black/40'
                                : 'bg-gradient-to-br from-white via-slate-50 to-slate-200 ring-1 ring-slate-300'
                            } ${isWin ? 'scale-105 ring-4 ring-amber-400' : ''}`}
                          >
                            {isLast && (
                              <span
                                className={`h-2 w-2 rounded-full ${
                                  cell === 1 ? 'bg-amber-400' : 'bg-rose-500'
                                }`}
                              />
                            )}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* 右：对弈状态 + 伙伴鼓励 + 工具按钮 */}
          <div className="flex w-full max-w-[390px] flex-col gap-3 md:max-w-none">
            <div className="rounded-[24px] border border-amber-200/75 bg-white/95 p-4 shadow-sm" data-testid="gomoku-status">
              <div className="flex items-center justify-between text-xs font-extrabold text-slate-600">
                <span>⚫ 你执黑先手</span>
                <span>⚪ 伙伴执白</span>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 text-center">
                <div className="rounded-xl bg-amber-50/90 px-2 py-2">
                  <div className="text-lg font-black text-amber-700">{level.winLength} 颗</div>
                  <div className="text-[11px] font-bold text-slate-500">连线获胜</div>
                </div>
                <div className="rounded-xl bg-slate-50 px-2 py-2">
                  <div className="text-lg font-black text-slate-700">{kidMoves} 步</div>
                  <div className="text-[11px] font-bold text-slate-500">已落黑棋</div>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-slate-400">
                <span>棋盘 {level.size} × {level.size}</span>
                <span>难度 {'★'.repeat(level.aiSkill)}{'☆'.repeat(5 - level.aiSkill)}</span>
              </div>
            </div>

            <div className="rounded-[22px] border border-slate-200/70 bg-white/90 px-4 py-3 text-sm font-bold leading-relaxed text-slate-600 shadow-sm">
              <span className="mr-1.5" aria-hidden>{host.meta.emoji}</span>
              {cheer}
            </div>

            {!result && (
              <div className="grid grid-cols-3 gap-2 md:grid-cols-1">
                <button
                  type="button"
                  onClick={handleHint}
                  disabled={thinking}
                  data-testid="gomoku-hint"
                  className="h-14 rounded-2xl border border-emerald-200 bg-white text-sm font-extrabold text-emerald-700 shadow-sm transition hover:bg-emerald-50 disabled:opacity-40 sm:text-base"
                >
                  💡 给个建议
                </button>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={thinking || history.length === 0}
                  data-testid="gomoku-undo"
                  className="h-14 rounded-2xl border border-amber-200 bg-white text-sm font-extrabold text-amber-700 shadow-sm transition hover:bg-amber-50 disabled:opacity-40 sm:text-base"
                >
                  ↩️ 悔一步
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  data-testid="gomoku-restart"
                  className="h-14 rounded-2xl border border-slate-200 bg-white text-sm font-bold text-slate-600 shadow-sm transition hover:bg-slate-50 sm:text-base"
                >
                  🔄 重开一局
                </button>
              </div>
            )}

            {result && (
              <ResultCard
                gameId="gomoku"
                stars={result.stars}
                starsGained={result.starsGained}
                nextLevel={nextLevel}
                wonTitle="五子连珠赢啦！"
                onReplay={onReplay}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
