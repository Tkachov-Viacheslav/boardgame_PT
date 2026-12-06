import type { ParticipantRole } from '../../types';
import {
  MEMORY_TOTAL_PAIRS,
  type MemoryCardView,
  type MemoryPlayerView,
  type MemoryState,
  type MemoryView,
} from './types';
import { getFlippableIndices } from './rules';

export function getMemoryView(
  state: MemoryState,
  viewerId: string,
  role: ParticipantRole,
): MemoryView {
  const flippedSet = new Set<number>(state.currentFlips);

  const cards: MemoryCardView[] = state.cards.map((card) => {
    const isMatched = card.matchedBy !== null;
    const isRevealed = isMatched || flippedSet.has(card.index);
    return {
      index: card.index,
      isRevealed,
      isMatched,
      matchedBy: card.matchedBy,
      owlId: isRevealed ? card.owlId : null,
    };
  });

  const players: MemoryPlayerView[] = state.players.map((player) => ({
    id: player.id,
    nickname: player.nickname,
    avatarSeed: player.avatarSeed,
    seatIndex: player.seatIndex,
    score: player.score,
    isActiveTurn: state.result === null && state.activePlayerId === player.id,
    isRemoved: player.isRemoved,
  }));

  const viewerPlayer = state.players.find((player) => player.id === viewerId);
  const canFlip =
    role === 'player' &&
    state.result === null &&
    state.activePlayerId === viewerId &&
    viewerPlayer !== undefined &&
    !viewerPlayer.isRemoved;

  return {
    cards,
    players,
    activePlayerId: state.activePlayerId,
    matchedPairs: state.matchedPairs,
    totalPairs: MEMORY_TOTAL_PAIRS,
    lastMismatch: state.lastMismatch,
    lastMatch: state.lastMatch,
    canFlipIndices: canFlip ? getFlippableIndices(state) : [],
    result: state.result,
  };
}
