import {
  pickRandomBotItem,
  safeRngUnit,
  type BotDecisionContext,
  type BotTurnAction,
} from '../../bot-types';
import type { TimeoutOrSkipOutcome } from '../../types';
import { applyRouletteTimeout } from './rules';
import type { RouletteMove, RouletteState } from './types';

function clampStake(raw: number, chips: number): number {
  const capped = Math.min(1000, chips, Math.max(10, Math.round(raw / 10) * 10));
  return Math.max(10, Math.min(chips, capped));
}

export function chooseRouletteBotTurn(
  context: BotDecisionContext<RouletteState>,
): BotTurnAction<RouletteMove> | null {
  const { state, botId, difficulty, rng } = context;
  if (state.result !== null || state.activePlayerId !== botId) {
    return null;
  }

  const me = state.players.find((p) => p.id === botId && !p.isRemoved);
  if (!me) return null;
  if (me.chips < 10) {
    return { move: { type: 'skip' }, delayMs: 600 };
  }

  const roundsLeft = Math.max(1, state.totalRounds - state.round + 1);
  const opponents = state.players.filter((p) => p.id !== botId && !p.isRemoved);
  const maxOppChips = opponents.reduce((best, p) => Math.max(best, p.chips), 0);
  const lead = me.chips - maxOppChips;

  if (difficulty === 'easy') {
    const roll = safeRngUnit(rng);
    const stake = clampStake(me.chips * (0.05 + safeRngUnit(rng) * 0.2), me.chips);
    if (roll < 0.45) {
      return {
        move: { type: 'bet', kind: 'color', choice: safeRngUnit(rng) < 0.5 ? 'red' : 'black', stake },
        delayMs: 700,
      };
    }
    if (roll < 0.75) {
      const choice = pickRandomBotItem(['odd', 'even', 'low', 'high'] as const, rng) ?? 'even';
      return { move: { type: 'bet', kind: 'parity', choice, stake }, delayMs: 700 };
    }
    const num = Math.floor(safeRngUnit(rng) * 37);
    return {
      move: { type: 'bet', kind: 'number', choice: num, stake: clampStake(Math.min(100, stake), me.chips) },
      delayMs: 720,
    };
  }

  if (difficulty === 'hard') {
    // Турнірна стратегія лідерборду: зберігаємо лідерство або робимо розрахований ривок
    if (roundsLeft <= 2 && lead > 150) {
      if (roundsLeft === 1 && lead > 300) {
        return { move: { type: 'skip' }, delayMs: 650 };
      }
      return {
        move: {
          type: 'bet',
          kind: 'color',
          choice: safeRngUnit(rng) < 0.5 ? 'red' : 'black',
          stake: clampStake(Math.min(50, me.chips * 0.05), me.chips),
        },
        delayMs: 750,
      };
    }

    if (roundsLeft <= 2 && lead < -80) {
      // Відстаємо на фініші — ставимо на дюжину/колонку (×2) або число (×3), щоб догнати
      const needed = Math.abs(lead) + 40;
      const stake = clampStake(Math.min(me.chips * 0.65, needed), me.chips);
      const useDozen = safeRngUnit(rng) < 0.6;
      return {
        move: {
          type: 'bet',
          kind: useDozen ? 'dozen' : 'column',
          choice: (Math.floor(safeRngUnit(rng) * 3) + 1) as 1 | 2 | 3,
          stake,
        },
        delayMs: 780,
      };
    }

    // Основна фаза: консервативний Келлі-розмір ставки на 1:1 або дюжину
    const stake = clampStake(me.chips * (lead < 0 ? 0.16 : 0.1), me.chips);
    if (safeRngUnit(rng) < 0.65) {
      const useColor = safeRngUnit(rng) < 0.55;
      return {
        move: useColor
          ? { type: 'bet', kind: 'color', choice: safeRngUnit(rng) < 0.5 ? 'red' : 'black', stake }
          : {
              type: 'bet',
              kind: 'parity',
              choice: pickRandomBotItem(['odd', 'even', 'low', 'high'] as const, rng) ?? 'low',
              stake,
            },
        delayMs: 740,
      };
    }
    return {
      move: {
        type: 'bet',
        kind: 'dozen',
        choice: (Math.floor(safeRngUnit(rng) * 3) + 1) as 1 | 2 | 3,
        stake,
      },
      delayMs: 740,
    };
  }

  // Medium: збалансовані ставки по 10–18% стеку
  const stake = clampStake(me.chips * (0.1 + safeRngUnit(rng) * 0.08), me.chips);
  const pick = safeRngUnit(rng);
  if (pick < 0.5) {
    return {
      move: { type: 'bet', kind: 'color', choice: safeRngUnit(rng) < 0.5 ? 'red' : 'black', stake },
      delayMs: 720,
    };
  }
  if (pick < 0.85) {
    return {
      move: {
        type: 'bet',
        kind: 'dozen',
        choice: (Math.floor(safeRngUnit(rng) * 3) + 1) as 1 | 2 | 3,
        stake,
      },
      delayMs: 720,
    };
  }
  return {
    move: {
      type: 'bet',
      kind: 'parity',
      choice: pickRandomBotItem(['odd', 'even', 'low', 'high'] as const, rng) ?? 'even',
      stake,
    },
    delayMs: 720,
  };
}

export function applyRouletteTimeoutOrSkip(
  state: RouletteState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<RouletteState> {
  return {
    nextState: applyRouletteTimeout(state, targetPlayerId),
    noticeUk: 'Час вийшов — ставка пропущена',
  };
}
