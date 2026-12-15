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
      };
    }
  }

  const isSolo = state.playerOrder.length <= 1;
  const isEndless = state.config.mode === 'endless';
  const currentRoundNumber = isEndless
    ? (viewerPlayer?.problemIndex ?? Math.max(0, ...players.map((p) => p.problemIndex))) + 1
    : Math.min(state.currentRoundIndex + 1, state.config.totalRounds);
  const canSkip =
    role === 'player' &&
    Boolean(viewerPlayer) &&
    activeSet.has(viewerId) &&
    state.result === null &&
    (state.config.mode !== 'rounds' || state.activePlayerIds.length <= 1);

  return {
    mode: state.config.mode,
    difficulty: state.config.difficulty,
    totalRounds: state.config.totalRounds,
    sprintDurationSec: state.config.sprintDurationSec,
    currentRoundNumber,
    isSolo,
    players,
    myProblem,
    myLockedUntilMs: viewerPlayer?.lockedUntilMs ?? 0,
    myLastFeedback: viewerPlayer?.lastFeedback ?? null,
    lastRoundSummary: state.lastRoundSummary,
    canSkip,
    serverNowMs: nowMs,
    result: state.result,
  };
}
