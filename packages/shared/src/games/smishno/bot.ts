import type { TimeoutOrSkipOutcome } from '../../types';
import { getEligibleVoters } from './helpers';
import { applySmishnoMove } from './rules';
import type { SmishnoState } from './types';

export function getSmishnoTimerTargetPlayerId(state: SmishnoState): string | null {
  if (state.result !== null || state.phase === 'finished') {
    return null;
  }

  switch (state.phase) {
    case 'dice_roll':
      return state.diceContenders.find((id) => state.diceRolls[id] === null) ?? null;
    case 'draw_black':
    case 'revealing':
    case 'round_result':
      return state.hostPlayerId;
    case 'submitting':
      return state.submittingPlayerIds.find((id) => !(id in state.submissions)) ?? null;
    case 'voting': {
      const voters = getEligibleVoters(state, state.votingCandidates);
      return voters.find((id) => !(id in state.votes)) ?? null;
    }
    case 'fortune_ask':
    case 'fortune_draw':
    case 'fortune_revealed':
      return state.fortunePlayerId;
  }
}

export function applySmishnoTimeoutOrSkip(
  state: SmishnoState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<SmishnoState> {
  if (state.result !== null || state.phase === 'finished') {
    return { nextState: state, noticeUk: 'Партія вже завершена' };
  }

  const actor = state.players.find((p) => p.id === targetPlayerId);
  const actorName = actor?.nickname ?? 'Гравець';

  switch (state.phase) {
    case 'dice_roll':
      return {
        nextState: applySmishnoMove(state, targetPlayerId, { type: 'roll_dice' }),
        noticeUk: `Автокидок кубиків за ${actorName}`,
      };
    case 'draw_black':
      return {
        nextState: applySmishnoMove(state, targetPlayerId, { type: 'draw_black' }),
        noticeUk: `Ведучий ${actorName} автоматично витягнув чорну картку`,
      };
    case 'submitting': {
      const card = actor?.hand[0];
      if (!card) return { nextState: state, noticeUk: 'Немає картки для автоходу' };
      return {
        nextState: applySmishnoMove(state, targetPlayerId, {
          type: 'submit_white',
          cardId: card.id,
        }),
        noticeUk: `За ${actorName} подано випадкову білу картку`,
      };
    }
    case 'revealing': {
      const nextHidden = state.tableEntries.find((e) => !e.revealed);
      if (!nextHidden) return { nextState: state, noticeUk: 'Усі картки вже відкрито' };
      return {
        nextState: applySmishnoMove(state, targetPlayerId, {
          type: 'reveal_entry',
          entryId: nextHidden.entryId,
        }),
        noticeUk: 'Наступну відповідь відкрито автоматично',
      };
    }
    case 'voting': {
      const candidate = state.votingCandidates.find((entryId) => {
        const entry = state.tableEntries.find((e) => e.entryId === entryId);
        return entry && entry.authorId !== targetPlayerId;
      });
      if (!candidate) return { nextState: state, noticeUk: 'Немає варіанта для голосування' };
      return {
        nextState: applySmishnoMove(state, targetPlayerId, {
          type: 'cast_vote',
          entryId: candidate,
        }),
        noticeUk: `Автоголос за ${actorName}`,
      };
    }
    case 'round_result':
      return {
        nextState: applySmishnoMove(state, targetPlayerId, { type: 'next_round' }),
        noticeUk: 'Автоматичний перехід до наступного раунду',
      };
    case 'fortune_ask':
      return {
        nextState: applySmishnoMove(state, targetPlayerId, {
          type: 'fortune_ask',
          question: 'Що принесе мені цей тиждень?',
        }),
        noticeUk: `За ${actorName} поставлено випадкове питання`,
      };
    case 'fortune_draw':
      return {
        nextState: applySmishnoMove(state, targetPlayerId, { type: 'fortune_draw' }),
        noticeUk: 'Витягнуто наступну картку передбачення',
      };
    case 'fortune_revealed':
      return {
        nextState: applySmishnoMove(state, targetPlayerId, { type: 'fortune_next' }),
        noticeUk: 'Хід у гаданні передано далі',
      };
  }
}
