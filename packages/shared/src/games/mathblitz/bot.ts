import {
  safeRngUnit,
  type BotDecisionContext,
  type BotDifficulty,
  type BotTurnAction,
} from '../../bot-types';
import type { TimeoutOrSkipOutcome } from '../../types';
import { advanceRoundOnTimeout, computeMathBlitzResult, ensureProblemAt } from './rules';
import {
  formatMathBlitzAnswerUk,
  type MathBlitzMove,
  type MathBlitzState,
  type MathBlitzTier,
} from './types';

export function getMathBlitzTimerTargetPlayerId(state: MathBlitzState): string | null {
  if (state.result !== null) {
    return null;
  }
  return state.activePlayerIds[0] ?? null;
}

export function getMathBlitzBotActionablePlayerIds(state: MathBlitzState): string[] {
  if (state.result !== null) {
    return [];
  }
  return [...state.activePlayerIds];
}

function computeSolveDelayMs(
  difficulty: BotDifficulty,
  tier: MathBlitzTier,
  rng: () => number,
): number {
  const tierFactor =
    tier === 'easy' ? 0.85 : tier === 'medium' ? 1.05 : tier === 'hard' ? 1.35 : 1.5;
  const range =
    difficulty === 'easy'
      ? { min: 4_200, max: 7_800 }
      : difficulty === 'medium'
        ? { min: 2_600, max: 4_800 }
        : { min: 1_350, max: 2_850 };
  const base = range.min + safeRngUnit(rng) * (range.max - range.min);
  return Math.round(base * tierFactor);
}

export function chooseMathBlitzBotTurn(
  context: BotDecisionContext<MathBlitzState>,
): BotTurnAction<MathBlitzMove> | null {
  const { state, botId, difficulty, rng } = context;
  if (state.result !== null) {
    return null;
  }
  const player = state.players[botId];
  if (!player || !state.activePlayerIds.includes(botId)) {
    return null;
  }

  const problemIndex =
    state.config.mode === 'rounds' ? state.currentRoundIndex : player.problemIndex;
  const { problems } = ensureProblemAt(state, problemIndex);
  const problem = problems[problemIndex];
  if (!problem) {
    return null;
  }

  const accuracy = difficulty === 'easy' ? 0.78 : difficulty === 'medium' ? 0.9 : 0.97;
  const isCorrect = safeRngUnit(rng) <= accuracy;

  let value = problem.answer;
  if (!isCorrect) {
    if (problem.inputKind === 'boolean') {
      value = problem.answer === 1 ? 0 : 1;
    } else if (problem.inputKind === 'compare') {
      const others = ([-1, 0, 1] as const).filter((v) => v !== problem.answer);
      value = others[safeRngUnit(rng) < 0.5 ? 0 : 1] ?? 0;
    } else {
      const deltaMagnitude = Math.max(1, Math.floor(safeRngUnit(rng) * 8) + 1);
      const sign = safeRngUnit(rng) < 0.5 ? -1 : 1;
      value = problem.answer + sign * deltaMagnitude;
    }
  }

  const lockoutRemain = Math.max(0, player.lockedUntilMs - Date.now());
  const delayMs = lockoutRemain + computeSolveDelayMs(difficulty, problem.tier, rng);

  return {
    move: {
      type: 'answer',
      problemIndex,
      value,
    },
    delayMs,
  };
}

export function applyMathBlitzTimeoutOrSkip(
  state: MathBlitzState,
  _targetPlayerId: string,
): TimeoutOrSkipOutcome<MathBlitzState> {
  if (state.result !== null) {
    return { nextState: state, noticeUk: 'Партія вже завершена' };
  }

  if (state.config.mode === 'sprint') {
    const result = computeMathBlitzResult(state, 'Час спринту вийшов');
    return {
      nextState: { ...state, result },
      noticeUk: 'Час спринту вийшов! Підраховуємо результати',
    };
  }
  if (state.config.mode === 'endless') {
    return {
      nextState: state,
      noticeUk: 'Безкінечний режим триває без обмеження часу',
    };
  }

  const problem = state.problems[state.currentRoundIndex];
  const nextState = advanceRoundOnTimeout(state);
  const answerHint = problem
    ? ` (відповідь: ${formatMathBlitzAnswerUk(problem.answer, problem.inputKind)})`
    : '';
  return {
    nextState,
    noticeUk: `Час на приклад вийшов${answerHint}`,
  };
}
