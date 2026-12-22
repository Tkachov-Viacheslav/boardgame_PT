import type {
  GameResult,
  MoveValidation,
  PlayerInfo,
  PlayerRemovedOutcome,
} from '../../types';
import {
  REVERSI_BOARD_SIZE,
  type ReversiCell,
  type ReversiColor,
  type ReversiConfig,
  type ReversiCoord,
  type ReversiCounts,
  type ReversiLegalMove,
  type ReversiMove,
  type ReversiPlayerInfo,
  type ReversiState,
} from './types';

const DIRECTIONS: readonly (readonly [number, number])[] = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

export function getOpponentReversiColor(color: ReversiColor): ReversiColor {
  return color === 'black' ? 'white' : 'black';
}

export function isInsideReversiBoard(row: number, col: number): boolean {
  return row >= 0 && row < REVERSI_BOARD_SIZE && col >= 0 && col < REVERSI_BOARD_SIZE;
}

export function createInitialReversiBoard(): ReversiCell[][] {
  const board: ReversiCell[][] = Array.from({ length: REVERSI_BOARD_SIZE }, () =>
    Array<ReversiCell>(REVERSI_BOARD_SIZE).fill(null),
  );
  board[3]![3] = 'white';
  board[3]![4] = 'black';
  board[4]![3] = 'black';
  board[4]![4] = 'white';
  return board;
}

export function cloneReversiBoard(
  board: readonly (readonly ReversiCell[])[],
): ReversiCell[][] {
  return board.map((row) => [...row]);
}

export function countReversiDiscs(
  board: readonly (readonly ReversiCell[])[],
): ReversiCounts {
  let black = 0;
  let white = 0;
  for (let row = 0; row < REVERSI_BOARD_SIZE; row += 1) {
    for (let col = 0; col < REVERSI_BOARD_SIZE; col += 1) {
      const cell = board[row]?.[col];
      if (cell === 'black') black += 1;
      else if (cell === 'white') white += 1;
    }
  }
  return { black, white };
}

export function getFlippedDiscsForMove(
  board: readonly (readonly ReversiCell[])[],
  row: number,
  col: number,
  color: ReversiColor,
): ReversiCoord[] {
  if (!isInsideReversiBoard(row, col) || board[row]?.[col] !== null) {
    return [];
  }
  const opponent = getOpponentReversiColor(color);
  const flipped: ReversiCoord[] = [];

  for (const [dr, dc] of DIRECTIONS) {
    const line: ReversiCoord[] = [];
    let r = row + dr;
    let c = col + dc;

    while (isInsideReversiBoard(r, c) && board[r]?.[c] === opponent) {
      line.push({ row: r, col: c });
      r += dr;
      c += dc;
    }

    if (line.length > 0 && isInsideReversiBoard(r, c) && board[r]?.[c] === color) {
      flipped.push(...line);
    }
  }

  return flipped;
}

export function getLegalReversiMoves(
  board: readonly (readonly ReversiCell[])[],
  color: ReversiColor,
): ReversiLegalMove[] {
  const moves: ReversiLegalMove[] = [];
  for (let row = 0; row < REVERSI_BOARD_SIZE; row += 1) {
    for (let col = 0; col < REVERSI_BOARD_SIZE; col += 1) {
      if (board[row]?.[col] !== null) continue;
      const flipped = getFlippedDiscsForMove(board, row, col, color);
      if (flipped.length > 0) {
        moves.push({ row, col, flipped });
      }
    }
  }
  return moves;
}

export function applyMoveToReversiBoard(
  board: readonly (readonly ReversiCell[])[],
  row: number,
  col: number,
  color: ReversiColor,
  flipped: readonly ReversiCoord[],
): ReversiCell[][] {
  const next = cloneReversiBoard(board);
  next[row]![col] = color;
  for (const coord of flipped) {
    next[coord.row]![coord.col] = color;
  }
  return next;
}

export function createInitialReversiState(
  players: PlayerInfo[],
  config: ReversiConfig,
): ReversiState {
  if (players.length !== 2) {
    throw new Error('Для гри в Реверсі потрібно рівно 2 гравці');
  }
  const [first, second] = players;
  if (!first || !second) {
    throw new Error('Некоректний список гравців для Реверсі');
  }
  return {
    config,
    anti: config.anti,
    board: createInitialReversiBoard(),
    players: {
      black: { ...first, color: 'black' },
      white: { ...second, color: 'white' },
    },
    turnColor: 'black',
    moveCount: 0,
    lastMove: null,
    lastSkippedColor: null,
    result: null,
  };
}

export function validateReversiMove(
  state: ReversiState,
  playerId: string,
  move: ReversiMove,
): MoveValidation {
  if (state.result) {
    return { valid: false, reasonUk: 'Партія вже завершена' };
  }
  if (state.players[state.turnColor].id !== playerId) {
    return { valid: false, reasonUk: 'Зараз хід іншого гравця' };
  }
  if (!isInsideReversiBoard(move.row, move.col)) {
    return { valid: false, reasonUk: 'Клітинка за межами дошки' };
  }
  if (state.board[move.row]?.[move.col] !== null) {
    return { valid: false, reasonUk: 'Ця клітинка вже зайнята' };
  }
  const flipped = getFlippedDiscsForMove(state.board, move.row, move.col, state.turnColor);
  if (flipped.length === 0) {
    return { valid: false, reasonUk: 'Хід має перевернути щонайменше одну фішку суперника' };
  }
  return { valid: true };
}

export function buildReversiResult(
  players: Record<ReversiColor, ReversiPlayerInfo>,
  counts: ReversiCounts,
  anti: boolean,
): GameResult {
  if (counts.black === counts.white) {
    return {
      status: 'draw',
      reasonUk: `Нічия з рахунком ${counts.black}:${counts.white}`,
    };
  }

  const blackWins = anti ? counts.black < counts.white : counts.black > counts.white;
  const winnerColor: ReversiColor = blackWins ? 'black' : 'white';
  const loserColor = getOpponentReversiColor(winnerColor);
  const winner = players[winnerColor];
  const loser = players[loserColor];
  const winnerScore = counts[winnerColor];
  const loserScore = counts[loserColor];

  const reasonUk = anti
    ? `Антиреверсі: ${winner.nickname} переміг із меншою кількістю фішок (${winnerScore}:${loserScore})`
    : `${winner.nickname} переміг із рахунком ${winnerScore}:${loserScore}`;

  return {
    status: 'win',
    winnerId: winner.id,
    loserId: loser.id,
    reasonUk,
  };
}

export function applyReversiMove(
  state: ReversiState,
  playerId: string,
  move: ReversiMove,
): ReversiState {
  const validation = validateReversiMove(state, playerId, move);
  if (!validation.valid) {
    throw new Error(validation.reasonUk);
  }

  const color = state.turnColor;
  const opponent = getOpponentReversiColor(color);
  const flipped = getFlippedDiscsForMove(state.board, move.row, move.col, color);
  const board = applyMoveToReversiBoard(state.board, move.row, move.col, color, flipped);
  const moveCount = state.moveCount + 1;
  const lastMove = { row: move.row, col: move.col, color, flipped };

  if (getLegalReversiMoves(board, opponent).length > 0) {
    return {
      ...state,
      board,
      turnColor: opponent,
      moveCount,
      lastMove,
      lastSkippedColor: null,
    };
  }

  if (getLegalReversiMoves(board, color).length > 0) {
    return {
      ...state,
      board,
      turnColor: color,
      moveCount,
      lastMove,
      lastSkippedColor: opponent,
    };
  }

  const counts = countReversiDiscs(board);
  return {
    ...state,
    board,
    moveCount,
    lastMove,
    lastSkippedColor: null,
    result: buildReversiResult(state.players, counts, state.anti),
  };
}

export function handleReversiPlayerRemoved(
  state: ReversiState,
  playerId: string,
): PlayerRemovedOutcome<ReversiState> {
  if (state.result) {
    return { nextState: state };
  }
  const removedColor: ReversiColor | null =
    state.players.black.id === playerId
      ? 'black'
      : state.players.white.id === playerId
        ? 'white'
        : null;

  if (!removedColor) {
    return { nextState: state };
  }

  const winner = state.players[getOpponentReversiColor(removedColor)];
  const reasonUk = `Суперник залишив кімнату. Перемога дістається ${winner.nickname}`;

  return {
    nextState: {
      ...state,
      result: {
        status: 'win',
        winnerId: winner.id,
        loserId: playerId,
        reasonUk,
      },
    },
    noticeUk: reasonUk,
  };
}
