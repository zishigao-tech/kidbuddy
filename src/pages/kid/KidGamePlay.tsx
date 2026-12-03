import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  MAX_KID_LEVEL,
  buildGameHostPrompt,
  generateKidGameLevel,
  getGamesForAge,
  type KidGameId,
  type KidGameLevel,
} from '@/config/aiGame';
import {
  canRequestHint,
  guessGameStars,
  requestHint,
  revealAnimal,
  startGuessGame,
  submitGuess,
  type GuessGameState,
} from '@/config/kidGameFlow';
import { isLevelUnlocked } from '@/config/kidRewards';
import { useKid, type KidCompanion } from './KidContext';
import { ChatBubble, CompanionAvatar } from './components/ChatBubble';
import { KidInputBar } from './components/KidInputBar';
import { GomokuSession, MatchThreeSession, SpotDiffSession } from './KidMiniGames';
import { PuzzleSession } from './KidPuzzleBoard';
import { StarRow } from './components/StarRow';
import { KID_SPEAKER_ID, useKidMessages } from './hooks/useKidMessages';
import { useReadAloud } from './hooks/useReadAloud';

interface GameResult {
  stars: number;
  starsGained: number;
}

function GameSession({ level, host, onReplay }: { level: KidGameLevel; host: KidCompanion; onReplay: () => void }) {
  const navigate = useNavigate();
  const { profile, voice, recordGame, memory } = useKid();
  const { messages, push, askCompanion, busy, pendingId } = useKidMessages();
  const readAloud = useReadAloud();
  const [gameState, setGameState] = useState<GuessGameState>(() => startGuessGame(level));
  const [result, setResult] = useState<GameResult | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const fontSize = profile.band === 'preschool' ? 22 : 19;
  const kidName = memory.nickname || '我';

  const say = (content: string) => {
    push({ speakerId: host.member.id, speakerName: host.member.name, content });
    if (voice.autoReadAloud) readAloud.enqueue(content, host.member.id, level.gameId);
  };

  const ask = async (message: string, gamePrompt: string) => {
    const speech = voice.autoReadAloud ? readAloud.stream(host.member.id, level.gameId) : null;
    const reply = await askCompanion({ companion: host, message, gamePrompt, onText: speech?.onText });
    speech?.finish(reply);
    return reply;
  };

  const finish = (stars: number) => {
    const starsGained = recordGame({ gameId: level.gameId, levelId: level.id, levelNumber: level.levelNumber, stars });
    setResult({ stars, starsGained });
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    say(`我想好了一种动物，你猜猜是什么？\n提示 1：${gameState.hintsGiven[0]}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, result]);

  const handleSend = async (text: string) => {
    if (busy || result) return;
    readAloud.cancel();
    push({ speakerId: KID_SPEAKER_ID, speakerName: kidName, content: text });

    const { state, correct } = submitGuess(gameState, text);
    const judged = `游戏判定：小朋友猜「${text}」，${correct ? '猜对了！' : '猜错了。'}`;
    if (correct) {
      setGameState(state);
      say(`猜对啦！就是 ${state.animal.emoji}${state.animal.name}！`);
      await ask(text, `${buildGameHostPrompt(level, { animal: state.animal, hintsGiven: state.hintsGiven })}\n${judged}`);
      finish(guessGameStars(level, state));
      return;
    }
    await ask(text, `${buildGameHostPrompt(level, { animal: state.animal, hintsGiven: state.hintsGiven })}\n${judged}`);
    if (canRequestHint(level, state)) {
      const next = requestHint(level, state);
      setGameState(next);
      say(`提示 ${next.hintsGiven.length}：${next.hintsGiven[next.hintsGiven.length - 1]}`);
    } else {
      setGameState(state);
      say('提示用完啦，再猜一次，或者点「告诉我答案」～');
    }
  };

  const giveHint = () => {
    if (busy) return;
    const next = requestHint(level, gameState);
    if (next === gameState) return;
    setGameState(next);
    say(`提示 ${next.hintsGiven.length}：${next.hintsGiven[next.hintsGiven.length - 1]}`);
  };

  const reveal = () => {
    if (busy) return;
    const next = revealAnimal(gameState);
    setGameState(next);
    say(`答案是 ${next.animal.emoji}${next.animal.name}！下次一定能猜到～`);
    finish(0);
  };

  const status = (
    <span>
      已用提示 <b>{gameState.hintsGiven.length}</b> / {Math.min(level.targetRounds, gameState.animal.hints.length)}
    </span>
  );

  const nextLevel = level.levelNumber < MAX_KID_LEVEL ? level.levelNumber + 1 : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-testid="kid-game" data-game={level.gameId}>
      <div className="flex shrink-0 items-center gap-3 px-4 pb-2">
        <Link to={`/games/${level.gameId}`} aria-label="返回" className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-2xl shadow-sm">←</Link>
        <CompanionAvatar companion={host} size={48} />
        <h1 className="min-w-0 flex-1 truncate text-2xl font-extrabold">第 {level.levelNumber} 关 · {level.title}</h1>
      </div>
      <div className="mx-4 mb-2 rounded-3xl bg-amber-100/80 px-5 py-3 text-lg text-amber-800" data-testid="game-status">{status}</div>

      <div ref={listRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
        {messages.map((m) => {
          const isKid = m.speakerId === KID_SPEAKER_ID;
          return (
            <ChatBubble
              key={m.id}
              isKid={isKid}
              speakerName={m.speakerName}
              content={m.content}
              companion={isKid ? undefined : host}
              fontSize={fontSize}
              pending={m.id === pendingId}
              isError={m.isError}
              onReadAloud={!isKid && readAloud.supported ? () => readAloud.speakNow(m.content, host.member.id, level.gameId) : undefined}
            />
          );
        })}
        {result && (
          <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-[32px] bg-white p-6 text-center shadow-lg" data-testid="game-result">
            <div className="text-3xl font-extrabold">{result.stars > 0 ? '太棒啦！' : '没关系，再来一次！'}</div>
            <StarRow count={result.stars} size={44} />
            {result.starsGained > 0 && <div className="text-lg text-amber-600">获得 {result.starsGained} 颗新星星</div>}
            <div className="mt-2 grid w-full grid-cols-2 gap-3">
              <button type="button" onClick={onReplay} className="h-14 rounded-2xl bg-slate-100 text-lg font-bold text-slate-600">再玩一次</button>
              {result.stars > 0 && nextLevel ? (
                <button
                  type="button"
                  data-testid="next-level"
                  onClick={() => navigate(`/games/${level.gameId}/${nextLevel}`)}
                  className="h-14 rounded-2xl bg-amber-400 text-lg font-bold text-white"
                >
                  下一关
                </button>
              ) : (
                <Link to={`/games/${level.gameId}`} className="flex h-14 items-center justify-center rounded-2xl bg-amber-400 text-lg font-bold text-white">选关卡</Link>
              )}
            </div>
          </div>
        )}
      </div>

      {!result && (
        <div className="flex shrink-0 gap-3 px-4 pb-2">
          <button
            type="button"
            onClick={giveHint}
            disabled={busy || !canRequestHint(level, gameState)}
            data-testid="hint-button"
            className="h-14 flex-1 rounded-2xl bg-white text-lg font-bold text-sky-600 shadow-sm disabled:opacity-40"
          >
            💡 再给个提示
          </button>
          <button type="button" onClick={reveal} disabled={busy} className="h-14 flex-1 rounded-2xl bg-white text-lg font-bold text-slate-500 shadow-sm disabled:opacity-40">
            🙈 告诉我答案
          </button>
        </div>
      )}
      {!result && <KidInputBar disabled={busy} onSend={handleSend} placeholder="我猜是……" />}
    </div>
  );
}

export default function KidGamePlay() {
  const { gameId, level } = useParams();
  const { profile, rewards, companions, companionsLoading } = useKid();
  const [replayKey, setReplayKey] = useState(0);
  const game = getGamesForAge(profile.band).find((g) => g.id === gameId);
  const levelNumber = Number(level);
  const levelDef = useMemo(
    () => (game ? generateKidGameLevel(game.id as KidGameId, levelNumber, profile.band) : null),
    [game, levelNumber, profile.band],
  );

  if (!game || !levelDef || levelDef.levelNumber !== levelNumber || !isLevelUnlocked(rewards, game.id, levelNumber)) {
    return <Navigate to={game ? `/games/${game.id}` : '/games'} replace />;
  }
  const host = companions.find((c) => c.member.id === game.hostCompanionId) || companions[0];
  if (!host) {
    return companionsLoading ? <p className="p-8 text-center text-lg text-slate-500">小伙伴正在赶来……</p> : <Navigate to="/" replace />;
  }
  // 动手类益智游戏（拼图、找不同、消消乐）各自走专属互动盘面
  if (game.id === 'puzzle') {
    return (
      <PuzzleSession
        key={`${levelDef.id}-${replayKey}`}
        levelNumber={levelNumber}
        band={profile.band}
        host={host}
        onReplay={() => setReplayKey((k) => k + 1)}
      />
    );
  }
  if (game.id === 'spot_diff') {
    return (
      <SpotDiffSession
        key={`${levelDef.id}-${replayKey}`}
        levelNumber={levelNumber}
        band={profile.band}
        host={host}
        onReplay={() => setReplayKey((k) => k + 1)}
      />
    );
  }
  if (game.id === 'match_three') {
    return (
      <MatchThreeSession
        key={`${levelDef.id}-${replayKey}`}
        levelNumber={levelNumber}
        band={profile.band}
        host={host}
        onReplay={() => setReplayKey((k) => k + 1)}
      />
    );
  }
  if (game.id === 'gomoku') {
    return (
      <GomokuSession
        key={`${levelDef.id}-${replayKey}`}
        levelNumber={levelNumber}
        band={profile.band}
        host={host}
        onReplay={() => setReplayKey((k) => k + 1)}
      />
    );
  }
  return <GameSession key={`${levelDef.id}-${replayKey}`} level={levelDef} host={host} onReplay={() => setReplayKey((k) => k + 1)} />;
}
