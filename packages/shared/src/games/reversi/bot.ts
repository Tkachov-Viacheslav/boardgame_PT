import {
  botNoise,
  pickRandomBotItem,
  safeRngUnit,
  type BotDecisionContext,
  type BotDifficulty,
  type BotTurnAction,
} from '../../bot-types';
import type { RngFn, TimeoutOrSkipOutcome } from '../../types';
import {
  applyMoveToReversiBoard,
  applyReversiMove,
  countReversiDiscs,
  getLegalReversiMoves,
  getOpponentReversiColor,
} from './rules';
import {
  REVERSI_BOARD_SIZE,
  type ReversiCell,
  type ReversiColor,
  type ReversiLegalMove,
  type ReversiMove,
  type ReversiState,
} from './types';

const POSITION_WEIGHTS: readonly (readonly number[])[] = [
  [120, -24, 20, 6, 6, 20, -24, 120],
  [-24, -44, -6, -4, -4, -6, -44, -24],
  [20, -6, 15, 3, 3, 15, -6, 20],
  [6, -4, 3, 2, 2, 3, -4, 6],
  [6, -4, 3, 2, 2, 3, -4, 6],
  [20, -6, 15, 3, 3, 15, -6, 20],
  [-24, -44, -6, -4, -4, -6, -44, -24],
  [120, -24, 20, 6, 6, 20, -24, 120],
];

const CORNERS: readonly {
  readonly r: number;
  readonly c: number;
  readonly adj: readonly (readonly [number, number])[];
}[] = [
  { r: 0, c: 0, adj: [[0, 1], [1, 0], [1, 1]] },
  { r: 0, c: 7, adj: [[0, 6], [1, 7], [1, 6]] },
  { r: 7, c: 0, adj: [[6, 0], [7, 1], [6, 1]] },
  { r: 7, c: 7, adj: [[6, 7], [7, 6], [6, 6]] },
];

const TERMINAL_WIN_SCORE = 100_000;

function evaluateTerminal(
  board: readonly (readonly ReversiCell[])[],
  color: ReversiColor,
  anti: boolean,
): number {
  const counts = countReversiDiscs(board);
  const myCount = counts[color];
  const oppCount = counts[getOpponentReversiColor(color)];
  const diff = anti ? oppCount - myCount : myCount - oppCount;
  if (diff === 0) return 0;
  return (diff > 0 ? TERMINAL_WIN_SCORE : -TERMINAL_WIN_SCORE) + diff * 100;
}

function computePositionalScore(
  board: readonly (readonly ReversiCell[])[],
  color: ReversiColor,
  anti: boolean,
): number {
  const opp = getOpponentReversiColor(color);
  const sign = anti ? -1 : 1;
  let score = 0;

  for (let r = 0; r < REVERSI_BOARD_SIZE; r += 1) {
    for (let c = 0; c < REVERSI_BOARD_SIZE; c += 1) {
      const cell = board[r]?.[c];
      if (cell === color) score += POSITION_WEIGHTS[r]![c]! * sign;
      else if (cell === opp) score -= POSITION_WEIGHTS[r]![c]! * sign;
    }
  }

  // Коли кут вже зайнятий, сусідні X/C-клітинки перестають бути пасткою
  for (const corner of CORNERS) {
    const owner = board[corner.r]?.[corner.c];
    if (owner === null) continue;
    for (const [ar, ac] of corner.adj) {
      const cell = board[ar]?.[ac];
      if (cell === null) continue;
      const basePenalty = POSITION_WEIGHTS[ar]![ac]!;
      const adjustment = (-basePenalty + 12) * sign;
      if (cell === color) score += adjustment;
      else score -= adjustment;
    }
  }

  return score;
}

export function evaluateReversiBoard(
  board: readonly (readonly ReversiCell[])[],
  color: ReversiColor,
  anti: boolean,
): number {
  const opp = getOpponentReversiColor(color);
  const myMoves = getLegalReversiMoves(board, color);
  const oppMoves = getLegalReversiMoves(board, opp);

  if (myMoves.length === 0 && oppMoves.length === 0) {
    return evaluateTerminal(board, color, anti);
  }

  const counts = countReversiDiscs(board);
  const totalDiscs = counts.black + counts.white;
  const emptyCount = REVERSI_BOARD_SIZE * REVERSI_BOARD_SIZE - totalDiscs;
  const positional = computePositionalScore(board, color, anti);
  const mobility = (myMoves.length - oppMoves.length) * (emptyCount > 16 ? 14 : 8);

  const discDiff = anti
    ? counts[opp] - counts[color]
    : counts[color] - counts[opp];
  const discWeight = emptyCount <= 14 ? 10 : emptyCount <= 28 ? 2 : -1;

  return positional + mobility + discDiff * discWeight;
}

function orderMoves(
  moves: readonly ReversiLegalMove[],
  anti: boolean,
): ReversiLegalMove[] {
  const sign = anti ? -1 : 1;
  return [...moves].sort((a, b) => {
    const wa = POSITION_WEIGHTS[a.row]![a.col]! * sign + a.flipped.length * sign;
    const wb = POSITION_WEIGHTS[b.row]![b.col]! * sign + b.flipped.length * sign;
    return wb - wa;
  });
}

function negamax(
  board: readonly (readonly ReversiCell[])[],
  currentColor: ReversiColor,
  depth: number,
  alpha: number,
  beta: number,
  anti: boolean,
  deadlineMs: number,
): number {
  if (depth <= 0 || Date.now() >= deadlineMs) {
    return evaluateReversiBoard(board, currentColor, anti);
  }

  const opp = getOpponentReversiColor(currentColor);
  const legal = getLegalReversiMoves(board, currentColor);

  if (legal.length === 0) {
    if (getLegalReversiMoves(board, opp).length === 0) {
      return evaluateTerminal(board, currentColor, anti);
    }
    return -negamax(board, opp, depth - 1, -beta, -alpha, anti, deadlineMs);
  }

  let best = -Infinity;
  let curAlpha = alpha;
  const ordered = orderMoves(legal, anti);

  for (const move of ordered) {
    const nextBoard = applyMoveToReversiBoard(
      board,
      move.row,
      move.col,
      currentColor,
      move.flipped,
    );
    const val = -negamax(
      nextBoard,
      opp,
      depth - 1,
      -beta,
      -curAlpha,
      anti,
      deadlineMs,
    );
    if (val > best) best = val;
    if (val > curAlpha) curAlpha = val;
    if (curAlpha >= beta || Date.now() >= deadlineMs) break;
  }

  return best;
}

function pickEasyMove(
  legal: readonly ReversiLegalMove[],
  anti: boolean,
  rng: RngFn,
): ReversiLegalMove {
  if (safeRngUnit(rng) < 0.55) {
    return pickRandomBotItem(legal, rng) ?? legal[0]!;
  }
  // Типова помилка новачка — брати найбільше фішок за один хід (або найменше в Антиреверсі)
  const sorted = [...legal].sort((a, b) =>
    anti ? a.flipped.length - b.flipped.length : b.flipped.length - a.flipped.length,
  );
  return sorted[0]!;
}

export function chooseReversiBotMove(
  state: ReversiState,
  difficulty: BotDifficulty = 'medium',
  rng: RngFn = Math.random,
): ReversiMove | null {
  if (state.result) return null;
  const color = state.turnColor;
  const legal = getLegalReversiMoves(state.board, color);
  if (legal.length === 0) return null;
  if (legal.length === 1) {
    return { type: 'place', row: legal[0]!.row, col: legal[0]!.col };
  }

  if (difficulty === 'easy') {
    const picked = pickEasyMove(legal, state.anti, rng);
    return { type: 'place', row: picked.row, col: picked.col };
  }

  const counts = countReversiDiscs(state.board);
  const emptyCount = REVERSI_BOARD_SIZE * REVERSI_BOARD_SIZE - (counts.black + counts.white);
  const opp = getOpponentReversiColor(color);
  const ordered = orderMoves(legal, state.anti);

  const depth =
    difficulty === 'medium'
      ? 2
      : emptyCount <= 9
        ? emptyCount
        : legal.length <= 6
          ? 5
          : 4;
  const deadlineMs = Date.now() + (difficulty === 'hard' ? 95 : 40);
  const noiseAmp = difficulty === 'medium' ? 18 : 0;

  let bestMove = ordered[0]!;
  let bestScore = -Infinity;
  let alpha = -Infinity;

  for (const move of ordered) {
    const nextBoard = applyMoveToReversiBoard(
      state.board,
      move.row,
      move.col,
      color,
      move.flipped,
    );
    const rawScore = -negamax(
      nextBoard,
      opp,
      depth - 1,
      -Infinity,
      -alpha,
      state.anti,
      deadlineMs,
    );
    const score = rawScore + botNoise(noiseAmp, rng);

    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
    if (rawScore > alpha && difficulty === 'hard') {
      alpha = rawScore;
    }
    if (Date.now() >= deadlineMs) break;
  }

  return { type: 'place', row: bestMove.row, col: bestMove.col };
}

export function chooseReversiBotTurn(
  context: BotDecisionContext<ReversiState>,
): BotTurnAction<ReversiMove> | null {
  const { state, botId, difficulty, rng } = context;
  if (state.result || state.players[state.turnColor].id !== botId) {
    return null;
  }
  const move = chooseReversiBotMove(state, difficulty, rng);
  if (!move) return null;
  return {
    move,
    delayMs: difficulty === 'hard' ? 680 : 540,
  };
}

export function evaluateReversiDrawOfferForBot(
  state: ReversiState,
  botId: string,
  difficulty: BotDifficulty,
): boolean {
  if (state.result) return false;
  const botColor: ReversiColor | null =
    state.players.black.id === botId
      ? 'black'
      : state.players.white.id === botId
        ? 'white'
        : null;
  if (!botColor) return false;

  const score = evaluateReversiBoard(state.board, botColor, state.anti);
  if (difficulty === 'easy') {
    return score <= 40;
  }
  if (difficulty === 'medium') {
    return score <= -30;
  }
  return score <= -90;
}

export function applyReversiTimeoutOrSkip(
  state: ReversiState,
  playerId: string,
): TimeoutOrSkipOutcome<ReversiState> {
  if (state.result || state.players[state.turnColor].id !== playerId) {
    return { nextState: state, noticeUk: 'Хід не виконано' };
  }
  const move = chooseReversiBotMove(state, 'medium', () => 0.5);
  if (!move) {
    return { nextState: state, noticeUk: 'Немає доступних ходів для автоходу' };
  }
  const player = state.players[state.turnColor];
  return {
    nextState: applyReversiMove(state, playerId, move),
    noticeUk: `Автохід за ${player.nickname} через завершення часу`,
  };
}

export function getReversiTimerTargetPlayerId(state: ReversiState): string | null {
  if (state.result) {
    return null;
  }
  return state.players[state.turnColor].id;
}
