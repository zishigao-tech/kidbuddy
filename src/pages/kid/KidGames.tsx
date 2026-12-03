import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { MAX_KID_LEVEL, getGamesForAge, getKidGame, getKidGameLevels, type KidGameId } from '@/config/aiGame';
import { isLevelUnlocked } from '@/config/kidRewards';
import { useKid } from './KidContext';
import { StarRow } from './components/StarRow';

interface GameCardStyle {
  card: string;
  tag: string;
  tagCls: string;
  ctaCls: string;
  barCls: string;
  modeHint: string;
  watermark: string;
}

const GAME_CARD_STYLES: Record<KidGameId, GameCardStyle> = {
  guess_animal: {
    card: 'border-amber-200/90 bg-gradient-to-br from-amber-50 via-orange-50/75 to-white shadow-[0_6px_0_0_rgba(251,191,36,0.22),0_10px_22px_-8px_rgba(245,158,11,0.18)]',
    tag: '表达推理',
    tagCls: 'bg-amber-100/90 text-amber-800',
    ctaCls: 'bg-gradient-to-r from-amber-400 to-orange-400 text-white shadow-sm',
    barCls: 'from-amber-400 to-orange-400',
    modeHint: '🗣️ 语音提示猜谜',
    watermark: '🐾',
  },
  spot_diff: {
    card: 'border-sky-200/90 bg-gradient-to-br from-sky-50 via-cyan-50/75 to-white shadow-[0_6px_0_0_rgba(56,189,248,0.22),0_10px_22px_-8px_rgba(14,165,233,0.18)]',
    tag: '观察专注',
    tagCls: 'bg-sky-100/90 text-sky-800',
    ctaCls: 'bg-gradient-to-r from-sky-400 to-blue-500 text-white shadow-sm',
    barCls: 'from-sky-400 to-cyan-500',
    modeHint: '👀 双图比眼力',
    watermark: '✦',
  },
  match_three: {
    card: 'border-fuchsia-200/90 bg-gradient-to-br from-fuchsia-50 via-pink-50/70 to-white shadow-[0_6px_0_0_rgba(232,121,249,0.22),0_10px_22px_-8px_rgba(192,38,211,0.16)]',
    tag: '策略连消',
    tagCls: 'bg-fuchsia-100/90 text-fuchsia-800',
    ctaCls: 'bg-gradient-to-r from-fuchsia-400 to-pink-500 text-white shadow-sm',
    barCls: 'from-fuchsia-400 to-pink-500',
    modeHint: '👆 拖动交换连消',
    watermark: '✨',
  },
  puzzle: {
    card: 'border-emerald-200/90 bg-gradient-to-br from-emerald-50 via-teal-50/75 to-white shadow-[0_6px_0_0_rgba(52,211,153,0.22),0_10px_22px_-8px_rgba(16,185,129,0.18)]',
    tag: '空间拼图',
    tagCls: 'bg-emerald-100/90 text-emerald-800',
    ctaCls: 'bg-gradient-to-r from-emerald-400 to-teal-500 text-white shadow-sm',
    barCls: 'from-emerald-400 to-teal-500',
    modeHint: '✋ 拖拽碎片复原',
    watermark: '🧩',
  },
  gomoku: {
    card: 'border-orange-200/90 bg-gradient-to-br from-orange-50/90 via-amber-50/60 to-stone-50 shadow-[0_6px_0_0_rgba(251,146,60,0.2),0_10px_22px_-8px_rgba(180,83,9,0.16)]',
    tag: '逻辑对弈',
    tagCls: 'bg-stone-800/10 text-stone-700',
    ctaCls: 'bg-gradient-to-r from-slate-700 to-slate-900 text-white shadow-sm',
    barCls: 'from-amber-500 to-stone-700',
    modeHint: '🤖 人机分级对弈',
    watermark: '◎',
  },
};

export function KidGameList() {
  const { profile, rewards } = useKid();
  const games = getGamesForAge(profile.band);

  const starsOfGame = (gameId: KidGameId) => {
    let total = 0;
    for (const [k, v] of Object.entries(rewards.levelStars)) {
      if (k.startsWith(`${gameId}-`)) total += v;
    }
    return total;
  };

  return (
    <div className="flex-1 overflow-y-auto px-5 pb-8 pt-2">
      <div className="mx-auto max-w-5xl">
        <div className="mb-5 text-center">
          <h1 className="text-3xl font-black tracking-tight text-slate-800">🎲 益智小游戏</h1>
          <p className="mt-1 text-sm font-medium text-slate-500">5 款益智玩法 · 每款 49 关，过关收集星星和徽章</p>
        </div>

        {/* 6 列自适应网格：5 张卡时上 3（各 2 列）下 2（各 3 列）严丝合缝无空洞 */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {games.map((game, idx) => {
            const style = GAME_CARD_STYLES[game.id];
            const cleared = rewards.bestLevel[game.id] ?? 0;
            const nextLevel = Math.min(MAX_KID_LEVEL, cleared + 1);
            const stars = starsOfGame(game.id);
            const pct = Math.min(100, Math.round((cleared / MAX_KID_LEVEL) * 100));
            const spanCls = games.length === 5 && idx >= 3 ? 'lg:col-span-3' : 'lg:col-span-2';
            return (
              <div
                key={game.id}
                data-testid={`game-card-${game.id}`}
                className={`group relative flex flex-col gap-3 overflow-hidden rounded-[28px] border-2 p-5 transition duration-200 hover:-translate-y-0.5 ${spanCls} ${style.card}`}
              >
                <Link
                  to={`/games/${game.id}`}
                  aria-label={`${game.name} 选关卡`}
                  className="absolute inset-0 z-10 rounded-[28px]"
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute -right-3 -top-4 select-none text-7xl opacity-[0.12]"
                >
                  {style.watermark}
                </span>

                <div className="relative flex items-center gap-3.5">
                  <span
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[20px] bg-white/95 text-4xl shadow-sm ring-1 ring-black/5"
                    aria-hidden
                  >
                    {game.id === 'gomoku' ? (
                      <span className="flex items-center -space-x-2">
                        <span className="h-6 w-6 rounded-full bg-gradient-to-br from-slate-600 to-black shadow-sm" />
                        <span className="h-6 w-6 rounded-full border border-slate-300 bg-gradient-to-br from-white to-slate-200 shadow-sm" />
                      </span>
                    ) : (
                      game.emoji
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xl font-black tracking-tight text-slate-800">{game.name}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${style.tagCls}`}>
                        {style.tag}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs font-bold text-slate-500">
                      <span>已通 {cleared}/{MAX_KID_LEVEL} 关</span>
                      <span className="text-amber-600">⭐ {stars}</span>
                    </div>
                  </div>
                </div>

                <p className="relative line-clamp-2 text-sm font-medium leading-relaxed text-slate-600">
                  {game.description}
                </p>

                {/* 迷你闯关进度条 */}
                <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-black/5">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r transition-all duration-300 ${style.barCls}`}
                    style={{ width: `${Math.max(pct, cleared > 0 ? 6 : 0)}%` }}
                  />
                </div>

                <div className="relative mt-auto flex items-center justify-between gap-2 pt-1">
                  <span className="inline-flex items-center rounded-full bg-white/85 px-3 py-1 text-xs font-bold text-slate-600 ring-1 ring-black/5">
                    {style.modeHint}
                  </span>
                  <Link
                    to={`/games/${game.id}/${nextLevel}`}
                    data-testid={`game-continue-${game.id}`}
                    className={`relative z-20 inline-flex h-11 items-center gap-1 rounded-full px-4 text-xs font-extrabold transition hover:brightness-105 active:scale-95 ${style.ctaCls}`}
                  >
                    {cleared > 0 ? `继续第 ${nextLevel} 关 →` : '开始闯关 →'}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const LEVEL_CHAPTERS = [
  { key: 'all', label: '全部 49 关', min: 1, max: 49 },
  { key: 'c1', label: '🌱 1–15 启蒙', min: 1, max: 15 },
  { key: 'c2', label: '🌟 16–30 进阶', min: 16, max: 30 },
  { key: 'c3', label: '👑 31–49 大师', min: 31, max: 49 },
] as const;

export function KidGameLevels() {
  const { gameId } = useParams();
  const { profile, rewards } = useKid();
  const [chapter, setChapter] = useState<(typeof LEVEL_CHAPTERS)[number]['key']>('all');
  const games = getGamesForAge(profile.band);
  const game = games.find((g) => g.id === gameId);
  if (!game) return <Navigate to="/games" replace />;
  const levels = getKidGameLevels(game.id as KidGameId, profile.band);
  const definition = getKidGame(game.id);
  const clearedCount = rewards.bestLevel[game.id as KidGameId] ?? 0;
  const activeChapter = LEVEL_CHAPTERS.find((c) => c.key === chapter) ?? LEVEL_CHAPTERS[0];
  const visibleLevels = levels.filter((l) => l.levelNumber >= activeChapter.min && l.levelNumber <= activeChapter.max);

  return (
    <div className="flex-1 overflow-y-auto px-5 pb-8 pt-2">
      <div className="mx-auto max-w-5xl">
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[26px] border border-white/90 bg-white/90 px-3 py-2 shadow-sm backdrop-blur-md">
          <Link
            to="/games"
            aria-label="返回"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-xl font-bold text-slate-700 transition hover:bg-slate-200"
          >
            ←
          </Link>
          <h1 className="min-w-0 flex-1 truncate text-2xl font-black tracking-tight text-slate-800 sm:text-3xl">
            {definition.emoji} {definition.name}
          </h1>
          <span className="shrink-0 rounded-full bg-amber-50 px-3.5 py-1.5 text-xs font-extrabold text-amber-700 ring-1 ring-amber-200/80">
            已通关 {clearedCount} / {levels.length} 关
          </span>
        </div>
        <ol className="mb-4 flex flex-wrap gap-2 text-sm font-bold text-slate-600">
          {definition.howToPlay.map((step, i) => (
            <li
              key={step}
              className="flex items-center gap-2 rounded-full border border-amber-200/70 bg-white/90 px-3.5 py-1.5 shadow-sm"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-xs font-black text-white">
                {i + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        {/* 分段快捷筛选，49 关也能一秒跳到对应阶段 */}
        <div className="mb-4 flex flex-wrap gap-2">
          {LEVEL_CHAPTERS.map((c) => {
            const active = c.key === chapter;
            return (
              <button
                key={c.key}
                type="button"
                aria-pressed={active}
                onClick={() => setChapter(c.key)}
                className={`h-12 rounded-full px-4 text-xs font-extrabold transition sm:text-sm ${
                  active
                    ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-white shadow-sm'
                    : 'border border-amber-200/70 bg-white/90 text-slate-600 hover:bg-amber-50'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
          {visibleLevels.map((level) => {
            const unlocked = isLevelUnlocked(rewards, level.gameId, level.levelNumber);
            const stars = rewards.levelStars[level.id] ?? 0;
            const body = (
              <>
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-2xl text-lg font-black ${
                    unlocked ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {unlocked ? level.levelNumber : '🔒'}
                </span>
                <span className="line-clamp-1 w-full text-xs font-extrabold">{level.title}</span>
                <StarRow count={stars} size={16} />
              </>
            );
            return unlocked ? (
              <Link
                key={level.id}
                to={`/games/${level.gameId}/${level.levelNumber}`}
                data-testid={`level-${level.levelNumber}`}
                className="flex min-h-28 flex-col items-center justify-center gap-1.5 rounded-[22px] border-2 border-amber-200/80 bg-white p-2.5 text-center text-slate-800 shadow-[0_4px_0_0_rgba(251,191,36,0.2)] transition hover:-translate-y-0.5 active:translate-y-0.5"
              >
                {body}
              </Link>
            ) : (
              <div
                key={level.id}
                className="flex min-h-28 flex-col items-center justify-center gap-1.5 rounded-[22px] border-2 border-dashed border-slate-200 bg-white/55 p-2.5 text-center text-slate-400"
                aria-disabled
              >
                {body}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
