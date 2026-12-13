import { findKingPos, getOpponentColor, isInBounds } from './board';
import type {
  ChessBoard,
  ChessColor,
  ChessPieceType,
  ChessPos,
  ChessVariant,
} from './types';

const KNIGHT_OFFSETS: readonly (readonly [number, number])[] = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];

const OWL_KNIGHT_OFFSETS: readonly (readonly [number, number])[] = [
  [-2, -2],
  [-2, 2],
  [2, -2],
  [2, 2],
];

const JUMPER_OFFSETS: readonly (readonly [number, number])[] = [
  [-2, 0],
  [2, 0],
  [0, -2],
  [0, 2],
  [-2, -2],
  [-2, 2],
  [2, -2],
  [2, 2],
];

const KING_OFFSETS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

const ORTHOGONAL_DIRS: readonly (readonly [number, number])[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const DIAGONAL_DIRS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

function isAttackedByPawn(board: ChessBoard, target: ChessPos, byColor: ChessColor): boolean {
  const size = board.length;
  const pawnRow = byColor === 'white' ? target.row + 1 : target.row - 1;
  for (const dCol of [-1, 1]) {
    const pawnCol = target.col + dCol;
    if (!isInBounds(pawnRow, pawnCol, size)) {
      continue;
    }
    const piece = board[pawnRow]?.[pawnCol];
    if (piece && piece.color === byColor && piece.type === 'pawn') {
      return true;
    }
  }
  return false;
}

function isAttackedByOffsets(
  board: ChessBoard,
  target: ChessPos,
  byColor: ChessColor,
  pieceType: ChessPieceType,
  offsets: readonly (readonly [number, number])[],
): boolean {
  const size = board.length;
  for (const [dRow, dCol] of offsets) {
    const row = target.row + dRow;
    const col = target.col + dCol;
    if (!isInBounds(row, col, size)) {
      continue;
    }
    const piece = board[row]?.[col];
    if (piece && piece.color === byColor && piece.type === pieceType) {
      return true;
    }
  }
  return false;
}

function isAttackedBySliding(
  board: ChessBoard,
  target: ChessPos,
  byColor: ChessColor,
  directions: readonly (readonly [number, number])[],
  matchingTypes: readonly ChessPieceType[],
): boolean {
  const size = board.length;
  for (const [dRow, dCol] of directions) {
    let row = target.row + dRow;
    let col = target.col + dCol;
    while (isInBounds(row, col, size)) {
      const piece = board[row]?.[col];
      if (piece) {
        if (piece.color === byColor && matchingTypes.includes(piece.type)) {
          return true;
        }
        break;
      }
      row += dRow;
      col += dCol;
    }
  }
  return false;
}

export function isSquareAttacked(
  board: ChessBoard,
  target: ChessPos,
  byColor: ChessColor,
  variant: ChessVariant = 'classic',
): boolean {
  if (isAttackedByPawn(board, target, byColor)) {
    return true;
  }
  const knightOffsets = variant === 'owl' ? OWL_KNIGHT_OFFSETS : KNIGHT_OFFSETS;
  if (isAttackedByOffsets(board, target, byColor, 'knight', knightOffsets)) {
    return true;
  }
  if (variant === 'owl' && isAttackedByOffsets(board, target, byColor, 'jumper', JUMPER_OFFSETS)) {
    return true;
  }
  if (isAttackedByOffsets(board, target, byColor, 'king', KING_OFFSETS)) {
    return true;
  }
  if (
    isAttackedBySliding(board, target, byColor, ORTHOGONAL_DIRS, [
      'rook',
      'queen',
      'sotnykRook',
    ])
  ) {
    return true;
  }
  return isAttackedBySliding(board, target, byColor, DIAGONAL_DIRS, [
    'bishop',
    'queen',
    'sotnykBishop',
  ]);
}

export function isKingInCheck(
  board: ChessBoard,
  color: ChessColor,
  variant: ChessVariant = 'classic',
): boolean {
  const kingPos = findKingPos(board, color);
  if (!kingPos) {
    return false;
  }
  return isSquareAttacked(board, kingPos, getOpponentColor(color), variant);
}
