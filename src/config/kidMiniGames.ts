/**
 * 益智动手小游戏纯逻辑引擎：找不同（spot_diff）与消消乐（match_three）。
 * 零 DOM 依赖，便于 node 单测直接验证。
 */
import type { AgeBand } from './ageProfile';

// ============================================================================
// 1. 找不同（spot_diff）
// ============================================================================

export interface SpotDiffTheme {
  title: string;
  emoji: string;
  backdrop: string;
  /** 成对可替换贴纸：[原图, 差异图]，确保孩子肉眼能清晰分辨 */
  pairs: Array<[string, string]>;
}

export const SPOT_DIFF_THEMES: SpotDiffTheme[] = [
  {
    title: '森林野餐',
    emoji: '🧺',
    backdrop: 'from-emerald-50 to-amber-50',
    pairs: [
      ['🐻', '🐼'], ['🐰', '🐹'], ['🍎', '🍐'], ['🍓', '🍒'],
      ['🌻', '🌷'], ['🍄', '🌰'], ['🦋', '🐝'], ['🌳', '🌲'],
      ['🥪', '🍔'], ['🧁', '🍩'], ['🎈', '🎀'], ['☀️', '🌤️'],
      ['🦊', '🦝'], ['🐦', '🐥'], ['🍉', '🍊'], ['🧃', '🥛'],
    ],
  },
  {
    title: '海底世界',
    emoji: '🐠',
    backdrop: 'from-sky-50 to-cyan-50',
    pairs: [
      ['🐠', '🐡'], ['🐬', '🐳'], ['🐙', '🦑'], ['🦀', '🦞'],
      ['🐢', '🐊'], ['🐚', '🪸'], ['⭐', '🌟'], ['🫧', '💧'],
      ['🦈', '🦭'], ['🐧', '🦆'], ['⚓', '🛟'], ['🚢', '⛵'],
      ['🐟', '🦐'], ['🌊', '🌈'], ['🏝️', '⛰️'], ['🧭', '🔔'],
    ],
  },
  {
    title: '果园采摘',
    emoji: '🍎',
    backdrop: 'from-amber-50 to-rose-50',
    pairs: [
      ['🍎', '🍏'], ['🍐', '🍋'], ['🍊', '🍑'], ['🍓', '🍇'],
      ['🍉', '🍈'], ['🍌', '🍍'], ['🍒', '🫐'], ['🥝', '🥥'],
      ['🌻', '🌼'], ['🐝', '🐞'], ['🧺', '🪣'], ['🚜', '🚗'],
      ['🐦', '🦋'], ['🌳', '🌴'], ['☀️', '🌈'], ['🧃', '🍯'],
    ],
  },
  {
    title: '太空探险',
    emoji: '🚀',
    backdrop: 'from-indigo-50 to-violet-50',
    pairs: [
      ['🚀', '🛸'], ['🪐', '🌍'], ['🌙', '☀️'], ['⭐', '☄️'],
      ['👩‍🚀', '🤖'], ['🛰️', '📡'], ['✨', '💫'], ['🔭', '🧭'],
      ['🌟', '⚡'], ['🌌', '🌈'], ['🎈', '🪁'], ['🔋', '💡'],
      ['👾', '🐱'], ['🛸', '✈️'], ['🌍', '🌕'], ['🪨', '💎'],
    ],
  },
  {
    title: '农场清晨',
    emoji: '🚜',
    backdrop: 'from-lime-50 to-amber-50',
    pairs: [
      ['🐄', '🐃'], ['🐷', '🐗'], ['🐑', '🐐'], ['🐓', '🦆'],
      ['🐎', '🦓'], ['🐶', '🐱'], ['🌽', '🥕'], ['🍅', '🫑'],
      ['🚜', '🚚'], ['🏠', '⛺'], ['☀️', '☁️'], ['🌻', '🌹'],
      ['🥚', '🧀'], ['🥛', '🍯'], ['🐝', '🦋'], ['🌾', '🌿'],
    ],
  },
  {
    title: '魔法花园',
    emoji: '🧚',
    backdrop: 'from-fuchsia-50 to-pink-50',
    pairs: [
      ['🌸', '🌺'], ['🌷', '🌹'], ['🌻', '🌼'], ['🦋', '🐝'],
      ['🦄', '🐴'], ['🧚', '👑'], ['🪄', '🎀'], ['🍄', '🍀'],
      ['💎', '🔮'], ['⭐', '🌙'], ['🌈', '☁️'], ['🐇', '🐿️'],
      ['🐞', '🐌'], ['🪴', '🌵'], ['🎁', '🎈'], ['🔔', '🎵'],
    ],
  },
  {
    title: '动物派对',
    emoji: '🎉',
    backdrop: 'from-yellow-50 to-orange-50',
    pairs: [
      ['🦁', '🐯'], ['🐘', '🦏'], ['🦒', '🐪'], ['🐵', '🐨'],
      ['🐼', '🐻'], ['🦊', '🐶'], ['🐸', '🐢'], ['🐧', '🦉'],
      ['🎂', '🧁'], ['🎈', '🎉'], ['🎁', '🎀'], ['🎵', '🎺'],
      ['🍕', '🍔'], ['🍦', '🍩'], ['🍓', '🍉'], ['⭐', '🌟'],
    ],
  },
  {
    title: '甜品小屋',
    emoji: '🧁',
    backdrop: 'from-rose-50 to-amber-50',
    pairs: [
      ['🧁', '🎂'], ['🍩', '🍪'], ['🍦', '🍧'], ['🍰', '🥧'],
      ['🍫', '🍬'], ['🍭', '🍯'], ['🍓', '🍒'], ['🍑', '🍊'],
      ['🥛', '🧃'], ['☕', '🍵'], ['🥐', '🥨'], ['🥞', '🧇'],
      ['🎀', '🎈'], ['🧸', '🐰'], ['🌸', '🌷'], ['⭐', '💖'],
    ],
  },
  {
    title: '冰雪乐园',
    emoji: '⛄',
    backdrop: 'from-sky-50 to-indigo-50',
    pairs: [
      ['⛄', '🎅'], ['❄️', '⭐'], ['🐧', '🦭'], ['🐻‍❄️', '🦊'],
      ['🎿', '🛷'], ['🧤', '🧣'], ['🌲', '🎄'], ['🏠', '🏰'],
      ['☕', '🥛'], ['🔔', '🎁'], ['🌙', '☁️'], ['💎', '🔮'],
      ['🦉', '🐦'], ['🧁', '🍪'], ['🎈', '🎀'], ['✨', '❄️'],
    ],
  },
];

export interface SpotDiffLevel {
  id: string;
  levelNumber: number;
  title: string;
  emoji: string;
  backdrop: string;
  rows: number;
  cols: number;
  left: string[];
  right: string[];
  diffIndices: number[];
}

/** 轻量确定性伪随机数，保证每关画面稳定且每次重玩可传新种子 */
export function seededRandom(seed: number): () => number {
  let s = (Math.floor(seed) || 1) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const MINI_MAX_LEVEL = 49;
const MINI_STAGE_SUFFIXES = ['', ' · 进阶', ' · 挑战', ' · 高手', ' · 达人', ' · 大师'] as const;

export function createSpotDiffLevel(
  levelNumber: number,
  band: AgeBand,
  seedOffset = 0,
): SpotDiffLevel {
  const level = Math.max(1, Math.min(MINI_MAX_LEVEL, Math.floor(levelNumber) || 1));
  const theme = SPOT_DIFF_THEMES[(level - 1) % SPOT_DIFF_THEMES.length];
  const stageIdx = Math.min(MINI_STAGE_SUFFIXES.length - 1, Math.floor((level - 1) / SPOT_DIFF_THEMES.length));
  const preschool = band === 'preschool';
  const rows = preschool ? 3 : level <= 12 ? 3 : 4;
  const cols = preschool ? (level <= 16 ? 3 : 4) : 4;
  const total = rows * cols;
  const diffCount = Math.min(preschool ? 5 : 7, (preschool ? 2 : 3) + Math.floor((level - 1) / 12));

  const rand = seededRandom(level * 997 + (preschool ? 13 : 29) + seedOffset * 7919);
  const shuffledPairs = [...theme.pairs];
  for (let i = shuffledPairs.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [shuffledPairs[i], shuffledPairs[j]] = [shuffledPairs[j], shuffledPairs[i]];
  }

  const chosen = shuffledPairs.slice(0, total);
  const left = chosen.map(([a]) => a);
  const right = [...left];

  const slots = Array.from({ length: total }, (_, i) => i);
  for (let i = slots.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  const diffIndices = slots.slice(0, diffCount).sort((a, b) => a - b);
  for (const idx of diffIndices) {
    right[idx] = chosen[idx][1];
  }

  return {
    id: `spot_diff-${level}`,
    levelNumber: level,
    title: `${theme.title}${MINI_STAGE_SUFFIXES[stageIdx]}`,
    emoji: theme.emoji,
    backdrop: theme.backdrop,
    rows,
    cols,
    left,
    right,
    diffIndices,
  };
}

export function spotDiffStars(mistakes: number, hintsUsed: number): 1 | 2 | 3 {
  const penalty = Math.max(0, mistakes) + Math.max(0, hintsUsed);
  if (penalty === 0) return 3;
  if (penalty <= 2) return 2;
  return 1;
}

// ============================================================================
// 2. 消消乐（match_three）
// ============================================================================

export interface MatchTileMeta {
  id: number;
  emoji: string;
  label: string;
  tileCls: string;
}

export const MATCH_TILES: MatchTileMeta[] = [
  { id: 0, emoji: '🍓', label: '草莓', tileCls: 'border-rose-200 bg-rose-50' },
  { id: 1, emoji: '🍋', label: '柠檬', tileCls: 'border-amber-200 bg-amber-50' },
  { id: 2, emoji: '🫐', label: '蓝莓', tileCls: 'border-sky-200 bg-sky-50' },
  { id: 3, emoji: '🥝', label: '猕猴桃', tileCls: 'border-emerald-200 bg-emerald-50' },
  { id: 4, emoji: '🍇', label: '葡萄', tileCls: 'border-violet-200 bg-violet-50' },
  { id: 5, emoji: '🍑', label: '水蜜桃', tileCls: 'border-orange-200 bg-orange-50' },
];

const MATCH_LEVEL_TITLES = [
  '草莓果园', '柠檬派对', '蓝莓泡泡', '甜蜜糖果', '热带水果', '彩虹果汁', '森林浆果', '星光冰沙', '水果大师',
];

export interface MatchThreeLevel {
  id: string;
  levelNumber: number;
  title: string;
  rows: number;
  cols: number;
  kinds: number;
  targetScore: number;
  maxMoves: number;
}

export function matchThreeLevelFor(levelNumber: number, band: AgeBand): MatchThreeLevel {
  const level = Math.max(1, Math.min(MINI_MAX_LEVEL, Math.floor(levelNumber) || 1));
  const preschool = band === 'preschool';
  const rows = preschool ? (level <= 24 ? 5 : 6) : level <= 12 ? 5 : 6;
  const cols = rows;
  const kinds = preschool ? (level <= 16 ? 4 : 5) : level <= 16 ? 5 : 6;
  const targetScore = (preschool ? 12 : 15) + Math.floor((level - 1) / 3) * (preschool ? 2 : 3);
  const maxMoves = Math.ceil(targetScore / 2.2) + (preschool ? 12 : 9);
  const base = MATCH_LEVEL_TITLES[(level - 1) % MATCH_LEVEL_TITLES.length];
  const stageIdx = Math.min(MINI_STAGE_SUFFIXES.length - 1, Math.floor((level - 1) / MATCH_LEVEL_TITLES.length));
  return {
    id: `match_three-${level}`,
    levelNumber: level,
    title: `${base}${MINI_STAGE_SUFFIXES[stageIdx]}`,
    rows,
    cols,
    kinds,
    targetScore,
    maxMoves,
  };
}

export function areAdjacent(a: number, b: number, cols: number): boolean {
  if (a === b || a < 0 || b < 0) return false;
  const r1 = Math.floor(a / cols);
  const c1 = a % cols;
  const r2 = Math.floor(b / cols);
  const c2 = b % cols;
  return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
}

/** 找出盘面上所有横向或纵向 >= 3 连的索引集合 */
export function findMatchIndices(board: number[], rows: number, cols: number): number[] {
  const matched = new Set<number>();

  // 横向扫描
  for (let r = 0; r < rows; r += 1) {
    let runStart = 0;
    for (let c = 1; c <= cols; c += 1) {
      const prev = board[r * cols + c - 1];
      const curr = c < cols ? board[r * cols + c] : -999;
      if (curr === prev && prev >= 0) continue;
      if (c - runStart >= 3 && prev >= 0) {
        for (let k = runStart; k < c; k += 1) matched.add(r * cols + k);
      }
      runStart = c;
    }
  }

  // 纵向扫描
  for (let c = 0; c < cols; c += 1) {
    let runStart = 0;
    for (let r = 1; r <= rows; r += 1) {
      const prev = board[(r - 1) * cols + c];
      const curr = r < rows ? board[r * cols + c] : -999;
      if (curr === prev && prev >= 0) continue;
      if (r - runStart >= 3 && prev >= 0) {
        for (let k = runStart; k < r; k += 1) matched.add(k * cols + c);
      }
      runStart = r;
    }
  }

  return Array.from(matched).sort((a, b) => a - b);
}

/** 查找一步可行交换，用于提示和防死局检测 */
export function findHintSwap(board: number[], rows: number, cols: number): [number, number] | null {
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const idx = r * cols + c;
      const neighbors: number[] = [];
      if (c + 1 < cols) neighbors.push(idx + 1);
      if (r + 1 < rows) neighbors.push(idx + cols);
      for (const next of neighbors) {
        if (board[idx] === board[next]) continue;
        const copy = [...board];
        [copy[idx], copy[next]] = [copy[next], copy[idx]];
        if (findMatchIndices(copy, rows, cols).length >= 3) {
          return [idx, next];
        }
      }
    }
  }
  return null;
}

/** 生成无初始三连且至少有一招可消的开局盘面 */
export function createMatchBoard(
  rows: number,
  cols: number,
  kinds: number,
  rand: () => number = Math.random,
): number[] {
  const safeKinds = Math.max(4, Math.min(MATCH_TILES.length, kinds));
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const board = new Array<number>(rows * cols).fill(0);
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const forbidden = new Set<number>();
        if (c >= 2 && board[r * cols + c - 1] === board[r * cols + c - 2]) {
          forbidden.add(board[r * cols + c - 1]);
        }
        if (r >= 2 && board[(r - 1) * cols + c] === board[(r - 2) * cols + c]) {
          forbidden.add(board[(r - 1) * cols + c]);
        }
        const candidates: number[] = [];
        for (let k = 0; k < safeKinds; k += 1) {
          if (!forbidden.has(k)) candidates.push(k);
        }
        board[r * cols + c] = candidates[Math.floor(rand() * candidates.length) % candidates.length];
      }
    }
    if (findHintSwap(board, rows, cols)) return board;
  }
  // 兜底：强制构造一个合法盘面并确保第 0 行有一步可消
  const fallback = Array.from({ length: rows * cols }, (_, i) => (i + Math.floor(i / cols) * 2) % safeKinds);
  fallback[0] = 0;
  fallback[1] = 0;
  fallback[2] = 1;
  fallback[cols + 2] = 0;
  return fallback;
}

function collapseAndRefill(
  board: number[],
  matched: number[],
  rows: number,
  cols: number,
  kinds: number,
  rand: () => number,
): number[] {
  const next = [...board];
  for (const idx of matched) next[idx] = -1;
  for (let c = 0; c < cols; c += 1) {
    let writeRow = rows - 1;
    for (let r = rows - 1; r >= 0; r -= 1) {
      const val = next[r * cols + c];
      if (val >= 0) {
        next[writeRow * cols + c] = val;
        writeRow -= 1;
      }
    }
    for (let r = writeRow; r >= 0; r -= 1) {
      next[r * cols + c] = Math.floor(rand() * kinds) % kinds;
    }
  }
  return next;
}

export interface MatchSwapOutcome {
  valid: boolean;
  board: number[];
  cleared: number;
  cascades: number;
  reshuffled: boolean;
}

/** 执行一次相邻交换，自动结算重力下落与连消；若死局则自动洗牌 */
export function applyMatchSwap(
  board: number[],
  rows: number,
  cols: number,
  a: number,
  b: number,
  kinds: number,
  rand: () => number = Math.random,
): MatchSwapOutcome {
  if (!areAdjacent(a, b, cols) || board[a] === board[b]) {
    return { valid: false, board, cleared: 0, cascades: 0, reshuffled: false };
  }
  let current = [...board];
  [current[a], current[b]] = [current[b], current[a]];
  let matched = findMatchIndices(current, rows, cols);
  if (matched.length < 3) {
    return { valid: false, board, cleared: 0, cascades: 0, reshuffled: false };
  }

  let cleared = 0;
  let cascades = 0;
  while (matched.length >= 3 && cascades < 12) {
    cleared += matched.length;
    cascades += 1;
    current = collapseAndRefill(current, matched, rows, cols, kinds, rand);
    matched = findMatchIndices(current, rows, cols);
  }

  let reshuffled = false;
  if (!findHintSwap(current, rows, cols)) {
    current = createMatchBoard(rows, cols, kinds, rand);
    reshuffled = true;
  }

  return { valid: true, board: current, cleared, cascades, reshuffled };
}

export function matchThreeStars(score: number, targetScore: number, movesLeft: number): 0 | 1 | 2 | 3 {
  if (score < targetScore) return 0;
  if (movesLeft >= 5) return 3;
  if (movesLeft >= 2) return 2;
  return 1;
}

// ============================================================================
// 3. 五子棋（gomoku）
// ============================================================================

/** 0 = 空位，1 = 孩子（黑棋先手），2 = 伙伴 AI（白棋） */
export type GomokuCell = 0 | 1 | 2;

const GOMOKU_LEVEL_TITLES = [
  '新手棋盘', '小试牛刀', '林间对弈', '竹影棋局', '星光棋社', '云端擂台', '奇趣棋院', '智慧争锋', '棋艺大师',
];

export interface GomokuLevel {
  id: string;
  levelNumber: number;
  title: string;
  /** 棋盘边长：7 / 9 / 11 */
  size: number;
  /** 获胜连子数：小龄前 20 关为 4 子，其余 5 子 */
  winLength: number;
  /** 伙伴棋力 1（友好陪练）到 5（高手对弈） */
  aiSkill: 1 | 2 | 3 | 4 | 5;
}

export function gomokuLevelFor(levelNumber: number, band: AgeBand): GomokuLevel {
  const level = Math.max(1, Math.min(MINI_MAX_LEVEL, Math.floor(levelNumber) || 1));
  const preschool = band === 'preschool';
  const size = preschool ? (level <= 20 ? 7 : 9) : level <= 30 ? 9 : 11;
  const winLength = preschool && level <= 20 ? 4 : 5;
  const aiSkill = Math.min(5, 1 + Math.floor((level - 1) / 10)) as 1 | 2 | 3 | 4 | 5;
  const base = GOMOKU_LEVEL_TITLES[(level - 1) % GOMOKU_LEVEL_TITLES.length];
  const stageIdx = Math.min(MINI_STAGE_SUFFIXES.length - 1, Math.floor((level - 1) / GOMOKU_LEVEL_TITLES.length));
  return {
    id: `gomoku-${level}`,
    levelNumber: level,
    title: `${base}${MINI_STAGE_SUFFIXES[stageIdx]}`,
    size,
    winLength,
    aiSkill,
  };
}

export function createGomokuBoard(size: number): GomokuCell[] {
  return new Array<GomokuCell>(size * size).fill(0);
}

const GOMOKU_DIRS: Array<[number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export interface GomokuWinInfo {
  winner: 1 | 2;
  line: number[];
}

/** 检测棋盘是否有人连成 winLength 颗，返回获胜方与连线坐标 */
export function checkGomokuWin(board: GomokuCell[], size: number, winLength: number): GomokuWinInfo | null {
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const player = board[r * size + c];
      if (player === 0) continue;
      for (const [dr, dc] of GOMOKU_DIRS) {
        const line: number[] = [r * size + c];
        for (let k = 1; k < winLength; k += 1) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= size || nc < 0 || nc >= size) break;
          if (board[nr * size + nc] !== player) break;
          line.push(nr * size + nc);
        }
        if (line.length >= winLength) {
          return { winner: player, line };
        }
      }
    }
  }
  return null;
}

/** 评估某一方落在 (r, c) 时的单点战术得分 */
function scorePointFor(board: GomokuCell[], size: number, winLength: number, r: number, c: number, player: 1 | 2): number {
  let total = 0;
  for (const [dr, dc] of GOMOKU_DIRS) {
    let count = 1;
    let openEnds = 0;

    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr * size + nc] === player) {
      count += 1;
      nr += dr;
      nc += dc;
    }
    if (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr * size + nc] === 0) openEnds += 1;

    nr = r - dr;
    nc = c - dc;
    while (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr * size + nc] === player) {
      count += 1;
      nr -= dr;
      nc -= dc;
    }
    if (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr * size + nc] === 0) openEnds += 1;

    if (count >= winLength) total += 100_000;
    else if (count === winLength - 1) total += openEnds === 2 ? 12_000 : openEnds === 1 ? 1_800 : 0;
    else if (count === winLength - 2) total += openEnds === 2 ? 900 : openEnds === 1 ? 140 : 0;
    else if (count === winLength - 3) total += openEnds === 2 ? 90 : openEnds === 1 ? 20 : 0;
    else total += openEnds * 4;
  }
  const center = (size - 1) / 2;
  const dist = Math.abs(r - center) + Math.abs(c - center);
  return total + Math.max(0, size - dist);
}

function gomokuCandidates(board: GomokuCell[], size: number): number[] {
  const occupied: number[] = [];
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] !== 0) occupied.push(i);
  }
  if (occupied.length === 0) {
    const mid = Math.floor(size / 2);
    return [mid * size + mid];
  }
  const near = new Set<number>();
  for (const idx of occupied) {
    const r = Math.floor(idx / size);
    const c = idx % size;
    for (let dr = -2; dr <= 2; dr += 1) {
      for (let dc = -2; dc <= 2; dc += 1) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr * size + nc] === 0) {
          near.add(nr * size + nc);
        }
      }
    }
  }
  if (near.size > 0) return Array.from(near);
  const all: number[] = [];
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] === 0) all.push(i);
  }
  return all;
}

/** 伙伴 AI 选子：按 aiSkill（1-5）控制攻防强度，低关友好让孩子有成就感，高关精准攻防 */
export function pickGomokuAiMove(
  board: GomokuCell[],
  size: number,
  winLength: number,
  aiSkill: 1 | 2 | 3 | 4 | 5 = 3,
  rand: () => number = Math.random,
): number {
  const candidates = gomokuCandidates(board, size);
  if (candidates.length === 0) return -1;

  const scored = candidates.map((idx) => {
    const r = Math.floor(idx / size);
    const c = idx % size;
    const attack = scorePointFor(board, size, winLength, r, c, 2);
    const defend = scorePointFor(board, size, winLength, r, c, 1);
    const defenseWeight = aiSkill === 1 ? 0.55 : aiSkill === 2 ? 0.85 : aiSkill === 3 ? 1.0 : 1.1;
    const noise = aiSkill <= 2 ? rand() * (aiSkill === 1 ? 450 : 120) : rand() * 8;
    // 能直接赢时（skill >= 2）必落胜手；能堵杀棋时（skill >= 2）必堵
    const priority =
      attack >= 100_000 && aiSkill >= 2
        ? 1_000_000
        : defend >= 100_000 && aiSkill >= 2
          ? 900_000
          : attack + defend * defenseWeight + noise;
    return { idx, priority };
  });

  scored.sort((a, b) => b.priority - a.priority);
  if (aiSkill === 1 && scored.length > 1 && rand() < 0.35) {
    return scored[Math.min(2, scored.length - 1)].idx;
  }
  return scored[0].idx;
}

/** 给孩子的落子建议（从黑棋 1 视角挑最优解） */
export function suggestGomokuKidMove(board: GomokuCell[], size: number, winLength: number): number {
  const candidates = gomokuCandidates(board, size);
  if (candidates.length === 0) return -1;
  let bestIdx = candidates[0];
  let bestScore = -1;
  for (const idx of candidates) {
    const r = Math.floor(idx / size);
    const c = idx % size;
    const attack = scorePointFor(board, size, winLength, r, c, 1);
    const defend = scorePointFor(board, size, winLength, r, c, 2);
    const score = attack >= 100_000 ? 1_000_000 : defend >= 100_000 ? 900_000 : attack * 1.05 + defend;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }
  return bestIdx;
}

export function gomokuStars(won: boolean, hintsUsed: number): 0 | 1 | 2 | 3 {
  if (!won) return 0;
  if (hintsUsed === 0) return 3;
  if (hintsUsed === 1) return 2;
  return 1;
}
