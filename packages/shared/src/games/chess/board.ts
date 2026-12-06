import {
  CHESS_BOARD_SIZE,
  CHESS_PIECE_VALUES,
  type CastlingRights,
  type ChessBoard,
  type ChessCell,
  type ChessColor,
  type ChessPieceType,
  type ChessPlayerState,
  type ChessPlayerSummary,
  type ChessPos,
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

export function getOpponentColor(color: ChessColor): ChessColor {
  return color === 'white' ? 'black' : 'white';
}

export function isInBounds(row: number, col: number): boolean {
  return row >= 0 && row < CHESS_BOARD_SIZE && col >= 0 && col < CHESS_BOARD_SIZE;
}

export function samePos(a: ChessPos, b: ChessPos): boolean {
  return a.row === b.row && a.col === b.col;
}

export function createEmptyBoard(): ChessBoard {
  return Array.from({ length: CHESS_BOARD_SIZE }, () =>
    Array.from({ length: CHESS_BOARD_SIZE }, (): ChessCell => null),
  );
}

export function createInitialBoard(): ChessBoard {
  const board = createEmptyBoard();
  for (let col = 0; col < CHESS_BOARD_SIZE; col += 1) {
    const pieceType = BACK_RANK_ORDER[col]!;
    board[0]![col] = { color: 'black', type: pieceType };
    board[1]![col] = { color: 'black', type: 'pawn' };
    board[6]![col] = { color: 'white', type: 'pawn' };
    board[7]![col] = { color: 'white', type: pieceType };
  }
  return board;
}

export function createInitialCastlingRights(): CastlingRights {
  return {
    whiteKingSide: true,
    whiteQueenSide: true,
    blackKingSide: true,
    blackQueenSide: true,
  };
}

export function cloneBoard(board: ChessBoard): ChessBoard {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function getPieceAt(board: ChessBoard, pos: ChessPos): ChessCell {
  if (!isInBounds(pos.row, pos.col)) {
    return null;
  }
  return board[pos.row]?.[pos.col] ?? null;
}

export function findKingPos(board: ChessBoard, color: ChessColor): ChessPos | null {
  for (let row = 0; row < CHESS_BOARD_SIZE; row += 1) {
    for (let col = 0; col < CHESS_BOARD_SIZE; col += 1) {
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
  for (let row = 0; row < CHESS_BOARD_SIZE; row += 1) {
    for (let col = 0; col < CHESS_BOARD_SIZE; col += 1) {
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
