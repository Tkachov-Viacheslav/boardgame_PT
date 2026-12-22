import type {
  GameResult,
  MoveValidation,
  PlayerInfo,
  PlayerRemovedOutcome,
} from '../../types';
import {
  CORNERS_BOARD_SIZE,
  CORNERS_HOME_SIZE,
  CORNERS_MAX_HALF_MOVES,
  CORNERS_PIECES_PER_PLAYER,
  type CornersCell,
  type CornersColor,
  type CornersConfig,
  type CornersCoord,
  type CornersLegalMove,
  type CornersMove,
  type CornersState,
} from './types';

const ORTHOGONAL_DIRS: readonly (readonly [number, number])[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const ALL_DIRS: readonly (readonly [number, number])[] = [
  ...ORTHOGONAL_DIRS,
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

export function getOpponentCornersColor(color: CornersColor): CornersColor {
  return color === 'white' ? 'black' : 'white';
}

export function isInsideCornersBoard(row: number, col: number): boolean {
  return row >= 0 && row < CORNERS_BOARD_SIZE && col >= 0 && col < CORNERS_BOARD_SIZE;
}

export function isWhiteHomeCell(row: number, col: number): boolean {
  return (
    row >= CORNERS_BOARD_SIZE - CORNERS_HOME_SIZE &&
    row < CORNERS_BOARD_SIZE &&
    col >= 0 &&
    col < CORNERS_HOME_SIZE
  );
}

export function isBlackHomeCell(row: number, col: number): boolean {
  return (
    row >= 0 &&
    row < CORNERS_HOME_SIZE &&
    col >= CORNERS_BOARD_SIZE - CORNERS_HOME_SIZE &&
    col < CORNERS_BOARD_SIZE
  );
}

export function isTargetHomeCell(color: CornersColor, row: number, col: number): boolean {
  return color === 'white' ? isBlackHomeCell(row, col) : isWhiteHomeCell(row, col);
}

export function isOwnHomeCell(color: CornersColor, row: number, col: number): boolean {
  return color === 'white' ? isWhiteHomeCell(row, col) : isBlackHomeCell(row, col);
}

export function createInitialCornersBoard(): CornersCell[][] {
  const board: CornersCell[][] = Array.from({ length: CORNERS_BOARD_SIZE }, () =>
    Array<CornersCell>(CORNERS_BOARD_SIZE).fill(null),
  );
  for (let r = 0; r < CORNERS_BOARD_SIZE; r += 1) {
    for (let c = 0; c < CORNERS_BOARD_SIZE; c += 1) {
      if (isWhiteHomeCell(r, c)) {
        board[r]![c] = 'white';
      } else if (isBlackHomeCell(r, c)) {
        board[r]![c] = 'black';
      }
    }
  }
  return board;
}

export function cloneCornersBoard(board: readonly (readonly CornersCell[])[]): CornersCell[][] {
  return board.map((row) => [...row]);
}

export function countPiecesInTarget(
  board: readonly (readonly CornersCell[])[],
  color: CornersColor,
): number {
  let count = 0;
  for (let r = 0; r < CORNERS_BOARD_SIZE; r += 1) {
    for (let c = 0; c < CORNERS_BOARD_SIZE; c += 1) {
      if (board[r]?.[c] === color && isTargetHomeCell(color, r, c)) {
        count += 1;
      }
    }
  }
  return count;
}

export function getLegalMovesForPiece(
  board: readonly (readonly CornersCell[])[],
  from: CornersCoord,
  diagonal: boolean,
): CornersLegalMove[] {
  const dirs = diagonal ? ALL_DIRS : ORTHOGONAL_DIRS;
  const moves: CornersLegalMove[] = [];

  // Прості кроки на сусідню вільну клітинку
  for (const [dr, dc] of dirs) {
    const nr = from.row + dr;
    const nc = from.col + dc;
    if (isInsideCornersBoard(nr, nc) && board[nr]?.[nc] === null) {
      moves.push({
        from: { ...from },
        to: { row: nr, col: nc },
        path: [{ ...from }, { row: nr, col: nc }],
        isJump: false,
      });
    }
  }

  // Ланцюгові стрибки через будь-яку фішку (BFS для найкоротшого шляху)
  const visited = new Set<number>([from.row * CORNERS_BOARD_SIZE + from.col]);
  const queue: { coord: CornersCoord; path: CornersCoord[] }[] = [
    { coord: { ...from }, path: [{ ...from }] },
  ];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const [dr, dc] of dirs) {
      const midR = current.coord.row + dr;
      const midC = current.coord.col + dc;
      const landR = current.coord.row + dr * 2;
      const landC = current.coord.col + dc * 2;
      if (!isInsideCornersBoard(landR, landC)) continue;
      if (board[midR]?.[midC] === null) continue;
      if (board[landR]?.[landC] !== null) continue;
      const key = landR * CORNERS_BOARD_SIZE + landC;
      if (visited.has(key)) continue;

      visited.add(key);
      const nextCoord = { row: landR, col: landC };
      const nextPath = [...current.path, nextCoord];
      moves.push({
        from: { ...from },
        to: nextCoord,
        path: nextPath,
        isJump: true,
      });
      queue.push({ coord: nextCoord, path: nextPath });
    }
  }

  return moves;
}

export function getLegalCornersMoves(
  board: readonly (readonly CornersCell[])[],
  color: CornersColor,
  diagonal: boolean,
): CornersLegalMove[] {
  const allMoves: CornersLegalMove[] = [];
  for (let r = 0; r < CORNERS_BOARD_SIZE; r += 1) {
    for (let c = 0; c < CORNERS_BOARD_SIZE; c += 1) {
      if (board[r]?.[c] === color) {
        allMoves.push(...getLegalMovesForPiece(board, { row: r, col: c }, diagonal));
      }
    }
  }
  return allMoves;
}

export function applyMoveToCornersBoard(
  board: readonly (readonly CornersCell[])[],
  from: CornersCoord,
  to: CornersCoord,
): CornersCell[][] {
  const next = cloneCornersBoard(board);
  const piece = next[from.row]![from.col]!;
  next[from.row]![from.col] = null;
  next[to.row]![to.col] = piece;
  return next;
}

export function createInitialCornersState(
  players: PlayerInfo[],
  config: CornersConfig,
): CornersState {
  if (players.length !== 2) {
    throw new Error('Для гри «Куточки» потрібно рівно 2 гравці');
  }
  const [first, second] = players;
  return {
    config: { diagonal: config.diagonal },
    diagonal: config.diagonal,
    board: createInitialCornersBoard(),
    players: {
      white: { ...first!, color: 'white' },
      black: { ...second!, color: 'black' },
    },
    turnColor: 'white',
    moveCount: 0,
    whiteFinishedAtMove: null,
    lastMove: null,
    result: null,
  };
}

export function findMatchingLegalMove(
  state: CornersState,
  move: CornersMove,
): CornersLegalMove | null {
  const piece = state.board[move.from.row]?.[move.from.col];
  if (piece !== state.turnColor) return null;
  const moves = getLegalMovesForPiece(state.board, move.from, state.diagonal);
  return moves.find((m) => m.to.row === move.to.row && m.to.col === move.to.col) ?? null;
}

export function validateCornersMove(
  state: CornersState,
  playerId: string,
  move: CornersMove,
): MoveValidation {
  if (state.result) {
    return { valid: false, reasonUk: 'Партію вже завершено' };
  }
  const activePlayer = state.players[state.turnColor];
  if (activePlayer.id !== playerId) {
    return { valid: false, reasonUk: 'Зараз хід суперника' };
  }
  if (!findMatchingLegalMove(state, move)) {
    return { valid: false, reasonUk: 'Неможливий хід у «Куточках»' };
  }
  return { valid: true };
}

function buildGameResult(
  state: CornersState,
  nextBoard: CornersCell[][],
  nextMoveCount: number,
  moverColor: CornersColor,
  whiteFinishedAtMove: number | null,
): { result: GameResult | null; nextWhiteFinishedAtMove: number | null } {
  const whiteInTarget = countPiecesInTarget(nextBoard, 'white');
  const blackInTarget = countPiecesInTarget(nextBoard, 'black');
  const whiteDone = whiteInTarget === CORNERS_PIECES_PER_PLAYER;
  const blackDone = blackInTarget === CORNERS_PIECES_PER_PLAYER;

  if (moverColor === 'white') {
    if (whiteDone) {
      // Білі завели всі фішки — чорні мають право на 1 відповідний хід
      return { result: null, nextWhiteFinishedAtMove: nextMoveCount };
    }
    return { result: null, nextWhiteFinishedAtMove: whiteFinishedAtMove };
  }

  // Хід чорних завершив повний раунд
  if (whiteFinishedAtMove !== null) {
    if (blackDone) {
      return {
        result: {
          status: 'draw',
          reasonUk: 'Нічия! Обидва гравці завели всі фішки за однакову кількість ходів',
        },
        nextWhiteFinishedAtMove: whiteFinishedAtMove,
      };
    }
    return {
      result: {
        status: 'win',
        winnerId: state.players.white.id,
        loserId: state.players.black.id,
        reasonUk: `${state.players.white.nickname} переміг — усі 9 білих фішок у куті суперника!`,
      },
      nextWhiteFinishedAtMove: whiteFinishedAtMove,
    };
  }

  if (blackDone) {
    return {
      result: {
        status: 'win',
        winnerId: state.players.black.id,
        loserId: state.players.white.id,
        reasonUk: `${state.players.black.nickname} переміг — усі 9 чорних фішок у куті суперника!`,
      },
      nextWhiteFinishedAtMove: null,
    };
  }

  if (nextMoveCount >= CORNERS_MAX_HALF_MOVES) {
    return {
      result: {
        status: 'draw',
        reasonUk: 'Нічия за лімітом ходів',
      },
      nextWhiteFinishedAtMove: null,
    };
  }

  return { result: null, nextWhiteFinishedAtMove: null };
}

export function applyCornersMove(
  state: CornersState,
  playerId: string,
  move: CornersMove,
): CornersState {
  const legal = findMatchingLegalMove(state, move);
  if (!legal || state.players[state.turnColor].id !== playerId || state.result) {
    throw new Error('Некоректний хід у «Куточках»');
  }

  const nextBoard = applyMoveToCornersBoard(state.board, legal.from, legal.to);
  const nextMoveCount = state.moveCount + 1;
  const moverColor = state.turnColor;
  const { result, nextWhiteFinishedAtMove } = buildGameResult(
    state,
    nextBoard,
    nextMoveCount,
    moverColor,
    state.whiteFinishedAtMove,
  );

  return {
    ...state,
    board: nextBoard,
    turnColor: getOpponentCornersColor(moverColor),
    moveCount: nextMoveCount,
    whiteFinishedAtMove: nextWhiteFinishedAtMove,
    lastMove: {
      from: { ...legal.from },
      to: { ...legal.to },
      path: legal.path.map((c) => ({ ...c })),
      color: moverColor,
      isJump: legal.isJump,
    },
    result,
  };
}

export function handleCornersPlayerRemoved(
  state: CornersState,
  playerId: string,
): PlayerRemovedOutcome<CornersState> {
  if (state.result) return { nextState: state };
  const remaining =
    state.players.white.id === playerId ? state.players.black : state.players.white;
  const reasonUk = `${remaining.nickname} переміг — суперник покинув партію`;
  return {
    nextState: {
      ...state,
      result: {
        status: 'win',
        winnerId: remaining.id,
        loserId: playerId,
        reasonUk,
      },
    },
    noticeUk: reasonUk,
  };
}
