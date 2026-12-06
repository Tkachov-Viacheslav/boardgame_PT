import {
  BOARD_SIZE,
  INITIAL_PIECES_PER_SIDE,
  type CheckersBoard,
  type CheckersCell,
  type CheckersColor,
  type CheckersPiece,
  type CheckersPlayerState,
  type CheckersPlayerSummary,
  type CheckersPos,
} from './types';

export const DIAGONAL_DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

export function isInsideBoard(pos: CheckersPos): boolean {
  return (
    Number.isInteger(pos.row) &&
    Number.isInteger(pos.col) &&
    pos.row >= 0 &&
    pos.row < BOARD_SIZE &&
    pos.col >= 0 &&
    pos.col < BOARD_SIZE
  );
}

export function isDarkSquare(pos: CheckersPos): boolean {
  return (pos.row + pos.col) % 2 === 1;
}

export function posEquals(a: CheckersPos, b: CheckersPos): boolean {
  return a.row === b.row && a.col === b.col;
}

export function hasPos(list: readonly CheckersPos[], target: CheckersPos): boolean {
  return list.some((item) => posEquals(item, target));
}

export function getOpponentColor(color: CheckersColor): CheckersColor {
  return color === 'white' ? 'black' : 'white';
}

export function getForwardRowDelta(color: CheckersColor): -1 | 1 {
  return color === 'white' ? -1 : 1;
}

export function isPromotionRow(color: CheckersColor, row: number): boolean {
  return color === 'white' ? row === 0 : row === BOARD_SIZE - 1;
}

export function createEmptyBoard(): CheckersBoard {
  return Array.from({ length: BOARD_SIZE }, () =>
    Array.from<CheckersCell>({ length: BOARD_SIZE }).fill(null),
  );
}

export function createInitialBoard(): CheckersBoard {
  const board = createEmptyBoard();
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      if (!isDarkSquare({ row, col })) {
        continue;
      }
      if (row <= 2) {
        board[row][col] = { color: 'black', isKing: false };
      } else if (row >= 5) {
        board[row][col] = { color: 'white', isKing: false };
      }
    }
  }
  return board;
}

export function cloneBoard(board: CheckersBoard): CheckersBoard {
  return board.map((row) =>
    row.map((cell) => (cell ? { color: cell.color, isKing: cell.isKing } : null)),
  );
}

export function getCell(board: CheckersBoard, pos: CheckersPos): CheckersCell {
  if (!isInsideBoard(pos)) {
    return null;
  }
  return board[pos.row][pos.col];
}

export function setCell(
  board: CheckersBoard,
  pos: CheckersPos,
  piece: CheckersPiece | null,
): void {
  if (isInsideBoard(pos)) {
    board[pos.row][pos.col] = piece;
  }
}

export function removePositions(
  board: CheckersBoard,
  positions: readonly CheckersPos[],
): void {
  for (const pos of positions) {
    setCell(board, pos, null);
  }
}

export function countColorStats(
  board: CheckersBoard,
  color: CheckersColor,
  pendingCaptured: readonly CheckersPos[] = [],
): { pieceCount: number; kingCount: number } {
  let pieceCount = 0;
  let kingCount = 0;

  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const cell = board[row][col];
      if (!cell || cell.color !== color || hasPos(pendingCaptured, { row, col })) {
        continue;
      }
      pieceCount += 1;
      if (cell.isKing) {
        kingCount += 1;
      }
    }
  }

  return { pieceCount, kingCount };
}

export function buildPlayerSummary(
  player: CheckersPlayerState,
  board: CheckersBoard,
  pendingCaptured: readonly CheckersPos[],
): CheckersPlayerSummary {
  const ownStats = countColorStats(board, player.color, pendingCaptured);
  const opponentColor = getOpponentColor(player.color);
  const opponentStats = countColorStats(board, opponentColor, pendingCaptured);
  const capturedCount = Math.max(0, INITIAL_PIECES_PER_SIDE - opponentStats.pieceCount);

  return {
    ...player,
    pieceCount: ownStats.pieceCount,
    kingCount: ownStats.kingCount,
    capturedCount,
  };
}
