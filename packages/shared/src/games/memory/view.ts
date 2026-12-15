import type { ParticipantRole } from '../../types';
import type {
  MemoryCardView,
  MemoryPlayerView,
  MemoryState,
  MemoryView,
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
    pairsFound: player.pairsFound,
    streak: player.streak,
    bestStreak: player.bestStreak,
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
    boardSize: state.config.boardSize,
    comboBonus: state.config.comboBonus,
    cards,
    players,
    activePlayerId: state.activePlayerId,
    matchedPairs: state.matchedPairs,
    totalPairs: state.totalPairs,
    lastMismatch: state.lastMismatch,
    lastMatch: state.lastMatch,
    canFlipIndices: canFlip ? getFlippableIndices(state) : [],
    result: state.result,
  };
}
