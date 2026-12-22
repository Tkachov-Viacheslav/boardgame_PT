import { countReversiDiscs, getLegalReversiMoves } from './rules';
import type { ReversiColor, ReversiState, ReversiView } from './types';

export function getReversiView(state: ReversiState, viewerId: string): ReversiView {
  const myColor: ReversiColor | null =
    state.players.black.id === viewerId
      ? 'black'
      : state.players.white.id === viewerId
        ? 'white'
        : null;

  const counts = countReversiDiscs(state.board);
  const canSeeMoves = state.result === null && myColor === state.turnColor;
  const legalMoves = canSeeMoves
    ? getLegalReversiMoves(state.board, state.turnColor).map((move) => ({
        row: move.row,
        col: move.col,
        flipped: move.flipped.map((coord) => ({ ...coord })),
      }))
    : [];

  return {
    anti: state.anti,
    board: state.board.map((row) => [...row]),
    players: {
      black: { ...state.players.black, discCount: counts.black },
      white: { ...state.players.white, discCount: counts.white },
    },
    turnColor: state.turnColor,
    activePlayerId: state.players[state.turnColor].id,
    myColor,
    moveCount: state.moveCount,
    lastMove: state.lastMove
      ? {
          row: state.lastMove.row,
          col: state.lastMove.col,
          color: state.lastMove.color,
          flipped: state.lastMove.flipped.map((coord) => ({ ...coord })),
        }
      : null,
    lastSkippedColor: state.lastSkippedColor,
    legalMoves,
    result: state.result ? { ...state.result } : null,
  };
}
