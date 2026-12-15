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

  it('escalates tiers in progressive difficulty', () => {
    expect(resolveProblemTier('progressive', 0)).toBe('easy');
    expect(resolveProblemTier('progressive', 3)).toBe('easy');
    expect(resolveProblemTier('progressive', 4)).toBe('medium');
    expect(resolveProblemTier('progressive', 9)).toBe('medium');
    expect(resolveProblemTier('progressive', 10)).toBe('hard');
  });

  it('spans a wide difficulty range for medium and hard tiers', () => {
    for (const tier of ['medium', 'hard'] as const) {
      const difficulty = tier;
      const answers: number[] = [];
      let seed = 777;
      for (let i = 0; i < 120; i += 1) {
        const { problem, nextRngSeed } = generateProblemAt({ seed, index: 0, difficulty });
        answers.push(problem.answer);
        seed = nextRngSeed;
      }
      const min = Math.min(...answers);
      const max = Math.max(...answers);
      expect(max).toBeGreaterThan(min * 4);
      expect(answers.every((a) => Number.isInteger(a))).toBe(true);
      if (tier === 'hard') {
        expect(max).toBeGreaterThan(300);
        expect(answers.some((a) => a < 0)).toBe(false);
      }
    }
  });
});

describe('mathblitz endless mode', () => {
  it('has no timer and never ends on its own', () => {
    const config = MathBlitzConfigSchema.parse({ mode: 'endless', difficulty: 'medium' });
    let state = createInitialMathBlitzState(TWO_PLAYERS, config, makeDeterministicRng(), 1000);
    expect(getMathBlitzTimerDurationMs(config, state, 25)).toBe(0);

    for (let i = 0; i < 5; i += 1) {
      const prob = state.problems[i]!;
      state = applyMathBlitzMove(
        state,
        'p1',
        { type: 'answer', problemIndex: i, value: prob.answer },
        2000 + i * 500,
      );
      expect(state.result).toBeNull();
      expect(state.players.p1?.problemIndex).toBe(i + 1);
      expect(state.players.p1?.score).toBe((i + 1) * (10 + i));
    }

    const timeoutOutcome = applyMathBlitzTimeoutOrSkip(state, 'p1');
    expect(timeoutOutcome.nextState.result).toBeNull();
  });

  it('allows skip, shows per-player problem in view, and finishes on leave', () => {
    const config = MathBlitzConfigSchema.parse({ mode: 'endless', difficulty: 'easy' });
    let state = createInitialMathBlitzState(TWO_PLAYERS, config, makeDeterministicRng(), 1000);

    expect(validateMathBlitzMove(state, 'p2', { type: 'skip', problemIndex: 0 }).valid).toBe(true);
    state = applyMathBlitzMove(state, 'p2', { type: 'skip', problemIndex: 0 }, 1500);
    expect(state.players.p2?.problemIndex).toBe(1);

    const view = getMathBlitzView(state, 'p1', 'player');
    expect(view.mode).toBe('endless');
    expect(view.canSkip).toBe(true);
    expect(view.myProblem?.index).toBe(0);

    const p1Done = applyMathBlitzMove(state, 'p1', { type: 'answer', problemIndex: 0, value: state.problems[0]!.answer }, 3000);
    expect(p1Done.players.p1?.solvedCount).toBe(1);

    const removed = handleMathBlitzPlayerRemoved(p1Done, 'p2');
    expect(removed.nextState.result?.status).toBe('win');
    expect(removed.nextState.result?.winnerId).toBe('p1');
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
});
