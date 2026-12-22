import {
  TOURNAMENT_MIN_PLAYERS,
  completeBracketMatch,
  createSingleEliminationBracket,
  findBracketMatch,
  getGamePlugin,
  getReadyPendingMatches,
  isMatchResolved,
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
import type { MatchStatEntry, TournamentTrophyEntry } from './supabase-service';
import {
  DEFAULT_DISCONNECT_FORFEIT_MS,
  DEFAULT_NEXT_GAME_DELAY_MS,
  DEFAULT_SERIES_COMPLETE_DELAY_MS,
  TournamentMatchRunner,
  type TournamentMatchOutcome,
} from './tournament-match';
import {
  TournamentParticipants,
  type TournamentParticipantRecord,
} from './tournament-participants';
import {
  buildTournamentMatchStatEntries,
  buildTournamentStateView,
  normalizeTournamentGameConfig,
} from './tournament-session-view';

export type { TournamentParticipantRecord };

export interface TournamentSessionOptions {
  code: string;
  gameId: TournamentGameId;
  bestOf: TournamentBestOf;
  turnTimerSec: TurnTimerOption;
  hostRole: ParticipantRole;
  hostNickname: string;
  hostSocket: ParticipantSocket;
  hostSessionToken?: string;
  hostUserId?: string | null;
  hostAvatarUrl?: string | null;
  gameConfig?: unknown;
  hostTransferDelayMs?: number;
  disconnectForfeitMs?: number;
  nextGameDelayMs?: number;
  seriesCompleteDelayMs?: number;
  onPersistMatchStats?: (entries: MatchStatEntry[]) => void;
  onPersistTournamentTrophy?: (entry: TournamentTrophyEntry) => void;
}

export interface TournamentJoinParams {
  socket: ParticipantSocket;
  nickname?: string;
  sessionToken?: string;
  userId?: string | null;
  avatarUrl?: string | null;
  preferredRole?: ParticipantRole;
}

export type TournamentJoinResult =
  | ({ ok: true } & TournamentSessionAckData)
  | { ok: false; code?: string; errorUk: string };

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
  private readonly activeMatches = new Map<string, TournamentMatchRunner>();
  private readonly disconnectForfeitMs: number;
  private readonly nextGameDelayMs: number;
  private readonly seriesCompleteDelayMs: number;
  private readonly reactions = new ReactionPlugin({ eventName: 'tournament:reaction' });
  private readonly onPersistMatchStats?: (entries: MatchStatEntry[]) => void;
  private readonly onPersistTournamentTrophy?: (entry: TournamentTrophyEntry) => void;

  public constructor(options: TournamentSessionOptions) {
    const plugin = getGamePlugin(options.gameId);
    if (!plugin) {
      throw new RoomDomainError(
        'PLUGIN_NOT_FOUND',
        `Плагін гри "${options.gameId}" не зареєстровано`,
      );
    }

    const normalized = normalizeTournamentGameConfig(options.gameId, options.gameConfig);
    const parsedConfig = plugin.configSchema.safeParse(normalized);
    if (!parsedConfig.success) {
      const msg = parsedConfig.error.issues[0]?.message ?? 'Некоректні налаштування гри';
      throw new RoomDomainError('INVALID_GAME_CONFIG', msg);
    }

    this.code = options.code.toUpperCase();
    this.gameId = options.gameId;
    this.plugin = plugin;
    this.bestOf = options.bestOf;
    this.turnTimerSec = options.turnTimerSec;
    this.gameConfig = parsedConfig.data;
    this.disconnectForfeitMs = options.disconnectForfeitMs ?? DEFAULT_DISCONNECT_FORFEIT_MS;
    this.nextGameDelayMs = options.nextGameDelayMs ?? DEFAULT_NEXT_GAME_DELAY_MS;
    this.seriesCompleteDelayMs =
      options.seriesCompleteDelayMs ?? DEFAULT_SERIES_COMPLETE_DELAY_MS;
    this.onPersistMatchStats = options.onPersistMatchStats;
    this.onPersistTournamentTrophy = options.onPersistTournamentTrophy;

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
    if (!outcome.ok) {
      return outcome;
    }
    if (outcome.reconnected) {
      this.syncMatchConnectionsForPlayer(outcome.participant.id);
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
    if (!disconnected) {
      return;
    }
    if (disconnected.wentOffline) {
      this.syncMatchConnectionsForPlayer(disconnected.participantId);
    }
    this.broadcastState();
  }

  public leaveParticipant(playerId: string): ParticipantSocket[] {
    const participant = this.roster.get(playerId);
    if (!participant) {
      return [];
    }
    const detached = Array.from(participant.sockets);
    participant.sockets.clear();

    if (this.status === 'running' && participant.role === 'player' && !participant.eliminated) {
      participant.eliminated = true;
      this.forfeitPlayerActiveMatch(playerId, `${participant.nickname} покинув турнір`);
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
    const nextPlugin = getGamePlugin(nextGameId);
    if (!nextPlugin) {
      return errorResult('PLUGIN_NOT_FOUND', 'Обрану гру не знайдено');
    }

    const rawConfig =
      payload.gameConfig !== undefined
        ? payload.gameConfig
        : nextGameId === this.gameId
          ? this.gameConfig
          : {};
    const parsedConfig = nextPlugin.configSchema.safeParse(
      normalizeTournamentGameConfig(nextGameId, rawConfig),
    );
    if (!parsedConfig.success) {
      return errorResult(
        'INVALID_GAME_CONFIG',
        parsedConfig.error.issues[0]?.message ?? 'Некоректні налаштування гри',
      );
    }

    this.gameId = nextGameId;
    this.plugin = nextPlugin;
    this.gameConfig = parsedConfig.data;
    if (payload.bestOf !== undefined) {
      this.bestOf = payload.bestOf;
    }
    if (payload.turnTimerSec !== undefined) {
      this.turnTimerSec = payload.turnTimerSec;
    }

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
    this.startReadyMatches();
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

    this.startReadyMatches();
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

    this.disposeActiveMatches();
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

    if (this.findActiveMatchByPlayer(actorId)) {
      return errorResult(
        'ALREADY_IN_MATCH',
        'Не можна переглядати інші столи під час власного матчу',
      );
    }

    if (!this.activeMatches.has(matchId)) {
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
    const sender = this.roster.get(actorId);
    if (!sender) {
      return errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено');
    }
    const ownMatch = this.findActiveMatchByPlayer(actorId);
    const scopedMatchId = ownMatch?.matchId ?? sender.watchingMatchId;
    const recipients: ParticipantSocket[] = [];
    for (const p of this.roster.values()) {
      if (scopedMatchId) {
        const runner = this.activeMatches.get(scopedMatchId);
        const isInSameMatch =
          runner !== undefined &&
          (p.id === runner.playerAId ||
            p.id === runner.playerBId ||
            p.watchingMatchId === scopedMatchId);
        if (!isInSameMatch) continue;
      }
      for (const socket of p.sockets) recipients.push(socket);
    }
    return this.reactions.send(sender, emoji, recipients);
  }

  public hostForfeitMatch(
    actorId: string,
    matchId: string,
    winnerId: string,
  ): RoomActionResult {
    if (actorId !== this.roster.getHostId()) {
      return errorResult('FORBIDDEN', 'Лише організатор може призначити технічну перемогу');
    }
    if (!this.bracket || this.status !== 'running') {
      return errorResult('INVALID_STATE', 'Турнір зараз не триває');
    }

    const match = findBracketMatch(this.bracket, matchId);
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

    const winnerName = this.roster.get(winnerId)?.nickname ?? 'Гравець';
    this.finalizeMatch(matchId, {
      winnerId,
      winReasonUk: `Технічна перемога за рішенням організатора (${winnerName})`,
      isForfeit: true,
    });
    return okResult();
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
      activeMatches: this.activeMatches,
      participant,
      ownActiveMatch: this.findActiveMatchByPlayer(participant.id),
      countSpectatorsForMatch: (matchId) => this.roster.countSpectatorsForMatch(matchId),
    });
  }

  public broadcastState(): void {
    for (const participant of this.roster.values()) {
      if (participant.sockets.size === 0) continue;
      const personalState = this.getStateForParticipant(participant.id);
      for (const sock of participant.sockets) {
        sock.emit('tournament:state', personalState);
      }
    }
  }

  public dispose(): void {
    this.roster.dispose();
    this.disposeActiveMatches();
  }

  private runOnActiveMatch(
    actorId: string,
    action: (runner: TournamentMatchRunner) => RoomActionResult,
  ): RoomActionResult {
    const runner = this.findActiveMatchByPlayer(actorId);
    if (!runner) {
      return errorResult('NO_ACTIVE_MATCH', 'У вас зараз немає активного матчу');
    }
    const result = action(runner);
    if (result.ok) {
      this.broadcastState();
    }
    return result;
  }

  private findActiveMatchByPlayer(playerId: string): TournamentMatchRunner | null {
    for (const runner of this.activeMatches.values()) {
      if (runner.playerAId === playerId || runner.playerBId === playerId) {
        return runner;
      }
    }
    return null;
  }

  private startReadyMatches(): void {
    if (!this.bracket || this.status !== 'running' || this.bracket.isFinished) {
      return;
    }

    const ready = getReadyPendingMatches(this.bracket);
    for (const match of ready) {
      const playerA = this.roster.get(match.playerAId!);
      const playerB = this.roster.get(match.playerBId!);
      const aLeft = !playerA || playerA.eliminated;
      const bLeft = !playerB || playerB.eliminated;

      if (aLeft || bLeft) {
        const winnerId = aLeft && bLeft ? null : aLeft ? match.playerBId : match.playerAId;
        completeBracketMatch(this.bracket, match.id, {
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
        tournamentCode: this.code,
        matchId: match.id,
        gameId: this.gameId,
        plugin: this.plugin,
        bestOf: this.bestOf,
        turnTimerSec: this.turnTimerSec,
        gameConfig: this.gameConfig,
        playerAId: match.playerAId!,
        playerBId: match.playerBId!,
        disconnectForfeitMs: this.disconnectForfeitMs,
        nextGameDelayMs: this.nextGameDelayMs,
        seriesCompleteDelayMs: this.seriesCompleteDelayMs,
        getPlayerMeta: (id) => this.roster.getPlayerMeta(id),
        onEmitNotice: (type, messageUk) => this.emitNoticeToMatch(match.id, type, messageUk),
        onStateChanged: () => this.broadcastState(),
        onSeriesCompleted: (outcome) => this.finalizeMatch(match.id, outcome),
      });
      this.activeMatches.set(match.id, runner);
      runner.start();
    }

    if (this.bracket?.isFinished) {
      this.finishTournament();
    }
  }

  private finalizeMatch(matchId: string, outcome: TournamentMatchOutcome): void {
    if (!this.bracket) {
      return;
    }
    const runner = this.activeMatches.get(matchId);
    const match = findBracketMatch(this.bracket, matchId);
    if (match && runner) {
      match.scoreA = runner.getScoreA();
      match.scoreB = runner.getScoreB();
      match.gameNumber = runner.getGameNumber();
    }
    if (runner) {
      this.activeMatches.delete(matchId);
    }

    if (match) {
      this.persistTournamentMatchStats(match.playerAId, match.playerBId, outcome);
      if (outcome.winnerId === null) {
        if (match.playerAId) this.roster.markEliminated(match.playerAId);
        if (match.playerBId) this.roster.markEliminated(match.playerBId);
      } else {
        const loserId =
          outcome.winnerId === match.playerAId ? match.playerBId : match.playerAId;
        if (loserId) this.roster.markEliminated(loserId);
      }
    }

    this.roster.clearWatchingMatch(matchId);
    completeBracketMatch(this.bracket, matchId, outcome);

    if (outcome.winnerId) {
      const winnerName = this.roster.get(outcome.winnerId)?.nickname ?? 'Гравець';
      this.roster.emitNotice('info', `${winnerName} перемагає в матчі та проходить далі!`);
    }

    if (this.bracket.isFinished) {
      this.finishTournament();
    } else if (
      this.activeMatches.size === 0 &&
      getReadyPendingMatches(this.bracket).length > 0
    ) {
      this.roster.emitNotice(
        'info',
        'Етап завершено! Очікуємо, поки ведучий запустить наступний етап',
      );
    }
    this.broadcastState();
  }

  private finishTournament(): void {
    this.status = 'finished';
    this.disposeActiveMatches();
    const championId = this.bracket?.championId;
    if (championId) {
      const champion = this.roster.get(championId);
      const name = champion?.nickname ?? 'Гравець';
      this.roster.emitNotice('info', `🏆 ${name} стає чемпіоном турніру!`);
      if (champion?.userId && this.onPersistTournamentTrophy) {
        const seededCount = Array.from(this.roster.values()).filter(
          (p) => p.seed !== null,
        ).length;
        if (seededCount >= TOURNAMENT_MIN_PLAYERS) {
          this.onPersistTournamentTrophy({
            userId: champion.userId,
            gameId: this.gameId,
            tournamentCode: this.code,
            playersCount: seededCount,
            bestOf: this.bestOf,
          });
        }
      }
    } else {
      this.roster.emitNotice('warning', 'Турнір завершено без переможця');
    }
  }

  private persistTournamentMatchStats(
    playerAId: string | null,
    playerBId: string | null,
    outcome: TournamentMatchOutcome,
  ): void {
    if (!this.onPersistMatchStats || !playerAId || !playerBId) {
      return;
    }
    const entries = buildTournamentMatchStatEntries({
      code: this.code,
      gameId: this.gameId,
      playerA: this.roster.get(playerAId),
      playerB: this.roster.get(playerBId),
      outcome,
    });
    if (entries.length > 0) {
      this.onPersistMatchStats(entries);
    }
  }

  private forfeitPlayerActiveMatch(playerId: string, reasonUk: string): void {
    const runner = this.findActiveMatchByPlayer(playerId);
    if (!runner) {
      return;
    }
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

  private syncMatchConnectionsForPlayer(playerId: string): void {
    this.findActiveMatchByPlayer(playerId)?.syncConnections();
  }

  private emitNoticeToMatch(matchId: string, type: NoticeSeverity, messageUk: string): void {
    const runner = this.activeMatches.get(matchId);
    if (!runner) return;
    const event = { type, messageUk, timestampMs: Date.now() };
    for (const p of this.roster.values()) {
      const isRelevant =
        p.id === runner.playerAId ||
        p.id === runner.playerBId ||
        p.watchingMatchId === matchId;
      if (!isRelevant) continue;
      for (const sock of p.sockets) sock.emit('tournament:notice', event);
    }
  }

  private disposeActiveMatches(): void {
    for (const runner of this.activeMatches.values()) {
      runner.dispose();
    }
    this.activeMatches.clear();
  }

  public getAdminSummary(): AdminTournamentSummary {
    const host = this.roster.get(this.roster.getHostId());
    return {
      code: this.code,
      gameId: this.gameId,
      status: this.status,
      bestOf: this.bestOf,
      hostNickname: host?.nickname ?? '—',
      participantsCount: [...this.roster.values()].length,
      connectedCount: this.roster.getConnectedCount(),
      activeMatchesCount: this.activeMatches.size,
      createdAtMs: this.createdAtMs,
    };
  }

  public emitAdminNotice(type: NoticeSeverity, messageUk: string): void {
    const event = { type, messageUk, timestampMs: Date.now(), fromAdmin: true };
    for (const participant of this.roster.values()) {
      for (const socket of participant.sockets) {
        socket.emit('tournament:notice', event);
      }
    }
  }

  public forceClose(reasonUk: string): void {
    for (const participant of this.roster.values()) {
      for (const socket of participant.sockets) {
        socket.emit('tournament:kicked', { code: this.code, reasonUk });
      }
    }
    this.dispose();
  }
}
