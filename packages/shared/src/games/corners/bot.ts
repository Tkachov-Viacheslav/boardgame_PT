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
  applyCornersMove,
  applyMoveToCornersBoard,
  countPiecesInTarget,
  getLegalCornersMoves,
  getOpponentCornersColor,
  isOwnHomeCell,
  isTargetHomeCell,
} from './rules';
import {
  CORNERS_BOARD_SIZE,
  CORNERS_PIECES_PER_PLAYER,
  type CornersCell,
  type CornersColor,
  type CornersLegalMove,
  type CornersMove,
  type CornersState,
} from './types';

function targetAnchor(color: CornersColor): { row: number; col: number } {
  return color === 'white'
    ? { row: 0, col: CORNERS_BOARD_SIZE - 1 }
    : { row: CORNERS_BOARD_SIZE - 1, col: 0 };
}

function distanceToTarget(
  row: number,
  col: number,
  color: CornersColor,
  diagonal: boolean,
): number {
  const anchor = targetAnchor(color);
  const dr = Math.abs(row - anchor.row);
  const dc = Math.abs(col - anchor.col);
  return diagonal ? Math.max(dr, dc) + 0.15 * (dr + dc) : dr + dc;
}

export function evaluateCornersSide(
  board: readonly (readonly CornersCell[])[],
  color: CornersColor,
  diagonal: boolean,
): number {
  let score = 0;
  let inTarget = 0;
  let inOwnHome = 0;

  for (let r = 0; r < CORNERS_BOARD_SIZE; r += 1) {
    for (let c = 0; c < CORNERS_BOARD_SIZE; c += 1) {
      if (board[r]?.[c] !== color) continue;
      const dist = distanceToTarget(r, c, color, diagonal);
      score -= dist * 12;
      if (isTargetHomeCell(color, r, c)) {
        inTarget += 1;
        score += 35;
      } else if (isOwnHomeCell(color, r, c)) {
        inOwnHome += 1;
        score -= 10;
      }
    }
  }

  if (inTarget === CORNERS_PIECES_PER_PLAYER) {
    score += 10_000;
  }
  score -= inOwnHome * 3;
  return score;
}

function evaluateCornersBoard(
  board: readonly (readonly CornersCell[])[],
  color: CornersColor,
  diagonal: boolean,
): number {
  const opp = getOpponentCornersColor(color);
  return (
    evaluateCornersSide(board, color, diagonal) -
    evaluateCornersSide(board, opp, diagonal) * 0.45
  );
}

function moveProgressGain(
  move: CornersLegalMove,
  color: CornersColor,
  diagonal: boolean,
): number {
  const before = distanceToTarget(move.from.row, move.from.col, color, diagonal);
  const after = distanceToTarget(move.to.row, move.to.col, color, diagonal);
  return before - after;
}

export function chooseCornersBotMove(
  state: CornersState,
  difficulty: BotDifficulty,
  rng: RngFn,
): CornersMove | null {
  const moves = getLegalCornersMoves(state.board, state.turnColor, state.diagonal);
  if (moves.length === 0) return null;

  if (difficulty === 'easy') {
    const forward = moves.filter((m) => moveProgressGain(m, state.turnColor, state.diagonal) > 0);
    const pool = forward.length > 0 && safeRngUnit(rng) < 0.72 ? forward : moves;
    const chosen = pickRandomBotItem(pool, rng) ?? moves[0]!;
    return { type: 'move', from: { ...chosen.from }, to: { ...chosen.to } };
  }

  const color = state.turnColor;
  const opp = getOpponentCornersColor(color);
  const scored = moves.map((move) => {
    const nextBoard = applyMoveToCornersBoard(state.board, move.from, move.to);
    const base = evaluateCornersBoard(nextBoard, color, state.diagonal);
    return { move, nextBoard, base };
  });

  scored.sort((a, b) => b.base - a.base);

  if (difficulty === 'medium') {
    let best = scored[0]!;
    let bestVal = -Infinity;
    const top = scored.slice(0, 12);
    for (const item of top) {
      const val = item.base + botNoise(8, rng);
      if (val > bestVal) {
        bestVal = val;
        best = item;
      }
    }
    return { type: 'move', from: { ...best.move.from }, to: { ...best.move.to } };
  }

  // Hard: 2-ply lookahead по топ-10 кандидатах
  const candidates = scored.slice(0, 10);
  let bestMove = candidates[0]!.move;
  let bestScore = -Infinity;

  for (const cand of candidates) {
    if (countPiecesInTarget(cand.nextBoard, color) === CORNERS_PIECES_PER_PLAYER) {
      return { type: 'move', from: { ...cand.move.from }, to: { ...cand.move.to } };
    }
    const oppMoves = getLegalCornersMoves(cand.nextBoard, opp, state.diagonal);
    let worstAfterOpp = cand.base;
    if (oppMoves.length > 0) {
      worstAfterOpp = Infinity;
      for (const om of oppMoves) {
        const afterOpp = applyMoveToCornersBoard(cand.nextBoard, om.from, om.to);
        const val = evaluateCornersBoard(afterOpp, color, state.diagonal);
        if (val < worstAfterOpp) {
          worstAfterOpp = val;
        }
      }
    }
    const total = worstAfterOpp + botNoise(0.5, rng);
    if (total > bestScore) {
      bestScore = total;
      bestMove = cand.move;
    }
  }

  return { type: 'move', from: { ...bestMove.from }, to: { ...bestMove.to } };
}

export function getCornersTimerTargetPlayerId(state: CornersState): string | null {
  if (state.result) return null;
  return state.players[state.turnColor].id;
}

export function chooseCornersBotTurn(
  context: BotDecisionContext<CornersState>,
): BotTurnAction<CornersMove> | null {
  const { state, botId, difficulty, rng } = context;
  if (state.result) return null;
  if (state.players[state.turnColor].id !== botId) return null;

  const move = chooseCornersBotMove(state, difficulty, rng);
  if (!move) return null;

  const delayMs =
    difficulty === 'easy'
      ? 550 + Math.floor(safeRngUnit(rng) * 300)
      : difficulty === 'medium'
        ? 450 + Math.floor(safeRngUnit(rng) * 250)
        : 380 + Math.floor(safeRngUnit(rng) * 220);

  return { move, delayMs };
}

export function evaluateCornersDrawOfferForBot(
  state: CornersState,
  botId: string,
): boolean {
  const botColor: CornersColor | null =
    state.players.white.id === botId
      ? 'white'
      : state.players.black.id === botId
        ? 'black'
        : null;
  if (!botColor || state.moveCount < 40) return false;
  const opp = getOpponentCornersColor(botColor);
  const myScore = evaluateCornersSide(state.board, botColor, state.diagonal);
  const oppScore = evaluateCornersSide(state.board, opp, state.diagonal);
  return myScore <= oppScore - 15;
}

export function applyCornersTimeoutOrSkip(
  state: CornersState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<CornersState> {
  if (state.result) {
    return { nextState: state, noticeUk: 'Партію вже завершено' };
  }
  const activePlayer = state.players[state.turnColor];
  if (activePlayer.id !== targetPlayerId) {
    return { nextState: state, noticeUk: 'Таймер не стосується активного гравця' };
  }
  const move = chooseCornersBotMove(state, 'easy', Math.random);
  if (!move) {
    return { nextState: state, noticeUk: 'Немає доступних ходів' };
  }
  const nextState = applyCornersMove(state, activePlayer.id, move);
  return {
    nextState,
    noticeUk: `Час вийшов — за ${activePlayer.nickname} виконано автоматичний хід`,
  };
}
