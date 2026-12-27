import {
  botNoise,
  type BotDecisionContext,
  type BotDifficulty,
  type BotTurnAction,
} from '../../bot-types';
import type { RngFn, TimeoutOrSkipOutcome } from '../../types';
import { isKingInCheck } from './attacks';
import { getOpponentColor } from './board';
import { evaluateChessBoard, orderChessMoveScore, sortChessMoves } from './bot-eval';
import { pickOpeningBookMove, toChessMove } from './bot-opening';
import {
  ChessTranspositionTable,
  TT_EXACT,
  TT_LOWER,
  TT_UPPER,
  computeZobristHash,
  encodeMoveCode,
  type ZobristHash,
} from './bot-tt';
import {
  getLegalMovesForColor,
  getLegalMovesForState,
  getLegalTacticalMovesForColor,
} from './moves';
import {
  applyResolvedChessMove,
  buildPositionKey,
  computeEnPassantTarget,
  updateCastlingRights,
} from './rules';
import {
  REPETITION_DRAW_COUNT,
  type CastlingRights,
  type ChessBoard,
  type ChessCell,
  type ChessColor,
  type ChessMove,
  type ChessPiece,
  type ChessPos,
  type ChessState,
  type ChessVariant,
  type ResolvedChessMove,
} from './types';

const BOT_NOTICE_UK = 'Час вийшов або хід пропущено — зроблено автоматичний хід';
const MATE_SCORE = 100_000;
const MAX_KILLER_PLY = 16;
const WHITE_QUEEN: ChessPiece = { color: 'white', type: 'queen' };
const BLACK_QUEEN: ChessPiece = { color: 'black', type: 'queen' };

interface SearchBudget {
  readonly deadlineMs: number;
  readonly tt: ChessTranspositionTable;
  readonly killers1: Int32Array;
  readonly killers2: Int32Array;
  readonly basePositionCounts: Readonly<Record<string, number>>;
  readonly pathHi: Int32Array;
  readonly pathLo: Int32Array;
  allowAbort: boolean;
  nodes: number;
  aborted: boolean;
}

interface SearchNode {
  readonly board: ChessBoard;
  readonly variant: ChessVariant;
  turnColor: ChessColor;
  castlingRights: CastlingRights;
  enPassantTarget: ChessPos | null;
}

interface SearchUndo {
  readonly prevTurn: ChessColor;
  readonly prevRights: CastlingRights;
  readonly prevEp: ChessPos | null;
  readonly prevFrom: ChessCell;
  readonly prevTo: ChessCell;
  readonly prevCap: ChessCell;
  readonly hasSeparateCap: boolean;
  readonly prevEpCell: ChessCell;
  readonly castleCols: readonly [number, number] | null;
  readonly prevRook: ChessCell;
}

function checkBudget(budget: SearchBudget, isOwl = false): boolean {
  budget.nodes += 1;
  if (!budget.allowAbort) {
    return false;
  }
  const mask = isOwl ? 7 : 31;
  if ((budget.nodes & mask) === 0 && Date.now() >= budget.deadlineMs) {
    budget.aborted = true;
  }
  return budget.aborted;
}

function makeSearchMove(
  node: SearchNode,
  move: ResolvedChessMove,
  updateTurnMeta: boolean,
): SearchUndo {
  const board = node.board;
  const row = move.from.row;
  const prevFrom = board[row]![move.from.col] ?? null;
  const prevTo = board[move.to.row]![move.to.col] ?? null;
  const hasSeparateCap = Boolean(
    move.capturedPos &&
      (move.capturedPos.row !== move.to.row || move.capturedPos.col !== move.to.col),
  );
  const prevCap = hasSeparateCap
    ? (board[move.capturedPos!.row]![move.capturedPos!.col] ?? null)
    : null;
  const prevEpCell = move.isEnPassant ? (board[row]![move.to.col] ?? null) : null;
  const castleCols = move.isCastle
    ? ((move.castleSide === 'king' ? [7, 5] : [0, 3]) as readonly [number, number])
    : null;
  const prevRook = castleCols ? (board[row]![castleCols[0]] ?? null) : null;

  const undo: SearchUndo = {
    prevTurn: node.turnColor,
    prevRights: node.castlingRights,
    prevEp: node.enPassantTarget,
    prevFrom,
    prevTo,
    prevCap,
    hasSeparateCap,
    prevEpCell,
    castleCols,
    prevRook,
  };

  board[row]![move.from.col] = null;
  if (hasSeparateCap) {
    board[move.capturedPos!.row]![move.capturedPos!.col] = null;
  }
  if (move.isEnPassant) {
    board[row]![move.to.col] = null;
  }
  board[move.to.row]![move.to.col] = move.requiresPromotion
    ? (move.piece.color === 'white' ? WHITE_QUEEN : BLACK_QUEEN)
    : prevFrom;
  if (castleCols) {
    board[row]![castleCols[1]] = prevRook;
    board[row]![castleCols[0]] = null;
  }

  node.turnColor = getOpponentColor(node.turnColor);
  if (updateTurnMeta) {
    node.castlingRights = updateCastlingRights(node.castlingRights, move, node.variant);
    node.enPassantTarget = computeEnPassantTarget(move, node.variant);
  } else {
    node.enPassantTarget = null;
  }
  return undo;
}

function unmakeSearchMove(
  node: SearchNode,
  move: ResolvedChessMove,
  undo: SearchUndo,
): void {
  const board = node.board;
  const row = move.from.row;
  if (undo.castleCols) {
    board[row]![undo.castleCols[0]] = undo.prevRook;
    board[row]![undo.castleCols[1]] = null;
  }
  board[move.to.row]![move.to.col] = undo.prevTo;
  if (move.isEnPassant) {
    board[row]![move.to.col] = undo.prevEpCell;
  }
  if (undo.hasSeparateCap) {
    board[move.capturedPos!.row]![move.capturedPos!.col] = undo.prevCap;
  }
  board[row]![move.from.col] = undo.prevFrom;
  node.turnColor = undo.prevTurn;
  node.castlingRights = undo.prevRights;
  node.enPassantTarget = undo.prevEp;
}

function getRepetitionCount(node: SearchNode, budget: SearchBudget): number {
  const key = buildPositionKey(
    node.board,
    node.turnColor,
    node.castlingRights,
    node.enPassantTarget,
    node.variant,
  );
  return budget.basePositionCounts[key] ?? 0;
}

function isRepetitionDraw(
  node: SearchNode,
  ply: number,
  hash: ZobristHash,
  budget: SearchBudget,
): boolean {
  if (ply <= 0 || node.variant !== 'classic') {
    return false;
  }
  const pathLimit = Math.min(ply, MAX_KILLER_PLY);
  for (let i = 1; i < pathLimit; i += 1) {
    if (budget.pathHi[i] === hash.hi && budget.pathLo[i] === hash.lo) {
      return true;
    }
  }
  return ply <= 2 && getRepetitionCount(node, budget) + 1 >= REPETITION_DRAW_COUNT;
}

function recordKillerMove(
  budget: SearchBudget,
  ply: number,
  move: ResolvedChessMove,
): void {
  if (move.isCapture || ply >= MAX_KILLER_PLY) {
    return;
  }
  const code = encodeMoveCode(move.from, move.to);
  if (budget.killers1[ply] !== code) {
    budget.killers2[ply] = budget.killers1[ply]!;
    budget.killers1[ply] = code;
  }
}

function selectTopTacticalMoves(
  moves: ResolvedChessMove[],
  boardSize: number,
  limit: number,
): number {
  const count = Math.min(moves.length, limit);
  const scores = new Int32Array(moves.length);
  for (let i = 0; i < moves.length; i += 1) {
    scores[i] = orderChessMoveScore(moves[i]!, boardSize);
  }
  for (let i = 0; i < count; i += 1) {
    let bestIdx = i;
    let bestScore = scores[i]!;
    for (let j = i + 1; j < moves.length; j += 1) {
      if (scores[j]! > bestScore) {
        bestScore = scores[j]!;
        bestIdx = j;
      }
    }
    if (bestIdx !== i) {
      const tmpMove = moves[i]!;
      moves[i] = moves[bestIdx]!;
      moves[bestIdx] = tmpMove;
      scores[bestIdx] = scores[i]!;
    }
  }
  return count;
}

function quiescence(
  node: SearchNode,
  alpha: number,
  beta: number,
  qDepth: number,
  budget: SearchBudget,
): number {
  if (checkBudget(budget, node.variant === 'owl')) {
    return evaluateChessBoard(node.board, node.turnColor, node.variant);
  }

  const standPat = evaluateChessBoard(node.board, node.turnColor, node.variant);
  if (standPat >= beta) {
    return beta;
  }
  let bestAlpha = Math.max(alpha, standPat);
  if (qDepth <= 0) {
    return bestAlpha;
  }

  const tactical = getLegalTacticalMovesForColor(
    node.board,
    node.turnColor,
    node.enPassantTarget,
    node.variant,
  );
  if (tactical.length === 0) {
    return bestAlpha;
  }

  const limit = node.variant === 'owl' ? 5 : 6;
  const tacticalCount = selectTopTacticalMoves(tactical, node.board.length, limit);

  for (let i = 0; i < tacticalCount; i += 1) {
    const move = tactical[i]!;
    const undo = makeSearchMove(node, move, false);
    let score: number;
    try {
      score = -quiescence(node, -beta, -bestAlpha, qDepth - 1, budget);
    } finally {
      unmakeSearchMove(node, move, undo);
    }
    if (budget.aborted) {
      return bestAlpha;
    }
    if (score >= beta) {
      return beta;
    }
    if (score > bestAlpha) {
      bestAlpha = score;
    }
  }

  return bestAlpha;
}

function negamax(
  node: SearchNode,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  maxQDepth: number,
  budget: SearchBudget,
): number {
  if (checkBudget(budget, node.variant === 'owl')) {
    return evaluateChessBoard(node.board, node.turnColor, node.variant);
  }

  const hash = computeZobristHash(
    node.board,
    node.turnColor,
    node.castlingRights,
    node.enPassantTarget,
  );

  if (isRepetitionDraw(node, ply, hash, budget)) {
    return 0;
  }

  const ttEntry = budget.tt.get(hash);
  const origAlpha = alpha;
  let bestAlpha = alpha;
  let bestBeta = beta;
  let ttMoveCode = 0;

  if (ttEntry) {
    ttMoveCode = ttEntry.moveCode;
    if (ttEntry.depth >= depth) {
      if (ttEntry.flag === TT_EXACT) return ttEntry.score;
      if (ttEntry.flag === TT_LOWER) bestAlpha = Math.max(bestAlpha, ttEntry.score);
      else if (ttEntry.flag === TT_UPPER) bestBeta = Math.min(bestBeta, ttEntry.score);
      if (bestAlpha >= bestBeta) return ttEntry.score;
    }
  }

  const legalMoves = getLegalMovesForColor(
    node.board,
    node.turnColor,
    node.castlingRights,
    node.enPassantTarget,
    node.variant,
  );

  if (legalMoves.length === 0) {
    return isKingInCheck(node.board, node.turnColor, node.variant)
      ? -(MATE_SCORE - ply)
      : 0;
  }

  if (depth <= 0) {
    return maxQDepth > 0
      ? quiescence(node, bestAlpha, bestBeta, maxQDepth, budget)
      : evaluateChessBoard(node.board, node.turnColor, node.variant);
  }

  if (ply > 0 && ply < MAX_KILLER_PLY && node.variant === 'classic') {
    budget.pathHi[ply] = hash.hi;
    budget.pathLo[ply] = hash.lo;
  }

  const k1 = ply < MAX_KILLER_PLY ? budget.killers1[ply]! : 0;
  const k2 = ply < MAX_KILLER_PLY ? budget.killers2[ply]! : 0;
  const ordered = sortChessMoves(legalMoves, node.board.length, ttMoveCode, k1, k2);
  const moveCap =
    node.variant === 'owl'
      ? ply === 0
        ? 26
        : 12
      : ply >= 2
        ? Math.min(ordered.length, 20)
        : ordered.length;

  let bestScore = -MATE_SCORE * 2;
  let bestMoveCode = 0;

  for (let i = 0; i < Math.min(ordered.length, moveCap); i += 1) {
    const move = ordered[i]!;
    const undo = makeSearchMove(node, move, true);
    let score: number;
    try {
      score = -negamax(
        node,
        depth - 1,
        ply + 1,
        -bestBeta,
        -bestAlpha,
        maxQDepth,
        budget,
      );
    } finally {
      unmakeSearchMove(node, move, undo);
    }
    if (budget.aborted) {
      return bestAlpha;
    }
    if (score > bestScore) {
      bestScore = score;
      bestMoveCode = encodeMoveCode(move.from, move.to);
    }
    if (score > bestAlpha) {
      bestAlpha = score;
    }
    if (bestAlpha >= bestBeta) {
      recordKillerMove(budget, ply, move);
      break;
    }
  }

  const flag =
    bestScore <= origAlpha ? TT_UPPER : bestScore >= bestBeta ? TT_LOWER : TT_EXACT;
  budget.tt.set(hash, depth, bestScore, flag, bestMoveCode);

  return bestScore;
}

function getSearchParams(
  difficulty: BotDifficulty,
  variant: ChessVariant,
): { maxDepth: number; qDepth: number; timeMs: number; noiseCp: number } {
  if (variant === 'owl') {
    if (difficulty === 'easy') return { maxDepth: 1, qDepth: 0, timeMs: 25, noiseCp: 220 };
    if (difficulty === 'medium') return { maxDepth: 1, qDepth: 1, timeMs: 45, noiseCp: 55 };
    return { maxDepth: 2, qDepth: 1, timeMs: 95, noiseCp: 0 };
  }
  if (difficulty === 'easy') return { maxDepth: 1, qDepth: 0, timeMs: 30, noiseCp: 240 };
  if (difficulty === 'medium') return { maxDepth: 2, qDepth: 1, timeMs: 65, noiseCp: 55 };
  return { maxDepth: 4, qDepth: 2, timeMs: 165, noiseCp: 0 };
}

export function chooseBestChessBotMove(
  state: ChessState,
  difficulty: BotDifficulty = 'medium',
  rng: RngFn = Math.random,
): ResolvedChessMove | null {
  const legalMoves = getLegalMovesForState(state);
  if (legalMoves.length === 0) {
    return null;
  }
  if (legalMoves.length === 1) {
    return legalMoves[0]!;
  }

  const variant = state.variant ?? 'classic';
  if (difficulty !== 'easy' && variant === 'classic') {
    const bookMove = pickOpeningBookMove(state, legalMoves, rng);
    if (bookMove) {
      return bookMove;
    }
  }

  const params = getSearchParams(difficulty, variant);
  const ordered = sortChessMoves(legalMoves, state.board.length);
  const rootNode: SearchNode = {
    board: state.board.map((row) => row.slice()),
    variant,
    turnColor: state.turnColor,
    castlingRights: state.castlingRights,
    enPassantTarget: state.enPassantTarget,
  };

  const budget: SearchBudget = {
    deadlineMs: Date.now() + params.timeMs,
    tt: new ChessTranspositionTable(),
    killers1: new Int32Array(MAX_KILLER_PLY),
    killers2: new Int32Array(MAX_KILLER_PLY),
    basePositionCounts: state.positionCounts ?? {},
    pathHi: new Int32Array(MAX_KILLER_PLY),
    pathLo: new Int32Array(MAX_KILLER_PLY),
    allowAbort: false,
    nodes: 0,
    aborted: false,
  };

  let bestMove = ordered[0]!;

  for (let depth = 1; depth <= params.maxDepth; depth += 1) {
    // Гарантуємо повне завершення depth = 1 (ніколи не повертаємо неперевірений хід)
    budget.allowAbort = depth > 1;
    const iterQDepth = depth === 1 ? Math.min(1, params.qDepth) : params.qDepth;
    const scored: Array<{ move: ResolvedChessMove; score: number }> = [];
    let alpha = -MATE_SCORE * 2;
    const beta = MATE_SCORE * 2;
    const rootCap = variant === 'owl' && depth > 1 ? Math.min(ordered.length, 24) : ordered.length;
    const usePruning = params.noiseCp === 0;

    for (let i = 0; i < rootCap; i += 1) {
      const move = ordered[i]!;
      const undo = makeSearchMove(rootNode, move, true);
      let rawScore: number;
      try {
        rawScore = -negamax(
          rootNode,
          depth - 1,
          1,
          -beta,
          usePruning ? -alpha : beta,
          iterQDepth,
          budget,
        );
      } finally {
        unmakeSearchMove(rootNode, move, undo);
      }
      if (budget.aborted) {
        break;
      }
      scored.push({ move, score: rawScore });
      if (usePruning && rawScore > alpha) {
        alpha = rawScore;
      }
    }

    if (budget.aborted) {
      break;
    }

    if (scored.length > 0) {
      scored.sort((a, b) => b.score - a.score);
      for (let i = 0; i < scored.length; i += 1) {
        ordered[i] = scored[i]!.move;
      }
      if (params.noiseCp > 0 && scored[0]!.score < MATE_SCORE - 50) {
        let noisyBest = scored[0]!.move;
        let noisyBestVal = scored[0]!.score + botNoise(params.noiseCp, rng);
        const topWindow = Math.min(scored.length, difficulty === 'easy' ? 7 : 3);
        for (let i = 1; i < topWindow; i += 1) {
          const item = scored[i]!;
          const val = item.score + botNoise(params.noiseCp, rng);
          if (val > noisyBestVal) {
            noisyBestVal = val;
            noisyBest = item.move;
          }
        }
        bestMove = noisyBest;
      } else {
        bestMove = scored[0]!.move;
      }
      if (scored[0]!.score >= MATE_SCORE - 50) {
        break;
      }
    }
  }

  return bestMove;
}

export function chooseChessBotTurn(
  context: BotDecisionContext<ChessState>,
): BotTurnAction<ChessMove> | null {
  const { state, botId, difficulty, rng } = context;
  if (state.result !== null || state.players[state.turnColor].id !== botId) {
    return null;
  }
  const best = chooseBestChessBotMove(state, difficulty, rng);
  if (!best) {
    return null;
  }
  return {
    move: toChessMove(best),
    delayMs: difficulty === 'easy' ? 650 : difficulty === 'medium' ? 800 : 900,
  };
}

export function evaluateChessDrawOffer(
  state: ChessState,
  botId: string,
  difficulty: BotDifficulty,
): boolean {
  const botColor: ChessColor | null =
    state.players.white.id === botId
      ? 'white'
      : state.players.black.id === botId
        ? 'black'
        : null;
  if (!botColor) return false;
  const evalCp = evaluateChessBoard(state.board, botColor, state.variant ?? 'classic');
  if (difficulty === 'easy') return evalCp <= 250;
  if (difficulty === 'medium') return evalCp <= 80;
  return evalCp <= -40;
}

export function applyChessTimeoutOrSkip(
  state: ChessState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<ChessState> {
  if (state.result !== null) {
    return { nextState: state, noticeUk: BOT_NOTICE_UK };
  }
  const activePlayer = state.players[state.turnColor];
  if (activePlayer.id !== targetPlayerId) {
    return { nextState: state, noticeUk: BOT_NOTICE_UK };
  }

  const timeoutDiff: BotDifficulty = state.variant === 'owl' ? 'easy' : 'medium';
  const bestMove = chooseBestChessBotMove(state, timeoutDiff, () => 0.5);
  if (!bestMove) {
    return { nextState: state, noticeUk: BOT_NOTICE_UK };
  }

  const promotion = bestMove.requiresPromotion ? 'queen' : undefined;
  const nextState = applyResolvedChessMove(state, bestMove, promotion);
  return {
    nextState,
    noticeUk: BOT_NOTICE_UK,
  };
}
