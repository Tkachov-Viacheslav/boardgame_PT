import type { GameResult, MoveValidation } from '../../types';
import {
  MAX_QUIET_KING_MOVES,
  type CheckersBoard,
  type CheckersColor,
  type CheckersMove,
  type CheckersPiece,
  type CheckersPos,
  type CheckersState,
} from './types';
import {
  DIAGONAL_DIRECTIONS,
  countColorStats,
  getCell,
  getOpponentColor,
  hasPos,
  isDarkSquare,
  isInsideBoard,
  isPromotionRow,
  posEquals,
  removePositions,
} from './board';
import {
  getCapturesForPiece,
  getKingRayCaptures,
  getLegalResolvedMoves,
  simulateStepBoard,
} from './moves';

function crossesPendingCaptured(
  from: CheckersPos,
  to: CheckersPos,
  pendingCaptured: readonly CheckersPos[],
): boolean {
  const rowDiff = to.row - from.row;
  const colDiff = to.col - from.col;
  if (Math.abs(rowDiff) !== Math.abs(colDiff) || Math.abs(rowDiff) < 2) {
    return false;
  }
  const dr = Math.sign(rowDiff);
  const dc = Math.sign(colDiff);
  for (let step = 1; step < Math.abs(rowDiff); step += 1) {
    if (hasPos(pendingCaptured, { row: from.row + dr * step, col: from.col + dc * step })) {
      return true;
    }
  }
  return false;
}

function explainRejectedMove(
  state: CheckersState,
  piece: CheckersPiece,
  move: CheckersMove,
  hasCapture: boolean,
): MoveValidation {
  if (state.mustContinueFrom && !posEquals(move.from, state.mustContinueFrom)) {
    return { valid: false, reasonUk: 'Необхідно завершити серію взяття цією ж шашкою' };
  }
  if (crossesPendingCaptured(move.from, move.to, state.pendingCaptured)) {
    return { valid: false, reasonUk: 'Неможливо двічі перестрибнути вже побиту шашку за один хід' };
  }
  if (piece.isKing && hasCapture) {
    const rawRayMoves = DIAGONAL_DIRECTIONS.flatMap((dir) =>
      getKingRayCaptures(state.board, move.from, piece.color, state.pendingCaptured, dir, false),
    );
    if (rawRayMoves.some((m) => posEquals(m.to, move.to))) {
      return {
        valid: false,
        reasonUk: 'Дамка повинна приземлитися на поле з можливістю подальшого взяття',
      };
    }
  }
  if (hasCapture) {
    return { valid: false, reasonUk: 'Биття є обовʼязковим' };
  }
  return { valid: false, reasonUk: 'Недопустимий хід за правилами шашок' };
}

export function validateCheckersMove(
  state: CheckersState,
  playerId: string,
  move: CheckersMove,
): MoveValidation {
  if (state.result !== null) {
    return { valid: false, reasonUk: 'Партію вже завершено' };
  }
  if (state.players[state.turnColor].id !== playerId) {
    return { valid: false, reasonUk: 'Зараз хід іншого гравця' };
  }
  if (
    !isInsideBoard(move.from) ||
    !isInsideBoard(move.to) ||
    !isDarkSquare(move.from) ||
    !isDarkSquare(move.to)
  ) {
    return { valid: false, reasonUk: 'Хід можливий лише по темних клітинках дошки 8×8' };
  }
  const piece = getCell(state.board, move.from);
  if (!piece || piece.color !== state.turnColor) {
    return { valid: false, reasonUk: 'Оберіть власну шашку для ходу' };
  }
  if (getCell(state.board, move.to) !== null) {
    return { valid: false, reasonUk: 'Цільова клітинка зайнята' };
  }

  const { moves, hasCapture } = getLegalResolvedMoves(state);
  if (moves.some((m) => posEquals(m.from, move.from) && posEquals(m.to, move.to))) {
    return { valid: true };
  }
  return explainRejectedMove(state, piece, move, hasCapture);
}

function evaluatePostTurnResult(
  board: CheckersBoard,
  nextTurnColor: CheckersColor,
  quietKingMovesCount: number,
  players: CheckersState['players'],
  giveaway: boolean,
): GameResult | null {
  const prevColor = getOpponentColor(nextTurnColor);
  const { pieceCount } = countColorStats(board, nextTurnColor);
  if (pieceCount === 0) {
    if (giveaway) {
      return {
        status: 'win',
        winnerId: players[nextTurnColor].id,
        loserId: players[prevColor].id,
        reasonUk: 'Перемога у піддавках!',
      };
    }
    return {
      status: 'win',
      winnerId: players[prevColor].id,
      loserId: players[nextTurnColor].id,
      reasonUk: 'Перемога! Усі шашки суперника побито',
    };
  }
  const { moves } = getLegalResolvedMoves({
    board,
    turnColor: nextTurnColor,
    mustContinueFrom: null,
    pendingCaptured: [],
    result: null,
  });
  if (moves.length === 0) {
    if (giveaway) {
      return {
        status: 'win',
        winnerId: players[nextTurnColor].id,
        loserId: players[prevColor].id,
        reasonUk: 'Перемога у піддавках!',
      };
    }
    return {
      status: 'win',
      winnerId: players[prevColor].id,
      loserId: players[nextTurnColor].id,
      reasonUk: 'Перемога! Суперник не має доступних ходів',
    };
  }
  if (quietKingMovesCount >= MAX_QUIET_KING_MOVES) {
    return {
      status: 'draw',
      reasonUk: 'Нічия за правилом 15 ходів дамок без бою',
    };
  }
  return null;
}

function applyCaptureStep(
  state: CheckersState,
  move: CheckersMove,
  updatedPiece: CheckersPiece,
  nextBoard: CheckersBoard,
  capturedPos: CheckersPos,
): CheckersState {
  const nextPending = [...state.pendingCaptured, capturedPos];
  const nextTurnCaptured = [...state.turnCaptured, capturedPos];
  const furtherCaptures = getCapturesForPiece(nextBoard, move.to, updatedPiece, nextPending);

  if (furtherCaptures.length > 0) {
    return {
      ...state,
      board: nextBoard,
      mustContinueFrom: move.to,
      pendingCaptured: nextPending,
      turnCaptured: nextTurnCaptured,
      quietKingMovesCount: 0,
      lastMove: { from: move.from, to: move.to, captured: nextTurnCaptured },
    };
  }

  removePositions(nextBoard, nextPending);
  const nextTurnColor = getOpponentColor(state.turnColor);
  const result = evaluatePostTurnResult(
    nextBoard,
    nextTurnColor,
    0,
    state.players,
    state.giveaway,
  );
  return {
    ...state,
    board: nextBoard,
    turnColor: nextTurnColor,
    mustContinueFrom: null,
    pendingCaptured: [],
    turnCaptured: [],
    quietKingMovesCount: 0,
    lastMove: { from: move.from, to: move.to, captured: nextTurnCaptured },
    result,
  };
}

export function applyCheckersMove(
  state: CheckersState,
  playerId: string,
  move: CheckersMove,
): CheckersState {
  const validation = validateCheckersMove(state, playerId, move);
  if (!validation.valid) {
    throw new Error(validation.reasonUk);
  }
  const { moves } = getLegalResolvedMoves(state);
  const resolved = moves.find((m) => posEquals(m.from, move.from) && posEquals(m.to, move.to));
  const movingPiece = getCell(state.board, move.from);
  if (!resolved || !movingPiece) {
    throw new Error('Не вдалося виконати хід');
  }

  const promoted = movingPiece.isKing || isPromotionRow(movingPiece.color, move.to.row);
  const updatedPiece: CheckersPiece = { color: movingPiece.color, isKing: promoted };
  const nextBoard = simulateStepBoard(state.board, move.from, move.to, updatedPiece);

  if (resolved.isCapture && resolved.capturedPos) {
    return applyCaptureStep(state, move, updatedPiece, nextBoard, resolved.capturedPos);
  }

  const nextQuietKingMoves = movingPiece.isKing ? state.quietKingMovesCount + 1 : 0;
  const nextTurnColor = getOpponentColor(state.turnColor);
  const result = evaluatePostTurnResult(
    nextBoard,
    nextTurnColor,
    nextQuietKingMoves,
    state.players,
    state.giveaway,
  );
  return {
    ...state,
    board: nextBoard,
    turnColor: nextTurnColor,
    mustContinueFrom: null,
    pendingCaptured: [],
    turnCaptured: [],
    quietKingMovesCount: nextQuietKingMoves,
    lastMove: { from: move.from, to: move.to, captured: [] },
    result,
  };
}
