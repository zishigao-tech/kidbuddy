import { badgeDefinitions } from '@/config/kidRewards';
import { useKid } from './KidContext';

export default function KidStars() {
  const { rewards } = useKid();
  const owned = new Set(rewards.badges);

  return (
    <div className="flex-1 overflow-y-auto px-5 pb-8 pt-2">
      <div className="mx-auto max-w-5xl">
        <div className="relative mb-6 flex flex-col items-center gap-1.5 overflow-hidden rounded-[32px] border-2 border-amber-200/90 bg-gradient-to-br from-amber-50 via-yellow-50/80 to-orange-50 p-6 shadow-[0_6px_0_0_rgba(251,191,36,0.22),0_12px_24px_-8px_rgba(245,158,11,0.18)]">
          <span
            aria-hidden
            className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-amber-300/20 blur-2xl"
          />
          <span className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-white/90 text-5xl shadow-sm ring-2 ring-amber-200/80" aria-hidden>
            ⭐
          </span>
          <span className="relative mt-1 text-4xl font-black text-amber-600" data-testid="stars-page-total">
            {rewards.stars}
          </span>
          <span className="relative text-base font-bold text-amber-900/75">玩游戏过关就能收集星星</span>
          <span className="relative mt-1 rounded-full bg-white/90 px-3.5 py-1 text-xs font-extrabold text-amber-700 shadow-sm ring-1 ring-amber-200/70">
            🏆 已解锁 {owned.size} / {badgeDefinitions.length} 枚徽章
          </span>
        </div>
        <h2 className="mb-4 px-1 text-xl font-black tracking-tight text-slate-800">🏅 我的徽章墙</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {badgeDefinitions.map((badge) => {
            const earned = owned.has(badge.id);
            return (
              <div
                key={badge.id}
                data-testid={`badge-${badge.id}`}
                data-earned={earned}
                className={`flex flex-col items-center gap-2 rounded-[28px] border-2 p-5 text-center transition ${
                  earned
                    ? 'border-amber-200/80 bg-white shadow-[0_5px_0_0_rgba(251,191,36,0.16),0_8px_18px_-8px_rgba(245,158,11,0.14)]'
                    : 'border-dashed border-slate-200 bg-white/55'
                }`}
              >
                <span
                  className={`flex h-16 w-16 items-center justify-center rounded-2xl text-4xl ${
                    earned ? 'bg-amber-50 ring-1 ring-amber-200/60' : 'bg-slate-100/80'
                  }`}
                  aria-hidden
                  style={{ filter: earned ? undefined : 'grayscale(1)', opacity: earned ? 1 : 0.45 }}
                >
                  {badge.emoji}
                </span>
                <span className={`text-base font-black ${earned ? 'text-slate-800' : 'text-slate-400'}`}>
                  {badge.name}
                </span>
                <span className="text-xs font-medium leading-relaxed text-slate-500">{badge.description}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
