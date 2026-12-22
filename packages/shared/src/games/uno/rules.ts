import {
  canPlayUnoCard,
  cloneUnoState,
  drawCardsFromPile,
  getActiveUnoPlayers,
  getNextActiveUnoPlayerId,
  isWildUnoCard,
} from './deck';
import { applySevenSwap, rotateHandsInDirection } from './sevenZero';
import type { UnoCard, UnoColor, UnoMove, UnoPlayerState, UnoState } from './types';
import { validateUnoMove } from './validate';

export { validateUnoMove };

export function getUnoTimerTargetPlayerId(state: UnoState): string | null {
  return state.result ? null : state.activePlayerId;
}

function applyDrawPenaltyCard(
  next: UnoState,
  player: UnoPlayerState,
  penalty: 2 | 4,
): void {
  if (next.stacking) {
    next.pendingDrawCount += penalty;
    next.activePlayerId = getNextActiveUnoPlayerId(next, player.id, 1);
    next.lastActionUk = `${player.nickname} зіграв +${penalty} (накопичено +${next.pendingDrawCount})`;
    return;
  }

  const victimId = getNextActiveUnoPlayerId(next, player.id, 1);
  const victim = next.players.find((item) => item.id === victimId);
  if (victim) {
    victim.hand.push(...drawCardsFromPile(next, penalty));
    if (victim.hand.length > 1) {
      victim.calledUno = false;
    }
  }
  next.activePlayerId = getNextActiveUnoPlayerId(next, player.id, 2);
  next.lastActionUk = `${player.nickname} зіграв +${penalty}`;
}

function applyCardEffect(
  next: UnoState,
  player: UnoPlayerState,
  card: UnoCard,
  swapTargetId: string | undefined,
): void {
  if (card.value === 'skip') {
    next.activePlayerId = getNextActiveUnoPlayerId(next, player.id, 2);
    next.lastActionUk = `${player.nickname} зіграв Пропуск ходу`;
    return;
  }
  if (card.value === 'reverse') {
    next.direction = next.direction === 1 ? -1 : 1;
    const steps = getActiveUnoPlayers(next).length === 2 ? 2 : 1;
    next.activePlayerId = getNextActiveUnoPlayerId(next, player.id, steps);
    next.lastActionUk = `${player.nickname} змінив напрямок гри`;
    return;
  }
  if (card.value === 'draw2' || card.value === 'wild4') {
    applyDrawPenaltyCard(next, player, card.value === 'draw2' ? 2 : 4);
    return;
  }
  if (next.sevenZero && card.value === '0') {
    rotateHandsInDirection(next);
    next.activePlayerId = getNextActiveUnoPlayerId(next, player.id, 1);
    next.lastActionUk = '0 — усі обмінялися картами по колу!';
    return;
  }
  if (next.sevenZero && card.value === '7') {
    const target = applySevenSwap(next, player, swapTargetId);
    next.activePlayerId = getNextActiveUnoPlayerId(next, player.id, 1);
    next.lastActionUk = target
      ? `${player.nickname} обмінявся картами з ${target.nickname}`
      : `${player.nickname} зіграв карту`;
    return;
  }
  next.activePlayerId = getNextActiveUnoPlayerId(next, player.id, 1);
  next.lastActionUk = `${player.nickname} зіграв карту`;
}

function applyPlayCardMove(
  next: UnoState,
  player: UnoPlayerState,
  cardId: string,
  chosenColor: UnoColor | undefined,
  swapTargetId: string | undefined,
): void {
  const cardIndex = player.hand.findIndex((item) => item.id === cardId);
  const [card] = player.hand.splice(cardIndex, 1);
  next.discardPile.push(card);
  next.drawnPlayableCardId = null;
  next.activeColor = isWildUnoCard(card) ? (chosenColor as UnoColor) : (card.color as UnoColor);

  if (player.hand.length > 1) {
    player.calledUno = false;
  }
  if (player.hand.length === 0) {
    next.pendingDrawCount = 0;
    next.result = {
      status: 'win',
      winnerId: player.id,
      reasonUk: 'Усі карти скинуто — перемога в UNO!',
    };
    next.lastActionUk = `${player.nickname} зіграв останню карту і переміг!`;
    return;
  }
  applyCardEffect(next, player, card, swapTargetId);
}

function formatPenaltyCardsUk(count: number): string {
  const mod100 = Math.abs(count) % 100;
  const mod10 = mod100 % 10;
  if (mod100 >= 11 && mod100 <= 14) return `${count} штрафних карт`;
  if (mod10 === 1) return `${count} штрафну карту`;
  if (mod10 >= 2 && mod10 <= 4) return `${count} штрафні карти`;
  return `${count} штрафних карт`;
}

function applyDrawMove(next: UnoState, player: UnoPlayerState): void {
  if (next.pendingDrawCount > 0) {
    const count = next.pendingDrawCount;
    player.hand.push(...drawCardsFromPile(next, count));
    if (player.hand.length > 1) {
      player.calledUno = false;
    }
    next.pendingDrawCount = 0;
    next.drawnPlayableCardId = null;
    next.activePlayerId = getNextActiveUnoPlayerId(next, player.id, 1);
    next.lastActionUk = `${player.nickname} взяв ${formatPenaltyCardsUk(count)}`;
    return;
  }

  let matchedCard: UnoCard | null = null;
  let drawnCount = 0;
  do {
    const [drawnCard] = drawCardsFromPile(next, 1);
    if (!drawnCard) {
      break;
    }
    player.hand.push(drawnCard);
    drawnCount += 1;
    if (canPlayUnoCard(next, drawnCard)) {
      matchedCard = drawnCard;
      break;
    }
  } while (next.drawUntilPlayable);

  if (player.hand.length > 1) {
    player.calledUno = false;
  }
  if (matchedCard) {
    next.drawnPlayableCardId = matchedCard.id;
    next.lastActionUk = `${player.nickname} взяв карту і може зіграти її або пасувати`;
    return;
  }
  next.activePlayerId = getNextActiveUnoPlayerId(next, player.id, 1);
  next.lastActionUk =
    drawnCount === 0
      ? `${player.nickname} пропустив взяття (колода порожня)`
      : `${player.nickname} взяв карту з колоди`;
}

export function applyUnoMove(state: UnoState, playerId: string, move: UnoMove): UnoState {
  const validation = validateUnoMove(state, playerId, move);
  if (!validation.valid) {
    throw new Error(validation.reasonUk);
  }

  const next = cloneUnoState(state);
  const player = next.players.find((item) => item.id === playerId)!;

  if (move.type === 'play') {
    applyPlayCardMove(next, player, move.cardId, move.chosenColor, move.swapTargetId);
  } else if (move.type === 'jump_in') {
    next.activePlayerId = player.id;
    applyPlayCardMove(next, player, move.cardId, undefined, move.swapTargetId);
    const effectText = next.lastActionUk;
    const genericPlay = `${player.nickname} зіграв карту`;
    next.lastActionUk =
      effectText && effectText !== genericPlay
        ? `⚡ ${player.nickname} перехопив хід поза чергою! (${effectText})`
        : `⚡ ${player.nickname} перехопив хід поза чергою!`;
  } else if (move.type === 'draw') {
    applyDrawMove(next, player);
  } else if (move.type === 'pass') {
    next.drawnPlayableCardId = null;
    next.activePlayerId = getNextActiveUnoPlayerId(next, player.id, 1);
    next.lastActionUk = `${player.nickname} пасував після взяття карти`;
  } else if (move.type === 'call_uno') {
    player.calledUno = true;
    next.lastActionUk = `${player.nickname} вигукнув UNO!`;
  } else {
    const target = next.players.find((item) => item.id === move.targetPlayerId)!;
    target.hand.push(...drawCardsFromPile(next, 2));
    target.calledUno = target.hand.length === 1;
    next.lastActionUk = `${player.nickname} зловив ${target.nickname} без UNO (+2 карти)`;
  }

  return next;
}
