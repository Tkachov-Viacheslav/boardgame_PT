import type { TimeoutOrSkipOutcome } from '../../types';
import {
  applyTicTacToeMove,
  findTicTacToeWinningLine,
  getOpponentMark,
} from './rules';
import type { TicTacToeCoord, TicTacToeMark, TicTacToeMove, TicTacToeState } from './types';

function findImmediateWinCell(
  state: TicTacToeState,
  mark: TicTacToeMark,
): TicTacToeCoord | null {
  for (let row = 0; row < state.boardSize; row += 1) {
    for (let col = 0; col < state.boardSize; col += 1) {
      if (state.board[row]?.[col] !== null) continue;
      state.board[row]![col] = mark;
      const win = findTicTacToeWinningLine(state.board, row, col, mark, state.winLength);
      state.board[row]![col] = null;
      if (win.length >= state.winLength) {
        return { row, col };
      }
    }
  }
  return null;
}

function hasOccupiedNeighbor(state: TicTacToeState, row: number, col: number): boolean {
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < state.boardSize && c >= 0 && c < state.boardSize) {
        if (state.board[r]?.[c] !== null) return true;
      }
    }
  }
  return false;
}

export function chooseTicTacToeBotMove(state: TicTacToeState): TicTacToeMove | null {
  if (state.result) return null;

  const myWin = findImmediateWinCell(state, state.turnMark);
  if (myWin) return { type: 'place', ...myWin };

  const blockWin = findImmediateWinCell(state, getOpponentMark(state.turnMark));
  if (blockWin) return { type: 'place', ...blockWin };

  const center = Math.floor(state.boardSize / 2);
  if (state.board[center]?.[center] === null) {
    return { type: 'place', row: center, col: center };
  }

  let fallback: TicTacToeCoord | null = null;
  for (let row = 0; row < state.boardSize; row += 1) {
    for (let col = 0; col < state.boardSize; col += 1) {
      if (state.board[row]?.[col] !== null) continue;
      if (!fallback) fallback = { row, col };
      if (hasOccupiedNeighbor(state, row, col)) {
        return { type: 'place', row, col };
      }
    }
  }

  return fallback ? { type: 'place', ...fallback } : null;
}

export function applyTicTacToeTimeoutOrSkip(
  state: TicTacToeState,
  playerId: string,
): TimeoutOrSkipOutcome<TicTacToeState> {
  if (state.result || state.players[state.turnMark].id !== playerId) {
    return { nextState: state, noticeUk: 'Хід не виконано' };
  }
  const move = chooseTicTacToeBotMove(state);
  if (!move) {
    return { nextState: state, noticeUk: 'Немає вільних клітинок для автоходу' };
  }
  const player = state.players[state.turnMark];
  return {
    nextState: applyTicTacToeMove(state, playerId, move),
    noticeUk: `Автохід за ${player.nickname} через завершення часу`,
  };
}

export function getTicTacToeTimerTargetPlayerId(state: TicTacToeState): string | null {
  if (state.result) {
    return null;
  }
  return state.players[state.turnMark].id;
}
