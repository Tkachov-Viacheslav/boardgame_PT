import type {
  DurakCard,
  DurakPlayerView,
  DurakRank,
  DurakSuit,
  DurakView,
} from '@boardgame/shared';

export interface SuitMeta {
  glyph: string;
  labelUk: string;
  isRed: boolean;
}

export const SUIT_META: Record<DurakSuit, SuitMeta> = {
  hearts: { glyph: '♥', labelUk: 'Чирва', isRed: true },
  diamonds: { glyph: '♦', labelUk: 'Бубна', isRed: true },
  clubs: { glyph: '♣', labelUk: 'Трефа', isRed: false },
  spades: { glyph: '♠', labelUk: 'Піка', isRed: false },
};

const RANK_LABELS: Record<DurakRank, string> = {
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
  14: 'A',
  15: 'JK',
};

export function getRankLabel(rank: DurakRank): string {
  return RANK_LABELS[rank];
}

export function isJokerCard(card: DurakCard): boolean {
  return Boolean(card.isJoker) || card.rank === 15;
}

export function isRedJoker(card: DurakCard): boolean {
  return card.id.toUpperCase().includes('RED') || card.suit === 'hearts' || card.suit === 'diamonds';
}

export function formatCardAriaLabel(card: DurakCard): string {
  if (isJokerCard(card)) {
    return isRedJoker(card) ? 'Червоний Джокер' : 'Чорний Джокер';
  }
  const rank = getRankLabel(card.rank);
  const suit = SUIT_META[card.suit].labelUk;
  return `${rank} ${suit}`;
}

export function isDurakView(value: unknown): value is DurakView {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<DurakView>;
  return (
    Array.isArray(candidate.myHand) &&
    Array.isArray(candidate.players) &&
    Array.isArray(candidate.tablePairs) &&
    typeof candidate.deckCount === 'number' &&
    typeof candidate.trumpSuit === 'string' &&
    typeof candidate.phase === 'string' &&
    Boolean(candidate.legalActions)
  );
}

export function orderOpponents(players: DurakPlayerView[], myId: string): DurakPlayerView[] {
  const sorted = [...players].sort((a, b) => a.seatIndex - b.seatIndex);
  const myIndex = sorted.findIndex((p) => p.id === myId);
  if (myIndex === -1) {
    return sorted;
  }
  return [...sorted.slice(myIndex + 1), ...sorted.slice(0, myIndex)];
}

export function getPhaseStatusMessage(
  view: DurakView,
  myId: string,
  isSpectator: boolean,
  isPaused: boolean,
  hasSelectedCard: boolean,
  canTransferSelected = false,
): string | null {
  if (isPaused) {
    return 'Гру поставлено на паузу';
  }
  if (view.phase === 'finished') {
    return 'Партію завершено';
  }
  if (!isSpectator && view.activePlayerId === myId) {
    if (view.phase === 'attacking') {
      return 'Ваш хід — атакуйте';
    }
    if (view.phase === 'defending') {
      if (hasSelectedCard) {
        return canTransferSelected
          ? 'Побийте карту на столі або покладіть у слот «⇄ Перевести»'
          : 'Оберіть карту на столі, яку хочете побити';
      }
      if (view.transferable && view.legalActions.transferableCardIds.length > 0) {
        return 'Захищайтесь, переведіть картою того ж рангу або натисніть «Взяти»';
      }
      return 'Захищайтесь або натисніть «Взяти»';
    }
    if (view.phase === 'taking') {
      return 'Захисник бере — можна підкинути або «Пас»';
    }
    if (view.phase === 'throwing') {
      return 'Підкиньте карту або натисніть «Бито»';
    }
  }
  const active = view.players.find((p) => p.id === view.activePlayerId);
  if (!active) {
    return null;
  }
  if (view.phase === 'defending') {
    return `Захищається ${active.nickname}`;
  }
  if (view.phase === 'taking' || view.phase === 'throwing') {
    return `Підкидає ${active.nickname}`;
  }
  return `Атакує ${active.nickname}`;
}
