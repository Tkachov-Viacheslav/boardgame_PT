import type { TimeoutOrSkipOutcome } from '../../types';
import { cloneDurakState, completeTake, getPlayerById } from './bout';
import { compareDurakCards } from './deck';
import { applyDurakMove, getDurakTimerTargetPlayerId } from './rules';
import type { DurakCard, DurakState, DurakSuit } from './types';

export function pickLowestAttackCard(
  hand: readonly DurakCard[],
  trumpSuit: DurakSuit,
): DurakCard | undefined {
  return hand.map((c) => ({ ...c })).sort((a, b) => compareDurakCards(a, b, trumpSuit))[0];
}

export function applyDurakTimeoutOrSkip(
  state: DurakState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<DurakState> {
  if (state.phase === 'finished') {
    return {
      nextState: state,
      noticeUk: 'Партію вже завершено',
    };
  }

  const activeTargetId = getDurakTimerTargetPlayerId(state);
  if (!activeTargetId || targetPlayerId !== activeTargetId) {
    return {
      nextState: state,
      noticeUk: 'Зараз хід іншого гравця',
    };
  }

  if (state.phase === 'defending') {
    const next = cloneDurakState(state);
    completeTake(next);
    return {
      nextState: next,
      noticeUk: 'Час вийшов — захисник забрав карти зі столу',
    };
  }

  if (state.phase === 'attacking') {
    const attacker = getPlayerById(state, activeTargetId);
    const chosenCard = attacker ? pickLowestAttackCard(attacker.hand, state.trumpSuit) : undefined;
    if (!chosenCard) {
      return {
        nextState: state,
        noticeUk: 'Немає доступних карт для автоматичного ходу',
      };
    }
    const nextState = applyDurakMove(state, activeTargetId, {
      type: 'attack',
      cardId: chosenCard.id,
    });
    return {
      nextState,
      noticeUk: 'Час вийшов — зроблено автоматичний хід з найменшої карти',
    };
  }

  const nextState = applyDurakMove(state, activeTargetId, { type: 'pass' });
  return {
    nextState,
    noticeUk: 'Час вийшов — автоматично обрано «Бито / Пас»',
  };
}
