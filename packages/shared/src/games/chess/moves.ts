import { isKingInCheck, isSquareAttacked } from './attacks';
import { cloneBoard, getOpponentColor, isInBounds, samePos } from './board';
import {
  CHESS_BOARD_SIZE,
  type CastlingRights,
  type ChessBoard,
  type ChessColor,
  type ChessLegalMove,
  type ChessPiece,
  type ChessPos,
  type ChessPromotionPiece,
  type ChessState,
  type ResolvedChessMove,
} from './types';

const KNIGHT_STEPS: readonly (readonly [number, number])[] = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
];

const KING_STEPS: readonly (readonly [number, number])[] = [
  [-1, -1], [-1, 0], [-1, 1], [0, -1],
  [0, 1], [1, -1], [1, 0], [1, 1],
];

const BISHOP_DIRS: readonly (readonly [number, number])[] = [
  [-1, -1], [-1, 1], [1, -1], [1, 1],
];

const ROOK_DIRS: readonly (readonly [number, number])[] = [
  [-1, 0], [1, 0], [0, -1], [0, 1],
];

const QUEEN_DIRS: readonly (readonly [number, number])[] = [...BISHOP_DIRS, ...ROOK_DIRS];

function makeMove(
  from: ChessPos,
  to: ChessPos,
  piece: ChessPiece,
  extras: Partial<Omit<ResolvedChessMove, 'from' | 'to' | 'piece'>> = {},
): ResolvedChessMove {
  return {
    from,
    to,
    piece,
    isCapture: extras.isCapture ?? false,
    isCastle: extras.isCastle ?? false,
    isEnPassant: extras.isEnPassant ?? false,
    requiresPromotion: extras.requiresPromotion ?? false,
    ...(extras.captured ? { captured: extras.captured } : {}),
    ...(extras.castleSide ? { castleSide: extras.castleSide } : {}),
  };
}

function generatePawnMoves(
  board: ChessBoard,
  from: ChessPos,
  piece: ChessPiece,
  enPassantTarget: ChessPos | null,
): ResolvedChessMove[] {
  const moves: ResolvedChessMove[] = [];
  const dir = piece.color === 'white' ? -1 : 1;
  const startRow = piece.color === 'white' ? 6 : 1;
  const promoRow = piece.color === 'white' ? 0 : 7;
  const nextRow = from.row + dir;

  if (isInBounds(nextRow, from.col) && board[nextRow]?.[from.col] === null) {
    moves.push(makeMove(from, { row: nextRow, col: from.col }, piece, { requiresPromotion: nextRow === promoRow }));
    const doubleRow = from.row + dir * 2;
    if (from.row === startRow && board[doubleRow]?.[from.col] === null) {
      moves.push(makeMove(from, { row: doubleRow, col: from.col }, piece));
    }
  }

  for (const dCol of [-1, 1]) {
    const targetCol = from.col + dCol;
    if (!isInBounds(nextRow, targetCol)) continue;
    const target: ChessPos = { row: nextRow, col: targetCol };
    const occupant = board[nextRow]?.[targetCol];
    if (occupant && occupant.color !== piece.color) {
      moves.push(
        makeMove(from, target, piece, {
          captured: occupant.type,
          isCapture: true,
          requiresPromotion: nextRow === promoRow,
        }),
      );
    } else if (enPassantTarget && samePos(target, enPassantTarget)) {
      const sidePiece = board[from.row]?.[targetCol];
      if (sidePiece && sidePiece.color !== piece.color && sidePiece.type === 'pawn') {
        moves.push(makeMove(from, target, piece, { captured: 'pawn', isCapture: true, isEnPassant: true }));
      }
    }
  }
  return moves;
}

function generateStepMoves(
  board: ChessBoard,
  from: ChessPos,
  piece: ChessPiece,
  steps: readonly (readonly [number, number])[],
): ResolvedChessMove[] {
  const moves: ResolvedChessMove[] = [];
  for (const [dRow, dCol] of steps) {
    const row = from.row + dRow;
    const col = from.col + dCol;
    if (!isInBounds(row, col)) continue;
    const occupant = board[row]?.[col];
    if (occupant && occupant.color === piece.color) continue;
    moves.push(makeMove(from, { row, col }, piece, { captured: occupant?.type, isCapture: Boolean(occupant) }));
  }
  return moves;
}

function generateSlidingMoves(
  board: ChessBoard,
  from: ChessPos,
  piece: ChessPiece,
  directions: readonly (readonly [number, number])[],
): ResolvedChessMove[] {
  const moves: ResolvedChessMove[] = [];
  for (const [dRow, dCol] of directions) {
    let row = from.row + dRow;
    let col = from.col + dCol;
    while (isInBounds(row, col)) {
      const occupant = board[row]?.[col];
      if (!occupant) {
        moves.push(makeMove(from, { row, col }, piece));
      } else {
        if (occupant.color !== piece.color) {
          moves.push(makeMove(from, { row, col }, piece, { captured: occupant.type, isCapture: true }));
        }
        break;
      }
      row += dRow;
      col += dCol;
    }
  }
  return moves;
}

function generateCastlingMoves(
  board: ChessBoard,
  from: ChessPos,
  piece: ChessPiece,
  rights: CastlingRights,
): ResolvedChessMove[] {
  const homeRow = piece.color === 'white' ? 7 : 0;
  const opponent = getOpponentColor(piece.color);
  if (from.row !== homeRow || from.col !== 4 || isSquareAttacked(board, from, opponent)) {
    return [];
  }

  const moves: ResolvedChessMove[] = [];
  const canKing = piece.color === 'white' ? rights.whiteKingSide : rights.blackKingSide;
  const canQueen = piece.color === 'white' ? rights.whiteQueenSide : rights.blackQueenSide;

  if (canKing && board[homeRow]?.[7]?.type === 'rook' && board[homeRow]?.[7]?.color === piece.color) {
    const empty = board[homeRow]?.[5] === null && board[homeRow]?.[6] === null;
    const safe =
      !isSquareAttacked(board, { row: homeRow, col: 5 }, opponent) &&
      !isSquareAttacked(board, { row: homeRow, col: 6 }, opponent);
    if (empty && safe) {
      moves.push(makeMove(from, { row: homeRow, col: 6 }, piece, { isCastle: true, castleSide: 'king' }));
    }
  }

  if (canQueen && board[homeRow]?.[0]?.type === 'rook' && board[homeRow]?.[0]?.color === piece.color) {
    const empty = board[homeRow]?.[1] === null && board[homeRow]?.[2] === null && board[homeRow]?.[3] === null;
    const safe =
      !isSquareAttacked(board, { row: homeRow, col: 3 }, opponent) &&
      !isSquareAttacked(board, { row: homeRow, col: 2 }, opponent);
    if (empty && safe) {
      moves.push(makeMove(from, { row: homeRow, col: 2 }, piece, { isCastle: true, castleSide: 'queen' }));
    }
  }

  return moves;
}

function generatePseudoMovesForPiece(
  board: ChessBoard,
  from: ChessPos,
  piece: ChessPiece,
  castlingRights: CastlingRights,
  enPassantTarget: ChessPos | null,
): ResolvedChessMove[] {
  switch (piece.type) {
    case 'pawn':
      return generatePawnMoves(board, from, piece, enPassantTarget);
    case 'knight':
      return generateStepMoves(board, from, piece, KNIGHT_STEPS);
    case 'bishop':
      return generateSlidingMoves(board, from, piece, BISHOP_DIRS);
    case 'rook':
      return generateSlidingMoves(board, from, piece, ROOK_DIRS);
    case 'queen':
      return generateSlidingMoves(board, from, piece, QUEEN_DIRS);
    case 'king':
      return [
        ...generateStepMoves(board, from, piece, KING_STEPS),
        ...generateCastlingMoves(board, from, piece, castlingRights),
      ];
  }
}

export function applyMoveToBoard(
  board: ChessBoard,
  move: ResolvedChessMove,
  promotion: ChessPromotionPiece = 'queen',
): ChessBoard {
  const next = cloneBoard(board);
  const placedType = move.requiresPromotion ? promotion : move.piece.type;
  next[move.from.row]![move.from.col] = null;
  next[move.to.row]![move.to.col] = { color: move.piece.color, type: placedType };

  if (move.isEnPassant) {
    next[move.from.row]![move.to.col] = null;
  }
  if (move.isCastle) {
    const row = move.from.row;
    const [fromCol, toCol] = move.castleSide === 'king' ? [7, 5] : [0, 3];
    next[row]![toCol] = next[row]![fromCol] ?? null;
    next[row]![fromCol] = null;
  }
  return next;
}

export function getLegalMovesForColor(
  board: ChessBoard,
  color: ChessColor,
  castlingRights: CastlingRights,
  enPassantTarget: ChessPos | null,
): ResolvedChessMove[] {
  const legal: ResolvedChessMove[] = [];
  for (let row = 0; row < CHESS_BOARD_SIZE; row += 1) {
    for (let col = 0; col < CHESS_BOARD_SIZE; col += 1) {
      const piece = board[row]?.[col];
      if (!piece || piece.color !== color) continue;
      const candidates = generatePseudoMovesForPiece(board, { row, col }, piece, castlingRights, enPassantTarget);
      for (const candidate of candidates) {
        if (!isKingInCheck(applyMoveToBoard(board, candidate), color)) {
          legal.push(candidate);
        }
      }
    }
  }
  return legal;
}

export function getLegalMovesForState(state: ChessState): ResolvedChessMove[] {
  if (state.result !== null) return [];
  return getLegalMovesForColor(state.board, state.turnColor, state.castlingRights, state.enPassantTarget);
}

export function toLegalMoveViews(moves: readonly ResolvedChessMove[]): ChessLegalMove[] {
  return moves.map((m) => ({
    from: { ...m.from },
    to: { ...m.to },
    isCapture: m.isCapture,
    isCastle: m.isCastle,
    isEnPassant: m.isEnPassant,
    requiresPromotion: m.requiresPromotion,
  }));
}
