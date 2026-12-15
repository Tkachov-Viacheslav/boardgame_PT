import type {
  MoveValidation,
  PlayerInfo,
  PlayerRemovedOutcome,
} from '../../types';
import {
  TICTACTOE_VARIANT_SPECS,
  type TicTacToeCell,
  type TicTacToeConfig,
  type TicTacToeCoord,
  type TicTacToeMark,
  type TicTacToeMove,
  type TicTacToeState,
} from './types';

const AXES: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export function getOpponentMark(mark: TicTacToeMark): TicTacToeMark {
  return mark === 'X' ? 'O' : 'X';
}

export function createEmptyTicTacToeBoard(size: number): TicTacToeCell[][] {
  return Array.from({ length: size }, () => Array<TicTacToeCell>(size).fill(null));
}

export function cloneTicTacToeBoard(board: TicTacToeCell[][]): TicTacToeCell[][] {
  return board.map((row) => [...row]);
}

export function createInitialTicTacToeState(
  players: PlayerInfo[],
  config: TicTacToeConfig,
): TicTacToeState {
  if (players.length !== 2) {
    throw new Error('Для гри в Хрестики-нулики потрібно рівно 2 гравці');
  }
  const [first, second] = players;
  if (!first || !second) {
    throw new Error('Некоректний список гравців для Хрестиків-нуликів');
  }
  const spec = TICTACTOE_VARIANT_SPECS[config.variant];
  return {
    config,
    variant: config.variant,
    boardSize: spec.boardSize,
    winLength: spec.winLength,
    board: createEmptyTicTacToeBoard(spec.boardSize),
    players: {
      X: { ...first, mark: 'X' },
      O: { ...second, mark: 'O' },
    },
    turnMark: 'X',
    moveCount: 0,
    lastMove: null,
    winningLine: [],
    result: null,
  };
}

export function findTicTacToeWinningLine(
  board: TicTacToeCell[][],
  row: number,
  col: number,
  mark: TicTacToeMark,
  winLength: number,
): TicTacToeCoord[] {
  const size = board.length;
  for (const [dr, dc] of AXES) {
    const line: TicTacToeCoord[] = [{ row, col }];

    for (let step = 1; step < winLength; step += 1) {
      const r = row + dr * step;
      const c = col + dc * step;
      if (r < 0 || r >= size || c < 0 || c >= size || board[r]?.[c] !== mark) break;
      line.push({ row: r, col: c });
    }
    for (let step = 1; step < winLength; step += 1) {
      const r = row - dr * step;
      const c = col - dc * step;
      if (r < 0 || r >= size || c < 0 || c >= size || board[r]?.[c] !== mark) break;
      line.unshift({ row: r, col: c });
    }

    if (line.length >= winLength) {
      return line;
    }
  }
  return [];
}

export function validateTicTacToeMove(
  state: TicTacToeState,
  playerId: string,
  move: TicTacToeMove,
): MoveValidation {
  if (state.result) {
    return { valid: false, reasonUk: 'Партія вже завершена' };
  }
  const activePlayer = state.players[state.turnMark];
  if (activePlayer.id !== playerId) {
    return { valid: false, reasonUk: 'Зараз хід іншого гравця' };
  }
  if (
    move.row < 0 ||
    move.row >= state.boardSize ||
    move.col < 0 ||
    move.col >= state.boardSize
  ) {
    return { valid: false, reasonUk: 'Клітинка за межами поля' };
  }
  if (state.board[move.row]?.[move.col] !== null) {
    return { valid: false, reasonUk: 'Ця клітинка вже зайнята' };
  }
  return { valid: true };
}

export function applyTicTacToeMove(
  state: TicTacToeState,
  playerId: string,
  move: TicTacToeMove,
): TicTacToeState {
  const validation = validateTicTacToeMove(state, playerId, move);
  if (!validation.valid) {
    throw new Error(validation.reasonUk);
  }

  const mark = state.turnMark;
  const board = cloneTicTacToeBoard(state.board);
  board[move.row]![move.col] = mark;

  const moveCount = state.moveCount + 1;
  const winningLine = findTicTacToeWinningLine(
    board,
    move.row,
    move.col,
    mark,
    state.winLength,
  );
  const totalCells = state.boardSize * state.boardSize;

  if (winningLine.length >= state.winLength) {
    const winner = state.players[mark];
    const loser = state.players[getOpponentMark(mark)];
    return {
      ...state,
      board,
      moveCount,
      lastMove: { row: move.row, col: move.col },
      winningLine,
      result: {
        status: 'win',
        winnerId: winner.id,
        loserId: loser.id,
        reasonUk: `${winner.nickname} зібрав ${state.winLength} у ряд (${mark === 'X' ? 'Хрестики' : 'Нулики'})`,
      },
    };
  }

  if (moveCount >= totalCells) {
    return {
      ...state,
      board,
      moveCount,
      lastMove: { row: move.row, col: move.col },
      winningLine: [],
      result: {
        status: 'draw',
        reasonUk: 'Усі клітинки заповнені — нічия',
      },
    };
  }

  return {
    ...state,
    board,
    moveCount,
    turnMark: getOpponentMark(mark),
    lastMove: { row: move.row, col: move.col },
    winningLine: [],
  };
}

export function handleTicTacToePlayerRemoved(
  state: TicTacToeState,
  playerId: string,
): PlayerRemovedOutcome<TicTacToeState> {
  if (state.result) {
    return { nextState: state };
  }
  const removedMark: TicTacToeMark | null =
    state.players.X.id === playerId
      ? 'X'
      : state.players.O.id === playerId
        ? 'O'
        : null;
  if (!removedMark) {
    return { nextState: state };
  }
  const winner = state.players[getOpponentMark(removedMark)];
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
