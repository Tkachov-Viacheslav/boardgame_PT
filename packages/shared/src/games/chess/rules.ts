import type { GameResult, MoveValidation } from '../../types';
import { isKingInCheck } from './attacks';
import {
  getAllowedPromotionPieces,
  getChessBoardSize,
  getOpponentColor,
  getPieceAt,
  isInBounds,
  samePos,
} from './board';
import { applyMoveToBoard, getLegalMovesForState, hasAnyLegalMove } from './moves';
import {
  MAX_HALF_MOVE_CLOCK,
  REPETITION_DRAW_COUNT,
  type CastlingRights,
  type ChessBoard,
  type ChessColor,
  type ChessLastMove,
  type ChessMove,
  type ChessPieceType,
  type ChessPos,
  type ChessPromotionPiece,
  type ChessState,
  type ChessVariant,
  type ResolvedChessMove,
} from './types';

const PIECE_KEY_CHARS: Readonly<Record<ChessPieceType, string>> = {
  pawn: 'p',
  knight: 'n',
  bishop: 'b',
  rook: 'r',
  queen: 'q',
  king: 'k',
  sotnykRook: 'c',
  sotnykBishop: 'a',
  jumper: 'j',
};

export function updateCastlingRights(
  rights: CastlingRights,
  move: ResolvedChessMove,
  variant: ChessVariant = 'classic',
): CastlingRights {
  if (variant === 'owl') {
    return {
      whiteKingSide: false,
      whiteQueenSide: false,
      blackKingSide: false,
      blackQueenSide: false,
    };
  }
  let { whiteKingSide, whiteQueenSide, blackKingSide, blackQueenSide } = rights;
  if (move.piece.type === 'king') {
    if (move.piece.color === 'white') {
      whiteKingSide = false;
      whiteQueenSide = false;
    } else {
      blackKingSide = false;
      blackQueenSide = false;
    }
  }
  for (const pos of [move.from, move.to]) {
    if (pos.row === 7 && pos.col === 7) whiteKingSide = false;
    if (pos.row === 7 && pos.col === 0) whiteQueenSide = false;
    if (pos.row === 0 && pos.col === 7) blackKingSide = false;
    if (pos.row === 0 && pos.col === 0) blackQueenSide = false;
  }
  return { whiteKingSide, whiteQueenSide, blackKingSide, blackQueenSide };
}

export function computeEnPassantTarget(
  move: ResolvedChessMove,
  variant: ChessVariant = 'classic',
): ChessPos | null {
  if (variant !== 'classic' || move.piece.type !== 'pawn' || Math.abs(move.to.row - move.from.row) !== 2) {
    return null;
  }
  return { row: (move.from.row + move.to.row) / 2, col: move.from.col };
}

function hasEffectiveEnPassant(
  board: ChessBoard,
  turnColor: ChessColor,
  ep: ChessPos | null,
  variant: ChessVariant = 'classic',
): boolean {
  if (!ep || variant !== 'classic') return false;
  const size = board.length;
  const pawnRow = turnColor === 'white' ? ep.row + 1 : ep.row - 1;
  for (const dCol of [-1, 1]) {
    const pawnCol = ep.col + dCol;
    if (!isInBounds(pawnRow, pawnCol, size)) continue;
    const piece = board[pawnRow]?.[pawnCol];
    if (!piece || piece.color !== turnColor || piece.type !== 'pawn') continue;
    const epMove: ResolvedChessMove = {
      from: { row: pawnRow, col: pawnCol },
      to: ep,
      piece,
      captured: 'pawn',
      isCapture: true,
      isCastle: false,
      isEnPassant: true,
      requiresPromotion: false,
    };
    if (!isKingInCheck(applyMoveToBoard(board, epMove), turnColor, variant)) return true;
  }
  return false;
}

export function buildPositionKey(
  board: ChessBoard,
  turnColor: ChessColor,
  rights: CastlingRights,
  ep: ChessPos | null,
  variant: ChessVariant = 'classic',
): string {
  const rows = board.map((row) =>
    row
      .map((cell) => {
        if (!cell) return '.';
        const ch = PIECE_KEY_CHARS[cell.type];
        return cell.color === 'white' ? ch.toUpperCase() : ch;
      })
      .join(''),
  );
  const rightsKey =
    `${rights.whiteKingSide ? 'K' : ''}${rights.whiteQueenSide ? 'Q' : ''}` +
    `${rights.blackKingSide ? 'k' : ''}${rights.blackQueenSide ? 'q' : ''}` || '-';
  const epKey = ep && hasEffectiveEnPassant(board, turnColor, ep, variant) ? `${ep.row},${ep.col}` : '-';
  return `${rows.join('/')}|${turnColor === 'white' ? 'w' : 'b'}|${rightsKey}|${epKey}`;
}

export function isInsufficientMaterial(board: ChessBoard): boolean {
  const size = board.length;
  const minors: { color: ChessColor; type: ChessPieceType; squareColor: number }[] = [];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const piece = board[row]?.[col];
      if (!piece || piece.type === 'king') continue;
      if (piece.type !== 'bishop' && piece.type !== 'knight') return false;
      minors.push({ color: piece.color, type: piece.type, squareColor: (row + col) % 2 });
      if (minors.length > 2) return false;
    }
  }
  if (minors.length <= 1) return true;
  const [a, b] = minors;
  return Boolean(a && b && a.type === 'bishop' && b.type === 'bishop' && a.color !== b.color && a.squareColor === b.squareColor);
}

export function evaluateGameResult(
  nextState: ChessState,
  nextLegalMovesOrHasMove: readonly ResolvedChessMove[] | boolean,
  positionKey: string,
): GameResult | null {
  const hasLegalMoves =
    typeof nextLegalMovesOrHasMove === 'boolean'
      ? nextLegalMovesOrHasMove
      : nextLegalMovesOrHasMove.length > 0;
  if (!hasLegalMoves) {
    if (isKingInCheck(nextState.board, nextState.turnColor, nextState.variant ?? 'classic')) {
      const winnerColor = getOpponentColor(nextState.turnColor);
      return {
        status: 'win',
        winnerId: nextState.players[winnerColor].id,
        loserId: nextState.players[nextState.turnColor].id,
        reasonUk: 'Шах і мат!',
      };
    }
    return { status: 'draw', reasonUk: 'Пат — нічия' };
  }
  if (isInsufficientMaterial(nextState.board)) {
    return { status: 'draw', reasonUk: 'Нічия: недостатньо фігур для мату' };
  }
  if (nextState.halfMoveClock >= MAX_HALF_MOVE_CLOCK) {
    return { status: 'draw', reasonUk: 'Нічия за правилом 50 ходів' };
  }
  if ((nextState.positionCounts[positionKey] ?? 0) >= REPETITION_DRAW_COUNT) {
    return { status: 'draw', reasonUk: 'Нічия: триразове повторення позиції' };
  }
  return null;
}

function resolveValidatedChessMove(
  state: ChessState,
  playerId: string,
  move: ChessMove,
): { valid: true; resolved: ResolvedChessMove } | { valid: false; reasonUk: string } {
  if (state.result !== null) return { valid: false, reasonUk: 'Партія вже завершена' };
  if (state.players[state.turnColor].id !== playerId) return { valid: false, reasonUk: 'Зараз хід іншого гравця' };

  const variant = state.variant ?? 'classic';
  const boardSize = getChessBoardSize(variant);
  if (
    !isInBounds(move.from.row, move.from.col, boardSize) ||
    !isInBounds(move.to.row, move.to.col, boardSize)
  ) {
    return { valid: false, reasonUk: 'Координати виходять за межі дошки' };
  }

  if (move.promotion && !getAllowedPromotionPieces(variant).includes(move.promotion)) {
    return { valid: false, reasonUk: 'Ця фігура недоступна для перетворення в поточному режимі' };
  }

  const piece = getPieceAt(state.board, move.from);
  if (!piece || piece.color !== state.turnColor) {
    return { valid: false, reasonUk: 'На вибраній клітинці немає вашої фігури' };
  }
  const matched = getLegalMovesForState(state).find((c) => samePos(c.from, move.from) && samePos(c.to, move.to));
  return matched
    ? { valid: true, resolved: matched }
    : { valid: false, reasonUk: 'Недопустимий хід за правилами шахів' };
}

export function validateChessMove(state: ChessState, playerId: string, move: ChessMove): MoveValidation {
  const checked = resolveValidatedChessMove(state, playerId, move);
  return checked.valid ? { valid: true } : checked;
}

export function applyResolvedChessMove(
  state: ChessState,
  resolved: ResolvedChessMove,
  promotion?: ChessPromotionPiece,
): ChessState {
  const variant = state.variant ?? 'classic';
  const chosenPromo = resolved.requiresPromotion ? (promotion ?? 'queen') : undefined;
  const nextBoard = applyMoveToBoard(state.board, resolved, chosenPromo);
  const nextTurn = getOpponentColor(state.turnColor);
  const nextRights = updateCastlingRights(state.castlingRights, resolved, variant);
  const nextEp = computeEnPassantTarget(resolved, variant);
  const nextClock = resolved.piece.type === 'pawn' || resolved.isCapture ? 0 : state.halfMoveClock + 1;
  const key = buildPositionKey(nextBoard, nextTurn, nextRights, nextEp, variant);

  const lastMove: ChessLastMove = {
    from: { ...resolved.from },
    to: { ...resolved.to },
    piece: resolved.piece.type,
    ...(resolved.captured ? { captured: resolved.captured } : {}),
    ...(resolved.capturedPos ? { capturedPos: { ...resolved.capturedPos } } : {}),
    ...(resolved.isCastle ? { isCastle: true } : {}),
    ...(resolved.isEnPassant ? { isEnPassant: true } : {}),
    ...(chosenPromo ? { promotion: chosenPromo } : {}),
  };

  const nextState: ChessState = {
    variant,
    board: nextBoard,
    players: state.players,
    turnColor: nextTurn,
    castlingRights: nextRights,
    enPassantTarget: nextEp,
    halfMoveClock: nextClock,
    moveCount: state.moveCount + 1,
    capturedByWhite:
      state.turnColor === 'white' && resolved.captured
        ? [...state.capturedByWhite, resolved.captured]
        : [...state.capturedByWhite],
    capturedByBlack:
      state.turnColor === 'black' && resolved.captured
        ? [...state.capturedByBlack, resolved.captured]
        : [...state.capturedByBlack],
    positionCounts: { ...state.positionCounts, [key]: (state.positionCounts[key] ?? 0) + 1 },
    lastMove,
    result: null,
  };

  const hasNextMoves = hasAnyLegalMove(nextBoard, nextTurn, nextRights, nextEp, variant);
  const result = evaluateGameResult(nextState, hasNextMoves, key);
  return result ? { ...nextState, result } : nextState;
}

export function applyChessMove(state: ChessState, playerId: string, move: ChessMove): ChessState {
  const checked = resolveValidatedChessMove(state, playerId, move);
  if (!checked.valid) throw new Error(checked.reasonUk);
  return applyResolvedChessMove(state, checked.resolved, move.promotion);
}
