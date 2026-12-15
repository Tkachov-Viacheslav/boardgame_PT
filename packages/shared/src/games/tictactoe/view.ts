import type { TicTacToeMark, TicTacToeState, TicTacToeView } from './types';

export function getTicTacToeView(state: TicTacToeState, viewerId: string): TicTacToeView {
  const myMark: TicTacToeMark | null =
    state.players.X.id === viewerId
      ? 'X'
      : state.players.O.id === viewerId
        ? 'O'
        : null;

  return {
    variant: state.variant,
    boardSize: state.boardSize,
    winLength: state.winLength,
    board: state.board.map((row) => [...row]),
    players: {
      X: { ...state.players.X },
      O: { ...state.players.O },
    },
    turnMark: state.turnMark,
    turnPlayerId: state.players[state.turnMark].id,
    myMark,
    moveCount: state.moveCount,
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    winningLine: state.winningLine.map((coord) => ({ ...coord })),
    result: state.result ? { ...state.result } : null,
  };
}
