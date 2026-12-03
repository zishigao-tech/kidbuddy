/**
 * PCI 互动视觉演示区（极简版）：
 * 顶部标题条 + 中间单一操作焦点 + 底部一句大白话口令。
 * 同时监听对话最新消息，实时切换对应演示或 AI 编排的 3 步随机游戏卡。
 */
import { useEffect, useRef, useState } from 'react';
import {
  DUET_SONGS,
  LIFE_TIDY_ITEMS,
  LIFE_WASH_STEPS,
  MAX_TOWER_HEIGHT,
  PARTNER_WAIT_MS,
  PEEK_ANIMALS,
  PRETEND_SCENES,
  READING_BOOKS,
  advancePretendStep,
  buildAiStagePlanPrompt,
  createBubbles,
  createCoopTower,
  detectStageSignal,
  nextPeekIndex,
  parseAiStagePlan,
  pciStageKindFor,
  placeCoopBlock,
  popBubble,
  remainingBubbles,
  toggleDoneId,
  type AiStagePlan,
  type BubbleItem,
  type CoopTowerState,
  type DynamicScenePreset,
  type LifeMode,
  type PciStageKind,
  type PretendSceneId,
} from '@/config/pciPlayStage';
import { generateKidImage, resolveArtworkSrc } from '@/lib/kidImage';
import { resolveCompanionCredentials } from '@/utils/companionCredentials';
import { llmChatComplete } from '@/utils/llmClient';

function playTone(freq: number, durationMs = 100, type: OscillatorType = 'sine') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
    osc.onended = () => void ctx.close();
  } catch {
    /* 无音频环境静默忽略 */
  }
}

function playCelebrate() {
  playTone(523, 95, 'triangle');
  setTimeout(() => playTone(659, 95, 'triangle'), 90);
  setTimeout(() => playTone(784, 180, 'triangle'), 180);
}

function playMelody(notes: number[]) {
  notes.forEach((freq, i) => {
    setTimeout(() => playTone(freq, 170, 'triangle'), i * 210);
  });
}

const KEYFRAMES = `
@keyframes pci-float{0%,100%{transform:translate(-50%,-50%) translateY(0)}50%{transform:translate(-50%,-50%) translateY(-7px)}}
@keyframes pci-drop{0%{transform:translateY(-22px);opacity:.4}100%{transform:translateY(0);opacity:1}}
@keyframes pci-pop{0%{transform:translate(-50%,-50%) scale(.5);opacity:1}100%{transform:translate(-50%,-50%) scale(1.7);opacity:0}}
`;

export interface StageConversationEvent {
  id: string;
  text: string;
}

interface PciPlayStageProps {
  chatId: string;
  accent: string;
  kidName: string;
  focused: boolean;
  lastKidMessage?: StageConversationEvent | null;
  lastAiMessage?: StageConversationEvent | null;
  onToggleFocus: () => void;
  onSpeak?: (text: string) => void;
  onAskAi: (prompt: string) => void;
}

interface DynamicState {
  scene: DynamicScenePreset;
  excerpt: string;
  aiPlan: AiStagePlan | null;
  loading: boolean;
  step: number;
  imageSrc: string | null;
  imageLoading: boolean;
}

export function PciPlayStage({
  chatId,
  accent,
  kidName,
  focused,
  lastKidMessage,
  lastAiMessage,
  onToggleFocus,
  onSpeak,
}: PciPlayStageProps) {
  const fixedKind = pciStageKindFor(chatId);
  const isUnified = fixedKind === null;
  const [selectedKind, setSelectedKind] = useState<PciStageKind>('sensory');
  const kind: PciStageKind = fixedKind ?? selectedKind;
  // 默认不展示大舞台，避免随机闲聊被打扰；确认开始游戏或手动点击后才展开
  const [expanded, setExpanded] = useState(false);

  // 1. 感官互动：泡泡直接飘着（点即破） + 躲猫猫（点即开合换动物）
  const [sensoryMode, setSensoryMode] = useState<'bubbles' | 'peekaboo'>('bubbles');
  const [bubbles, setBubbles] = useState<BubbleItem[]>(() => createBubbles());
  const [peekRevealed, setPeekRevealed] = useState(false);
  const [peekIdx, setPeekIdx] = useState(0);

  // 2. 假想变变变：点小车画面直接推进步骤
  const [pretendId, setPretendId] = useState<PretendSceneId>('drive');
  const [pretendStep, setPretendStep] = useState(0);

  // 3. 生活小玩家：4 张大卡点一下即完成
  const [lifeMode, setLifeMode] = useState<LifeMode>('tidy');
  const [tidyDone, setTidyDone] = useState<string[]>([]);
  const [washDone, setWashDone] = useState<string[]>([]);

  // 4. 轮流合作：单一按钮，伙伴 2 秒自动落块
  const [tower, setTower] = useState<CoopTowerState>(() => createCoopTower());
  const [countdown, setCountdown] = useState<number | null>(null);

  // 5. 音乐对唱屋：选歌 + 领唱/等宝贝接唱切换
  const [songIdx, setSongIdx] = useState(0);
  const [lineIdx, setLineIdx] = useState(0);
  const [showReply, setShowReply] = useState(false);

  // 6. 一起读书角：选书 + 逐页翻书
  const [bookIdx, setBookIdx] = useState(0);
  const [pageIdx, setPageIdx] = useState(0);

  // 5. 随机对话游戏（AI 实时 3 步卡）
  const [dynamicView, setDynamicView] = useState<DynamicState | null>(null);
  const lastKidRef = useRef(lastKidMessage ? `${lastKidMessage.id}:${lastKidMessage.text}` : '');
  const lastAiRef = useRef(lastAiMessage ? `${lastAiMessage.id}:${lastAiMessage.text}` : '');
  /** 记住上一句聊到的非指令话题，当用户说「开始吧 / 就玩这个」时自动承接 */
  const recentTopicRef = useRef('');
  const reqSeqRef = useRef(0);

  const towerDone = tower.blocks.length >= MAX_TOWER_HEIGHT;

  // 轮到伙伴时自动 2 秒倒数落块
  useEffect(() => {
    if (kind !== 'coop' || towerDone || tower.turn !== 'partner') {
      setCountdown(null);
      return;
    }
    setCountdown(2);
    const t1 = window.setTimeout(() => setCountdown(1), PARTNER_WAIT_MS / 2);
    const t2 = window.setTimeout(() => {
      setTower((prev) => {
        const next = placeCoopBlock(prev, 'partner');
        if (next.blocks.length >= MAX_TOWER_HEIGHT) playCelebrate();
        else playTone(460 + next.blocks.length * 40, 100, 'triangle');
        return next;
      });
      setCountdown(null);
    }, PARTNER_WAIT_MS);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [kind, towerDone, tower.turn]);

  const applyNative = (
    signal: Exclude<ReturnType<typeof detectStageSignal>, null | { type: 'dynamic'; scene: DynamicScenePreset; excerpt: string; label: string }>,
  ) => {
    setExpanded(true);
    setDynamicView(null);
    if (signal.type === 'sensory_bubbles') {
      setSensoryMode('bubbles');
      if (signal.phase === 'pop') {
        setBubbles((prev) => {
          const target = prev.find((b) => !b.popped);
          return target ? popBubble(prev, target.id) : prev;
        });
      } else {
        setBubbles(createBubbles());
      }
      playTone(580, 95, 'sine');
    } else if (signal.type === 'sensory_peekaboo') {
      setSensoryMode('peekaboo');
      setPeekRevealed(signal.reveal);
      if (signal.reveal) playCelebrate();
    } else if (signal.type === 'pretend_scene') {
      setPretendId(signal.sceneId);
      setPretendStep((prev) => (signal.step !== undefined ? signal.step : advancePretendStep(prev, 3)));
      playTone(520, 100, 'triangle');
    } else if (signal.type === 'life_tidy') {
      setLifeMode('tidy');
      if (signal.itemId) setTidyDone((prev) => toggleDoneId(prev, signal.itemId!));
    } else if (signal.type === 'life_wash') {
      setLifeMode('wash');
      if (signal.stepId) setWashDone((prev) => toggleDoneId(prev, signal.stepId!));
    } else if (signal.type === 'coop_reset') {
      setTower(createCoopTower());
    } else if (signal.type === 'coop_place') {
      setTower((prev) => placeCoopBlock(prev, signal.actor));
    } else if (signal.type === 'music_song') {
      const idx = DUET_SONGS.findIndex((s) => s.id === signal.songId);
      if (idx >= 0) {
        const song = DUET_SONGS[idx];
        const nextLine = Math.min(signal.lineIndex, song.lines.length - 1);
        setSongIdx(idx);
        setLineIdx(nextLine);
        setShowReply(false);
        playMelody(song.lines[nextLine].melody.slice(0, 4));
      }
    }
  };

  // 仅在展示区已手动打开时响应对话；关闭状态下只默默记住最新话题，绝不自动弹出打扰聊天
  useEffect(() => {
    if (!kind || !lastKidMessage) return;
    const key = `${lastKidMessage.id}:${lastKidMessage.text}`;
    if (lastKidRef.current === key) return;
    lastKidRef.current = key;

    const text = lastKidMessage.text.trim();
    if (text.length >= 2) recentTopicRef.current = text;
    if (!expanded) return;

    const signal = detectStageSignal(kind, text, 'kid');
    if (!signal) return;
    if (signal.type !== 'dynamic') {
      reqSeqRef.current += 1;
      applyNative(signal);
      return;
    }

    setDynamicView({
      scene: signal.scene,
      excerpt: signal.excerpt,
      aiPlan: null,
      loading: true,
      step: 0,
      imageSrc: null,
      imageLoading: false,
    });
    playTone(520, 95, 'triangle');

    const seq = ++reqSeqRef.current;
    void (async () => {
      try {
        const creds = await resolveCompanionCredentials();
        const raw = await llmChatComplete({
          ...creds,
          messages: [{ role: 'user', content: buildAiStagePlanPrompt(kind, text) }],
          temperature: 0.5,
        });
        if (reqSeqRef.current !== seq) return;
        const plan = parseAiStagePlan(raw);
        setDynamicView((prev) => (prev ? { ...prev, aiPlan: plan, loading: false, step: 0 } : prev));
        if (plan) playTone(620, 95, 'triangle');
      } catch {
        if (reqSeqRef.current !== seq) return;
        setDynamicView((prev) => (prev ? { ...prev, loading: false } : prev));
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, lastKidMessage, expanded]);

  // AI 回复：绝不自动弹出；仅在展示区已打开时同步原生动作
  useEffect(() => {
    if (!kind || !lastAiMessage) return;
    const key = `${lastAiMessage.id}:${lastAiMessage.text}`;
    if (lastAiRef.current === key) return;
    lastAiRef.current = key;
    if (!expanded) return;
    const signal = detectStageSignal(kind, lastAiMessage.text, 'ai');
    if (signal && signal.type !== 'dynamic') applyNative(signal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, lastAiMessage, expanded]);

  /** 手动点击「开始互动演示」：展开舞台，如刚才有聊到具体游戏则直接承接 */
  const openStageManually = () => {
    setExpanded(true);
    const topic = recentTopicRef.current;
    if (!topic) return;
    // 统一入口下优先匹配 4 类原生舞台
    const kindsToTry: PciStageKind[] = isUnified ? ['sensory', 'pretend', 'life', 'coop'] : [kind];
    for (const k of kindsToTry) {
      const s = detectStageSignal(k, topic, 'kid');
      if (s && s.type !== 'dynamic') {
        if (isUnified) setSelectedKind(k);
        reqSeqRef.current += 1;
        applyNative(s);
        return;
      }
    }
    const signal = detectStageSignal(kind, topic, 'kid');
    if (!signal || signal.type !== 'dynamic') return;
    setDynamicView({
      scene: signal.scene,
      excerpt: signal.excerpt,
      aiPlan: null,
      loading: true,
      step: 0,
      imageSrc: null,
      imageLoading: false,
    });
    const seq = ++reqSeqRef.current;
    void (async () => {
      try {
        const creds = await resolveCompanionCredentials();
        const raw = await llmChatComplete({
          ...creds,
          messages: [{ role: 'user', content: buildAiStagePlanPrompt(kind, topic) }],
          temperature: 0.5,
        });
        if (reqSeqRef.current !== seq) return;
        const plan = parseAiStagePlan(raw);
        setDynamicView((prev) => (prev ? { ...prev, aiPlan: plan, loading: false, step: 0 } : prev));
      } catch {
        if (reqSeqRef.current !== seq) return;
        setDynamicView((prev) => (prev ? { ...prev, loading: false } : prev));
      }
    })();
  };

  const currentAnimal = PEEK_ANIMALS[peekIdx] ?? PEEK_ANIMALS[0];
  const currentPretend = PRETEND_SCENES.find((s) => s.id === pretendId) ?? PRETEND_SCENES[0];
  const currentSong = DUET_SONGS[songIdx] ?? DUET_SONGS[0];
  const currentDuetLine = currentSong.lines[lineIdx] ?? currentSong.lines[0];
  const currentBook = READING_BOOKS[bookIdx] ?? READING_BOOKS[0];
  const currentBookPage = currentBook.pages[pageIdx] ?? currentBook.pages[0];
  const leftBubbles = remainingBubbles(bubbles);
  const lifeItems = lifeMode === 'tidy' ? LIFE_TIDY_ITEMS : LIFE_WASH_STEPS;
  const lifeDone = lifeMode === 'tidy' ? tidyDone : washDone;
  const lifeAllDone = lifeDone.length >= lifeItems.length;
  const stageH = focused ? 'min-h-[260px]' : 'min-h-[168px]';

  // 底部唯一一句大白话口令
  const cue = (() => {
    if (dynamicView) {
      if (dynamicView.aiPlan) return dynamicView.aiPlan.steps[dynamicView.step]?.cue ?? dynamicView.excerpt;
      return dynamicView.loading ? `正在准备「${dynamicView.scene.title}」的玩法…` : dynamicView.excerpt;
    }
    if (kind === 'sensory') {
      if (sensoryMode === 'bubbles') return leftBubbles === 0 ? '泡泡全戳破啦！点一下再吹一轮～' : '点彩色泡泡——啵！戳破它！';
      return peekRevealed ? currentAnimal.sound : '一、二……点小手看看谁藏在后面！';
    }
    if (kind === 'pretend') return currentPretend.cue(pretendStep);
    if (kind === 'life') {
      if (lifeAllDone) return lifeMode === 'tidy' ? '全部收进箱子啦，真棒！' : '香喷喷的小手洗好啦！';
      const next = lifeItems.find((x) => !lifeDone.includes(x.id)) ?? lifeItems[0];
      return next.cue;
    }
    if (kind === 'music') {
      return showReply
        ? `🎤 轮到${kidName}接唱：「${currentDuetLine.reply}」`
        : `🎵 我唱前半句：「${currentDuetLine.lead}」（停 2 秒等宝贝接！）`;
    }
    if (kind === 'reading') {
      return currentBookPage.text;
    }
    if (towerDone) return `耶！${kidName}和伙伴搭出 6 层高楼啦！`;
    return tower.turn === 'kid' ? `轮到${kidName}啦，点下面放一块！` : `等 ${countdown ?? 1} 秒，伙伴正在放…`;
  })();

  const titleMap: Record<typeof kind, string> = {
    sensory: '🫧 感官互动',
    pretend: '🎭 假想变变变',
    life: '🏠 生活小玩家',
    coop: '🤝 轮流搭高楼',
    music: '🎵 音乐对唱',
    reading: '📚 一起读书',
  };

  const drawDynamicScene = async () => {
    if (!dynamicView || dynamicView.imageLoading) return;
    const subject = dynamicView.aiPlan
      ? `${dynamicView.aiPlan.title}，${dynamicView.aiPlan.steps[dynamicView.step]?.action ?? ''}`
      : dynamicView.scene.title;
    setDynamicView((prev) => (prev ? { ...prev, imageLoading: true } : prev));
    try {
      const img = await generateKidImage({ subject, style: 'storybook' });
      const src = resolveArtworkSrc(img.path);
      setDynamicView((prev) => (prev ? { ...prev, imageSrc: src, imageLoading: false } : prev));
      playCelebrate();
    } catch {
      setDynamicView((prev) => (prev ? { ...prev, imageLoading: false } : prev));
    }
  };

  return (
    <section
      data-testid="pci-play-stage"
      data-stage-kind={kind}
      data-stage-focused={focused ? 'true' : 'false'}
      className={`mx-4 mb-2 overflow-hidden rounded-[28px] border-2 bg-white shadow-sm ${focused ? 'flex min-h-0 flex-1 flex-col' : 'shrink-0'}`}
      style={{ borderColor: `${accent}44` }}
    >
      <style>{KEYFRAMES}</style>

      {/* 极简顶栏：左标题/切换，右放大与收起 */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-4 py-1" style={{ background: `${accent}12` }}>
        <div className="flex items-center gap-2">
          <span className="text-sm font-extrabold" style={{ color: accent }}>
            {dynamicView ? `🎬 ${dynamicView.aiPlan?.title ?? dynamicView.scene.title}` : titleMap[kind]}
          </span>
          {!dynamicView && kind === 'sensory' && expanded && (
            <button
              type="button"
              onClick={() => setSensoryMode((m) => (m === 'bubbles' ? 'peekaboo' : 'bubbles'))}
              className="h-12 rounded-full bg-white px-3 text-xs font-extrabold text-sky-700 shadow-sm"
            >
              {sensoryMode === 'bubbles' ? '换玩：🙈 躲猫猫' : '换玩：🫧 吹泡泡'}
            </button>
          )}
          {!dynamicView && kind === 'life' && expanded && (
            <button
              type="button"
              onClick={() => setLifeMode((m) => (m === 'tidy' ? 'wash' : 'tidy'))}
              className="h-12 rounded-full bg-white px-3 text-xs font-extrabold text-amber-700 shadow-sm"
            >
              {lifeMode === 'tidy' ? '换玩：🧼 洗手歌' : '换玩：🧺 收玩具'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {dynamicView && expanded && (
            <>
              <button
                type="button"
                disabled={dynamicView.imageLoading}
                onClick={() => void drawDynamicScene()}
                data-testid="pci-dynamic-draw"
                className="h-12 rounded-full bg-white px-3 text-xs font-extrabold text-violet-700 shadow-sm disabled:opacity-50"
              >
                {dynamicView.imageLoading ? '🎨 画图中…' : '🎨 配图'}
              </button>
              <button
                type="button"
                onClick={() => {
                  reqSeqRef.current += 1;
                  setDynamicView(null);
                }}
                className="h-12 rounded-full bg-white px-3 text-xs font-bold text-slate-600 shadow-sm"
              >
                ✕ 返回
              </button>
            </>
          )}
          {expanded && (
            <button
              type="button"
              onClick={onToggleFocus}
              data-testid="pci-stage-focus"
              className="h-12 rounded-full bg-white px-3 text-xs font-bold text-slate-600 shadow-sm"
            >
              {focused ? '💬 聊聊天' : '🔍 放大玩'}
            </button>
          )}
          {!focused && (
            <button
              type="button"
              onClick={() => {
                if (expanded) {
                  reqSeqRef.current += 1;
                  setDynamicView(null);
                  setExpanded(false);
                } else {
                  openStageManually();
                }
              }}
              data-testid="pci-stage-toggle"
              className={`h-12 rounded-full px-3.5 text-xs font-extrabold transition ${
                expanded ? 'bg-white/85 text-slate-500' : 'text-white shadow-sm'
              }`}
              style={!expanded ? { background: accent } : undefined}
            >
              {expanded
                ? '✕ 结束展示'
                : kind === 'music'
                  ? '🎵 开始对唱演示'
                  : kind === 'reading'
                    ? '📚 开始自主朗读'
                    : '🎮 开始互动演示'}
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className={`space-y-2.5 p-3 ${focused ? 'flex min-h-0 flex-1 flex-col justify-between overflow-y-auto' : ''}`}>
          {/* 统一 PCI 入口下支持一键切换四大演示类目 */}
          {isUnified && !dynamicView && (
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'sensory', label: '🫧 感官' },
                  { id: 'pretend', label: '🎭 假想' },
                  { id: 'life', label: '🏠 生活' },
                  { id: 'coop', label: '🤝 轮流' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSelectedKind(tab.id);
                    playTone(500, 80, 'sine');
                  }}
                  className={`h-12 rounded-2xl text-xs font-extrabold transition ${
                    kind === tab.id ? 'bg-amber-500 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {/* A. 随机对话游戏：一步一卡，点卡片直接进入下一步 */}
          {dynamicView ? (
            <div
              data-testid="pci-dynamic-stage"
              className={`flex ${stageH} flex-col items-center justify-center gap-3 rounded-3xl bg-gradient-to-b ${dynamicView.scene.backdrop} p-4`}
            >
              {/* 顶部 1-2-3 进度点 */}
              <div className="flex items-center gap-2">
                {[0, 1, 2].map((i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setDynamicView((prev) => (prev ? { ...prev, step: i } : prev));
                      playTone(460 + i * 90, 95, 'triangle');
                    }}
                    className={`h-12 min-w-12 rounded-full px-3 text-xs font-extrabold transition ${
                      dynamicView.step === i ? 'bg-amber-400 text-white shadow-sm' : 'bg-white/80 text-slate-500'
                    }`}
                  >
                    {i === 0 ? '① 开始' : i === 1 ? '② 停2秒' : '③ 一起演'}
                  </button>
                ))}
              </div>

              {/* 唯一大主卡：点一下就演下一步 */}
              <button
                type="button"
                data-testid="pci-ai-next-step"
                onClick={() => {
                  const next = (dynamicView.step + 1) % 3;
                  setDynamicView((prev) => (prev ? { ...prev, step: next } : prev));
                  if (next === 2) playCelebrate();
                  else playTone(500 + next * 90, 100, 'triangle');
                }}
                className="flex min-h-28 w-full max-w-md flex-col items-center justify-center gap-2 rounded-3xl border-4 border-white bg-white/95 px-5 py-4 text-center shadow-md transition active:scale-[0.98]"
              >
                {dynamicView.imageSrc ? (
                  <img
                    src={dynamicView.imageSrc}
                    alt={dynamicView.aiPlan?.title ?? dynamicView.scene.title}
                    className="max-h-36 w-auto rounded-2xl object-contain"
                  />
                ) : (
                  <span className="text-5xl">
                    {dynamicView.aiPlan
                      ? dynamicView.aiPlan.steps[dynamicView.step]?.emoji
                      : dynamicView.scene.props[dynamicView.step % dynamicView.scene.props.length]}
                  </span>
                )}
                <span className="text-lg font-extrabold text-slate-800">
                  {dynamicView.aiPlan
                    ? dynamicView.aiPlan.steps[dynamicView.step]?.action
                    : dynamicView.loading
                      ? '正在定制专属玩法…'
                      : dynamicView.scene.title}
                </span>
                <span className="text-xs font-bold text-slate-400">👆 点这张卡，演下一步</span>
              </button>
            </div>
          ) : kind === 'sensory' ? (
            /* B. 感官互动：泡泡直接戳 / 躲猫猫直接开合 */
            sensoryMode === 'bubbles' ? (
              <div className={`relative flex ${stageH} w-full items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-b from-sky-50 to-blue-100/70`}>
                {leftBubbles === 0 ? (
                  <button
                    type="button"
                    data-testid="pci-blow-bubbles"
                    onClick={() => {
                      setBubbles(createBubbles());
                      playTone(460, 100, 'sine');
                    }}
                    className="h-14 rounded-full bg-sky-500 px-8 text-base font-extrabold text-white shadow-md active:scale-95"
                  >
                    🫧 再吹 5 颗大泡泡！
                  </button>
                ) : (
                  bubbles.map((b) =>
                    b.popped ? (
                      <span
                        key={b.id}
                        className="pointer-events-none absolute flex h-14 w-14 items-center justify-center rounded-full border-4 text-xl"
                        style={{ left: `${b.x}%`, top: `${b.y}%`, borderColor: b.color, animation: 'pci-pop 0.55s ease-out forwards' }}
                        aria-hidden
                      >
                        ✨
                      </span>
                    ) : (
                      <button
                        key={b.id}
                        type="button"
                        aria-label={`戳破泡泡 ${b.id}`}
                        data-testid={`pci-bubble-${b.id}`}
                        onClick={() => {
                          const next = popBubble(bubbles, b.id);
                          setBubbles(next);
                          if (remainingBubbles(next) === 0) playCelebrate();
                          else playTone(540 + b.id * 60, 90, 'sine');
                        }}
                        className="absolute flex h-20 w-20 items-center justify-center rounded-full border-4 border-white shadow-lg transition active:scale-75"
                        style={{
                          left: `${b.x}%`,
                          top: `${b.y}%`,
                          background: `radial-gradient(circle at 30% 28%, #fff 12%, ${b.color}99 70%, ${b.color}dd 100%)`,
                          animation: `pci-float 2.6s ease-in-out ${b.delayMs}ms infinite`,
                        }}
                      >
                        <span className="text-lg font-extrabold text-white">啵</span>
                      </button>
                    ),
                  )
                )}
              </div>
            ) : (
              <div className={`flex ${stageH} items-center justify-center rounded-3xl bg-gradient-to-b from-amber-50 to-sky-50 p-3`}>
                <button
                  type="button"
                  data-testid="pci-peekaboo-btn"
                  onClick={() => {
                    if (peekRevealed) {
                      setPeekRevealed(false);
                      setPeekIdx((i) => nextPeekIndex(i));
                      playTone(360, 90, 'sine');
                    } else {
                      setPeekRevealed(true);
                      playCelebrate();
                    }
                  }}
                  className="relative flex h-40 w-full max-w-xs flex-col items-center justify-center overflow-hidden rounded-3xl border-4 border-white bg-white shadow-md active:scale-95"
                >
                  <div className="text-7xl transition-all duration-300" style={{ opacity: peekRevealed ? 1 : 0.2 }}>
                    {currentAnimal.emoji}
                  </div>
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="text-6xl transition-transform duration-500" style={{ transform: peekRevealed ? 'translateX(-110px)' : 'translateX(10px)' }}>
                      🤚
                    </span>
                    <span className="text-6xl transition-transform duration-500" style={{ transform: peekRevealed ? 'translateX(110px)' : 'translateX(-10px)' }}>
                      ✋
                    </span>
                  </div>
                </button>
              </div>
            )
          ) : kind === 'pretend' ? (
            /* C. 假想变变变：直接点小车画布演下一步 + 4 个场景切换 */
            <div className="space-y-2">
              <button
                type="button"
                data-testid="pci-pretend-action"
                onClick={() => {
                  const next = advancePretendStep(pretendStep, currentPretend.maxSteps);
                  setPretendStep(next);
                  if (next === currentPretend.maxSteps) playCelebrate();
                  else playTone(460 + next * 80, 100, 'triangle');
                }}
                className={`relative flex min-h-14 ${stageH} w-full flex-col items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-b from-violet-50 to-fuchsia-50 p-2 active:scale-[0.99]`}
              >
                <svg viewBox="0 0 380 140" className="h-36 w-full max-w-md" role="img" aria-label={currentPretend.label}>
                  {pretendId === 'rocket' ? (
                    <>
                      <circle cx="54" cy="30" r="14" fill="#FEF08A" />
                      <path d="M24 118 Q110 100 190 118 T356 114" fill="none" stroke="#E9D5FF" strokeWidth="10" strokeLinecap="round" />
                    </>
                  ) : (
                    <rect x="16" y="108" width="348" height="14" rx="7" fill="#E2E8F0" />
                  )}
                  {pretendId === 'wash' && pretendStep >= 1 && pretendStep < 3 && (
                    <>
                      <circle cx="152" cy="58" r="13" fill="#FFF" stroke="#38BDF8" strokeWidth="2.5" />
                      <circle cx="192" cy="48" r="15" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="2.5" />
                      <circle cx="222" cy="64" r="12" fill="#FFF" stroke="#60A5FA" strokeWidth="2.5" />
                    </>
                  )}
                  {pretendId === 'wash' && pretendStep === 3 && (
                    <text x="172" y="40" fontSize="26">✨✨</text>
                  )}
                  {pretendId === 'fuel' && (
                    <>
                      <rect x="280" y="36" width="50" height="72" rx="10" fill="#FDE68A" stroke="#F59E0B" strokeWidth="4" />
                      {[0, 1, 2].map((g) => (
                        <rect key={g} x="290" y={88 - g * 17} width="30" height="11" rx="3" fill={pretendStep > g ? '#22C55E' : '#FFF'} />
                      ))}
                    </>
                  )}
                  <g
                    style={{
                      transition: 'transform 400ms ease-out',
                      transform:
                        pretendId === 'drive'
                          ? `translateX(${pretendStep * 34 - 36}px)`
                          : pretendId === 'rocket' && pretendStep === 3
                            ? 'translate(40px, -32px) rotate(-14deg)'
                            : 'translate(0, 0)',
                    }}
                  >
                    {pretendId === 'rocket' && <polygon points="154,54 182,26 206,54" fill="#C084FC" />}
                    {pretendId === 'rocket' && pretendStep >= 1 && <polygon points="116,82 74,98 116,100" fill="#FB923C" />}
                    <rect x="122" y="64" width="116" height="36" rx="14" fill="#FB7185" />
                    <path d="M144 64 L158 44 H208 L224 64 Z" fill="#FDA4AF" />
                    <rect x="161" y="49" width="20" height="13" rx="3" fill="#FFF" />
                    <rect x="186" y="49" width="20" height="13" rx="3" fill="#FFF" />
                    <circle cx="150" cy="102" r="12" fill="#334155" />
                    <circle cx="212" cy="102" r="12" fill="#334155" />
                  </g>
                </svg>
                <span className="rounded-full bg-violet-500 px-4 py-1 text-xs font-extrabold text-white">
                  👆 {currentPretend.actionLabel(pretendStep)}
                </span>
              </button>
              <div className="grid grid-cols-4 gap-2">
                {PRETEND_SCENES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    data-testid={`pci-pretend-${s.id}`}
                    onClick={() => {
                      setPretendId(s.id);
                      setPretendStep(0);
                      playTone(500, 90, 'triangle');
                    }}
                    className={`h-12 rounded-2xl text-xs font-extrabold ${
                      pretendId === s.id ? 'bg-violet-500 text-white' : 'bg-violet-50 text-violet-700'
                    }`}
                  >
                    {s.emoji} {s.label.slice(0, 4)}
                  </button>
                ))}
              </div>
            </div>
          ) : kind === 'life' ? (
            /* D. 生活小玩家：4 张大卡点一下就打勾，全亮可重玩 */
            <div className="space-y-2">
              <div className="grid grid-cols-4 gap-2">
                {lifeItems.map((item, idx) => {
                  const done = lifeDone.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`pci-life-${item.id}`}
                      onClick={() => {
                        const next = toggleDoneId(lifeDone, item.id);
                        if (lifeMode === 'tidy') setTidyDone(next);
                        else setWashDone(next);
                        if (next.length >= lifeItems.length) playCelebrate();
                        else playTone(480 + idx * 65, 95, 'triangle');
                      }}
                      className={`flex h-28 flex-col items-center justify-center gap-1 rounded-3xl border-2 transition active:scale-95 ${
                        done ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50/60 text-slate-700'
                      }`}
                    >
                      <span className="text-4xl">{done ? '✅' : item.emoji}</span>
                      <span className="text-xs font-extrabold">{item.label}</span>
                    </button>
                  );
                })}
              </div>
              {lifeAllDone && (
                <button
                  type="button"
                  onClick={() => {
                    if (lifeMode === 'tidy') setTidyDone([]);
                    else setWashDone([]);
                  }}
                  className="h-12 w-full rounded-2xl bg-amber-500 text-sm font-extrabold text-white"
                >
                  🔄 再玩一遍！
                </button>
              )}
            </div>
          ) : kind === 'music' ? (
            /* F. 音乐对唱屋：3 首经典儿歌 + 真实简谱旋律 + 停顿接唱大卡 */
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                {DUET_SONGS.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    data-testid={`pci-song-${s.id}`}
                    onClick={() => {
                      setSongIdx(idx);
                      setLineIdx(0);
                      setShowReply(false);
                      playMelody(s.lines[0].melody.slice(0, 4));
                    }}
                    className={`h-12 rounded-2xl text-xs font-extrabold transition ${
                      songIdx === idx ? 'bg-emerald-500 text-white shadow-sm' : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {s.emoji} {s.title}
                  </button>
                ))}
              </div>
              <button
                type="button"
                data-testid="pci-music-step"
                onClick={() => {
                  if (!showReply) {
                    setShowReply(true);
                    playMelody(currentDuetLine.melody);
                  } else {
                    const nextLine = (lineIdx + 1) % currentSong.lines.length;
                    setLineIdx(nextLine);
                    setShowReply(false);
                    if (nextLine === 0) playCelebrate();
                    else playTone(523, 100, 'triangle');
                  }
                }}
                className={`flex min-h-14 ${stageH} w-full flex-col items-center justify-center gap-2 rounded-3xl border-4 border-white bg-gradient-to-b from-emerald-50 to-teal-50 p-4 text-center shadow-md active:scale-[0.99]`}
              >
                <span className="text-5xl">{showReply ? '🎤✨' : `${currentSong.emoji}🎵`}</span>
                <span className="text-lg font-extrabold text-slate-800">
                  {showReply ? `宝贝接唱：${currentDuetLine.reply}` : `伙伴领唱：${currentDuetLine.lead}`}
                </span>
                <span className="rounded-full bg-emerald-500 px-5 py-1.5 text-xs font-extrabold text-white">
                  {showReply
                    ? `▶ 唱完啦！点这里唱下一句（${lineIdx + 1}/${currentSong.lines.length}）`
                    : '🎶 点这里弹旋律 · 轮到宝贝接下半句！'}
                </span>
              </button>
            </div>
          ) : kind === 'reading' ? (
            /* G. 一起读书角：大字短句，小朋友自己开口读，读完点卡翻页 */
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                {READING_BOOKS.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    data-testid={`pci-book-${b.id}`}
                    onClick={() => {
                      setBookIdx(idx);
                      setPageIdx(0);
                      playTone(500, 95, 'triangle');
                    }}
                    className={`h-12 rounded-2xl text-xs font-extrabold transition ${
                      bookIdx === idx ? 'bg-sky-500 text-white shadow-sm' : 'bg-sky-50 text-sky-700'
                    }`}
                  >
                    {b.emoji} {b.title}
                  </button>
                ))}
              </div>
              <button
                type="button"
                data-testid="pci-reading-next"
                onClick={() => {
                  const next = (pageIdx + 1) % currentBook.pages.length;
                  setPageIdx(next);
                  if (next === currentBook.pages.length - 1) playCelebrate();
                  else playTone(480 + next * 75, 100, 'triangle');
                }}
                className={`flex min-h-14 ${stageH} w-full flex-col items-center justify-center gap-2.5 rounded-3xl border-4 border-white bg-gradient-to-b from-sky-50 to-cyan-50 p-4 text-center shadow-md active:scale-[0.99]`}
              >
                <span className="text-4xl">{currentBookPage.emoji}</span>
                <span className="max-w-lg text-xl font-extrabold leading-relaxed tracking-wide text-slate-800 sm:text-2xl">
                  {currentBookPage.text}
                </span>
                <span className="max-w-md text-xs font-bold text-sky-700">{currentBookPage.question}</span>
                <span className="rounded-full bg-sky-500 px-5 py-1.5 text-xs font-extrabold text-white">
                  ✅ 我读完第 {pageIdx + 1}/{currentBook.pages.length} 页啦 · 翻下一页
                </span>
              </button>
            </div>
          ) : (
            /* E. 轮流合作：积木塔 + 唯一大按钮，伙伴 2 秒自动落块 */
            <div className={`flex ${stageH} flex-col items-center justify-center gap-3 rounded-3xl bg-gradient-to-b from-rose-50/60 to-sky-50/60 p-3`}>
              <div className="flex h-40 w-48 flex-col-reverse items-center justify-start rounded-2xl border-2 border-dashed border-slate-200 bg-white/85 p-2">
                {tower.blocks.length === 0 ? (
                  <span className="my-auto text-xs font-bold text-slate-400">一起往上叠 6 层！</span>
                ) : (
                  <>
                    {tower.blocks.map((b) => (
                      <div
                        key={b.level}
                        className="mt-1 flex h-5 w-36 items-center justify-center rounded-lg text-[11px] font-extrabold text-white"
                        style={{ background: b.color, animation: 'pci-drop 0.3s ease-out' }}
                      >
                        {b.owner === 'kid' ? kidName : '伙伴'}
                      </div>
                    ))}
                    {towerDone && <span className="text-xl">🚩✨</span>}
                  </>
                )}
              </div>
              <button
                type="button"
                data-testid="pci-coop-kid-place"
                disabled={!towerDone && tower.turn !== 'kid'}
                onClick={() => {
                  if (towerDone) {
                    setTower(createCoopTower());
                    playTone(360, 100, 'triangle');
                    return;
                  }
                  const next = placeCoopBlock(tower, 'kid');
                  setTower(next);
                  if (next.blocks.length >= MAX_TOWER_HEIGHT) playCelebrate();
                  else playTone(520 + next.blocks.length * 40, 100, 'triangle');
                }}
                className={`h-14 w-full max-w-xs rounded-full text-base font-extrabold text-white shadow-md transition active:scale-95 ${
                  towerDone
                    ? 'bg-emerald-500'
                    : tower.turn === 'kid'
                      ? 'bg-pink-500 hover:bg-pink-600'
                      : 'cursor-wait bg-sky-400'
                }`}
              >
                {towerDone
                  ? '💥 推倒再搭一遍！'
                  : tower.turn === 'kid'
                    ? `👆 轮到${kidName}放一块（${tower.blocks.length}/${MAX_TOWER_HEIGHT}）`
                    : `⏳ 伙伴正在放（等 ${countdown ?? 1} 秒）…`}
              </button>
            </div>
          )}

          {/* 底部唯一一句大白话口令（点它就能朗读；读书模式下作为生字示范朗读） */}
          <button
            type="button"
            onClick={() => onSpeak?.(cue)}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-slate-50 px-4 py-2 text-center text-sm font-extrabold text-slate-700 hover:bg-slate-100"
          >
            <span>{kind === 'reading' && !dynamicView ? `🔊 有不会的字？点这里听伙伴示范读：${cue}` : `🗣️ ${cue}`}</span>
          </button>
        </div>
      )}
    </section>
  );
}
