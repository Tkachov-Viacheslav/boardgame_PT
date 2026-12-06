import { findKingPos, getOpponentColor, isInBounds } from './board';
import type { ChessBoard, ChessColor, ChessPieceType, ChessPos } from './types';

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
  const pawnRow = byColor === 'white' ? target.row + 1 : target.row - 1;
  for (const dCol of [-1, 1]) {
    const pawnCol = target.col + dCol;
    if (!isInBounds(pawnRow, pawnCol)) {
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
  for (const [dRow, dCol] of offsets) {
    const row = target.row + dRow;
    const col = target.col + dCol;
    if (!isInBounds(row, col)) {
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
  for (const [dRow, dCol] of directions) {
    let row = target.row + dRow;
    let col = target.col + dCol;
    while (isInBounds(row, col)) {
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
): boolean {
  if (isAttackedByPawn(board, target, byColor)) {
    return true;
  }
  if (isAttackedByOffsets(board, target, byColor, 'knight', KNIGHT_OFFSETS)) {
    return true;
  }
  if (isAttackedByOffsets(board, target, byColor, 'king', KING_OFFSETS)) {
    return true;
  }
  if (isAttackedBySliding(board, target, byColor, ORTHOGONAL_DIRS, ['rook', 'queen'])) {
    return true;
  }
  return isAttackedBySliding(board, target, byColor, DIAGONAL_DIRS, ['bishop', 'queen']);
}

export function isKingInCheck(board: ChessBoard, color: ChessColor): boolean {
  const kingPos = findKingPos(board, color);
  if (!kingPos) {
    return false;
  }
  return isSquareAttacked(board, kingPos, getOpponentColor(color));
}
