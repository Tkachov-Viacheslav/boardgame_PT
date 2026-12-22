import { countPiecesInTarget, getLegalCornersMoves } from './rules';
import {
  CORNERS_PIECES_PER_PLAYER,
  type CornersColor,
  type CornersState,
  type CornersView,
} from './types';

export function getCornersView(state: CornersState, viewerId: string): CornersView {
  const myColor: CornersColor | null =
    state.players.white.id === viewerId
      ? 'white'
      : state.players.black.id === viewerId
        ? 'black'
        : null;

  const whiteInTarget = countPiecesInTarget(state.board, 'white');
  const blackInTarget = countPiecesInTarget(state.board, 'black');
  const canSeeMoves = state.result === null && myColor === state.turnColor;
  const legalMoves = canSeeMoves
    ? getLegalCornersMoves(state.board, state.turnColor, state.diagonal)
    : [];

  return {
    diagonal: state.diagonal,
    board: state.board.map((row) => [...row]),
    players: {
      white: {
        ...state.players.white,
        inTargetCount: whiteInTarget,
        totalPieces: CORNERS_PIECES_PER_PLAYER,
      },
      black: {
        ...state.players.black,
        inTargetCount: blackInTarget,
        totalPieces: CORNERS_PIECES_PER_PLAYER,
      },
    },
    turnColor: state.turnColor,
    activePlayerId: state.players[state.turnColor].id,
    myColor,
    moveCount: state.moveCount,
    whitePendingEqualizer: state.whiteFinishedAtMove !== null && state.result === null,
    lastMove: state.lastMove
      ? {
          from: { ...state.lastMove.from },
          to: { ...state.lastMove.to },
          path: state.lastMove.path.map((c) => ({ ...c })),
          color: state.lastMove.color,
          isJump: state.lastMove.isJump,
        }
      : null,
    legalMoves,
    result: state.result ? { ...state.result } : null,
  };
}
