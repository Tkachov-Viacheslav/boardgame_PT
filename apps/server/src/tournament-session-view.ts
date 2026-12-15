import type {
  GamePlugin,
  TournamentBestOf,
  TournamentBracket,
  TournamentGameId,
  TournamentMatchView,
  TournamentParticipantView,
  TournamentRoundView,
  TournamentStateView,
  TournamentStatus,
  TurnTimerOption,
} from '@boardgame/shared';
import type { MatchStatEntry } from './supabase-service';
import type { TournamentMatchOutcome, TournamentMatchRunner } from './tournament-match';
import type { TournamentParticipantRecord } from './tournament-participants';

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function normalizeTournamentGameConfig(
  gameId: TournamentGameId,
  rawConfig: unknown,
): unknown {
  if (gameId !== 'durak') {
    return rawConfig ?? {};
  }
  const base = isPlainRecord(rawConfig) ? { ...rawConfig } : {};
  return {
    ...base,
    teamMode: false,
    neighborsOnly: false,
  };
}

export interface BuildTournamentStateParams {
  code: string;
  gameId: TournamentGameId;
  status: TournamentStatus;
  bestOf: TournamentBestOf;
  turnTimerSec: TurnTimerOption;
  gameConfig: unknown;
  plugin: GamePlugin;
  hostId: string;
  bracket: TournamentBracket | null;
  participants: ReadonlyMap<string, TournamentParticipantRecord>;
  activeMatches: ReadonlyMap<string, TournamentMatchRunner>;
  participant: TournamentParticipantRecord;
  ownActiveMatch: TournamentMatchRunner | null;
  countSpectatorsForMatch: (matchId: string) => number;
}

export function buildTournamentStateView(
  params: BuildTournamentStateParams,
): TournamentStateView {
  const {
    code,
    gameId,
    status,
    bestOf,
    turnTimerSec,
    gameConfig,
    plugin,
    hostId,
    bracket,
    participants,
    activeMatches,
    participant,
    ownActiveMatch,
    countSpectatorsForMatch,
  } = params;

  const viewedRunner = ownActiveMatch
    ? ownActiveMatch
    : participant.watchingMatchId
      ? (activeMatches.get(participant.watchingMatchId) ?? null)
      : null;

  const rounds: TournamentRoundView[] = bracket
    ? bracket.rounds.map((round) => ({
        roundIndex: round.roundIndex,
        titleUk: round.titleUk,
        matches: round.matches.map((match): TournamentMatchView => {
          const runner = activeMatches.get(match.id);
          return {
            id: match.id,
            roundIndex: match.roundIndex,
            matchIndex: match.matchIndex,
            playerAId: match.playerAId,
            playerBId: match.playerBId,
            scoreA: runner ? runner.getScoreA() : match.scoreA,
            scoreB: runner ? runner.getScoreB() : match.scoreB,
            gameNumber: runner ? runner.getGameNumber() : match.gameNumber,
            status: match.status,
            winnerId: match.winnerId,
            winReasonUk: match.winReasonUk,
            isBye: match.isBye,
            isForfeit: match.isForfeit,
            disconnectDeadlineMs: runner ? runner.getDisconnectDeadlineMs() : null,
            disconnectedPlayerId: runner ? runner.getDisconnectedPlayerId() : null,
            spectatorCount: countSpectatorsForMatch(match.id),
          };
        }),
      }))
    : [];

  const participantViews: TournamentParticipantView[] = Array.from(participants.values()).map(
    (p) => ({
      id: p.id,
      nickname: p.nickname,
      avatarSeed: p.avatarSeed,
      avatarUrl: p.avatarUrl,
      role: p.role,
      isHost: p.id === hostId,
      isConnected: p.sockets.size > 0,
      eliminated: p.eliminated,
      seed: p.seed,
    }),
  );

  return {
    code,
    gameId,
    status,
    bestOf,
    turnTimerSec,
    gameConfig: plugin.sanitizeConfigForClient
      ? plugin.sanitizeConfigForClient(gameConfig)
      : gameConfig,
    hostId,
    championId: bracket?.championId ?? null,
    me: {
      id: participant.id,
      role: participant.role,
      isHost: participant.id === hostId,
      activeMatchId: ownActiveMatch?.matchId ?? null,
      watchingMatchId: ownActiveMatch ? null : (viewedRunner?.matchId ?? null),
    },
    participants: participantViews,
    rounds,
    activeMatchRoom: viewedRunner
      ? viewedRunner.buildRoomStateView(
          participant.id,
          participant.id === hostId,
          hostId,
        )
      : null,
    activeMatchId: viewedRunner?.matchId ?? null,
    serverNowMs: Date.now(),
  };
}

export function buildTournamentMatchStatEntries(params: {
  code: string;
  gameId: TournamentGameId;
  playerA: TournamentParticipantRecord | undefined;
  playerB: TournamentParticipantRecord | undefined;
  outcome: TournamentMatchOutcome;
}): MatchStatEntry[] {
  const { code, gameId, playerA, playerB, outcome } = params;
  const entries: MatchStatEntry[] = [];
  for (const [player, opponent] of [
    [playerA, playerB],
    [playerB, playerA],
  ] as const) {
    if (!player?.userId) continue;
    const result: MatchStatEntry['outcome'] =
      outcome.winnerId === null
        ? 'loss'
        : outcome.winnerId === player.id
          ? 'win'
          : 'loss';
    entries.push({
      userId: player.userId,
      gameId,
      outcome: result,
      source: 'tournament',
      roomCode: code,
      opponents: opponent ? [opponent.nickname] : [],
      reasonUk: outcome.winReasonUk,
    });
  }
  return entries;
}
