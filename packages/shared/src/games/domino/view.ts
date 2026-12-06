import type { ParticipantRole } from '../../types';
import { handPipSum } from './deck';
import { getPlayableMoves } from './rules';
import type {
  DominoLegalActions,
  DominoPlayerView,
  DominoState,
  DominoView,
} from './types';

const EMPTY_LEGAL_ACTIONS: DominoLegalActions = {
  playableMoves: [],
  canDraw: false,
  canPass: false,
};

function buildLegalActions(
  state: DominoState,
  viewerId: string,
  role: ParticipantRole,
): DominoLegalActions {
  if (role !== 'player' || state.result !== null || state.activePlayerId !== viewerId) {
    return EMPTY_LEGAL_ACTIONS;
  }
  const viewer = state.players.find((player) => player.id === viewerId && !player.isRemoved);
  if (!viewer) {
    return EMPTY_LEGAL_ACTIONS;
  }
  const playableMoves = getPlayableMoves(viewer.hand, state.leftEnd, state.rightEnd);
  return {
    playableMoves,
    canDraw: playableMoves.length === 0 && state.boneyard.length > 0,
    canPass: playableMoves.length === 0 && state.boneyard.length === 0,
  };
}

export function getDominoView(
  state: DominoState,
  viewerId: string,
  role: ParticipantRole,
): DominoView {
  const viewerPlayer =
    role === 'player'
      ? state.players.find((player) => player.id === viewerId && !player.isRemoved)
      : undefined;

  const players: DominoPlayerView[] = state.players.map((player) => ({
    id: player.id,
    nickname: player.nickname,
    avatarSeed: player.avatarSeed,
    seatIndex: player.seatIndex,
    tileCount: player.hand.length,
    isActiveTurn:
      state.result === null && state.activePlayerId === player.id && !player.isRemoved,
    isRemoved: player.isRemoved,
    finalPipSum: state.result !== null && !player.isRemoved ? handPipSum(player.hand) : null,
  }));

  return {
    myHand: viewerPlayer ? viewerPlayer.hand.map((tile) => ({ ...tile })) : [],
    players,
    chain: state.chain.map((tile) => ({ ...tile })),
    leftEnd: state.leftEnd,
    rightEnd: state.rightEnd,
    boneyardCount: state.boneyard.length,
    activePlayerId: state.activePlayerId,
    lastActionUk: state.lastActionUk,
    legalActions: buildLegalActions(state, viewerId, role),
    result: state.result ? { ...state.result } : null,
  };
}
