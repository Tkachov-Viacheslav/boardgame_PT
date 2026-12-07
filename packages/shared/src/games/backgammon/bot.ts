import type { TimeoutOrSkipOutcome } from '../../types';
import { getOpponentColor } from './board';
import { getLegalBackgammonMoves } from './moves';
import { applyBackgammonMove } from './rules';
import type { BackgammonLegalMove, BackgammonState } from './types';

function scoreBotMove(state: BackgammonState, move: BackgammonLegalMove): number {
  let score = 0;
  if (move.to === 'off') {
    score += 100;
  }
  if (move.from === 'bar') {
    score += 60;
  }
  if (typeof move.to === 'number') {
    const target = state.points[move.to]!;
    const opponent = getOpponentColor(state.turnColor);
    if (state.variant === 'short' && target.owner === opponent && target.count === 1) {
      score += 45;
    }
    if (target.owner === state.turnColor && target.count === 1) {
      score += 20;
    }
  }
  return score + move.die;
}

function pickBestBotMove(
  state: BackgammonState,
  moves: readonly BackgammonLegalMove[],
): BackgammonLegalMove {
  let best = moves[0]!;
  let bestScore = scoreBotMove(state, best);
  for (let i = 1; i < moves.length; i += 1) {
    const candidate = moves[i]!;
    const candidateScore = scoreBotMove(state, candidate);
    if (candidateScore > bestScore) {
      best = candidate;
      bestScore = candidateScore;
    }
  }
  return best;
}

export function applyBackgammonTimeoutOrSkip(
  state: BackgammonState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<BackgammonState> {
  if (state.result !== null) {
    return { nextState: state, noticeUk: 'Партію вже завершено' };
  }
  const activePlayer = state.players[state.turnColor];
  if (activePlayer.id !== targetPlayerId) {
    return { nextState: state, noticeUk: 'Зараз хід іншого гравця' };
  }

  let current = state;
  if (current.phase === 'roll') {
    current = applyBackgammonMove(current, targetPlayerId, { type: 'roll' });
  }

  while (
    current.result === null &&
    current.turnColor === activePlayer.color &&
    current.phase === 'move'
  ) {
    const legal = getLegalBackgammonMoves(current);
    if (legal.length === 0) {
      break;
    }
    const chosen = pickBestBotMove(current, legal);
    current = applyBackgammonMove(current, targetPlayerId, {
      type: 'move',
      from: chosen.from,
      to: chosen.to,
      die: chosen.die,
    });
  }

  return {
    nextState: current,
    noticeUk: `Автохід за часом: ${activePlayer.nickname}`,
  };
}
