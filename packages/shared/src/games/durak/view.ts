import type { ParticipantRole } from '../../types';
import { getBoutLimit, getPlayerById, isActivePlayer } from './bout';
import { canBeatCard, hasMatchingRankOnTable, sortHandCards } from './deck';
import { getDurakTimerTargetPlayerId } from './rules';
import { canTransferTable } from './transfer';
import type {
  DurakCard,
  DurakLegalActions,
  DurakPlayerState,
  DurakPlayerView,
  DurakState,
  DurakView,
} from './types';

function createEmptyLegalActions(): DurakLegalActions {
  return {
    playableCardIds: [],
    defendablePairsByCardId: {},
    transferableCardIds: [],
    canTake: false,
    canPass: false,
    passLabelUk: null,
  };
}

function buildDefendingLegalActions(
  state: DurakState,
  viewer: DurakPlayerState,
  sortedHand: readonly DurakCard[],
): DurakLegalActions {
  const defendablePairsByCardId: Record<string, number[]> = {};
  const playableSet = new Set<string>();
  const allowTransfer = canTransferTable(state, viewer);
  const transferRank = state.tablePairs[0]?.attack.rank;
  const transferableCardIds: string[] = [];

  for (const card of sortedHand) {
    const targetIndices: number[] = [];
    state.tablePairs.forEach((pair, index) => {
      if (
        pair.defense === null &&
        (state.cheatMode || canBeatCard(pair.attack, card, state.trumpSuit))
      ) {
        targetIndices.push(index);
      }
    });
    if (targetIndices.length > 0) {
      defendablePairsByCardId[card.id] = targetIndices;
      playableSet.add(card.id);
    }
    if (allowTransfer && card.rank === transferRank) {
      transferableCardIds.push(card.id);
      playableSet.add(card.id);
    }
  }

  return {
    playableCardIds: Array.from(playableSet),
    defendablePairsByCardId,
    transferableCardIds,
    canTake: true,
    canPass: false,
    passLabelUk: null,
  };
}

export function computeDurakLegalActions(
  state: DurakState,
  viewerId: string,
  role: ParticipantRole,
): DurakLegalActions {
  const activePlayerId = getDurakTimerTargetPlayerId(state);
  if (
    role !== 'player' ||
    state.phase === 'finished' ||
    !activePlayerId ||
    viewerId !== activePlayerId
  ) {
    return createEmptyLegalActions();
  }

  const viewer = getPlayerById(state, viewerId);
  if (!viewer || !isActivePlayer(viewer)) {
    return createEmptyLegalActions();
  }

  const sortedHand = sortHandCards(viewer.hand, state.trumpSuit);
  if (state.phase === 'attacking') {
    return {
      playableCardIds: sortedHand.map((card) => card.id),
      defendablePairsByCardId: {},
      transferableCardIds: [],
      canTake: false,
      canPass: false,
      passLabelUk: null,
    };
  }

  if (state.phase === 'defending') {
    return buildDefendingLegalActions(state, viewer, sortedHand);
  }

  const canThrowMore = state.tablePairs.length < getBoutLimit(state);
  const playableCardIds = canThrowMore
    ? sortedHand
        .filter((card) => state.cheatMode || hasMatchingRankOnTable(state.tablePairs, card.rank))
        .map((card) => card.id)
    : [];

  return {
    playableCardIds,
    defendablePairsByCardId: {},
    transferableCardIds: [],
    canTake: false,
    canPass: true,
    passLabelUk: state.phase === 'throwing' ? 'Бито' : 'Пас',
  };
}

export function getDurakView(
  state: DurakState,
  viewerId: string,
  role: ParticipantRole,
): DurakView {
  const activePlayerId = getDurakTimerTargetPlayerId(state);
  const viewer = role === 'player' ? getPlayerById(state, viewerId) : undefined;
  const myHand =
    viewer && !viewer.isRemoved ? sortHandCards(viewer.hand, state.trumpSuit) : [];

  const players: DurakPlayerView[] = state.players.map((player) => ({
    id: player.id,
    nickname: player.nickname,
    seatIndex: player.seatIndex,
    teamIndex: player.teamIndex,
    cardCount: player.hand.length,
    isAttacker: state.phase !== 'finished' && player.id === state.attackerId,
    isDefender: state.phase !== 'finished' && player.id === state.defenderId,
    isActiveTurn: activePlayerId !== null && player.id === activePlayerId,
    isOut: player.isOut,
    outOrder: player.outOrder,
    isRemoved: player.isRemoved,
  }));

  return {
    transferable: state.transferable,
    deckSize: state.deckSize,
    teamMode: state.teamMode,
    neighborsOnly: state.neighborsOnly,
    jokers: state.jokers,
    cheatMode: state.cheatMode,
    cheatPenalty: state.cheatPenalty,
    myHand,
    players,
    deckCount: state.deck.length,
    discardCount: state.discard.length,
    trumpSuit: state.trumpSuit,
    trumpCard: state.deck.length > 0 ? { ...state.trumpCard } : null,
    tablePairs: state.tablePairs.map((pair) => ({
      attack: { ...pair.attack },
      defense: pair.defense ? { ...pair.defense } : null,
    })),
    phase: state.phase,
    boutLimit: getBoutLimit(state),
    activePlayerId,
    attackerId: state.attackerId,
    defenderId: state.defenderId,
    legalActions: computeDurakLegalActions(state, viewerId, role),
    lastBout: state.lastBout
      ? {
          ...state.lastBout,
          pairs: state.lastBout.pairs.map((pair) => ({
            attack: { ...pair.attack },
            defense: pair.defense ? { ...pair.defense } : null,
          })),
        }
      : null,
    lastCheatCatch: state.lastCheatCatch
      ? { ...state.lastCheatCatch, card: { ...state.lastCheatCatch.card } }
      : null,
    result: state.result ? { ...state.result } : null,
  };
}
