import type { TimeoutOrSkipOutcome } from '../../types';
import type { MemoryState } from './types';
import { applyMemoryMove, getFlippableIndices } from './rules';

function pickDeterministicIndex(indices: readonly number[], seed: number): number {
  const safeSeed = Math.abs(Math.trunc(seed));
  return indices[safeSeed % indices.length];
}

export function applyMemoryTimeoutOrSkip(
  state: MemoryState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<MemoryState> {
  if (state.result !== null || state.activePlayerId !== targetPlayerId) {
    return {
      nextState: state,
      noticeUk: 'Хід не потребує автозавершення',
    };
  }

  const player = state.players.find((item) => item.id === targetPlayerId);
  const playerName = player?.nickname ?? 'Гравець';

  let nextState = state;
  if (nextState.currentFlips.length === 0) {
    const firstCandidates = getFlippableIndices(nextState);
    if (firstCandidates.length === 0) {
      return { nextState, noticeUk: 'Немає доступних карток для ходу' };
    }
    const firstIndex = pickDeterministicIndex(firstCandidates, nextState.turnSeq);
    nextState = applyMemoryMove(nextState, targetPlayerId, {
      type: 'flip',
      index: firstIndex,
    });
  }

  if (nextState.result === null && nextState.currentFlips.length === 1) {
    const secondCandidates = getFlippableIndices(nextState);
    if (secondCandidates.length > 0) {
      const stride = Math.floor(nextState.turnSeq / Math.max(secondCandidates.length, 1));
      const secondIndex = pickDeterministicIndex(
        secondCandidates,
        nextState.turnSeq + stride + 1,
      );
      nextState = applyMemoryMove(nextState, targetPlayerId, {
        type: 'flip',
        index: secondIndex,
      });
    }
  }

  return {
    nextState,
    noticeUk: `Час вийшов — бот зробив хід за ${playerName}`,
  };
}
