import type { ParticipantRole } from '../../types';
import { canJumpInUnoCard, canPlayUnoCard, getTopDiscardCard } from './deck';
import type { UnoLegalActions, UnoPlayerView, UnoState, UnoView } from './types';

const EMPTY_LEGAL_ACTIONS: UnoLegalActions = {
  playableCardIds: [],
  jumpInCardIds: [],
  canDraw: false,
  canPass: false,
  canCallUno: false,
  catchablePlayerIds: [],
};

export function computeUnoLegalActions(
  state: UnoState,
  viewerId: string,
  role: ParticipantRole,
): UnoLegalActions {
  if (role !== 'player' || state.result !== null) {
    return {
      ...EMPTY_LEGAL_ACTIONS,
      playableCardIds: [],
      jumpInCardIds: [],
      catchablePlayerIds: [],
    };
  }

  const viewer = state.players.find((item) => item.id === viewerId);
  if (!viewer || viewer.isRemoved) {
    return {
      ...EMPTY_LEGAL_ACTIONS,
      playableCardIds: [],
      jumpInCardIds: [],
      catchablePlayerIds: [],
    };
  }

  const isMyTurn = state.activePlayerId === viewer.id;
  const playableCardIds = isMyTurn
    ? viewer.hand.filter((card) => canPlayUnoCard(state, card)).map((card) => card.id)
    : [];
  const jumpInCardIds = !isMyTurn
    ? viewer.hand.filter((card) => canJumpInUnoCard(state, card)).map((card) => card.id)
    : [];

  const canDraw = isMyTurn && state.drawnPlayableCardId === null;
  const canPass = isMyTurn && state.drawnPlayableCardId !== null;
  const canCallUno =
    !viewer.calledUno && ((isMyTurn && viewer.hand.length === 2) || viewer.hand.length === 1);

  const catchablePlayerIds = state.players
    .filter(
      (player) =>
        player.id !== viewer.id &&
        !player.isRemoved &&
        player.hand.length === 1 &&
        !player.calledUno,
    )
    .map((player) => player.id);

  return {
    playableCardIds,
    jumpInCardIds,
    canDraw,
    canPass,
    canCallUno,
    catchablePlayerIds,
  };
}

export function getUnoView(
  state: UnoState,
  viewerId: string,
  role: ParticipantRole,
): UnoView {
  const viewer =
    role === 'player'
      ? state.players.find((item) => item.id === viewerId && !item.isRemoved)
      : undefined;

  const myHand = viewer ? viewer.hand.map((card) => ({ ...card })) : [];
  const players: UnoPlayerView[] = state.players.map((player) => ({
    id: player.id,
    nickname: player.nickname,
    avatarSeed: player.avatarSeed,
    seatIndex: player.seatIndex,
    cardCount: player.hand.length,
    calledUno: player.calledUno,
    canBeCaught:
      state.result === null &&
      !player.isRemoved &&
      player.hand.length === 1 &&
      !player.calledUno,
    isActiveTurn:
      state.result === null && !player.isRemoved && player.id === state.activePlayerId,
    isRemoved: player.isRemoved,
  }));

  const isActiveViewer =
    role === 'player' &&
    state.result === null &&
    viewer !== undefined &&
    state.activePlayerId === viewerId;

  return {
    myHand,
    players,
    topCard: { ...getTopDiscardCard(state) },
    activeColor: state.activeColor,
    direction: state.direction,
    drawPileCount: state.drawPile.length,
    discardPileCount: state.discardPile.length,
    pendingDrawCount: state.pendingDrawCount,
    stacking: state.stacking,
    sevenZero: state.sevenZero,
    drawUntilPlayable: state.drawUntilPlayable,
    jumpIn: state.jumpIn,
    activePlayerId: state.activePlayerId,
    drawnPlayableCardId: isActiveViewer ? state.drawnPlayableCardId : null,
    lastActionUk: state.lastActionUk,
    legalActions: computeUnoLegalActions(state, viewerId, role),
    result: state.result ? { ...state.result } : null,
  };
}
