import type { TimeoutOrSkipOutcome } from '../../types';
import { applyInvestigationMove, getNextClockwisePlayerId } from './rules';
import type { InvestigationState } from './types';

export function getInvestigationTimerTargetPlayerId(state: InvestigationState): string | null {
  if (state.result !== null) return null;
  return state.phase === 'investigating' ? state.leaderId : state.nextLeaderId;
}

export function applyInvestigationTimeoutOrSkip(
  state: InvestigationState,
  _targetPlayerId: string,
): TimeoutOrSkipOutcome<InvestigationState> {
  if (state.result !== null) {
    return { nextState: state, noticeUk: 'Партія вже завершена' };
  }

  if (state.phase === 'investigating') {
    const nextLeaderId = getNextClockwisePlayerId(state.activePlayerIds, state.leaderId);
    return {
      nextState: {
        ...state,
        phase: 'revealed',
        revealReason: 'timeout',
        solverId: null,
        nextLeaderId,
      },
      noticeUk: 'Час на справу вийшов — розгадку відкрито всім!',
    };
  }

  return {
    nextState: applyInvestigationMove(state, state.leaderId, { type: 'next_case' }),
    noticeUk: 'Перехід до наступної справи',
  };
}
