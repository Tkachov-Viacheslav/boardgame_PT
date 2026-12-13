import type { TimeoutOrSkipOutcome } from '../../types';
import { isKingInCheck, isSquareAttacked } from './attacks';
import { getOpponentColor } from './board';
import { applyMoveToBoard, getLegalMovesForState, hasAnyLegalMove } from './moves';
import { applyResolvedChessMove, computeEnPassantTarget, updateCastlingRights } from './rules';
import {
  CHESS_PIECE_VALUES,
  type ChessPos,
  type ChessState,
  type ResolvedChessMove,
} from './types';

const BOT_NOTICE_UK = 'Час вийшов або хід пропущено — зроблено автоматичний хід';

function centerControlBonus(pos: ChessPos, boardSize: number): number {
  const half = boardSize / 2;
  const dist = Math.max(Math.abs(pos.row - (half - 0.5)), Math.abs(pos.col - (half - 0.5)));
  if (dist <= 1) {
    return 18;
  }
  const extendedLimit = boardSize > 8 ? 3.5 : 2;
  return dist <= extendedLimit ? 10 : 0;
}

function developmentBonus(move: ResolvedChessMove, boardSize: number): number {
  if (move.isCastle) {
    return 14;
  }
  const homeRow = move.piece.color === 'white' ? boardSize - 1 : 0;
  if (
    move.from.row === homeRow &&
    move.piece.type !== 'king' &&
    move.piece.type !== 'queen'
  ) {
    return 12;
  }
  if (move.piece.type === 'pawn') {
    return 6;
  }
  return 0;
}

function scoreBotMove(state: ChessState, move: ResolvedChessMove): number {
  const variant = state.variant ?? 'classic';
  const boardSize = state.board.length;
  const promotion = move.requiresPromotion ? 'queen' : undefined;
  const nextBoard = applyMoveToBoard(state.board, move, promotion);
  const opponentColor = getOpponentColor(state.turnColor);
  const givesCheck = isKingInCheck(nextBoard, opponentColor, variant);

  if (givesCheck) {
    const nextRights = updateCastlingRights(state.castlingRights, move, variant);
    const nextEp = computeEnPassantTarget(move, variant);
    if (!hasAnyLegalMove(nextBoard, opponentColor, nextRights, nextEp, variant)) {
      return 100_000;
    }
  }

  let score = 0;

  if (move.captured) {
    score += 10_000 + CHESS_PIECE_VALUES[move.captured] * 1_000;
  }

  if (move.requiresPromotion) {
    score += 9_500;
  }

  if (givesCheck) {
    score += 1_500;
  }

  const movedPieceValue = move.requiresPromotion
    ? CHESS_PIECE_VALUES.queen
    : CHESS_PIECE_VALUES[move.piece.type];
  const landsOnAttacked = isSquareAttacked(nextBoard, move.to, opponentColor, variant);
  if (landsOnAttacked) {
    const netGain = (move.captured ? CHESS_PIECE_VALUES[move.captured] : 0) - movedPieceValue;
    if (netGain < 0) {
      score -= Math.abs(netGain) * 120 + (movedPieceValue >= 3 ? 250 : 40);
    }
  }

  score += centerControlBonus(move.to, boardSize) + developmentBonus(move, boardSize);
  return score;
}

export function chooseBestChessBotMove(state: ChessState): ResolvedChessMove | null {
  const legalMoves = getLegalMovesForState(state);
  if (legalMoves.length === 0) {
    return null;
  }

  let bestMove = legalMoves[0]!;
  let bestScore = scoreBotMove(state, bestMove);

  for (let i = 1; i < legalMoves.length; i += 1) {
    const candidate = legalMoves[i]!;
    const score = scoreBotMove(state, candidate);
    if (score > bestScore) {
      bestScore = score;
      bestMove = candidate;
    }
  }

  return bestMove;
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

  const bestMove = chooseBestChessBotMove(state);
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
