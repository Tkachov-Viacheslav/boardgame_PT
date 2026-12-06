import type { RngFn } from '../../types';
import {
  UNO_ACTION_VALUES,
  UNO_COLORS,
  UNO_NUMBER_VALUES,
  type UnoCard,
  type UnoCardValue,
  type UnoPlayerState,
  type UnoState,
} from './types';

export const UNO_INITIAL_HAND_SIZE = 7;

export function createUnoDeck(): UnoCard[] {
  const deck: UnoCard[] = [];

  for (const color of UNO_COLORS) {
    deck.push({ id: `${color}-0-0`, color, value: '0' });

    const doubledValues: readonly UnoCardValue[] = [
      ...UNO_NUMBER_VALUES.slice(1),
      ...UNO_ACTION_VALUES,
    ];
    for (const value of doubledValues) {
      deck.push({ id: `${color}-${value}-0`, color, value });
      deck.push({ id: `${color}-${value}-1`, color, value });
    }
  }

  for (let i = 0; i < 4; i += 1) {
    deck.push({ id: `wild-wild-${i}`, color: 'wild', value: 'wild' });
    deck.push({ id: `wild-wild4-${i}`, color: 'wild', value: 'wild4' });
  }

  return deck;
}

export function shuffleUnoCards(cards: readonly UnoCard[], rng: RngFn = Math.random): UnoCard[] {
  const copy = cards.map((card) => ({ ...card }));
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function isWildUnoCard(card: UnoCard): boolean {
  return card.value === 'wild' || card.value === 'wild4';
}

export function getTopDiscardCard(state: UnoState): UnoCard {
  const top = state.discardPile[state.discardPile.length - 1];
  if (!top) {
    throw new Error('Стос скиду UNO порожній');
  }
  return top;
}

export function canPlayUnoCard(state: UnoState, card: UnoCard): boolean {
  if (state.drawnPlayableCardId !== null) {
    return card.id === state.drawnPlayableCardId;
  }

  const topCard = getTopDiscardCard(state);
  if (state.pendingDrawCount > 0) {
    if (topCard.value === 'draw2') {
      return card.value === 'draw2' || card.value === 'wild4';
    }
    if (topCard.value === 'wild4') {
      return card.value === 'wild4';
    }
    return false;
  }

  if (isWildUnoCard(card)) {
    return true;
  }
  return card.color === state.activeColor || card.value === topCard.value;
}

export function canJumpInUnoCard(state: UnoState, card: UnoCard): boolean {
  if (!state.jumpIn || state.pendingDrawCount > 0 || state.drawnPlayableCardId !== null) {
    return false;
  }
  if (isWildUnoCard(card)) {
    return false;
  }
  const topCard = getTopDiscardCard(state);
  return card.color === topCard.color && card.value === topCard.value;
}

export function getActiveUnoPlayers(state: UnoState): UnoPlayerState[] {
  return state.players.filter((player) => !player.isRemoved);
}

export function getNextActiveUnoPlayerId(
  state: UnoState,
  fromPlayerId: string,
  steps = 1,
): string {
  const total = state.players.length;
  const startIndex = state.players.findIndex((player) => player.id === fromPlayerId);
  if (startIndex < 0) {
    throw new Error(`Гравця "${fromPlayerId}" не знайдено в стані UNO`);
  }

  let index = startIndex;
  let remaining = steps;
  let guard = 0;

  while (remaining > 0 && guard < total * (steps + 2)) {
    index = (index + state.direction + total) % total;
    if (!state.players[index].isRemoved) {
      remaining -= 1;
    }
    guard += 1;
  }

  return state.players[index].id;
}

export function drawCardsFromPile(
  state: UnoState,
  count: number,
  rng: RngFn = Math.random,
): UnoCard[] {
  const drawn: UnoCard[] = [];

  for (let i = 0; i < count; i += 1) {
    if (state.drawPile.length === 0) {
      if (state.discardPile.length <= 1) {
        break;
      }
      const topCard = state.discardPile[state.discardPile.length - 1];
      const recyclable = state.discardPile.slice(0, -1);
      state.drawPile = shuffleUnoCards(recyclable, rng);
      state.discardPile = [topCard];
    }

    const card = state.drawPile.pop();
    if (!card) {
      break;
    }
    drawn.push(card);
  }

  return drawn;
}

export function cloneUnoState(state: UnoState): UnoState {
  return {
    stacking: state.stacking,
    sevenZero: state.sevenZero,
    drawUntilPlayable: state.drawUntilPlayable,
    jumpIn: state.jumpIn,
    players: state.players.map((player) => ({
      ...player,
      hand: player.hand.map((card) => ({ ...card })),
    })),
    drawPile: state.drawPile.map((card) => ({ ...card })),
    discardPile: state.discardPile.map((card) => ({ ...card })),
    activeColor: state.activeColor,
    direction: state.direction,
    activePlayerId: state.activePlayerId,
    pendingDrawCount: state.pendingDrawCount,
    drawnPlayableCardId: state.drawnPlayableCardId,
    lastActionUk: state.lastActionUk,
    result: state.result ? { ...state.result } : null,
  };
}
