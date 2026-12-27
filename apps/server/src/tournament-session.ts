import {
  TOURNAMENT_MIN_PLAYERS,
  createSingleEliminationBracket,
  getReadyPendingMatches,
  shufflePlayerIds,
  type GamePlugin,
  type NoticeSeverity,
  type ParticipantRole,
  type ReactionEmoji,
  type TournamentBestOf,
  type TournamentBracket,
  type TournamentGameId,
  type TournamentSessionAckData,
  type TournamentStateView,
  type TournamentStatus,
  type TournamentUpdateSettingsPayload,
  type TurnTimerOption,
} from '@boardgame/shared';
import type { AdminTournamentSummary } from './admin-types';
import { ReactionPlugin } from './reaction-plugin';
import {
  DEFAULT_HOST_TRANSFER_DELAY_MS,
  RoomDomainError,
  errorResult,
  okResult,
  type ParticipantSocket,
  type RoomActionResult,
} from './room-types';
import type { TournamentMatchRunner } from './tournament-match';
import { TournamentMatchCoordinator } from './tournament-match-coordinator';
import {
  TournamentParticipants,
  type TournamentParticipantRecord,
} from './tournament-participants';
import {
  buildTournamentAdminSummary,
  emitTournamentAdminNotice,
  forceCloseTournamentSockets,
  resolveTournamentPluginAndConfig,
  sendScopedTournamentReaction,
} from './tournament-session-helpers';
import {
  broadcastTournamentState,
  buildTournamentStateView,
} from './tournament-session-view';
import type {
  TournamentJoinParams,
  TournamentJoinResult,
  TournamentSessionOptions,
} from './tournament-types';

export type {
  TournamentJoinParams,
  TournamentJoinResult,
  TournamentParticipantRecord,
  TournamentSessionOptions,
};

export class TournamentSession {
  public readonly code: string;
  public readonly createdAtMs: number = Date.now();
  public gameId: TournamentGameId;
  public bestOf: TournamentBestOf;
  public turnTimerSec: TurnTimerOption;
  public gameConfig: unknown;

  private plugin: GamePlugin;
  private status: TournamentStatus = 'lobby';
  private bracket: TournamentBracket | null = null;
  private readonly roster: TournamentParticipants;
  private readonly matches: TournamentMatchCoordinator;
  private readonly reactions = new ReactionPlugin({ eventName: 'tournament:reaction' });

  public constructor(options: TournamentSessionOptions) {
    const resolved = resolveTournamentPluginAndConfig(
      options.gameId,
      options.gameConfig,
      `Плагін гри "${options.gameId}" не зареєстровано`,
    );
    if (!resolved.ok) {
      throw new RoomDomainError(resolved.code ?? 'INVALID_GAME_CONFIG', resolved.errorUk);
    }

    this.code = options.code.toUpperCase();
    this.gameId = options.gameId;
    this.plugin = resolved.plugin;
    this.bestOf = options.bestOf;
    this.turnTimerSec = options.turnTimerSec;
    this.gameConfig = resolved.gameConfig;

    this.roster = new TournamentParticipants({
      code: this.code,
      hostNickname: options.hostNickname,
      hostRole: options.hostRole,
      hostSocket: options.hostSocket,
      hostSessionToken: options.hostSessionToken,
      hostUserId: options.hostUserId,
      hostAvatarUrl: options.hostAvatarUrl,
      hostTransferDelayMs: options.hostTransferDelayMs ?? DEFAULT_HOST_TRANSFER_DELAY_MS,
      onHostAutoTransferred: () => this.broadcastState(),
    });

    this.matches = new TournamentMatchCoordinator({
      code: this.code,
      roster: this.roster,
      disconnectForfeitMs: options.disconnectForfeitMs,
      nextGameDelayMs: options.nextGameDelayMs,
      seriesCompleteDelayMs: options.seriesCompleteDelayMs,
      getContext: () => ({
        gameId: this.gameId,
        plugin: this.plugin,
        bestOf: this.bestOf,
        turnTimerSec: this.turnTimerSec,
        gameConfig: this.gameConfig,
        status: this.status,
        bracket: this.bracket,
      }),
      onTournamentFinished: () => {
        this.status = 'finished';
      },
      onStateChanged: () => this.broadcastState(),
      onPersistMatchStats: options.onPersistMatchStats,
      onPersistTournamentTrophy: options.onPersistTournamentTrophy,
    });
  }

  public getStatus(): TournamentStatus {
    return this.status;
  }

  public getHostId(): string {
    return this.roster.getHostId();
  }

  public getConnectedCount(): number {
    return this.roster.getConnectedCount();
  }

  public matchesParticipantToken(playerId: string, sessionToken?: string): boolean {
    return this.roster.matchesToken(playerId, sessionToken);
  }

  public getHostSessionAck(): TournamentSessionAckData {
    const host = this.roster.get(this.roster.getHostId());
    if (!host) {
      throw new RoomDomainError('HOST_NOT_FOUND', 'Організатора турніру не знайдено');
    }
    return {
      code: this.code,
      playerId: host.id,
      sessionToken: host.sessionToken,
      state: this.getStateForParticipant(host.id),
    };
  }

  public join(params: TournamentJoinParams): TournamentJoinResult {
    const outcome = this.roster.joinOrReconnect({
      ...params,
      tournamentStatus: this.status,
    });
    if (!outcome.ok) return outcome;
    if (outcome.reconnected) {
      this.matches.syncConnectionsForPlayer(outcome.participant.id);
    }
    this.broadcastState();
    return {
      ok: true,
      code: this.code,
      playerId: outcome.participant.id,
      sessionToken: outcome.participant.sessionToken,
      state: this.getStateForParticipant(outcome.participant.id),
    };
  }

  public disconnectSocket(socketId: string): void {
    const disconnected = this.roster.disconnectSocket(socketId);
    if (!disconnected) return;
    if (disconnected.wentOffline) {
      this.matches.syncConnectionsForPlayer(disconnected.participantId);
    }
    this.broadcastState();
  }

  public leaveParticipant(playerId: string): ParticipantSocket[] {
    const participant = this.roster.get(playerId);
    if (!participant) return [];

    const detached = Array.from(participant.sockets);
    participant.sockets.clear();

    if (this.status === 'running' && participant.role === 'player' && !participant.eliminated) {
      participant.eliminated = true;
      this.matches.forfeitPlayerActiveMatch(playerId, `${participant.nickname} покинув турнір`);
    } else if (this.status === 'lobby') {
      this.roster.delete(playerId);
    }

    if (playerId === this.roster.getHostId()) {
      this.roster.transferHostToNextConnected();
    }

    this.roster.emitNotice('info', `${participant.nickname} вийшов із турніру`);
    this.broadcastState();
    return detached;
  }

  public updateSettings(
    actorId: string,
    payload: TournamentUpdateSettingsPayload,
  ): RoomActionResult {
    if (actorId !== this.roster.getHostId()) {
      return errorResult('FORBIDDEN', 'Лише організатор може змінювати налаштування турніру');
    }
    if (this.status !== 'lobby') {
      return errorResult('INVALID_STATE', 'Налаштування можна змінювати лише до старту турніру');
    }

    const nextGameId = payload.gameId ?? this.gameId;
    const rawConfig =
      payload.gameConfig !== undefined
        ? payload.gameConfig
        : nextGameId === this.gameId
          ? this.gameConfig
          : {};
    const resolved = resolveTournamentPluginAndConfig(nextGameId, rawConfig);
    if (!resolved.ok) return resolved;

    this.gameId = nextGameId;
    this.plugin = resolved.plugin;
    this.gameConfig = resolved.gameConfig;
    if (payload.bestOf !== undefined) this.bestOf = payload.bestOf;
    if (payload.turnTimerSec !== undefined) this.turnTimerSec = payload.turnTimerSec;

    this.roster.emitNotice('info', 'Налаштування турніру оновлено');
    this.broadcastState();
    return okResult();
  }

  public setRole(
    actorId: string,
    targetPlayerId: string,
    role: ParticipantRole,
  ): RoomActionResult {
    const { result, changed } = this.roster.setRole(actorId, targetPlayerId, role, this.status);
    if (result.ok && changed) {
      this.broadcastState();
    }
    return result;
  }

  public kickParticipant(
    actorId: string,
    targetPlayerId: string,
  ): { result: RoomActionResult; detachedSockets: ParticipantSocket[] } {
    const outcome = this.roster.kick(actorId, targetPlayerId, this.status);
    if (outcome.result.ok) {
      this.broadcastState();
    }
    return outcome;
  }

  public updateNickname(actorId: string, nickname: string): RoomActionResult {
    const result = this.roster.updateNickname(actorId, nickname);
    if (result.ok) {
      this.broadcastState();
    }
    return result;
  }

  public start(actorId: string): RoomActionResult {
    if (actorId !== this.roster.getHostId()) {
      return errorResult('FORBIDDEN', 'Лише організатор може запустити турнір');
    }
    if (this.status !== 'lobby') {
      return errorResult('INVALID_STATE', 'Турнір уже розпочато або завершено');
    }

    const players = this.roster.getPlayers();
    if (players.length < TOURNAMENT_MIN_PLAYERS) {
      return errorResult(
        'NOT_ENOUGH_PLAYERS',
        `Для старту турніру потрібно щонайменше ${TOURNAMENT_MIN_PLAYERS} учасники`,
      );
    }

    const seededIds = shufflePlayerIds(players.map((p) => p.id));
    this.roster.resetForLobby(false);
    seededIds.forEach((id, idx) => {
      const record = this.roster.get(id);
      if (record) record.seed = idx + 1;
    });

    this.bracket = createSingleEliminationBracket(seededIds);
    this.status = 'running';
    this.roster.emitNotice('info', 'Турнір розпочато! Усі пари 1-го раунду стартують одночасно');
    this.matches.startReadyMatches();
    this.broadcastState();
    return okResult();
  }

  public startNextStage(actorId: string): RoomActionResult {
    if (actorId !== this.roster.getHostId()) {
      return errorResult('FORBIDDEN', 'Лише ведучий може запускати наступний етап');
    }
    if (!this.bracket || this.status !== 'running') {
      return errorResult('INVALID_STATE', 'Турнір зараз не триває');
    }

    const ready = getReadyPendingMatches(this.bracket);
    if (ready.length === 0) {
      return errorResult('NO_READY_MATCHES', 'Немає сформованих столів для запуску');
    }

    const uniqueRoundIndices = new Set(ready.map((m) => m.roundIndex));
    const stageTitle =
      uniqueRoundIndices.size === 1
        ? this.bracket.rounds[ready[0]!.roundIndex]?.titleUk
        : undefined;

    this.matches.startReadyMatches();
    if (this.status === 'running') {
      const notice = stageTitle
        ? `Ведучий запустив етап: ${stageTitle}!`
        : `Ведучий запустив наступні столи (${ready.length})!`;
      this.roster.emitNotice('info', notice);
    }
    this.broadcastState();
    return okResult();
  }

  public restart(actorId: string): RoomActionResult {
    if (actorId !== this.roster.getHostId()) {
      return errorResult('FORBIDDEN', 'Лише організатор може повернути турнір у лобі');
    }
    if (this.status === 'lobby') {
      return errorResult('INVALID_STATE', 'Турнір уже перебуває в лобі');
    }

    this.matches.disposeAll();
    this.bracket = null;
    this.status = 'lobby';
    this.roster.resetForLobby(true);

    this.roster.emitNotice('info', 'Турнір повернуто до лобі. Можна змінити склад і стартувати знову');
    this.broadcastState();
    return okResult();
  }

  public watchMatch(actorId: string, matchId: string | null): RoomActionResult {
    const participant = this.roster.get(actorId);
    if (!participant) {
      return errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено');
    }
    if (matchId === null) {
      participant.watchingMatchId = null;
      this.broadcastState();
      return okResult();
    }
    if (this.matches.findByPlayer(actorId)) {
      return errorResult(
        'ALREADY_IN_MATCH',
        'Не можна переглядати інші столи під час власного матчу',
      );
    }
    if (!this.matches.has(matchId)) {
      return errorResult('MATCH_NOT_ACTIVE', 'Цей матч зараз не активний');
    }

    participant.watchingMatchId = matchId;
    this.broadcastState();
    return okResult();
  }

  public applyMove(actorId: string, move: unknown): RoomActionResult {
    return this.runOnActiveMatch(actorId, (runner) => runner.applyMove(actorId, move));
  }

  public resign(actorId: string): RoomActionResult {
    return this.runOnActiveMatch(actorId, (runner) => runner.resign(actorId));
  }

  public offerDraw(actorId: string): RoomActionResult {
    return this.runOnActiveMatch(actorId, (runner) => runner.offerDraw(actorId));
  }

  public respondDraw(actorId: string, accept: boolean): RoomActionResult {
    return this.runOnActiveMatch(actorId, (runner) => runner.respondDraw(actorId, accept));
  }

  public sendReaction(actorId: string, emoji: ReactionEmoji): RoomActionResult {
    return sendScopedTournamentReaction({
      actorId,
      emoji,
      roster: this.roster,
      reactions: this.reactions,
      ownMatch: this.matches.findByPlayer(actorId),
      getMatchById: (matchId) => this.matches.get(matchId),
    });
  }

  public hostForfeitMatch(
    actorId: string,
    matchId: string,
    winnerId: string,
  ): RoomActionResult {
    if (actorId !== this.roster.getHostId()) {
      return errorResult('FORBIDDEN', 'Лише організатор може призначити технічну перемогу');
    }
    return this.matches.hostForfeitMatch(matchId, winnerId);
  }

  public getStateForParticipant(participantId: string): TournamentStateView {
    const participant = this.roster.get(participantId);
    if (!participant) {
      throw new RoomDomainError('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено в турнірі');
    }
    return buildTournamentStateView({
      code: this.code,
      gameId: this.gameId,
      status: this.status,
      bestOf: this.bestOf,
      turnTimerSec: this.turnTimerSec,
      gameConfig: this.gameConfig,
      plugin: this.plugin,
      hostId: this.roster.getHostId(),
      bracket: this.bracket,
      participants: this.roster.entriesMap(),
      activeMatches: this.matches.entriesMap(),
      participant,
      ownActiveMatch: this.matches.findByPlayer(participant.id),
      countSpectatorsForMatch: (matchId) => this.roster.countSpectatorsForMatch(matchId),
    });
  }

  public broadcastState(): void {
    this.emitTournamentState(null);
  }

  public dispose(): void {
    this.reactions.clear();
    this.roster.dispose();
    this.matches.disposeAll();
  }

  public getAdminSummary(): AdminTournamentSummary {
    return buildTournamentAdminSummary({
      code: this.code,
      gameId: this.gameId,
      status: this.status,
      bestOf: this.bestOf,
      createdAtMs: this.createdAtMs,
      roster: this.roster,
      activeMatchesCount: this.matches.size,
    });
  }

  public emitAdminNotice(type: NoticeSeverity, messageUk: string): void {
    emitTournamentAdminNotice(this.roster, type, messageUk);
  }

  public forceClose(reasonUk: string): ParticipantSocket[] {
    return forceCloseTournamentSockets(this.code, this.roster, reasonUk, () => this.dispose());
  }

  private emitTournamentState(matchIdFilter: string | null): void {
    broadcastTournamentState({
      code: this.code,
      gameId: this.gameId,
      status: this.status,
      bestOf: this.bestOf,
      turnTimerSec: this.turnTimerSec,
      gameConfig: this.gameConfig,
      plugin: this.plugin,
      hostId: this.roster.getHostId(),
      bracket: this.bracket,
      participants: this.roster.entriesMap(),
      activeMatches: this.matches.entriesMap(),
      findOwnActiveMatch: (id) => this.matches.findByPlayer(id),
      countSpectatorsForMatch: (id) => this.roster.countSpectatorsForMatch(id),
      matchIdFilter,
    });
  }

  private runOnActiveMatch(
    actorId: string,
    action: (runner: TournamentMatchRunner) => RoomActionResult,
  ): RoomActionResult {
    const runner = this.matches.findByPlayer(actorId);
    if (!runner) {
      return errorResult('NO_ACTIVE_MATCH', 'У вас зараз немає активного матчу');
    }
    const result = action(runner);
    if (result.ok && this.matches.has(runner.matchId)) {
      this.emitTournamentState(runner.matchId);
    }
    return result;
  }
}
