import type { TimeoutOrSkipOutcome } from '../../types';
import { applyRouletteTimeout } from './rules';
import type { RouletteState } from './types';

export function applyRouletteTimeoutOrSkip(
  state: RouletteState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<RouletteState> {
  return {
    nextState: applyRouletteTimeout(state, targetPlayerId),
    noticeUk: 'Час вийшов — ставка пропущена',
  };
}
