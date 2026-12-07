import type { ParticipantRole } from '../../types';
import { clonePoints } from './board';
import { getLegalBackgammonMoves } from './moves';
import type { BackgammonColor, BackgammonState, BackgammonView } from './types';

function resolveViewerColor(
  state: BackgammonState,
  viewerId: string,
  role: ParticipantRole,
): BackgammonColor | null {
  if (role !== 'player') {
    return null;
  }
  if (state.players.white.id === viewerId) return 'white';
  if (state.players.black.id === viewerId) return 'black';
  return null;
}

export function getBackgammonView(
  state: BackgammonState,
  viewerId: string,
  role: ParticipantRole,
): BackgammonView {
  const myColor = resolveViewerColor(state, viewerId, role);
  const isActiveViewer = myColor !== null && myColor === state.turnColor && state.result === null;

  return {
    variant: state.variant,
    points: clonePoints(state.points),
    bar: { ...state.bar },
    borneOff: { ...state.borneOff },
    players: {
      white: { ...state.players.white },
      black: { ...state.players.black },
    },
    myColor,
    turnColor: state.turnColor,
    phase: state.phase,
    dice: state.dice ? [state.dice[0], state.dice[1]] : null,
    remainingDice: [...state.remainingDice],
    canRoll: isActiveViewer && state.phase === 'roll',
    legalMoves: isActiveViewer && state.phase === 'move' ? getLegalBackgammonMoves(state) : [],
    lastActionUk: state.lastActionUk,
    result: state.result ? { ...state.result } : null,
  };
}
