import type { MoveValidation } from '../../types';
import { getPlayerById, markPlayerOutIfDeckEmpty } from './bout';
import { findNextDefenderForAttacker } from './team';
import type { DurakPlayerState, DurakState } from './types';

export function getTransferTargetDefender(
  state: DurakState,
  defender: DurakPlayerState,
): DurakPlayerState | null {
  return findNextDefenderForAttacker(state, defender);
}

export function canTransferTable(state: DurakState, defender: DurakPlayerState): boolean {
  if (!state.transferable || state.phase !== 'defending' || defender.id !== state.defenderId) {
    return false;
  }
  if (state.tablePairs.length === 0 || state.tablePairs.some((pair) => pair.defense !== null)) {
    return false;
  }
  const nextDefender = getTransferTargetDefender(state, defender);
  if (!nextDefender) {
    return false;
  }
  const maxForNext = Math.min(state.hasFirstDiscard ? 6 : 5, nextDefender.hand.length);
  return state.tablePairs.length + 1 <= maxForNext;
}

export function validateTransferMove(
  state: DurakState,
  defender: DurakPlayerState,
  cardId: string,
): MoveValidation {
  if (!state.transferable) {
    return { valid: false, reasonUk: 'У цій партії перевідний режим вимкнено' };
  }
  if (state.phase !== 'defending' || defender.id !== state.defenderId) {
    return { valid: false, reasonUk: 'Перевести карти може лише захисник під час захисту' };
  }
  if (state.tablePairs.length === 0 || state.tablePairs.some((pair) => pair.defense !== null)) {
    return { valid: false, reasonUk: 'Перевід неможливий після початку захисту' };
  }
  const card = defender.hand.find((item) => item.id === cardId);
  if (!card) {
    return { valid: false, reasonUk: 'Обраної карти немає у вашій руці' };
  }
  if (card.rank !== state.tablePairs[0]!.attack.rank) {
    return { valid: false, reasonUk: 'Для переводу потрібна карта того ж номіналу, що на столі' };
  }
  const nextDefender = getTransferTargetDefender(state, defender);
  const maxForNext = nextDefender
    ? Math.min(state.hasFirstDiscard ? 6 : 5, nextDefender.hand.length)
    : 0;
  if (!nextDefender || state.tablePairs.length + 1 > maxForNext) {
    return { valid: false, reasonUk: 'Наступний гравець має недостатньо карт для переводу' };
  }
  return { valid: true };
}

export function applyTransferMove(next: DurakState, playerId: string, cardId: string): void {
  const oldDefender = getPlayerById(next, playerId)!;
  const nextDefender = getTransferTargetDefender(next, oldDefender)!;
  const cardIdx = oldDefender.hand.findIndex((item) => item.id === cardId);
  const [card] = oldDefender.hand.splice(cardIdx, 1);

  next.tablePairs.push({ attack: card!, defense: null });
  markPlayerOutIfDeckEmpty(next, oldDefender);

  next.attackerId = oldDefender.id;
  next.defenderId = nextDefender.id;
  next.defenderCardsAtBoutStart = nextDefender.hand.length;
  next.passedPlayerIds = [];
  next.currentThrowerId = null;
  next.phase = 'defending';
}
