import type { ParticipantRole } from '../../types';
import type {
  MathBlitzCurrentProblemView,
  MathBlitzPlayerView,
  MathBlitzState,
  MathBlitzView,
} from './types';

export function getMathBlitzView(
  state: MathBlitzState,
  viewerId: string,
  role: ParticipantRole,
): MathBlitzView {
  const nowMs = Date.now();
  const activeSet = new Set(state.activePlayerIds);

  const players: MathBlitzPlayerView[] = state.playerOrder
    .map((id) => state.players[id])
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => ({
      id: p.id,
      nickname: p.nickname,
      avatarSeed: p.avatarSeed,
      score: p.score,
      solvedCount: p.solvedCount,
      wrongCount: p.wrongCount,
      skippedCount: p.skippedCount,
      streak: p.streak,
      bestStreak: p.bestStreak,
      problemIndex: p.problemIndex,
      isActive: activeSet.has(p.id),
    }));

  const viewerPlayer = role === 'player' ? state.players[viewerId] ?? null : null;

  let myProblem: MathBlitzCurrentProblemView | null = null;
  if (state.result === null) {
    const problemIndex =
      state.config.mode === 'rounds'
        ? state.currentRoundIndex
        : viewerPlayer
          ? viewerPlayer.problemIndex
          : Math.max(0, ...players.map((p) => p.problemIndex));
    const problem = state.problems[problemIndex];
    if (problem) {
      myProblem = {
        index: problem.index,
        expression: problem.expression,
        tier: problem.tier,
        topic: problem.topic,
        inputKind: problem.inputKind,
      };
    }
  }

  const isSolo = state.playerOrder.length <= 1;
  const canSkip =
    role === 'player' &&
    Boolean(viewerPlayer) &&
    activeSet.has(viewerId) &&
    state.result === null &&
    (state.config.mode === 'sprint' ||
      state.config.mode === 'endless' ||
      state.activePlayerIds.length <= 1);

  const activeProblemIndex = myProblem?.index ?? -1;
  // Античіт: не показуємо правильну відповідь для поточного активного прикладу
  const myMistakes = viewerPlayer
    ? viewerPlayer.mistakes.filter(
        (m) => state.result !== null || m.problemIndex !== activeProblemIndex,
      )
    : [];

  return {
    mode: state.config.mode,
    difficulty: state.config.difficulty,
    topics: state.config.topics,
    totalRounds: state.config.totalRounds,
    sprintDurationSec: state.config.sprintDurationSec,
    currentRoundNumber: Math.min(state.currentRoundIndex + 1, state.config.totalRounds),
    isSolo,
    players,
    myProblem,
    myLockedUntilMs: viewerPlayer?.lockedUntilMs ?? 0,
    myLastFeedback: viewerPlayer?.lastFeedback ?? null,
    myMistakes,
    lastRoundSummary: state.lastRoundSummary,
    canSkip,
    serverNowMs: nowMs,
    result: state.result,
  };
}
