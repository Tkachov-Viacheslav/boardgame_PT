import type { RngFn } from '../../types';
import {
  DURAK_36_RANKS,
  DURAK_52_RANKS,
  DURAK_SUITS,
  type DurakCard,
  type DurakDeckSize,
  type DurakPlayerState,
  type DurakRank,
  type DurakSuit,
  type DurakTablePair,
} from './types';

export const INITIAL_HAND_SIZE = 6;

const SUIT_SORT_ORDER: Record<DurakSuit, number> = {
  hearts: 0,
  clubs: 1,
  diamonds: 2,
  spades: 3,
};

export function createDurakDeck(deckSize: DurakDeckSize = 36, jokers = false): DurakCard[] {
  const ranks = deckSize === 52 ? DURAK_52_RANKS : DURAK_36_RANKS;
  const deck: DurakCard[] = [];
  for (const suit of DURAK_SUITS) {
    for (const rank of ranks) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
      });
    }
  }
  if (jokers) {
    deck.push(
      { id: 'JOKER-RED', suit: 'hearts', rank: 15, isJoker: true },
      { id: 'JOKER-BLACK', suit: 'spades', rank: 15, isJoker: true },
    );
  }
  return deck;
}

export function shuffleDeck(cards: readonly DurakCard[], rng: RngFn = Math.random): DurakCard[] {
  const copy = cards.map((card) => ({ ...card }));
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const raw = rng();
    const clamped = Math.max(0, Math.min(0.999999999999, raw));
    const j = Math.floor(clamped * (i + 1));
    const temp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = temp;
  }
  return copy;
}

export interface DealtDeckResult {
  hands: DurakCard[][];
  deck: DurakCard[];
  trumpCard: DurakCard;
  trumpSuit: DurakSuit;
}

export function dealInitialCards(shuffledCards: readonly DurakCard[], playerCount: number): DealtDeckResult {
  const hands: DurakCard[][] = Array.from({ length: playerCount }, () => []);
  let cursor = 0;

  for (let round = 0; round < INITIAL_HAND_SIZE; round += 1) {
    for (let seat = 0; seat < playerCount; seat += 1) {
      const card = shuffledCards[cursor];
      if (!card) {
        throw new Error('Недостатньо карт у колоді для роздачі');
      }
      hands[seat]!.push({ ...card });
      cursor += 1;
    }
  }

  const remaining = shuffledCards.slice(cursor).map((card) => ({ ...card }));
  if (remaining.length > 0) {
    const trumpIndex = remaining.findIndex((card) => !card.isJoker);
    const resolvedIndex = trumpIndex >= 0 ? trumpIndex : 0;
    const revealed = remaining[resolvedIndex]!;
    const deck = [
      ...remaining.slice(0, resolvedIndex),
      ...remaining.slice(resolvedIndex + 1),
      revealed,
    ];
    return {
      hands,
      deck,
      trumpCard: { ...revealed },
      trumpSuit: revealed.suit,
    };
  }

  const lastHand = hands[playerCount - 1]!;
  const lastDealtCard = lastHand[lastHand.length - 1]!;
  return {
    hands,
    deck: [],
    trumpCard: { ...lastDealtCard },
    trumpSuit: lastDealtCard.suit,
  };
}

export function findLowestTrumpPlayerSeat(
  players: readonly Pick<DurakPlayerState, 'seatIndex' | 'hand'>[],
  trumpSuit: DurakSuit,
): number {
  let bestSeat = 0;
  let lowestTrumpRank: number = Infinity;

  for (const player of players) {
    for (const card of player.hand) {
      if (!card.isJoker && card.suit === trumpSuit && card.rank < lowestTrumpRank) {
        lowestTrumpRank = card.rank;
        bestSeat = player.seatIndex;
      }
    }
  }

  return bestSeat;
}

export function compareDurakCards(a: DurakCard, b: DurakCard, trumpSuit: DurakSuit): number {
  const aTier = a.isJoker ? 2 : a.suit === trumpSuit ? 1 : 0;
  const bTier = b.isJoker ? 2 : b.suit === trumpSuit ? 1 : 0;
  if (aTier !== bTier) {
    return aTier - bTier;
  }
  if (a.rank !== b.rank) {
    return a.rank - b.rank;
  }
  return SUIT_SORT_ORDER[a.suit] - SUIT_SORT_ORDER[b.suit];
}

export function compareDurakCardsBySuit(
  a: DurakCard,
  b: DurakCard,
  trumpSuit: DurakSuit,
): number {
  const aTier = a.isJoker ? 2 : a.suit === trumpSuit ? 1 : 0;
  const bTier = b.isJoker ? 2 : b.suit === trumpSuit ? 1 : 0;
  if (aTier !== bTier) {
    return aTier - bTier;
  }
  if (a.suit !== b.suit) {
    return SUIT_SORT_ORDER[a.suit] - SUIT_SORT_ORDER[b.suit];
  }
  return a.rank - b.rank;
}

export function sortHandCards(cards: readonly DurakCard[], trumpSuit: DurakSuit): DurakCard[] {
  return cards.map((card) => ({ ...card })).sort((a, b) => compareDurakCardsBySuit(a, b, trumpSuit));
}

export function canBeatCard(attack: DurakCard, defense: DurakCard, trumpSuit: DurakSuit): boolean {
  if (defense.isJoker) {
    if (!attack.isJoker) {
      return true;
    }
    return defense.id === 'JOKER-RED' && attack.id === 'JOKER-BLACK';
  }
  if (attack.isJoker) {
    return false;
  }
  if (defense.suit === attack.suit) {
    return defense.rank > attack.rank;
  }
  return defense.suit === trumpSuit;
}

export function hasMatchingRankOnTable(
  tablePairs: readonly DurakTablePair[],
  rank: DurakRank,
): boolean {
  return tablePairs.some(
    (pair) => pair.attack.rank === rank || (pair.defense !== null && pair.defense.rank === rank),
  );
}
