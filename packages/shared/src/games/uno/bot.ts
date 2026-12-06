import type { TimeoutOrSkipOutcome } from '../../types';
import { canPlayUnoCard, isWildUnoCard } from './deck';
import { applyUnoMove } from './rules';
import { UNO_COLORS, type UnoCard, type UnoColor, type UnoState } from './types';

export function chooseWildColor(hand: readonly UnoCard[]): UnoColor {
  const counts: Record<UnoColor, number> = {
    red: 0,
    yellow: 0,
    green: 0,
    blue: 0,
  };

  for (const card of hand) {
    if (card.color !== 'wild') {
      counts[card.color] += 1;
    }
  }

  let bestColor: UnoColor = UNO_COLORS[0];
  let bestCount = -1;
  for (const color of UNO_COLORS) {
    if (counts[color] > bestCount) {
      bestCount = counts[color];
      bestColor = color;
    }
  }
  return bestColor;
}

export function pickBestPlayableUnoCard(
  state: UnoState,
  hand: readonly UnoCard[],
): UnoCard | null {
  const playable = hand.filter((card) => canPlayUnoCard(state, card));
  if (playable.length === 0) {
    return null;
  }

  const nonWild = playable.find((card) => !isWildUnoCard(card));
  return nonWild ?? playable[0];
}

function playCardWithAutoUno(
  state: UnoState,
  playerId: string,
  card: UnoCard,
): UnoState {
  let working = state;
  const player = working.players.find((item) => item.id === playerId);

  if (player && player.hand.length === 2 && !player.calledUno) {
    working = applyUnoMove(working, playerId, { type: 'call_uno' });
  }

  const remainingHand = (player?.hand ?? []).filter((item) => item.id !== card.id);
  const chosenColor = isWildUnoCard(card) ? chooseWildColor(remainingHand) : undefined;
  return applyUnoMove(working, playerId, {
    type: 'play',
    cardId: card.id,
    chosenColor,
  });
}

export function applyUnoTimeoutOrSkip(
  state: UnoState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<UnoState> {
  if (state.result) {
    return { nextState: state, noticeUk: 'Гра вже завершена' };
  }

  const actorId = state.activePlayerId || targetPlayerId;
  const actor = state.players.find((item) => item.id === actorId);
  const name = actor?.nickname ?? 'Гравець';

  if (state.drawnPlayableCardId !== null) {
    const nextState = applyUnoMove(state, actorId, { type: 'pass' });
    return { nextState, noticeUk: `${name} пропустив хід за таймером` };
  }

  if (state.pendingDrawCount > 0) {
    const nextState = applyUnoMove(state, actorId, { type: 'draw' });
    return { nextState, noticeUk: `${name} взяв штрафні карти за таймером` };
  }

  const playableCard = actor ? pickBestPlayableUnoCard(state, actor.hand) : null;
  if (playableCard) {
    const nextState = playCardWithAutoUno(state, actorId, playableCard);
    return { nextState, noticeUk: `${name} зробив автохід за таймером` };
  }

  let nextState = applyUnoMove(state, actorId, { type: 'draw' });
  if (nextState.drawnPlayableCardId !== null) {
    const updatedActor = nextState.players.find((item) => item.id === actorId);
    const drawnCard = updatedActor?.hand.find(
      (item) => item.id === nextState.drawnPlayableCardId,
    );
    nextState = drawnCard
      ? playCardWithAutoUno(nextState, actorId, drawnCard)
      : applyUnoMove(nextState, actorId, { type: 'pass' });
  }

  return { nextState, noticeUk: `${name} взяв карту за таймером` };
}
