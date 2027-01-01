import {
  TOURNAMENT_MIN_PLAYERS,
  completeBracketMatch,
  findBracketMatch,
  getReadyPendingMatches,
  isMatchResolved,
  type GamePlugin,
  type NoticeSeverity,
  type TournamentBestOf,
  type TournamentBracket,
  type TournamentGameId,
  type TournamentStatus,
  type TurnTimerOption,
} from '@boardgame/shared';
import { errorResult, okResult, type RoomActionResult } from './room-types';
import type { MatchStatEntry, TournamentTrophyEntry } from './supabase-service';
import {
  DEFAULT_DISCONNECT_FORFEIT_MS,
  DEFAULT_NEXT_GAME_DELAY_MS,
  DEFAULT_SERIES_COMPLETE_DELAY_MS,
  TournamentMatchRunner,
  type TournamentMatchOutcome,
} from './tournament-match';
import type { TournamentParticipants } from './tournament-participants';
import { getClientGameConfig } from './room-session-view';
import { buildTournamentMatchStatEntries } from './tournament-session-view';

export interface TournamentMatchContext {
  readonly gameId: TournamentGameId;
  readonly plugin: GamePlugin;
  readonly bestOf: TournamentBestOf;
  readonly turnTimerSec: TurnTimerOption;
  readonly gameConfig: unknown;
  readonly status: TournamentStatus;
  readonly bracket: TournamentBracket | null;
}

export interface TournamentMatchCoordinatorDeps {
  readonly code: string;
  readonly roster: TournamentParticipants;
  readonly disconnectForfeitMs?: number;
  readonly nextGameDelayMs?: number;
  readonly seriesCompleteDelayMs?: number;
  readonly getContext: () => TournamentMatchContext;
  readonly onTournamentFinished: () => void;
  readonly onStateChanged: () => void;
  readonly onPersistMatchStats?: (entries: MatchStatEntry[]) => void;
  readonly onPersistTournamentTrophy?: (entry: TournamentTrophyEntry) => void;
}

export class TournamentMatchCoordinator {
  private readonly activeMatches = new Map<string, TournamentMatchRunner>();
  private readonly disconnectForfeitMs: number;
  private readonly nextGameDelayMs: number;
  private readonly seriesCompleteDelayMs: number;
  private readonly deps: TournamentMatchCoordinatorDeps;

  public constructor(deps: TournamentMatchCoordinatorDeps) {
    this.deps = deps;
    this.disconnectForfeitMs = deps.disconnectForfeitMs ?? DEFAULT_DISCONNECT_FORFEIT_MS;
    this.nextGameDelayMs = deps.nextGameDelayMs ?? DEFAULT_NEXT_GAME_DELAY_MS;
    this.seriesCompleteDelayMs = deps.seriesCompleteDelayMs ?? DEFAULT_SERIES_COMPLETE_DELAY_MS;
  }

  public get size(): number {
    return this.activeMatches.size;
  }

  public has(matchId: string): boolean {
    return this.activeMatches.has(matchId);
  }

  public get(matchId: string): TournamentMatchRunner | undefined {
    return this.activeMatches.get(matchId);
  }

  public entriesMap(): ReadonlyMap<string, TournamentMatchRunner> {
    return this.activeMatches;
  }

  public findByPlayer(playerId: string): TournamentMatchRunner | null {
    for (const runner of this.activeMatches.values()) {
      if (runner.playerAId === playerId || runner.playerBId === playerId) {
        return runner;
      }
    }
    return null;
  }

  public syncConnectionsForPlayer(playerId: string): void {
    this.findByPlayer(playerId)?.syncConnections();
  }

  public startReadyMatches(): void {
    const ctx = this.deps.getContext();
    if (!ctx.bracket || ctx.status !== 'running' || ctx.bracket.isFinished) {
      return;
    }

    const ready = getReadyPendingMatches(ctx.bracket);
    for (const match of ready) {
      const playerA = this.deps.roster.get(match.playerAId!);
      const playerB = this.deps.roster.get(match.playerBId!);
      const aLeft = !playerA || playerA.eliminated;
      const bLeft = !playerB || playerB.eliminated;

      if (aLeft || bLeft) {
        const winnerId = aLeft && bLeft ? null : aLeft ? match.playerBId : match.playerAId;
        completeBracketMatch(ctx.bracket, match.id, {
          winnerId,
          winReasonUk: winnerId
            ? 'Технічна перемога (суперник покинув турнір)'
            : 'Обидва гравці покинули турнір',
          isForfeit: true,
        });
        continue;
      }

      match.status = 'playing';
      const runner = new TournamentMatchRunner({
        tournamentCode: this.deps.code,
        matchId: match.id,
        gameId: ctx.gameId,
        plugin: ctx.plugin,
        bestOf: ctx.bestOf,
        turnTimerSec: ctx.turnTimerSec,
        gameConfig: ctx.gameConfig,
        playerAId: match.playerAId!,
        playerBId: match.playerBId!,
        disconnectForfeitMs: this.disconnectForfeitMs,
        nextGameDelayMs: this.nextGameDelayMs,
        seriesCompleteDelayMs: this.seriesCompleteDelayMs,
        getPlayerMeta: (id) => this.deps.roster.getPlayerMeta(id),
        onEmitNotice: (type, messageUk) => this.emitNoticeToMatch(match.id, type, messageUk),
        onStateChanged: () => this.deps.onStateChanged(),
        onSeriesCompleted: (outcome) => this.finalizeMatch(match.id, outcome),
      });
      this.activeMatches.set(match.id, runner);
      runner.start();
    }

    if (ctx.bracket.isFinished) {
      this.finishTournament();
    }
  }

  public finalizeMatch(matchId: string, outcome: TournamentMatchOutcome): void {
    const ctx = this.deps.getContext();
    if (!ctx.bracket) return;

    const runner = this.activeMatches.get(matchId);
    const match = findBracketMatch(ctx.bracket, matchId);
    if (match && runner) {
      match.scoreA = runner.getScoreA();
      match.scoreB = runner.getScoreB();
      match.gameNumber = runner.getGameNumber();
    }
    if (runner) {
      this.activeMatches.delete(matchId);
    }

    if (match) {
      this.persistMatchStats(ctx.gameId, match.playerAId, match.playerBId, outcome);
      if (outcome.winnerId === null) {
        if (match.playerAId) this.deps.roster.markEliminated(match.playerAId);
        if (match.playerBId) this.deps.roster.markEliminated(match.playerBId);
      } else {
        const loserId =
          outcome.winnerId === match.playerAId ? match.playerBId : match.playerAId;
        if (loserId) this.deps.roster.markEliminated(loserId);
      }
    }

    this.deps.roster.clearWatchingMatch(matchId);
    completeBracketMatch(ctx.bracket, matchId, outcome);

    if (outcome.winnerId) {
      const winnerName = this.deps.roster.get(outcome.winnerId)?.nickname ?? 'Гравець';
      this.deps.roster.emitNotice('info', `${winnerName} перемагає в матчі та проходить далі!`);
    }

    if (ctx.bracket.isFinished) {
      this.finishTournament();
    } else if (
      this.activeMatches.size === 0 &&
      getReadyPendingMatches(ctx.bracket).length > 0
    ) {
      this.deps.roster.emitNotice(
        'info',
        'Етап завершено! Очікуємо, поки ведучий запустить наступний етап',
      );
    }
    this.deps.onStateChanged();
  }

  public forfeitPlayerActiveMatch(playerId: string, reasonUk: string): void {
    const runner = this.findByPlayer(playerId);
    if (!runner) return;

    const opponentId =
      runner.playerAId === playerId ? runner.playerBId : runner.playerAId;
    const matchId = runner.matchId;
    runner.dispose();
    this.activeMatches.delete(matchId);
    this.finalizeMatch(matchId, {
      winnerId: opponentId,
      winReasonUk: `Технічна перемога (${reasonUk})`,
      isForfeit: true,
    });
  }

  public hostForfeitMatch(matchId: string, winnerId: string): RoomActionResult {
    const ctx = this.deps.getContext();
    if (!ctx.bracket || ctx.status !== 'running') {
      return errorResult('INVALID_STATE', 'Турнір зараз не триває');
    }

    const match = findBracketMatch(ctx.bracket, matchId);
    if (!match || isMatchResolved(match.status)) {
      return errorResult('MATCH_ALREADY_FINISHED', 'Цей матч уже завершено');
    }
    if (winnerId !== match.playerAId && winnerId !== match.playerBId) {
      return errorResult('INVALID_WINNER', 'Обраний гравець не є учасником цього матчу');
    }

    const runner = this.activeMatches.get(matchId);
    if (runner) {
      runner.dispose();
      this.activeMatches.delete(matchId);
    }

    const winnerName = this.deps.roster.get(winnerId)?.nickname ?? 'Гравець';
    this.finalizeMatch(matchId, {
      winnerId,
      winReasonUk: `Технічна перемога за рішенням організатора (${winnerName})`,
      isForfeit: true,
    });
    return okResult();
  }

  public disposeAll(): void {
    for (const runner of this.activeMatches.values()) {
      runner.dispose();
    }
    this.activeMatches.clear();
  }

  private finishTournament(): void {
    const ctx = this.deps.getContext();
    this.deps.onTournamentFinished();
    this.disposeAll();
    const championId = ctx.bracket?.championId;
    if (championId) {
      const champion = this.deps.roster.get(championId);
      const name = champion?.nickname ?? 'Гравець';
      this.deps.roster.emitNotice('info', `🏆 ${name} стає чемпіоном турніру!`);
      if (champion?.userId && this.deps.onPersistTournamentTrophy) {
        const seededCount = Array.from(this.deps.roster.values()).filter(
          (p) => p.seed !== null,
        ).length;
        if (seededCount >= TOURNAMENT_MIN_PLAYERS) {
          this.deps.onPersistTournamentTrophy({
            userId: champion.userId,
            gameId: ctx.gameId,
            tournamentCode: this.deps.code,
            playersCount: seededCount,
            bestOf: ctx.bestOf,
            gameConfig: getClientGameConfig(ctx.plugin, ctx.gameConfig),
          });
        }
      }
    } else {
      this.deps.roster.emitNotice('warning', 'Турнір завершено без переможця');
    }
  }

  private persistMatchStats(
    gameId: TournamentGameId,
    playerAId: string | null,
    playerBId: string | null,
    outcome: TournamentMatchOutcome,
  ): void {
    if (!this.deps.onPersistMatchStats || !playerAId || !playerBId) {
      return;
    }
    const ctx = this.deps.getContext();
    const entries = buildTournamentMatchStatEntries({
      code: this.deps.code,
      gameId,
      gameConfig: getClientGameConfig(ctx.plugin, ctx.gameConfig),
      playerA: this.deps.roster.get(playerAId),
      playerB: this.deps.roster.get(playerBId),
      outcome,
    });
    if (entries.length > 0) {
      this.deps.onPersistMatchStats(entries);
    }
  }

  private emitNoticeToMatch(matchId: string, type: NoticeSeverity, messageUk: string): void {
    const runner = this.activeMatches.get(matchId);
    if (!runner) return;
    const event = { type, messageUk, timestampMs: Date.now() };
    for (const p of this.deps.roster.values()) {
      const isRelevant =
        p.id === runner.playerAId ||
        p.id === runner.playerBId ||
        p.watchingMatchId === matchId;
      if (!isRelevant) continue;
      for (const sock of p.sockets) sock.emit('tournament:notice', event);
    }
  }
}
