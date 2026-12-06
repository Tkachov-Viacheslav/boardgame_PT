import type { TimeoutOrSkipOutcome } from '../../types';
import { isKingInCheck, isSquareAttacked } from './attacks';
import { getOpponentColor } from './board';
import { getLegalMovesForState } from './moves';
import { applyResolvedChessMove } from './rules';
import {
  CHESS_PIECE_VALUES,
  type ChessPos,
  type ChessState,
  type ResolvedChessMove,
} from './types';

const BOT_NOTICE_UK = 'Час вийшов або хід пропущено — зроблено автоматичний хід';

function centerControlBonus(pos: ChessPos): number {
  const isCoreCenter = pos.row >= 3 && pos.row <= 4 && pos.col >= 3 && pos.col <= 4;
  if (isCoreCenter) {
    return 18;
  }
  const isExtendedCenter = pos.row >= 2 && pos.row <= 5 && pos.col >= 2 && pos.col <= 5;
  return isExtendedCenter ? 10 : 0;
}

function developmentBonus(move: ResolvedChessMove): number {
  if (move.isCastle) {
    return 14;
  }
  const homeRow = move.piece.color === 'white' ? 7 : 0;
  if (
    move.from.row === homeRow &&
    (move.piece.type === 'knight' || move.piece.type === 'bishop')
  ) {
    return 12;
  }
  if (move.piece.type === 'pawn') {
    return 6;
  }
  return 0;
}

function scoreBotMove(state: ChessState, move: ResolvedChessMove): number {
  const promotion = move.requiresPromotion ? 'queen' : undefined;
  const nextState = applyResolvedChessMove(state, move, promotion);
  const opponentColor = getOpponentColor(state.turnColor);

  if (nextState.result?.status === 'win' && nextState.result.winnerId === state.players[state.turnColor].id) {
    return 100_000;
  }

  let score = 0;

  if (move.captured) {
    score += 10_000 + CHESS_PIECE_VALUES[move.captured] * 1_000;
  }

  if (move.requiresPromotion) {
    score += 9_500;
  }

  if (isKingInCheck(nextState.board, opponentColor)) {
    score += 1_500;
  }

  const movedPieceValue = move.requiresPromotion
    ? CHESS_PIECE_VALUES.queen
    : CHESS_PIECE_VALUES[move.piece.type];
  const landsOnAttacked = isSquareAttacked(nextState.board, move.to, opponentColor);
  if (landsOnAttacked) {
    const netGain = (move.captured ? CHESS_PIECE_VALUES[move.captured] : 0) - movedPieceValue;
    if (netGain < 0) {
      score -= Math.abs(netGain) * 120 + (movedPieceValue >= 3 ? 250 : 40);
    }
  }

  score += centerControlBonus(move.to) + developmentBonus(move);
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
