/**
 * 对话型小游戏（猜动物）的回合状态机。规则判定在本地完成，伙伴只负责陪玩。
 */
import {
  isAnimalGuessCorrect,
  pickAnimal,
  starsForResult,
  type AnimalCard,
  type KidGameLevel,
} from './aiGame';

export type GameStatus = 'playing' | 'won' | 'revealed';

// ============ 猜动物 ============

export interface GuessGameState {
  animal: AnimalCard;
  hintsGiven: string[];
  wrongGuesses: string[];
  status: GameStatus;
}

export function startGuessGame(level: KidGameLevel, random: () => number = Math.random): GuessGameState {
  const animal = pickAnimal(level, random);
  return { animal, hintsGiven: [animal.hints[0]], wrongGuesses: [], status: 'playing' };
}

export function maxHints(level: KidGameLevel, state: GuessGameState): number {
  return Math.min(level.targetRounds, state.animal.hints.length);
}

export function canRequestHint(level: KidGameLevel, state: GuessGameState): boolean {
  return state.status === 'playing' && state.hintsGiven.length < maxHints(level, state);
}

export function requestHint(level: KidGameLevel, state: GuessGameState): GuessGameState {
  if (!canRequestHint(level, state)) return state;
  return { ...state, hintsGiven: [...state.hintsGiven, state.animal.hints[state.hintsGiven.length]] };
}

export function submitGuess(state: GuessGameState, guess: string): { state: GuessGameState; correct: boolean } {
  if (state.status !== 'playing') return { state, correct: false };
  if (isAnimalGuessCorrect(guess, state.animal)) {
    return { state: { ...state, status: 'won' }, correct: true };
  }
  return { state: { ...state, wrongGuesses: [...state.wrongGuesses, guess] }, correct: false };
}

export function revealAnimal(state: GuessGameState): GuessGameState {
  return state.status === 'playing' ? { ...state, status: 'revealed' } : state;
}

export function guessGameStars(level: KidGameLevel, state: GuessGameState) {
  return starsForResult(level, { success: state.status === 'won', hintsUsed: state.hintsGiven.length });
}
