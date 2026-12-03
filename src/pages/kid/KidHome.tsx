import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { unlockParentArea } from '@/config/parentGate';
import { isLessonAreaUnlocked, lessonUnlockLeftMinutes, lockLessonArea, unlockLessonArea } from '@/config/lessonGate';
import { COGNITION_MODULE, EXPRESSION_MODULE } from '@/config/lessonModules';
import { LIFE_MODULE, type LessonCardModule } from '@/config/chainModule';
import { chainNextUp, dttNextUp, type NextUp } from '@/config/nextUp';
import { useKid } from './KidContext';
import { CompanionAvatar } from './components/ChatBubble';
import { LongPressRing, ParentGateDialog, useLongPress } from './components/ParentGate';
import { MUSIC_CHAT_ID, PLAYGROUND_CHAT_ID, READING_CHAT_ID } from './kidRoutes';

/**
 * 「长按 1.5 秒才算数」这套规则，卡片和它下面那个「⚡ 直接练」都要遵守。
 *
 * 抽成一份是有原因的：区块标题写着「需长按 1.5 秒并验证进入 · 防孩子误触」，
 * 底下却留一个单击就弹窗的按钮，等于自己破自己的规矩。卡片和快捷入口
 * 用不同实现，迟早会改一处漏一处。
 *
 * - 已解锁：单击直接进（老师已经在验证过的 30 分钟窗口里，不用再折腾）
 * - 未解锁：长按 1.5 秒 → onEnter 弹验证；短按只亮一下提示
 */
function useGatedTap(unlocked: boolean, onEnter: () => void) {
  const [hint, setHint] = useState(false);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** 长按结束后浏览器还会补一次 click，用它吞掉，否则验证框刚弹出就被关掉 */
  const completedRef = useRef(false);

  const press = useLongPress(() => {
    completedRef.current = true;
    clearTimeout(hintTimerRef.current);
    setHint(false);
    onEnter();
  });

  useEffect(() => () => clearTimeout(hintTimerRef.current), []);

  const onClick = () => {
    if (unlocked) {
      onEnter();
      return;
    }
    if (completedRef.current) {
      completedRef.current = false;
      return;
    }
    setHint(true);
    clearTimeout(hintTimerRef.current);
    hintTimerRef.current = setTimeout(() => setHint(false), 1800);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    completedRef.current = false;
    if (!unlocked) {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      press.start();
    }
  };

  return { press, hint, onClick, onPointerDown };
}

/**
 * 训练模块卡片：孩子不能自己进。
 * 没验证过只能长按 1.5 秒弹出验证（短按只给提示，防孩子误触）；验证过之后单击直接进。
 */
function GatedLessonCard({
  module,
  gradient,
  testId,
  next,
}: {
  module: LessonCardModule;
  gradient: string;
  testId: string;
  /** 下次练什么。没账本或全稳了给 null / 全稳提示，这一行就不渲染 */
  next?: NextUp | null;
}) {
  const navigate = useNavigate();
  const unlocked = isLessonAreaUnlocked();
  const [open, setOpen] = useState(false);
  /**
   * 验证通过后往哪走。点卡片进列表，点「⚡ 直接练」直达那条链，
   * 两条路都过同一个验证，所以得记住这次是为哪条路开的弹窗。
   */
  const [pendingPath, setPendingPath] = useState<string | null>(null);

  /** 唯一的入口。已解锁就直接走，没解锁先记下目的地再弹验证 */
  const enter = (path: string) => {
    if (isLessonAreaUnlocked()) {
      navigate(path);
      return;
    }
    setPendingPath(path);
    setOpen(true);
  };

  const toCard = useGatedTap(unlocked, () => enter(module.basePath));
  const toDirect = useGatedTap(unlocked, () => enter(next?.path ?? module.basePath));

  return (
    // 卡片 + 底部「直接练」融合成一张完整一体卡（仍是两个独立按钮，保持各自长按防误触与焦点无障碍）
    <div
      className={`relative flex min-w-0 flex-col overflow-hidden rounded-[22px] border bg-white transition duration-200 hover:-translate-y-0.5 ${
        unlocked
          ? 'border-emerald-300/90 shadow-[0_6px_18px_-8px_rgba(16,185,129,0.2)] ring-2 ring-emerald-100/80'
          : 'border-slate-200/90 shadow-sm hover:border-slate-300'
      }`}
    >
      {/* 顶部细色条：冷静专业工具感，清晰区分类目 */}
      <span aria-hidden className={`pointer-events-none h-1.5 w-full bg-gradient-to-r ${gradient}`} />

      <button
        type="button"
        data-testid={testId}
        aria-label={`${module.title}（长按 1.5 秒，需家长或老师验证）`}
        onContextMenu={(e) => e.preventDefault()}
        style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}
        onPointerDown={toCard.onPointerDown}
        onPointerUp={toCard.press.cancel}
        onPointerCancel={toCard.press.cancel}
        onLostPointerCapture={toCard.press.cancel}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            enter(module.basePath);
          }
        }}
        onClick={toCard.onClick}
        className="group relative flex min-h-14 w-full flex-1 select-none flex-col gap-2.5 p-4 text-left text-slate-800 transition hover:bg-slate-50/60"
      >
        {/* 第一行：紧凑图标 + 标题 + 轻巧导航箭头，去掉每张卡重复的「长按 1.5s」噪点 */}
        <div className="flex w-full items-center gap-2.5">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl ${module.accent.icon} ring-1 ring-black/5`}
            aria-hidden
          >
            {module.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-base font-black tracking-tight text-slate-800">{module.title}</div>
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold transition group-hover:translate-x-0.5 ${
              unlocked ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
            }`}
            aria-hidden
          >
            <span>全部目标</span>
            <span>→</span>
          </span>
        </div>

        {/**
         * 第二行整行铺满：长按/误触临时提示 > 下次练什么 > 模块介绍。
         */}
        {toCard.press.pressing || toCard.hint ? (
          <div
            className={`w-full truncate rounded-xl px-2.5 py-1.5 text-xs font-bold ${
              toCard.press.pressing
                ? `${module.accent.soft} ${module.accent.text}`
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            {toCard.press.pressing ? '别松手，马上进入验证…' : '为防孩子误触，请长按 1.5 秒进入验证'}
          </div>
        ) : next ? (
          <div
            data-testid={`${testId}-next`}
            className="flex w-full items-center gap-1.5 rounded-xl bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 ring-1 ring-slate-200/60"
          >
            <span aria-hidden>🎯</span>
            <span className="truncate">下次练 {next.label}</span>
            <span className="ml-auto shrink-0 text-[11px] font-semibold text-slate-400">
              {/* 有上一次的成绩就报成绩，没有才报难度——练过之后更需要知道进度 */}
              {next.last ? `上次 ${next.last}` : next.meta}
            </span>
          </div>
        ) : (
          <div className="w-full truncate rounded-xl bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-500">
            {module.tagline}
          </div>
        )}

        <LongPressRing pressing={toCard.press.pressing} className="rounded-none" />
      </button>

      {/* 底部一体直达条：与主卡无缝衔接，不再飘在外面 */}
      {next && next.path !== module.basePath && (
        <button
          type="button"
          data-testid={`${testId}-direct`}
          aria-label={
            unlocked
              ? `直接开始练 ${next.label}`
              : `直接开始练 ${next.label}（长按 1.5 秒，需家长或老师验证）`
          }
          onContextMenu={(e) => e.preventDefault()}
          style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}
          onPointerDown={toDirect.onPointerDown}
          onPointerUp={toDirect.press.cancel}
          onPointerCancel={toDirect.press.cancel}
          onLostPointerCapture={toDirect.press.cancel}
          onClick={toDirect.onClick}
          className={`relative flex h-12 w-full select-none items-center justify-between gap-2 border-t px-4 text-xs font-extrabold transition ${
            unlocked
              ? 'border-emerald-100 bg-emerald-50/50 text-emerald-700 hover:bg-emerald-50'
              : 'border-slate-100 bg-slate-50/80 text-slate-600 hover:bg-slate-100/80'
          }`}
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <span aria-hidden>{unlocked ? '⚡' : '🔒'}</span>
            <span className={`truncate ${toDirect.hint ? 'text-amber-600' : ''}`}>
              {toDirect.press.pressing
                ? '别松手，马上进入验证…'
                : toDirect.hint
                  ? '为防孩子误触，请长按 1.5 秒'
                  : `直接开始 · ${next.label}`}
            </span>
          </span>
          <span className="shrink-0 opacity-60" aria-hidden>
            →
          </span>
          <LongPressRing pressing={toDirect.press.pressing} className="rounded-b-[20px]" />
        </button>
      )}

      {open && (
        <ParentGateDialog
          title="课堂入口验证"
          description={`${module.title}是老师带孩子练的训练台，请家长或老师验证后进入。验证后 30 分钟内不用再验证。`}
          onClose={() => setOpen(false)}
          onSuccess={() => {
            unlockLessonArea();
            setOpen(false);
            navigate(pendingPath ?? module.basePath);
            setPendingPath(null);
          }}
        />
      )}
    </div>
  );
}

export default function KidHome() {
  const navigate = useNavigate();
  const { companions, companionsLoading, memory, aiConfigured, aiConfigChecked } = useKid();
  const [gateOpen, setGateOpen] = useState(false);
  const [, setLessonLockTick] = useState(0);
  const lessonUnlocked = isLessonAreaUnlocked();
  const lessonLeft = lessonUnlocked ? lessonUnlockLeftMinutes() : 0;
  const name = memory.nickname || '小朋友';

  /**
   * 三张卡各自的「下次练什么」。算一次就够：从别的页面回来时 KidHome 会重新挂载。
   * 账本读失败时返回 null，卡片上那一行直接不渲染。
   */
  const nextUps = useMemo(() => {
    try {
      return {
        expression: dttNextUp(EXPRESSION_MODULE, name),
        cognition: dttNextUp(COGNITION_MODULE, name),
        life: chainNextUp(name),
      };
    } catch {
      return { expression: null, cognition: null, life: null };
    }
  }, [name]);

  return (
    <div className="flex-1 overflow-y-auto px-5 pb-[max(32px,env(safe-area-inset-bottom))] pt-2">
      <div className="mx-auto max-w-5xl">
        {/* 顶部问候区：精简高度，把主视觉留给下方核心入口 */}
        <header className="mb-5 flex flex-col items-center text-center">
          <h1 className="text-3xl font-black tracking-tight text-slate-800">
            嗨，{name}！今天想怎么玩？
          </h1>
        </header>

        {aiConfigChecked && !aiConfigured && (
          <div
            data-testid="setup-guide-card"
            className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-[28px] border-2 border-amber-300 bg-white p-5 shadow-md"
          >
            <div className="min-w-0 flex-1">
              <div className="text-xl font-extrabold text-slate-800">🔑 欢迎！请爸爸妈妈先花 1 分钟配置服务</div>
              <p className="mt-1 text-base text-slate-500">
                只需填入 1 个千问 Token Plan Key，就能一次开启伙伴聊天、语音朗读、魔法画室与绘本共创。
              </p>
            </div>
            <button
              type="button"
              data-testid="go-quick-setup"
              onClick={() => {
                unlockParentArea();
                navigate('/parent');
              }}
              className="flex h-14 shrink-0 items-center gap-2 rounded-2xl bg-amber-400 px-6 text-lg font-extrabold text-white shadow-sm active:scale-[0.98]"
            >
              去一键配置 →
            </button>
          </div>
        )}

        {/* 第一区：语音互动主舞台（左大右双 Bento 对齐排版） */}
        <section aria-label="语音互动游乐区" className="mb-6">
          <div className="mb-2.5 flex items-center gap-2 px-1">
            <span className="text-sm font-black tracking-wide text-slate-600">✨ 语音互动游乐区</span>
            <span className="rounded-full bg-amber-100/80 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-700">
              开口就能玩
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* 左 7 列：游戏游乐场主卡 */}
            {companionsLoading && companions.length === 0 ? (
              <div className="flex min-h-[240px] items-center justify-center rounded-[32px] border-2 border-amber-200/80 bg-amber-50/50 p-6 text-lg text-slate-500 lg:col-span-7">
                小伙伴们正在赶来……
              </div>
            ) : (
              <Link
                to={`/chat/${PLAYGROUND_CHAT_ID}`}
                data-testid="playground-card"
                className="group relative flex flex-col justify-between gap-4 overflow-hidden rounded-[32px] border-2 border-amber-200/90 bg-gradient-to-br from-amber-50 via-orange-50/80 to-rose-50/75 p-5 shadow-[0_6px_0_0_rgba(251,191,36,0.22),0_12px_24px_-8px_rgba(245,158,11,0.18)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_0_0_rgba(251,191,36,0.25),0_16px_28px_-8px_rgba(245,158,11,0.24)] active:translate-y-0.5 sm:p-6 lg:col-span-7"
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-amber-300/20 blur-2xl"
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute -bottom-12 left-1/3 h-32 w-32 rounded-full bg-rose-300/15 blur-2xl"
                />

                {/* 顶行：标题 + 标签 + 伙伴头像托盘 */}
                <div className="relative flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-2xl font-black tracking-tight text-amber-950 sm:text-[26px]">
                        🎪 游戏游乐场
                      </span>
                      <span className="rounded-full bg-amber-400/20 px-3 py-0.5 text-xs font-extrabold text-amber-800 ring-1 ring-amber-300/60">
                        边聊边玩
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium leading-relaxed text-amber-900/75 sm:text-[15px]">
                      吹泡泡、躲猫猫、假装变变变、搭高楼，和小伙伴一起开心玩！
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center rounded-[22px] bg-white/85 px-2.5 py-2 shadow-inner ring-1 ring-amber-200/70">
                    <div className="flex -space-x-2.5">
                      {companions.map((c) => (
                        <div key={c.member.id} className="rounded-full ring-2 ring-white">
                          <CompanionAvatar companion={c} size={50} />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 底行：4 大互动类目标签 + 主按钮 */}
                <div className="relative flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                    {companions.map((c) => (
                      <span
                        key={c.member.id}
                        className="inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-xs font-extrabold shadow-sm ring-1 ring-black/5"
                        style={{ color: c.meta.color }}
                      >
                        <span aria-hidden>{c.meta.emoji}</span>
                        <span>{c.member.name}</span>
                      </span>
                    ))}
                  </div>

                  <span
                    aria-hidden
                    className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 px-5 text-sm font-extrabold text-white shadow-md shadow-amber-300/40 transition group-hover:translate-x-0.5"
                  >
                    去玩耍 <span className="text-base">→</span>
                  </span>
                </div>
              </Link>
            )}

            {/* 右 5 列：音乐对唱屋 & 一起读书角上下等高堆叠 */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
              <Link
                to={`/chat/${MUSIC_CHAT_ID}`}
                data-testid="music-duet-card"
                className="group relative flex items-center gap-3.5 overflow-hidden rounded-[28px] border-2 border-emerald-200/90 bg-gradient-to-br from-emerald-50 via-teal-50/75 to-cyan-50/70 p-4 shadow-[0_6px_0_0_rgba(52,211,153,0.22),0_10px_20px_-8px_rgba(16,185,129,0.18)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_0_0_rgba(52,211,153,0.25),0_14px_24px_-8px_rgba(16,185,129,0.24)] active:translate-y-0.5"
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute -right-3 -top-4 select-none text-6xl font-black text-emerald-300/25"
                >
                  ♫
                </span>
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-[20px] bg-white/90 p-1.5 shadow-sm ring-2 ring-emerald-200/70">
                  <img
                    src="/img/kids/music-duet.svg"
                    alt="音乐对唱屋"
                    className="h-full w-full rounded-full object-cover"
                    draggable={false}
                  />
                </div>
                <div className="relative min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-lg font-black tracking-tight text-emerald-950 sm:text-xl">音乐对唱屋</span>
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-extrabold text-emerald-800 ring-1 ring-emerald-300/50">
                      你唱我接
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs font-medium text-emerald-900/70 sm:text-sm">
                    唱一句儿歌，我接下一句
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-extrabold text-emerald-700 shadow-sm ring-1 ring-emerald-200/60">
                      🎤 声音对唱
                    </span>
                    <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-extrabold text-teal-700 shadow-sm ring-1 ring-teal-200/60">
                      🎹 听曲调
                    </span>
                  </div>
                </div>
                <span
                  aria-hidden
                  className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-base font-extrabold text-white shadow-md shadow-emerald-300/40 transition group-hover:translate-x-0.5"
                >
                  →
                </span>
              </Link>

              <Link
                to={`/chat/${READING_CHAT_ID}`}
                data-testid="reading-corner-card"
                className="group relative flex items-center gap-3.5 overflow-hidden rounded-[28px] border-2 border-sky-200/90 bg-gradient-to-br from-sky-50 via-blue-50/75 to-indigo-50/65 p-4 shadow-[0_6px_0_0_rgba(56,189,248,0.22),0_10px_20px_-8px_rgba(14,165,233,0.18)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_0_0_rgba(56,189,248,0.25),0_14px_24px_-8px_rgba(14,165,233,0.24)] active:translate-y-0.5"
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute -right-2 -top-4 select-none text-6xl font-black text-sky-300/25"
                >
                  ✦
                </span>
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-[20px] bg-white/90 p-1.5 shadow-sm ring-2 ring-sky-200/70">
                  <img
                    src="/img/kids/reading-corner.svg"
                    alt="一起读书角"
                    className="h-full w-full rounded-full object-cover"
                    draggable={false}
                  />
                </div>
                <div className="relative min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-lg font-black tracking-tight text-sky-950 sm:text-xl">一起读书角</span>
                    <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-extrabold text-sky-800 ring-1 ring-sky-300/50">
                      宝贝自己读
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs font-medium text-sky-900/70 sm:text-sm">
                    当小主播逐句读，伙伴认真听
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-extrabold text-sky-700 shadow-sm ring-1 ring-sky-200/60">
                      📖 逐句跟读
                    </span>
                    <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-extrabold text-indigo-600 shadow-sm ring-1 ring-indigo-200/60">
                      📷 拍书来读
                    </span>
                  </div>
                </div>
                <span
                  aria-hidden
                  className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-500 text-base font-extrabold text-white shadow-md shadow-sky-300/40 transition group-hover:translate-x-0.5"
                >
                  →
                </span>
              </Link>
            </div>
          </div>
        </section>

        {/* 第二区：创意创作与益智小游戏（统一 3 列等宽网格） */}
        <section aria-label="创意与小游戏" className="mb-6">
          <div className="mb-2.5 flex items-center gap-2 px-1">
            <span className="text-sm font-black tracking-wide text-slate-600">🎨 创意与小游戏</span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Link
              to="/books"
              data-testid="books-card"
              className="group relative flex items-center gap-3.5 overflow-hidden rounded-[28px] bg-gradient-to-br from-violet-400 to-fuchsia-500 p-4 text-white shadow-[0_6px_0_0_rgba(168,85,247,0.22),0_10px_20px_-8px_rgba(168,85,247,0.3)] transition duration-200 hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <span
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-3xl backdrop-blur-sm"
                aria-hidden
              >
                📖
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xl font-black tracking-tight">绘本魔法屋</div>
                <div className="mt-0.5 truncate text-xs font-medium text-white/90">共创 4 页中英双语有声绘本</div>
              </div>
              <span className="text-xl font-extrabold opacity-85 transition group-hover:translate-x-0.5" aria-hidden>
                →
              </span>
            </Link>

            <Link
              to="/draw"
              data-testid="draw-card"
              className="group relative flex items-center gap-3.5 overflow-hidden rounded-[28px] bg-gradient-to-br from-sky-400 to-cyan-500 p-4 text-white shadow-[0_6px_0_0_rgba(14,165,233,0.22),0_10px_20px_-8px_rgba(6,182,212,0.3)] transition duration-200 hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <span
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-3xl backdrop-blur-sm"
                aria-hidden
              >
                🎨
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xl font-black tracking-tight">魔法画室</div>
                <div className="mt-0.5 truncate text-xs font-medium text-white/90">说话与涂鸦变成绘本插画</div>
              </div>
              <span className="text-xl font-extrabold opacity-85 transition group-hover:translate-x-0.5" aria-hidden>
                →
              </span>
            </Link>

            <Link
              to="/games"
              className="group relative flex items-center gap-3.5 overflow-hidden rounded-[28px] bg-gradient-to-br from-rose-400 to-amber-400 p-4 text-white shadow-[0_6px_0_0_rgba(251,113,133,0.22),0_10px_20px_-8px_rgba(244,63,94,0.28)] transition duration-200 hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <span
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-3xl backdrop-blur-sm"
                aria-hidden
              >
                🎲
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xl font-black tracking-tight">益智小游戏</div>
                <div className="mt-0.5 truncate text-xs font-medium text-white/90">找不同、消消乐、五子棋、拼图</div>
              </div>
              <span className="text-xl font-extrabold opacity-85 transition group-hover:translate-x-0.5" aria-hidden>
                →
              </span>
            </Link>
          </div>
        </section>

        {/* 明确分区线：把「儿童玩耍区」与「成人带练工具区」彻底拉开 */}
        <div className="my-6 flex items-center gap-3 px-2" aria-hidden>
          <span className="h-px flex-1 bg-slate-200/90" />
          <span className="text-[11px] font-extrabold tracking-wider text-slate-400">
            以下为老师与家长专用带练工具
          </span>
          <span className="h-px flex-1 bg-slate-200/90" />
        </div>

        {/* 第三区：成人带练训练专区（冷静灰白工具台，和上方多彩童趣区完全区分） */}
        <section
          aria-label="老师与家长带练专区"
          className="rounded-[28px] border border-slate-200/90 bg-slate-100/75 p-5 shadow-inner"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-base text-white shadow-sm"
              >
                👩‍🏫
              </span>
              <div>
                <div className="text-base font-black tracking-tight text-slate-800">老师 / 家长带练专区</div>
                <div className="text-xs font-medium text-slate-500">
                  {lessonUnlocked
                    ? '已解锁 · 单击卡片看目标列表，或点底栏直接开始练'
                    : '长按任意卡片或直达条 1.5 秒验证进入 · 防孩子误触'}
                </div>
              </div>
            </div>
            {lessonUnlocked ? (
              <div className="flex items-center gap-2">
                <span className="inline-flex h-10 items-center gap-1 rounded-full bg-emerald-50 px-3 text-xs font-extrabold text-emerald-700 ring-1 ring-emerald-200/80">
                  <span aria-hidden>🔓</span> 已解锁 · 剩 {lessonLeft} 分
                </span>
                <button
                  type="button"
                  onClick={() => {
                    lockLessonArea();
                    setLessonLockTick((n) => n + 1);
                  }}
                  className="flex h-12 items-center gap-1.5 rounded-full bg-slate-800 px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-slate-700 active:scale-[0.98]"
                >
                  <span aria-hidden>🔒</span> 立即上锁
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-bold text-slate-500 shadow-sm">
                <span aria-hidden>🛡️</span> 长按 1.5 秒验证进入
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            <GatedLessonCard
              module={EXPRESSION_MODULE}
              gradient="from-rose-400 to-orange-400"
              testId="expression-card"
              next={nextUps.expression}
            />
            <GatedLessonCard
              module={COGNITION_MODULE}
              gradient="from-indigo-400 to-violet-500"
              testId="cognition-card"
              next={nextUps.cognition}
            />
            <GatedLessonCard module={LIFE_MODULE} gradient="from-sky-400 to-teal-400" testId="life-card" next={nextUps.life} />
          </div>
        </section>

        <button
          type="button"
          data-testid="parent-entry"
          onClick={() => setGateOpen(true)}
          className="mx-auto mt-4 flex h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold text-slate-400 transition hover:bg-white/70 hover:text-slate-600"
        >
          <span aria-hidden>⚙️</span> 家长中心（需家长验证）
        </button>
      </div>

      {gateOpen && (
        <ParentGateDialog
          onClose={() => setGateOpen(false)}
          onSuccess={() => {
            unlockParentArea();
            setGateOpen(false);
            navigate('/parent');
          }}
        />
      )}
    </div>
  );
}
