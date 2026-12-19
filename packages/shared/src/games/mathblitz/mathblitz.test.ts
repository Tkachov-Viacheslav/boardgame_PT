import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  applyMathBlitzMove,
  applyMathBlitzTimeoutOrSkip,
  createInitialMathBlitzState,
  generateProblemAt,
  getMathBlitzTimerDurationMs,
  getMathBlitzView,
  handleMathBlitzPlayerRemoved,
  MATHBLITZ_TOPICS,
  MathBlitzConfigSchema,
  mathBlitzPlugin,
  resolveProblemTier,
  shouldPreserveMathBlitzTimer,
  validateMathBlitzMove,
} from './index';

const TWO_PLAYERS: PlayerInfo[] = [
  { id: 'p1', nickname: 'Сова', avatarSeed: 's1' },
  { id: 'p2', nickname: 'Бобер', avatarSeed: 's2' },
];

const SOLO_PLAYER: PlayerInfo[] = [{ id: 'p1', nickname: 'Соло', avatarSeed: 's1' }];

function makeDeterministicRng(seed = 0.42): () => number {
  let x = seed;
  return () => {
    x = (x * 9301 + 49297) % 233280;
    return x / 233280;
  };
}

describe('mathblitz generator', () => {
  it('generates valid integer problems across all difficulties without consecutive duplicates', () => {
    for (const difficulty of ['easy', 'medium', 'hard', 'progressive'] as const) {
      let seed = 12345;
      let prevExpr: string | null = null;
      for (let i = 0; i < 40; i += 1) {
        const { problem, nextRngSeed } = generateProblemAt({
          seed,
          index: i,
          difficulty,
          previousExpression: prevExpr,
        });
        expect(Number.isInteger(problem.answer)).toBe(true);
        expect(Number.isFinite(problem.answer)).toBe(true);
        expect(problem.expression.length).toBeGreaterThanOrEqual(2);
        if (difficulty === 'easy') {
          expect(problem.answer).toBeGreaterThanOrEqual(0);
        }
        expect(problem.expression).not.toBe(prevExpr);
        prevExpr = problem.expression;
        seed = nextRngSeed;
      }
    }
  });

  it('escalates tiers in progressive difficulty and endless hard', () => {
    expect(resolveProblemTier('progressive', 0)).toBe('easy');
    expect(resolveProblemTier('progressive', 5)).toBe('easy');
    expect(resolveProblemTier('progressive', 6)).toBe('medium');
    expect(resolveProblemTier('progressive', 15)).toBe('medium');
    expect(resolveProblemTier('progressive', 16)).toBe('hard');
    expect(resolveProblemTier('progressive', 25)).toBe('hard');
    expect(resolveProblemTier('progressive', 26)).toBe('expert');
    expect(resolveProblemTier('hard', 20, 'endless')).toBe('expert');
  });

  it('generates valid integer answers across all topics including equations, sequences, percentages', () => {
    for (const topic of MATHBLITZ_TOPICS) {
      let seed = 777;
      for (let i = 0; i < 30; i += 1) {
        const { problem, nextRngSeed } = generateProblemAt({
          seed,
          index: i,
          difficulty: 'progressive',
          mode: 'endless',
          topics: [topic],
        });
        expect(problem.topic).toBe(topic);
        expect(Number.isInteger(problem.answer)).toBe(true);
        expect(Number.isFinite(problem.answer)).toBe(true);
        if (topic === 'comparison') {
          expect(problem.inputKind).toBe('compare');
          expect([-1, 0, 1]).toContain(problem.answer);
        } else if (topic === 'trueFalse') {
          expect(problem.inputKind).toBe('boolean');
          expect([0, 1]).toContain(problem.answer);
        } else {
          expect(problem.inputKind).toBe('number');
        }
        seed = nextRngSeed;
      }
    }
  });
});

describe('mathblitz rounds mode', () => {
  it('awards point to first correct answer, rejects stale problemIndex, and finishes after totalRounds', () => {
    const config = MathBlitzConfigSchema.parse({
      mode: 'rounds',
      difficulty: 'easy',
      totalRounds: 10,
    });
    let state = createInitialMathBlitzState(TWO_PLAYERS, config, makeDeterministicRng(), 1000);

    for (let round = 0; round < 10; round += 1) {
      const current = state.problems[round]!;
      const winnerId = round % 2 === 0 ? 'p1' : 'p2';
      const vOk = validateMathBlitzMove(
        state,
        winnerId,
        { type: 'answer', problemIndex: round, value: current.answer },
        2000 + round * 1000,
      );
      expect(vOk.valid).toBe(true);
      const prev = state;
      state = applyMathBlitzMove(
        state,
        winnerId,
        { type: 'answer', problemIndex: round, value: current.answer },
        2000 + round * 1000,
      );
      if (round < 9) {
        expect(shouldPreserveMathBlitzTimer(prev, state)).toBe(false);
        const stale = validateMathBlitzMove(
          state,
          'p2',
          { type: 'answer', problemIndex: round, value: current.answer },
          2100 + round * 1000,
        );
        expect(stale.valid).toBe(false);
      }
    }

    expect(state.result).not.toBeNull();
    expect(state.result?.status).toBe('draw');
    expect(state.players.p1?.score).toBe(5);
    expect(state.players.p2?.score).toBe(5);
  });

  it('applies lockout after wrong answer in multiplayer rounds mode and preserves timer', () => {
    const config = MathBlitzConfigSchema.parse({ mode: 'rounds', difficulty: 'medium' });
    const state = createInitialMathBlitzState(TWO_PLAYERS, config, makeDeterministicRng(), 1000);
    const current = state.problems[0]!;

    const afterWrong = applyMathBlitzMove(
      state,
      'p1',
      { type: 'answer', problemIndex: 0, value: current.answer + 999 },
      5000,
    );
    expect(shouldPreserveMathBlitzTimer(state, afterWrong)).toBe(true);
    expect(afterWrong.players.p1?.wrongCount).toBe(1);

    const duringLock = validateMathBlitzMove(
      afterWrong,
      'p1',
      { type: 'answer', problemIndex: 0, value: current.answer },
      5500,
    );
    expect(duringLock.valid).toBe(false);

    const afterLock = validateMathBlitzMove(
      afterWrong,
      'p1',
      { type: 'answer', problemIndex: 0, value: current.answer },
      6600,
    );
    expect(afterLock.valid).toBe(true);
  });

  it('advances round on timeout and supports solo skip', () => {
    const config = MathBlitzConfigSchema.parse({ mode: 'rounds', difficulty: 'easy', totalRounds: 10 });
    const multiState = createInitialMathBlitzState(TWO_PLAYERS, config, makeDeterministicRng(), 1000);
    const timeoutOutcome = applyMathBlitzTimeoutOrSkip(multiState, 'p1');
    expect(timeoutOutcome.nextState.currentRoundIndex).toBe(1);
    expect(timeoutOutcome.nextState.lastRoundSummary?.reason).toBe('timeout');

    const soloState = createInitialMathBlitzState(SOLO_PLAYER, config, makeDeterministicRng(), 1000);
    expect(validateMathBlitzMove(soloState, 'p1', { type: 'skip', problemIndex: 0 }).valid).toBe(true);
    const afterSkip = applyMathBlitzMove(soloState, 'p1', { type: 'skip', problemIndex: 0 }, 2000);
    expect(afterSkip.currentRoundIndex).toBe(1);
    expect(afterSkip.players.p1?.skippedCount).toBe(1);
  });
});

describe('mathblitz sprint mode & view security', () => {
  it('supports an endless mode without rounds or timer', () => {
    const config = MathBlitzConfigSchema.parse({
      mode: 'endless',
      difficulty: 'medium',
    });
    let state = createInitialMathBlitzState(SOLO_PLAYER, config, makeDeterministicRng(), 1000);
    expect(getMathBlitzTimerDurationMs(config, state, 60)).toBe(0);

    for (let i = 0; i < 12; i += 1) {
      const problem = state.problems[i]!;
      const prev = state;
      state = applyMathBlitzMove(
        state,
        'p1',
        { type: 'answer', problemIndex: i, value: problem.answer },
        2000 + i * 500,
      );
      expect(state.result).toBeNull();
      expect(shouldPreserveMathBlitzTimer(prev, state)).toBe(true);
    }

    expect(state.players.p1?.solvedCount).toBe(12);
    expect(state.players.p1?.problemIndex).toBe(12);
    expect(validateMathBlitzMove(state, 'p1', { type: 'skip', problemIndex: 12 }).valid).toBe(true);
  });

  it('gives shared problem sequence, applies combo scoring, preserves timer, and ends on timeout', () => {
    const config = MathBlitzConfigSchema.parse({
      mode: 'sprint',
      difficulty: 'medium',
      sprintDurationSec: 60,
    });
    let state = createInitialMathBlitzState(TWO_PLAYERS, config, makeDeterministicRng(), 1000);
    expect(getMathBlitzTimerDurationMs(config, state, 0)).toBe(60_000);

    // p1 solves 3 problems in a row: +10, +12, +14 = 36
    for (let i = 0; i < 3; i += 1) {
      const prob = state.problems[i]!;
      const prev = state;
      state = applyMathBlitzMove(
        state,
        'p1',
        { type: 'answer', problemIndex: i, value: prob.answer },
        2000 + i * 500,
      );
      expect(shouldPreserveMathBlitzTimer(prev, state)).toBe(true);
    }
    expect(state.players.p1?.score).toBe(36);
    expect(state.players.p1?.streak).toBe(3);

    // p2 solves problem 0 (same expression!) then skips problem 1
    const prob0 = state.problems[0]!;
    state = applyMathBlitzMove(
      state,
      'p2',
      { type: 'answer', problemIndex: 0, value: prob0.answer },
      4000,
    );
    expect(state.players.p2?.score).toBe(10);
    state = applyMathBlitzMove(state, 'p2', { type: 'skip', problemIndex: 1 }, 4500);
    expect(state.players.p2?.streak).toBe(0);
    expect(state.players.p2?.problemIndex).toBe(2);

    // Sprint timer expires -> p1 wins
    const finished = applyMathBlitzTimeoutOrSkip(state, 'p1');
    expect(finished.nextState.result?.status).toBe('win');
    expect(finished.nextState.result?.winnerId).toBe('p1');
  });

  it('never leaks current problem answer in view and handles player removal', () => {
    const config = MathBlitzConfigSchema.parse({ mode: 'rounds', difficulty: 'hard' });
    const state = createInitialMathBlitzState(TWO_PLAYERS, config, makeDeterministicRng(), 1000);
    const view = getMathBlitzView(state, 'p1', 'player');
    expect(view.myProblem).not.toBeNull();
    expect('answer' in (view.myProblem as unknown as Record<string, unknown>)).toBe(false);

    const removed = handleMathBlitzPlayerRemoved(state, 'p2');
    expect(removed.nextState.result?.status).toBe('win');
    expect(removed.nextState.result?.winnerId).toBe('p1');
    expect(mathBlitzPlugin.meta.minPlayers).toBe(1);
    expect(mathBlitzPlugin.meta.maxPlayers).toBe(8);
  });

  it('tracks mistakes for review without leaking active problem answer', () => {
    const config = MathBlitzConfigSchema.parse({
      mode: 'endless',
      difficulty: 'medium',
      topics: ['equations', 'percentages'],
    });
    let state = createInitialMathBlitzState(SOLO_PLAYER, config, makeDeterministicRng(), 1000);
    const prob0 = state.problems[0]!;

    // Помилка на активному прикладі -> у view поки приховано (античіт!)
    state = applyMathBlitzMove(
      state,
      'p1',
      { type: 'answer', problemIndex: 0, value: prob0.answer + 123 },
      2000,
    );
    const viewDuring = getMathBlitzView(state, 'p1', 'player');
    expect(viewDuring.myMistakes).toHaveLength(0);

    // Після розв'язання прикладу #0 -> помилка з'являється в розборі
    state = applyMathBlitzMove(
      state,
      'p1',
      { type: 'answer', problemIndex: 0, value: prob0.answer },
      2500,
    );
    const viewAfter = getMathBlitzView(state, 'p1', 'player');
    expect(viewAfter.myMistakes).toHaveLength(1);
    expect(viewAfter.myMistakes[0]?.correctAnswer).toBe(prob0.answer);
    expect(viewAfter.myMistakes[0]?.userAnswer).toBe(prob0.answer + 123);

    // Пропуск прикладу #1 одразу з'являється в розборі
    const prob1 = state.problems[1]!;
    state = applyMathBlitzMove(state, 'p1', { type: 'skip', problemIndex: 1 }, 3000);
    const viewAfterSkip = getMathBlitzView(state, 'p1', 'player');
    expect(viewAfterSkip.myMistakes).toHaveLength(2);
    expect(viewAfterSkip.myMistakes[1]?.kind).toBe('skipped');
    expect(viewAfterSkip.myMistakes[1]?.correctAnswer).toBe(prob1.answer);
  });
});
