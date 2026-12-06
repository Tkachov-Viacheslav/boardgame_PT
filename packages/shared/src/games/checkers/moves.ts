import {
  BOARD_SIZE,
  type CheckersBoard,
  type CheckersColor,
  type CheckersLegalMove,
  type CheckersPiece,
  type CheckersPos,
  type CheckersState,
} from './types';
import {
  DIAGONAL_DIRECTIONS,
  cloneBoard,
  getCell,
  getForwardRowDelta,
  hasPos,
  isInsideBoard,
  setCell,
} from './board';

export interface ResolvedCheckersMove extends CheckersLegalMove {
  readonly capturedPos: CheckersPos | null;
}

export function simulateStepBoard(
  board: CheckersBoard,
  from: CheckersPos,
  to: CheckersPos,
  movedPiece: CheckersPiece,
): CheckersBoard {
  const next = cloneBoard(board);
  setCell(next, from, null);
  setCell(next, to, movedPiece);
  return next;
}

export function getQuietMovesForPiece(
  board: CheckersBoard,
  pos: CheckersPos,
  piece: CheckersPiece,
): ResolvedCheckersMove[] {
  const moves: ResolvedCheckersMove[] = [];
  if (!piece.isKing) {
    const dr = getForwardRowDelta(piece.color);
    for (const dc of [-1, 1] as const) {
      const to = { row: pos.row + dr, col: pos.col + dc };
      if (isInsideBoard(to) && getCell(board, to) === null) {
        moves.push({ from: pos, to, isCapture: false, capturedPos: null });
      }
    }
    return moves;
  }

  for (const [dr, dc] of DIAGONAL_DIRECTIONS) {
    for (let step = 1; step < BOARD_SIZE; step += 1) {
      const to = { row: pos.row + dr * step, col: pos.col + dc * step };
      if (!isInsideBoard(to) || getCell(board, to) !== null) {
        break;
      }
      moves.push({ from: pos, to, isCapture: false, capturedPos: null });
    }
  }
  return moves;
}

function getManCaptures(
  board: CheckersBoard,
  pos: CheckersPos,
  color: CheckersColor,
  pendingCaptured: readonly CheckersPos[],
): ResolvedCheckersMove[] {
  const captures: ResolvedCheckersMove[] = [];
  for (const [dr, dc] of DIAGONAL_DIRECTIONS) {
    const mid = { row: pos.row + dr, col: pos.col + dc };
    const land = { row: pos.row + 2 * dr, col: pos.col + 2 * dc };
    if (!isInsideBoard(land) || getCell(board, land) !== null) {
      continue;
    }
    const midPiece = getCell(board, mid);
    if (midPiece && midPiece.color !== color && !hasPos(pendingCaptured, mid)) {
      captures.push({ from: pos, to: land, isCapture: true, capturedPos: mid });
    }
  }
  return captures;
}

function collectEmptyRaySquares(
  board: CheckersBoard,
  origin: CheckersPos,
  dir: readonly [number, number],
  startStep: number,
): CheckersPos[] {
  const [dr, dc] = dir;
  const squares: CheckersPos[] = [];
  for (let step = startStep; step < BOARD_SIZE; step += 1) {
    const cur = { row: origin.row + dr * step, col: origin.col + dc * step };
    if (!isInsideBoard(cur) || getCell(board, cur) !== null) {
      break;
    }
    squares.push(cur);
  }
  return squares;
}

export function getKingRayCaptures(
  board: CheckersBoard,
  pos: CheckersPos,
  color: CheckersColor,
  pendingCaptured: readonly CheckersPos[],
  dir: readonly [number, number],
  filterContinuation: boolean,
): ResolvedCheckersMove[] {
  const [dr, dc] = dir;
  const emptyBefore = collectEmptyRaySquares(board, pos, dir, 1);
  const enemyStep = emptyBefore.length + 1;
  const enemyPos = { row: pos.row + dr * enemyStep, col: pos.col + dc * enemyStep };
  const enemy = getCell(board, enemyPos);

  if (!enemy || enemy.color === color || hasPos(pendingCaptured, enemyPos)) {
    return [];
  }

  const candidates = collectEmptyRaySquares(board, pos, dir, enemyStep + 1);
  if (candidates.length === 0 || !filterContinuation) {
    return candidates.map((to) => ({ from: pos, to, isCapture: true, capturedPos: enemyPos }));
  }

  const nextPending = [...pendingCaptured, enemyPos];
  const kingPiece: CheckersPiece = { color, isKing: true };
  const continuing = candidates.filter((land) =>
    hasAnyRawCaptureFrom(simulateStepBoard(board, pos, land, kingPiece), land, kingPiece, nextPending),
  );
  const chosen = continuing.length > 0 ? continuing : candidates;
  return chosen.map((to) => ({ from: pos, to, isCapture: true, capturedPos: enemyPos }));
}

function hasAnyRawCaptureFrom(
  board: CheckersBoard,
  pos: CheckersPos,
  piece: CheckersPiece,
  pendingCaptured: readonly CheckersPos[],
): boolean {
  if (!piece.isKing) {
    return getManCaptures(board, pos, piece.color, pendingCaptured).length > 0;
  }
  return DIAGONAL_DIRECTIONS.some(
    (dir) => getKingRayCaptures(board, pos, piece.color, pendingCaptured, dir, false).length > 0,
  );
}

export function getCapturesForPiece(
  board: CheckersBoard,
  pos: CheckersPos,
  piece: CheckersPiece,
  pendingCaptured: readonly CheckersPos[],
): ResolvedCheckersMove[] {
  if (!piece.isKing) {
    return getManCaptures(board, pos, piece.color, pendingCaptured);
  }
  return DIAGONAL_DIRECTIONS.flatMap((dir) =>
    getKingRayCaptures(board, pos, piece.color, pendingCaptured, dir, true),
  );
}

export function getLegalResolvedMoves(
  state: Pick<CheckersState, 'board' | 'turnColor' | 'mustContinueFrom' | 'pendingCaptured' | 'result'>,
): { moves: ResolvedCheckersMove[]; hasCapture: boolean } {
  if (state.result !== null) {
    return { moves: [], hasCapture: false };
  }
  if (state.mustContinueFrom) {
    const piece = getCell(state.board, state.mustContinueFrom);
    if (!piece || piece.color !== state.turnColor) {
      return { moves: [], hasCapture: false };
    }
    const moves = getCapturesForPiece(
      state.board,
      state.mustContinueFrom,
      piece,
      state.pendingCaptured,
    );
    return { moves, hasCapture: moves.length > 0 };
  }

  const captures: ResolvedCheckersMove[] = [];
  const quietMoves: ResolvedCheckersMove[] = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      const pos = { row, col };
      const piece = getCell(state.board, pos);
      if (!piece || piece.color !== state.turnColor) {
        continue;
      }
      captures.push(...getCapturesForPiece(state.board, pos, piece, []));
      if (captures.length === 0) {
        quietMoves.push(...getQuietMovesForPiece(state.board, pos, piece));
      }
    }
  }
  return captures.length > 0
    ? { moves: captures, hasCapture: true }
    : { moves: quietMoves, hasCapture: false };
}

export function toLegalMoves(resolved: readonly ResolvedCheckersMove[]): CheckersLegalMove[] {
  return resolved.map(({ from, to, isCapture }) => ({ from, to, isCapture }));
}
