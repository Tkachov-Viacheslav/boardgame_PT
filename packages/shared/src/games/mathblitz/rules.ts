import type { GameResult, MoveValidation, PlayerInfo, RngFn, TurnTimerOption } from '../../types';
import { generateProblemAt } from './generator';
import {
  MATHBLITZ_DEFAULT_ROUND_TIMER_MS,
  MATHBLITZ_MAX_STORED_MISTAKES,
  MATHBLITZ_SPRINT_BASE_POINTS,
  MATHBLITZ_SPRINT_MAX_STREAK_BONUS,
  MATHBLITZ_SPRINT_STREAK_STEP,
  MATHBLITZ_WRONG_LOCKOUT_MS,
  type MathBlitzConfig,
  type MathBlitzMistakeItem,
  type MathBlitzMove,
  type MathBlitzPlayerState,
  type MathBlitzProblem,
  type MathBlitzRoundSummary,
  type MathBlitzState,
} from './types';

function appendMistake(
  mistakes: MathBlitzMistakeItem[],
  item: MathBlitzMistakeItem,
): MathBlitzMistakeItem[] {
  const withoutSame = mistakes.filter((m) => m.problemIndex !== item.problemIndex);
  const next = [...withoutSame, item];
  return next.length > MATHBLITZ_MAX_STORED_MISTAKES
    ? next.slice(next.length - MATHBLITZ_MAX_STORED_MISTAKES)
    : next;
}

function createInitialSeed(rng?: RngFn): number {
  const source = rng ? rng() : Math.random();
  return Math.floor(source * 0xffffffff) >>> 0 || 1;
}

export function ensureProblemAt(
  state: MathBlitzState,
  targetIndex: number,
): { problems: MathBlitzProblem[]; rngSeed: number } {
  if (targetIndex < state.problems.length) {
    return { problems: state.problems, rngSeed: state.rngSeed };
  }
  const problems = [...state.problems];
  let rngSeed = state.rngSeed;
  while (problems.length <= targetIndex) {
    const prevExpr = problems.length > 0 ? problems[problems.length - 1]?.expression ?? null : null;
    const generated = generateProblemAt({
      seed: rngSeed,
      index: problems.length,
      difficulty: state.config.difficulty,
      mode: state.config.mode,
      topics: state.config.topics,
      previousExpression: prevExpr,
    });
    problems.push(generated.problem);
    rngSeed = generated.nextRngSeed;
  }
  return { problems, rngSeed };
}

export function createInitialMathBlitzState(
  players: PlayerInfo[],
  config: MathBlitzConfig,
  rng?: RngFn,
  nowMs: number = Date.now(),
): MathBlitzState {
  const initialSeed = createInitialSeed(rng);
  const first = generateProblemAt({
    seed: initialSeed,
    index: 0,
    difficulty: config.difficulty,
    mode: config.mode,
    topics: config.topics,
  });

  const playerOrder = players.map((p) => p.id);
  const playerMap: Record<string, MathBlitzPlayerState> = {};
  for (const player of players) {
    playerMap[player.id] = {
      id: player.id,
      nickname: player.nickname,
      avatarSeed: player.avatarSeed,
      score: 0,
      solvedCount: 0,
      wrongCount: 0,
      skippedCount: 0,
      streak: 0,
      bestStreak: 0,
      problemIndex: 0,
      lockedUntilMs: 0,
      lastFeedback: null,
      mistakes: [],
    };
  }

  return {
    config,
    rngSeed: first.nextRngSeed,
    playerOrder,
    activePlayerIds: [...playerOrder],
    players: playerMap,
    problems: [first.problem],
    currentRoundIndex: 0,
    lastRoundSummary: null,
    startedAtMs: nowMs,
    result: null,
  };
}

export function getMathBlitzTimerDurationMs(
  config: MathBlitzConfig,
  state: MathBlitzState,
  defaultTurnTimerSec: TurnTimerOption,
): number {
  if (state.result !== null) {
    return 0;
  }
  if (config.mode === 'sprint') {
    return config.sprintDurationSec * 1000;
  }
  if (config.mode === 'endless') {
    return 0;
  }
  // У режимі раундів використовуємо таймер кімнати, або 25 с за замовчуванням у мультиплеєрі
  if (defaultTurnTimerSec > 0) {
    return defaultTurnTimerSec * 1000;
  }
  return state.playerOrder.length <= 1 ? 0 : MATHBLITZ_DEFAULT_ROUND_TIMER_MS;
}

export function shouldPreserveMathBlitzTimer(
  previousState: MathBlitzState,
  nextState: MathBlitzState,
): boolean {
  if (nextState.result !== null) {
    return false;
  }
  if (nextState.config.mode === 'sprint') {
    return true;
  }
  if (nextState.config.mode === 'endless') {
    return true;
  }
  return previousState.currentRoundIndex === nextState.currentRoundIndex;
}

export function computeMathBlitzResult(state: MathBlitzState, reasonUk: string): GameResult {
  const ranked = state.activePlayerIds
    .map((id) => state.players[id])
    .filter((p): p is MathBlitzPlayerState => Boolean(p))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.solvedCount !== a.solvedCount) return b.solvedCount - a.solvedCount;
      return a.wrongCount - b.wrongCount;
    });

  if (ranked.length === 0) {
    return { status: 'draw', reasonUk };
  }

  if (state.playerOrder.length <= 1) {
    const solo = ranked[0]!;
    if (state.config.mode === 'endless') {
      return {
        status: 'win',
        winnerId: solo.id,
        reasonUk: `Безкінечний режим завершено: ${solo.score} очок (${solo.solvedCount} розв’язано)`,
      };
    }
    const soloReason =
      state.config.mode === 'sprint'
        ? `Спринт завершено: ${solo.score} очок (${solo.solvedCount} розв’язано)`
        : `Соло завершено: ${solo.solvedCount} із ${state.config.totalRounds} прикладів`;
    return {
      status: 'win',
      winnerId: solo.id,
      reasonUk: soloReason,
    };
  }

  const leader = ranked[0]!;
  const runnerUp = ranked[1];
  if (
    runnerUp &&
    leader.score === runnerUp.score &&
    leader.solvedCount === runnerUp.solvedCount &&
    leader.wrongCount === runnerUp.wrongCount
  ) {
    return {
      status: 'draw',
      reasonUk: `${reasonUk} — рівний рахунок (${leader.score})`,
    };
  }

  return {
    status: 'win',
    winnerId: leader.id,
    reasonUk: `${leader.nickname} перемагає з рахунком ${leader.score}!`,
  };
}

export function validateMathBlitzMove(
  state: MathBlitzState,
  playerId: string,
  move: MathBlitzMove,
  nowMs: number = Date.now(),
): MoveValidation {
  if (state.result !== null) {
    return { valid: false, reasonUk: 'Партія вже завершена' };
  }
  if (!state.activePlayerIds.includes(playerId)) {
    return { valid: false, reasonUk: 'Ви не берете участь у цій партії' };
  }
  const player = state.players[playerId];
  if (!player) {
    return { valid: false, reasonUk: 'Гравця не знайдено' };
  }

  const expectedIndex =
    state.config.mode === 'rounds' ? state.currentRoundIndex : player.problemIndex;
  if (move.problemIndex !== expectedIndex) {
    return { valid: false, reasonUk: 'Цей приклад уже неактуальний' };
  }

  if (move.type === 'skip') {
    const canSkip =
      state.config.mode === 'sprint' ||
      state.config.mode === 'endless' ||
      state.activePlayerIds.length <= 1;
    if (!canSkip) {
      return { valid: false, reasonUk: 'Пропуск доступний у спринті, безкінечному або соло-режимі' };
    }
    return { valid: true };
  }

  if (state.config.mode === 'rounds' && player.lockedUntilMs > nowMs) {
    const secLeft = ((player.lockedUntilMs - nowMs) / 1000).toFixed(1);
    return { valid: false, reasonUk: `Зачекайте ${secLeft} с після помилки` };
  }

  return { valid: true };
}

function advanceRoundsState(
  state: MathBlitzState,
  players: Record<string, MathBlitzPlayerState>,
  summary: MathBlitzRoundSummary,
): MathBlitzState {
  const nextRoundIndex = state.currentRoundIndex + 1;
  const resetPlayers: Record<string, MathBlitzPlayerState> = {};
  for (const id of state.playerOrder) {
    const p = players[id];
    if (p) {
      resetPlayers[id] = { ...p, lockedUntilMs: 0, problemIndex: nextRoundIndex };
    }
  }

  if (nextRoundIndex >= state.config.totalRounds) {
    const finished: MathBlitzState = {
      ...state,
      players: resetPlayers,
      currentRoundIndex: nextRoundIndex,
      lastRoundSummary: summary,
    };
    return {
      ...finished,
      result: computeMathBlitzResult(finished, 'Усі раунди завершено'),
    };
  }

  const { problems, rngSeed } = ensureProblemAt(state, nextRoundIndex);
  return {
    ...state,
    rngSeed,
    problems,
    players: resetPlayers,
    currentRoundIndex: nextRoundIndex,
    lastRoundSummary: summary,
  };
}

function applyRoundsMove(
  state: MathBlitzState,
  playerId: string,
  move: MathBlitzMove,
  nowMs: number,
): MathBlitzState {
  const player = state.players[playerId];
  const problem = state.problems[state.currentRoundIndex];
  if (!player || !problem) {
    return state;
  }

  if (move.type === 'skip') {
    const updatedPlayer: MathBlitzPlayerState = {
      ...player,
      skippedCount: player.skippedCount + 1,
      streak: 0,
      mistakes: appendMistake(player.mistakes, {
        problemIndex: problem.index,
        expression: problem.expression,
        correctAnswer: problem.answer,
        userAnswer: null,
        kind: 'skipped',
        inputKind: problem.inputKind,
      }),
      lastFeedback: {
        kind: 'skipped',
        expression: problem.expression,
        correctAnswer: problem.answer,
        inputKind: problem.inputKind,
        pointsDelta: 0,
        timestampMs: nowMs,
      },
    };
    const nextPlayers = { ...state.players, [playerId]: updatedPlayer };
    return advanceRoundsState(state, nextPlayers, {
      roundNumber: state.currentRoundIndex + 1,
      expression: problem.expression,
      correctAnswer: problem.answer,
      inputKind: problem.inputKind,
      winnerId: null,
      winnerNickname: null,
      reason: 'skipped',
    });
  }

  if (move.value === problem.answer) {
    const nextStreak = player.streak + 1;
    const updatedPlayer: MathBlitzPlayerState = {
      ...player,
      score: player.score + 1,
      solvedCount: player.solvedCount + 1,
      streak: nextStreak,
      bestStreak: Math.max(player.bestStreak, nextStreak),
      lastFeedback: {
        kind: 'correct',
        expression: problem.expression,
        correctAnswer: problem.answer,
        inputKind: problem.inputKind,
        pointsDelta: 1,
        timestampMs: nowMs,
      },
    };
    const nextPlayers = { ...state.players, [playerId]: updatedPlayer };
    return advanceRoundsState(state, nextPlayers, {
      roundNumber: state.currentRoundIndex + 1,
      expression: problem.expression,
      correctAnswer: problem.answer,
      inputKind: problem.inputKind,
      winnerId: player.id,
      winnerNickname: player.nickname,
      reason: 'solved',
    });
  }

  const applyLockout = state.activePlayerIds.length > 1;
  const updatedPlayer: MathBlitzPlayerState = {
    ...player,
    wrongCount: player.wrongCount + 1,
    streak: 0,
    lockedUntilMs: applyLockout ? nowMs + MATHBLITZ_WRONG_LOCKOUT_MS : 0,
    mistakes: appendMistake(player.mistakes, {
      problemIndex: problem.index,
      expression: problem.expression,
      correctAnswer: problem.answer,
      userAnswer: move.value,
      kind: 'wrong',
      inputKind: problem.inputKind,
    }),
    lastFeedback: {
      kind: 'wrong',
      expression: problem.expression,
      inputKind: problem.inputKind,
      pointsDelta: 0,
      timestampMs: nowMs,
    },
  };
  return {
    ...state,
    players: { ...state.players, [playerId]: updatedPlayer },
  };
}

function applySprintMove(
  state: MathBlitzState,
  playerId: string,
  move: MathBlitzMove,
  nowMs: number,
): MathBlitzState {
  const player = state.players[playerId];
  if (!player) return state;

  const { problems: ensuredProblems, rngSeed: ensuredSeed } = ensureProblemAt(
    state,
    player.problemIndex + 1,
  );
  const problem = ensuredProblems[player.problemIndex];
  if (!problem) return state;

  if (move.type === 'skip') {
    const updatedPlayer: MathBlitzPlayerState = {
      ...player,
      skippedCount: player.skippedCount + 1,
      streak: 0,
      problemIndex: player.problemIndex + 1,
      mistakes: appendMistake(player.mistakes, {
        problemIndex: problem.index,
        expression: problem.expression,
        correctAnswer: problem.answer,
        userAnswer: null,
        kind: 'skipped',
        inputKind: problem.inputKind,
      }),
      lastFeedback: {
        kind: 'skipped',
        expression: problem.expression,
        correctAnswer: problem.answer,
        inputKind: problem.inputKind,
        pointsDelta: 0,
        timestampMs: nowMs,
      },
    };
    return {
      ...state,
      problems: ensuredProblems,
      rngSeed: ensuredSeed,
      players: { ...state.players, [playerId]: updatedPlayer },
    };
  }

  if (move.value === problem.answer) {
    const streakBonus = Math.min(
      player.streak * MATHBLITZ_SPRINT_STREAK_STEP,
      MATHBLITZ_SPRINT_MAX_STREAK_BONUS,
    );
    const pointsDelta = MATHBLITZ_SPRINT_BASE_POINTS + streakBonus;
    const nextStreak = player.streak + 1;
    const updatedPlayer: MathBlitzPlayerState = {
      ...player,
      score: player.score + pointsDelta,
      solvedCount: player.solvedCount + 1,
      streak: nextStreak,
      bestStreak: Math.max(player.bestStreak, nextStreak),
      problemIndex: player.problemIndex + 1,
      lastFeedback: {
        kind: 'correct',
        expression: problem.expression,
        correctAnswer: problem.answer,
        inputKind: problem.inputKind,
        pointsDelta,
        timestampMs: nowMs,
      },
    };
    return {
      ...state,
      problems: ensuredProblems,
      rngSeed: ensuredSeed,
      players: { ...state.players, [playerId]: updatedPlayer },
    };
  }

  const updatedPlayer: MathBlitzPlayerState = {
    ...player,
    wrongCount: player.wrongCount + 1,
    streak: 0,
    mistakes: appendMistake(player.mistakes, {
      problemIndex: problem.index,
      expression: problem.expression,
      correctAnswer: problem.answer,
      userAnswer: move.value,
      kind: 'wrong',
      inputKind: problem.inputKind,
    }),
    lastFeedback: {
      kind: 'wrong',
      expression: problem.expression,
      inputKind: problem.inputKind,
      pointsDelta: 0,
      timestampMs: nowMs,
    },
  };
  return {
    ...state,
    problems: ensuredProblems,
    rngSeed: ensuredSeed,
    players: { ...state.players, [playerId]: updatedPlayer },
  };
}

export function applyMathBlitzMove(
  state: MathBlitzState,
  playerId: string,
  move: MathBlitzMove,
  nowMs: number = Date.now(),
): MathBlitzState {
  if (state.config.mode === 'rounds') {
    return applyRoundsMove(state, playerId, move, nowMs);
  }
  return applySprintMove(state, playerId, move, nowMs);
}

export function advanceRoundOnTimeout(
  state: MathBlitzState,
  nowMs: number = Date.now(),
): MathBlitzState {
  const problem = state.problems[state.currentRoundIndex];
  if (!problem) {
    return {
      ...state,
      result: computeMathBlitzResult(state, 'Партію завершено'),
    };
  }

  const nextPlayers: Record<string, MathBlitzPlayerState> = {};
  for (const id of state.playerOrder) {
    const p = state.players[id];
    if (p) {
      nextPlayers[id] = {
        ...p,
        streak: 0,
        mistakes: appendMistake(p.mistakes, {
          problemIndex: problem.index,
          expression: problem.expression,
          correctAnswer: problem.answer,
          userAnswer: null,
          kind: 'timeout',
          inputKind: problem.inputKind,
        }),
        lastFeedback: {
          kind: 'timeout',
          expression: problem.expression,
          correctAnswer: problem.answer,
          inputKind: problem.inputKind,
          pointsDelta: 0,
          timestampMs: nowMs,
        },
      };
    }
  }

  return advanceRoundsState(state, nextPlayers, {
    roundNumber: state.currentRoundIndex + 1,
    expression: problem.expression,
    correctAnswer: problem.answer,
    inputKind: problem.inputKind,
    winnerId: null,
    winnerNickname: null,
    reason: 'timeout',
  });
}

export function handleMathBlitzPlayerRemoved(
  state: MathBlitzState,
  playerId: string,
): { nextState: MathBlitzState; noticeUk?: string } {
  if (state.result !== null) {
    return { nextState: state };
  }
  const nextActive = state.activePlayerIds.filter((id) => id !== playerId);
  if (nextActive.length === state.activePlayerIds.length) {
    return { nextState: state };
  }

  const removedName = state.players[playerId]?.nickname ?? 'Гравець';
  const updated: MathBlitzState = {
    ...state,
    activePlayerIds: nextActive,
  };

  if (nextActive.length === 0) {
    return {
      nextState: {
        ...updated,
        result: { status: 'draw', reasonUk: 'Усі гравці залишили партію' },
      },
      noticeUk: `${removedName} залишив гру — партію завершено`,
    };
  }

  if (state.playerOrder.length > 1 && nextActive.length === 1) {
    const winner = state.players[nextActive[0]!];
    return {
      nextState: {
        ...updated,
        result: {
          status: 'win',
          winnerId: nextActive[0]!,
          loserId: playerId,
          reasonUk: `${winner?.nickname ?? 'Гравець'} перемагає — суперники залишили гру`,
        },
      },
      noticeUk: `${removedName} залишив гру`,
    };
  }

  return {
    nextState: updated,
    noticeUk: `${removedName} залишив гру`,
  };
}
