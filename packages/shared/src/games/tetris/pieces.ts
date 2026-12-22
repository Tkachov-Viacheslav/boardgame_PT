import {
  TETRIS_HEIGHT,
  TETRIS_PIECES,
  TETRIS_WIDTH,
  type TetrisCell,
  type TetrisPieceType,
  type TetrisRotation,
} from './types';

export interface PieceCoord {
  readonly r: number;
  readonly c: number;
}

/**
 * SRS-координати клітинок для кожної фігури в 4 поворотах (0: spawn, 1: R, 2: 2, 3: L)
 * у межах 4×4 (I) або 3×3 (інші) bounding box.
 */
const PIECE_SHAPES: Record<TetrisPieceType, readonly (readonly PieceCoord[])[]> = {
  I: [
    [{ r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 1, c: 3 }],
    [{ r: 0, c: 2 }, { r: 1, c: 2 }, { r: 2, c: 2 }, { r: 3, c: 2 }],
    [{ r: 2, c: 0 }, { r: 2, c: 1 }, { r: 2, c: 2 }, { r: 2, c: 3 }],
    [{ r: 0, c: 1 }, { r: 1, c: 1 }, { r: 2, c: 1 }, { r: 3, c: 1 }],
  ],
  O: [
    [{ r: 0, c: 1 }, { r: 0, c: 2 }, { r: 1, c: 1 }, { r: 1, c: 2 }],
    [{ r: 0, c: 1 }, { r: 0, c: 2 }, { r: 1, c: 1 }, { r: 1, c: 2 }],
    [{ r: 0, c: 1 }, { r: 0, c: 2 }, { r: 1, c: 1 }, { r: 1, c: 2 }],
    [{ r: 0, c: 1 }, { r: 0, c: 2 }, { r: 1, c: 1 }, { r: 1, c: 2 }],
  ],
  T: [
    [{ r: 0, c: 1 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }],
    [{ r: 0, c: 1 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 2, c: 1 }],
    [{ r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 2, c: 1 }],
    [{ r: 0, c: 1 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 2, c: 1 }],
  ],
  S: [
    [{ r: 0, c: 1 }, { r: 0, c: 2 }, { r: 1, c: 0 }, { r: 1, c: 1 }],
    [{ r: 0, c: 1 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 2, c: 2 }],
    [{ r: 1, c: 1 }, { r: 1, c: 2 }, { r: 2, c: 0 }, { r: 2, c: 1 }],
    [{ r: 0, c: 0 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 2, c: 1 }],
  ],
  Z: [
    [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 1, c: 1 }, { r: 1, c: 2 }],
    [{ r: 0, c: 2 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 2, c: 1 }],
    [{ r: 1, c: 0 }, { r: 1, c: 1 }, { r: 2, c: 1 }, { r: 2, c: 2 }],
    [{ r: 0, c: 1 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 2, c: 0 }],
  ],
  J: [
    [{ r: 0, c: 0 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }],
    [{ r: 0, c: 1 }, { r: 0, c: 2 }, { r: 1, c: 1 }, { r: 2, c: 1 }],
    [{ r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 2, c: 2 }],
    [{ r: 0, c: 1 }, { r: 1, c: 1 }, { r: 2, c: 0 }, { r: 2, c: 1 }],
  ],
  L: [
    [{ r: 0, c: 2 }, { r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }],
    [{ r: 0, c: 1 }, { r: 1, c: 1 }, { r: 2, c: 1 }, { r: 2, c: 2 }],
    [{ r: 1, c: 0 }, { r: 1, c: 1 }, { r: 1, c: 2 }, { r: 2, c: 0 }],
    [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 1, c: 1 }, { r: 2, c: 1 }],
  ],
};

// SRS Wall Kicks: [deltaCol, deltaRow] (у координатах матриці: +row вниз, +col вправо)
const JLSTZ_KICKS: Record<string, readonly (readonly [number, number])[]> = {
  '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
};

const I_KICKS: Record<string, readonly (readonly [number, number])[]> = {
  '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
};

export function createEmptyTetrisBoard(): TetrisCell[][] {
  return Array.from({ length: TETRIS_HEIGHT }, () =>
    Array.from<TetrisCell>({ length: TETRIS_WIDTH }).fill(null),
  );
}

export function cloneTetrisBoard(board: readonly (readonly TetrisCell[])[]): TetrisCell[][] {
  return board.map((row) => [...row]);
}

export function getTetrisPieceCells(
  type: TetrisPieceType,
  rotation: TetrisRotation,
): readonly PieceCoord[] {
  return PIECE_SHAPES[type][rotation]!;
}

export function getTetrisSpawnPos(type: TetrisPieceType): { row: number; col: number } {
  return { row: type === 'I' ? -1 : 0, col: 3 };
}

export function canPlaceTetrisPiece(
  board: readonly (readonly TetrisCell[])[],
  type: TetrisPieceType,
  rotation: TetrisRotation,
  row: number,
  col: number,
): boolean {
  const cells = getTetrisPieceCells(type, rotation);
  for (const cell of cells) {
    const r = row + cell.r;
    const c = col + cell.c;
    if (c < 0 || c >= TETRIS_WIDTH || r >= TETRIS_HEIGHT) {
      return false;
    }
    if (r >= 0 && board[r]![c] !== null) {
      return false;
    }
  }
  return true;
}

export function findTetrisDropRow(
  board: readonly (readonly TetrisCell[])[],
  type: TetrisPieceType,
  rotation: TetrisRotation,
  col: number,
  startRow = -2,
): number | null {
  if (!canPlaceTetrisPiece(board, type, rotation, startRow, col)) {
    return null;
  }
  let row = startRow;
  while (canPlaceTetrisPiece(board, type, rotation, row + 1, col)) {
    row += 1;
  }
  return row;
}

export function tryRotateTetrisSRS(
  board: readonly (readonly TetrisCell[])[],
  type: TetrisPieceType,
  rotation: TetrisRotation,
  row: number,
  col: number,
  direction: 1 | -1,
): { rotation: TetrisRotation; row: number; col: number } | null {
  const nextRotation = (((rotation + direction) % 4 + 4) % 4) as TetrisRotation;
  if (type === 'O') {
    return { rotation: nextRotation, row, col };
  }
  const key = `${rotation}>${nextRotation}`;
  const kicks = type === 'I' ? I_KICKS[key] : JLSTZ_KICKS[key];
  if (!kicks) {
    return null;
  }
  for (const [dc, dr] of kicks) {
    if (canPlaceTetrisPiece(board, type, nextRotation, row + dr, col + dc)) {
      return { rotation: nextRotation, row: row + dr, col: col + dc };
    }
  }
  return null;
}

export interface LockPieceResult {
  readonly board: TetrisCell[][];
  readonly clearedLines: number;
  readonly overflowedTop: boolean;
}

export function lockTetrisPiece(
  board: readonly (readonly TetrisCell[])[],
  type: TetrisPieceType,
  rotation: TetrisRotation,
  row: number,
  col: number,
): LockPieceResult {
  const next = cloneTetrisBoard(board);
  let overflowedTop = false;
  for (const cell of getTetrisPieceCells(type, rotation)) {
    const r = row + cell.r;
    const c = col + cell.c;
    if (r < 0) {
      overflowedTop = true;
      continue;
    }
    next[r]![c] = type;
  }

  const remainingRows: TetrisCell[][] = [];
  let clearedLines = 0;
  for (let r = 0; r < TETRIS_HEIGHT; r += 1) {
    const line = next[r]!;
    if (line.every((cell) => cell !== null)) {
      clearedLines += 1;
    } else {
      remainingRows.push(line);
    }
  }

  while (remainingRows.length < TETRIS_HEIGHT) {
    remainingRows.unshift(Array.from<TetrisCell>({ length: TETRIS_WIDTH }).fill(null));
  }

  return {
    board: remainingRows,
    clearedLines,
    overflowedTop,
  };
}

export function nextLcgSeed(seed: number): number {
  return (Math.imul(seed >>> 0, 1664525) + 1013904223) >>> 0;
}

export function generateTetrisSevenBag(seed: number): {
  bag: TetrisPieceType[];
  nextSeed: number;
} {
  const bag: TetrisPieceType[] = [...TETRIS_PIECES];
  let s = seed >>> 0;
  for (let i = bag.length - 1; i > 0; i -= 1) {
    s = nextLcgSeed(s);
    const j = Math.floor((s / 0x100000000) * (i + 1));
    const tmp = bag[i]!;
    bag[i] = bag[j]!;
    bag[j] = tmp;
  }
  return { bag, nextSeed: s };
}

export function getTetrisGravityMs(level: number): number {
  const clamped = Math.max(1, Math.min(20, level));
  // Класична плавна крива прискорення: 800 мс на рівні 1 → ~75 мс на рівні 15+
  return Math.max(65, Math.round(800 * Math.pow(0.84, clamped - 1)));
}
