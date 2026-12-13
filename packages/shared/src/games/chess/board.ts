import {
  CHESS_BOARD_SIZE,
  CHESS_PIECE_VALUES,
  CHESS_PROMOTION_PIECES,
  OWL_CHESS_BOARD_SIZE,
  OWL_CHESS_PROMOTION_PIECES,
  type CastlingRights,
  type ChessBoard,
  type ChessCell,
  type ChessColor,
  type ChessPieceType,
  type ChessPlayerState,
  type ChessPlayerSummary,
  type ChessPos,
  type ChessPromotionPiece,
  type ChessVariant,
} from './types';

const BACK_RANK_ORDER: readonly ChessPieceType[] = [
  'rook',
  'knight',
  'bishop',
  'queen',
  'king',
  'bishop',
  'knight',
  'rook',
];

const OWL_BLACK_BACK_RANK: readonly ChessPieceType[] = [
  'bishop',
  'jumper',
  'sotnykRook',
  'knight',
  'rook',
  'knight',
  'jumper',
  'queen',
  'king',
  'jumper',
  'knight',
  'rook',
  'knight',
  'sotnykBishop',
  'jumper',
  'bishop',
];

const OWL_WHITE_BACK_RANK: readonly ChessPieceType[] = [...OWL_BLACK_BACK_RANK].reverse();

export function getChessBoardSize(variant: ChessVariant): number {
  return variant === 'owl' ? OWL_CHESS_BOARD_SIZE : CHESS_BOARD_SIZE;
}

export function getAllowedPromotionPieces(
  variant: ChessVariant,
): readonly ChessPromotionPiece[] {
  return variant === 'owl' ? OWL_CHESS_PROMOTION_PIECES : CHESS_PROMOTION_PIECES;
}

export function getOpponentColor(color: ChessColor): ChessColor {
  return color === 'white' ? 'black' : 'white';
}

export function isInBounds(
  row: number,
  col: number,
  boardSize: number = CHESS_BOARD_SIZE,
): boolean {
  return row >= 0 && row < boardSize && col >= 0 && col < boardSize;
}

export function samePos(a: ChessPos, b: ChessPos): boolean {
  return a.row === b.row && a.col === b.col;
}

export function createEmptyBoard(boardSize: number = CHESS_BOARD_SIZE): ChessBoard {
  return Array.from({ length: boardSize }, () =>
    Array.from({ length: boardSize }, (): ChessCell => null),
  );
}

export function createInitialBoard(variant: ChessVariant = 'classic'): ChessBoard {
  const size = getChessBoardSize(variant);
  const board = createEmptyBoard(size);
  const blackBackRank = variant === 'owl' ? OWL_BLACK_BACK_RANK : BACK_RANK_ORDER;
  const whiteBackRank = variant === 'owl' ? OWL_WHITE_BACK_RANK : BACK_RANK_ORDER;

  for (let col = 0; col < size; col += 1) {
    board[0]![col] = { color: 'black', type: blackBackRank[col]! };
    board[1]![col] = { color: 'black', type: 'pawn' };
    board[size - 2]![col] = { color: 'white', type: 'pawn' };
    board[size - 1]![col] = { color: 'white', type: whiteBackRank[col]! };
  }
  return board;
}

export function createInitialCastlingRights(variant: ChessVariant = 'classic'): CastlingRights {
  const enabled = variant === 'classic';
  return {
    whiteKingSide: enabled,
    whiteQueenSide: enabled,
    blackKingSide: enabled,
    blackQueenSide: enabled,
  };
}

export function cloneBoard(board: ChessBoard): ChessBoard {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function getPieceAt(board: ChessBoard, pos: ChessPos): ChessCell {
  if (!isInBounds(pos.row, pos.col, board.length)) {
    return null;
  }
  return board[pos.row]?.[pos.col] ?? null;
}

export function findKingPos(board: ChessBoard, color: ChessColor): ChessPos | null {
  const size = board.length;
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const piece = board[row]?.[col];
      if (piece && piece.color === color && piece.type === 'king') {
        return { row, col };
      }
    }
  }
  return null;
}

export function calculateMaterialScore(board: ChessBoard, color: ChessColor): number {
  let total = 0;
  const size = board.length;
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const piece = board[row]?.[col];
      if (piece && piece.color === color) {
        total += CHESS_PIECE_VALUES[piece.type];
      }
    }
  }
  return total;
}

export function buildPlayerSummary(
  player: ChessPlayerState,
  capturedPieces: readonly ChessPieceType[],
  board: ChessBoard,
): ChessPlayerSummary {
  const ownScore = calculateMaterialScore(board, player.color);
  const opponentScore = calculateMaterialScore(board, getOpponentColor(player.color));
  return {
    ...player,
    capturedPieces: [...capturedPieces],
    materialAdvantage: Math.max(0, ownScore - opponentScore),
  };
}
