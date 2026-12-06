import type { MoveValidation } from '../../types';
import { canJumpInUnoCard, canPlayUnoCard, isWildUnoCard } from './deck';
import { validateSwapTarget } from './sevenZero';
import {
  UNO_COLORS,
  type UnoMove,
  type UnoPlayerState,
  type UnoState,
} from './types';

function validatePlayMove(
  state: UnoState,
  player: UnoPlayerState,
  move: Extract<UnoMove, { type: 'play' }>,
): MoveValidation {
  if (state.activePlayerId !== player.id) {
    return { valid: false, reasonUk: 'Зараз хід іншого гравця' };
  }
  const card = player.hand.find((item) => item.id === move.cardId);
  if (!card) {
    return { valid: false, reasonUk: 'Обраної карти немає у вас на руках' };
  }
  if (!canPlayUnoCard(state, card)) {
    return { valid: false, reasonUk: 'Цю карту зараз не можна зіграти' };
  }
  if (isWildUnoCard(card) && (!move.chosenColor || !UNO_COLORS.includes(move.chosenColor))) {
    return { valid: false, reasonUk: 'Для дикої карти потрібно обрати колір' };
  }
  if (state.sevenZero && card.value === '7') {
    return validateSwapTarget(state, player.id, move.swapTargetId);
  }
  return { valid: true };
}

function validateJumpInMove(
  state: UnoState,
  player: UnoPlayerState,
  move: Extract<UnoMove, { type: 'jump_in' }>,
): MoveValidation {
  if (!state.jumpIn) {
    return { valid: false, reasonUk: 'Режим Jump-In вимкнено' };
  }
  if (state.pendingDrawCount > 0 || state.drawnPlayableCardId !== null) {
    return { valid: false, reasonUk: 'Зараз не можна перехопити хід' };
  }
  if (state.activePlayerId === player.id) {
    return { valid: false, reasonUk: 'Зараз вже ваш хід — зіграйте карту звичайно' };
  }
  const card = player.hand.find((item) => item.id === move.cardId);
  if (!card) {
    return { valid: false, reasonUk: 'Обраної карти немає у вас на руках' };
  }
  if (!canJumpInUnoCard(state, card)) {
    return {
      valid: false,
      reasonUk: 'Для Jump-In потрібна точна копія верхньої карти (колір і значення)',
    };
  }
  if (state.sevenZero && card.value === '7') {
    return validateSwapTarget(state, player.id, move.swapTargetId);
  }
  return { valid: true };
}

function validateUnoCallOrCatch(
  state: UnoState,
  player: UnoPlayerState,
  move: Extract<UnoMove, { type: 'call_uno' | 'catch_uno' }>,
): MoveValidation {
  if (move.type === 'call_uno') {
    if (player.calledUno) {
      return { valid: false, reasonUk: 'Ви вже оголосили UNO' };
    }
    const canCall =
      (state.activePlayerId === player.id && player.hand.length === 2) ||
      player.hand.length === 1;
    return canCall
      ? { valid: true }
      : { valid: false, reasonUk: 'Оголосити UNO можна з 2 картами у свій хід або з 1 картою' };
  }

  if (move.targetPlayerId === player.id) {
    return { valid: false, reasonUk: 'Не можна зловити самого себе' };
  }
  const target = state.players.find((item) => item.id === move.targetPlayerId);
  if (!target || target.isRemoved || target.hand.length !== 1 || target.calledUno) {
    return { valid: false, reasonUk: 'Цього гравця не можна зловити без UNO' };
  }
  return { valid: true };
}

export function validateUnoMove(
  state: UnoState,
  playerId: string,
  move: UnoMove,
): MoveValidation {
  if (state.result) {
    return { valid: false, reasonUk: 'Гра вже завершена' };
  }
  const player = state.players.find((item) => item.id === playerId);
  if (!player || player.isRemoved) {
    return { valid: false, reasonUk: 'Гравець не бере участі в грі' };
  }
  if (move.type === 'play') {
    return validatePlayMove(state, player, move);
  }
  if (move.type === 'jump_in') {
    return validateJumpInMove(state, player, move);
  }
  if (move.type === 'call_uno' || move.type === 'catch_uno') {
    return validateUnoCallOrCatch(state, player, move);
  }
  if (state.activePlayerId !== playerId) {
    return { valid: false, reasonUk: 'Зараз хід іншого гравця' };
  }
  if (move.type === 'draw' && state.drawnPlayableCardId !== null) {
    return { valid: false, reasonUk: 'Ви вже взяли карту — зіграйте її або пасуйте' };
  }
  if (move.type === 'pass' && state.drawnPlayableCardId === null) {
    return { valid: false, reasonUk: 'Пасувати можна лише після взяття придатної карти' };
  }
  return { valid: true };
}
