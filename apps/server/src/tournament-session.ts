import { randomUUID } from 'node:crypto';
import {
  TOURNAMENT_MAX_PLAYERS,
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
  type TournamentBestOf,
  type TournamentBracket,
  type TournamentGameId,
  type TournamentMatchView,
  type TournamentParticipantView,
  type TournamentRoundView,
  type TournamentSessionAckData,
  type TournamentStateView,
  type TournamentStatus,
  type TournamentUpdateSettingsPayload,
  type TurnTimerOption,
} from '@boardgame/shared';
import { normalizeSessionToken } from './room-participants';
import {
  DEFAULT_HOST_TRANSFER_DELAY_MS,
  RoomDomainError,
  errorResult,
  okResult,
  type ParticipantSocket,
  type RoomActionResult,
} from './room-types';
import {
  DEFAULT_DISCONNECT_FORFEIT_MS,
  DEFAULT_NEXT_GAME_DELAY_MS,
  TournamentMatchRunner,
  type TournamentMatchOutcome,
  type TournamentMatchPlayerMeta,
} from './tournament-match';

export interface TournamentParticipantRecord {
  readonly id: string;
  readonly sessionToken: string;
  userId: string | null;
  nickname: string;
  readonly avatarSeed: string;
  avatarUrl: string | null;
  role: ParticipantRole;
  eliminated: boolean;
  seed: number | null;
  watchingMatchId: string | null;
  readonly sockets: Set<ParticipantSocket>;
}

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

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeTournamentGameConfig(gameId: TournamentGameId, rawConfig: unknown): unknown {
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

export class TournamentSession {
  public readonly code: string;
  public gameId: TournamentGameId;
  public bestOf: TournamentBestOf;
  public turnTimerSec: TurnTimerOption;
  public gameConfig: unknown;

  private plugin: GamePlugin;
  private status: TournamentStatus = 'lobby';
  private hostId: string;
  private bracket: TournamentBracket | null = null;
  private readonly participants = new Map<string, TournamentParticipantRecord>();
  private readonly activeMatches = new Map<string, TournamentMatchRunner>();
  private readonly hostTransferDelayMs: number;
  private readonly disconnectForfeitMs: number;
  private readonly nextGameDelayMs: number;
  private hostTransferTimer: ReturnType<typeof setTimeout> | null = null;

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
    this.hostTransferDelayMs = options.hostTransferDelayMs ?? DEFAULT_HOST_TRANSFER_DELAY_MS;
    this.disconnectForfeitMs = options.disconnectForfeitMs ?? DEFAULT_DISCONNECT_FORFEIT_MS;
    this.nextGameDelayMs = options.nextGameDelayMs ?? DEFAULT_NEXT_GAME_DELAY_MS;

    const hostId = randomUUID();
    const hostToken = normalizeSessionToken(options.hostSessionToken) ?? randomUUID();
    const host: TournamentParticipantRecord = {
      id: hostId,
      sessionToken: hostToken,
      userId: options.hostUserId ?? null,
      nickname: options.hostNickname.trim(),
      avatarSeed: hostId.slice(0, 8),
      avatarUrl: options.hostAvatarUrl ?? null,
      role: options.hostRole,
      eliminated: false,
      seed: null,
      watchingMatchId: null,
      sockets: new Set([options.hostSocket]),
    };

    this.participants.set(host.id, host);
    this.hostId = host.id;
  }

  public getStatus(): TournamentStatus {
    return this.status;
  }

  public getHostId(): string {
    return this.hostId;
  }

  public getConnectedCount(): number {
    let count = 0;
    for (const participant of this.participants.values()) {
      if (participant.sockets.size > 0) {
        count += 1;
      }
    }
    return count;
  }

  public matchesParticipantToken(playerId: string, sessionToken?: string): boolean {
    const normalized = normalizeSessionToken(sessionToken);
    return normalized !== null && this.participants.get(playerId)?.sessionToken === normalized;
  }

  public getHostSessionAck(): TournamentSessionAckData {
    const host = this.participants.get(this.hostId);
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
    const token = normalizeSessionToken(params.sessionToken);
    const existing = token ? this.findByToken(token) : undefined;
    if (existing) {
      existing.sockets.add(params.socket);
      if (params.userId !== undefined) existing.userId = params.userId;
      if (params.avatarUrl !== undefined) existing.avatarUrl = params.avatarUrl;
      if (existing.id === this.hostId) {
        this.clearHostTransferTimer();
      }
      this.syncMatchConnectionsForPlayer(existing.id);
      this.broadcastState();
      return {
        ok: true,
        code: this.code,
        playerId: existing.id,
        sessionToken: existing.sessionToken,
        state: this.getStateForParticipant(existing.id),
      };
    }

    const nickname = params.nickname?.trim();
    if (!nickname) {
      return errorResult('NICKNAME_REQUIRED', 'Введіть нікнейм для входу в турнір');
    }

    const activePlayerCount = this.getPlayers().length;
    const canJoinAsPlayer =
      this.status === 'lobby' &&
      params.preferredRole !== 'spectator' &&
      activePlayerCount < TOURNAMENT_MAX_PLAYERS;

    const id = randomUUID();
    const record: TournamentParticipantRecord = {
      id,
      sessionToken: token ?? randomUUID(),
      userId: params.userId ?? null,
      nickname,
      avatarSeed: id.slice(0, 8),
      avatarUrl: params.avatarUrl ?? null,
      role: canJoinAsPlayer ? 'player' : 'spectator',
      eliminated: false,
      seed: null,
      watchingMatchId: null,
      sockets: new Set([params.socket]),
    };

    this.participants.set(record.id, record);
    this.emitNotice('info', `${record.nickname} приєднався до турніру`);
    this.broadcastState();

    return {
      ok: true,
      code: this.code,
      playerId: record.id,
      sessionToken: record.sessionToken,
      state: this.getStateForParticipant(record.id),
    };
  }

  public disconnectSocket(socketId: string): void {
    for (const participant of this.participants.values()) {
      for (const sock of participant.sockets) {
        if (sock.id === socketId) {
          participant.sockets.delete(sock);
          if (participant.sockets.size === 0) {
            if (participant.id === this.hostId) {
              this.scheduleHostTransfer();
            }
            this.syncMatchConnectionsForPlayer(participant.id);
          }
          this.broadcastState();
          return;
        }
      }
    }
  }

  public leaveParticipant(playerId: string): ParticipantSocket[] {
    const participant = this.participants.get(playerId);
    if (!participant) {
      return [];
    }
    const detached = Array.from(participant.sockets);
    participant.sockets.clear();

    if (this.status === 'running' && participant.role === 'player' && !participant.eliminated) {
      participant.eliminated = true;
      this.forfeitPlayerActiveMatch(playerId, `${participant.nickname} покинув турнір`);
    } else if (this.status === 'lobby') {
      this.participants.delete(playerId);
    }

    if (playerId === this.hostId) {
      this.transferHostToNextConnected();
    }

    this.emitNotice('info', `${participant.nickname} вийшов із турніру`);
    this.broadcastState();
    return detached;
  }

  public updateSettings(
    actorId: string,
    payload: TournamentUpdateSettingsPayload,
  ): RoomActionResult {
    if (actorId !== this.hostId) {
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

    this.emitNotice('info', 'Налаштування турніру оновлено');
    this.broadcastState();
    return okResult();
  }

  public setRole(
    actorId: string,
    targetPlayerId: string,
    role: ParticipantRole,
  ): RoomActionResult {
    if (this.status !== 'lobby') {
      return errorResult('INVALID_STATE', 'Ролі можна змінювати лише у лобі турніру');
    }
    if (actorId !== this.hostId && actorId !== targetPlayerId) {
      return errorResult('FORBIDDEN', 'Лише організатор може змінювати ролі інших учасників');
    }

    const target = this.participants.get(targetPlayerId);
    if (!target) {
      return errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено');
    }
    if (target.role === role) {
      return okResult();
    }

    if (role === 'player' && this.getPlayers().length >= TOURNAMENT_MAX_PLAYERS) {
      return errorResult(
        'MAX_PLAYERS_REACHED',
        `У турнірі може бути щонайбільше ${TOURNAMENT_MAX_PLAYERS} учасників`,
      );
    }

    target.role = role;
    this.broadcastState();
    return okResult();
  }

  public kickParticipant(
    actorId: string,
    targetPlayerId: string,
  ): { result: RoomActionResult; detachedSockets: ParticipantSocket[] } {
    if (actorId !== this.hostId) {
      return {
        result: errorResult('FORBIDDEN', 'Лише організатор може виключати учасників'),
        detachedSockets: [],
      };
    }
    if (targetPlayerId === actorId) {
      return {
        result: errorResult('INVALID_TARGET', 'Неможливо виключити самого себе'),
        detachedSockets: [],
      };
    }
    if (this.status !== 'lobby') {
      return {
        result: errorResult('INVALID_STATE', 'Виключати учасників можна лише до старту турніру'),
        detachedSockets: [],
      };
    }

    const target = this.participants.get(targetPlayerId);
    if (!target) {
      return {
        result: errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено'),
        detachedSockets: [],
      };
    }

    const detachedSockets = Array.from(target.sockets);
    for (const sock of detachedSockets) {
      sock.emit('tournament:kicked', {
        code: this.code,
        reasonUk: 'Організатор виключив вас із турніру',
      });
    }
    target.sockets.clear();
    this.participants.delete(targetPlayerId);

    this.emitNotice('warning', `${target.nickname} виключено з турніру`);
    this.broadcastState();
    return { result: okResult(), detachedSockets };
  }

  public updateNickname(actorId: string, nickname: string): RoomActionResult {
    const participant = this.participants.get(actorId);
    if (!participant) {
      return errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено');
    }
    const trimmed = nickname.trim();
    if (!trimmed) {
      return errorResult('INVALID_NICKNAME', 'Введіть нікнейм');
    }
    participant.nickname = trimmed;
    this.broadcastState();
    return okResult();
  }

  public start(actorId: string): RoomActionResult {
    if (actorId !== this.hostId) {
      return errorResult('FORBIDDEN', 'Лише організатор може запустити турнір');
    }
    if (this.status !== 'lobby') {
      return errorResult('INVALID_STATE', 'Турнір уже розпочато або завершено');
    }

    const players = this.getPlayers();
    if (players.length < TOURNAMENT_MIN_PLAYERS) {
      return errorResult(
        'NOT_ENOUGH_PLAYERS',
        `Для старту турніру потрібно щонайменше ${TOURNAMENT_MIN_PLAYERS} учасники`,
      );
    }

    const seededIds = shufflePlayerIds(players.map((p) => p.id));
    for (const p of this.participants.values()) {
      p.eliminated = false;
      p.seed = null;
      p.watchingMatchId = null;
    }
    seededIds.forEach((id, idx) => {
      const record = this.participants.get(id);
      if (record) {
        record.seed = idx + 1;
      }
    });

    this.bracket = createSingleEliminationBracket(seededIds);
    this.status = 'running';
    this.emitNotice('info', 'Турнір розпочато! Усі пари 1-го раунду стартують одночасно');
    this.startReadyMatches();
    this.broadcastState();
    return okResult();
  }

  public restart(actorId: string): RoomActionResult {
    if (actorId !== this.hostId) {
      return errorResult('FORBIDDEN', 'Лише організатор може повернути турнір у лобі');
    }
    if (this.status === 'lobby') {
      return errorResult('INVALID_STATE', 'Турнір уже перебуває в лобі');
    }

    this.disposeActiveMatches();
    this.bracket = null;
    this.status = 'lobby';
    for (const participant of this.participants.values()) {
      participant.eliminated = false;
      participant.seed = null;
      participant.watchingMatchId = null;
    }
    // Видаляємо відключених гравців, які вийшли під час попереднього турніру
    for (const [id, p] of this.participants.entries()) {
      if (p.sockets.size === 0 && id !== this.hostId) {
        this.participants.delete(id);
      }
    }

    this.emitNotice('info', 'Турнір повернуто до лобі. Можна змінити склад і стартувати знову');
    this.broadcastState();
    return okResult();
  }

  public watchMatch(actorId: string, matchId: string | null): RoomActionResult {
    const participant = this.participants.get(actorId);
    if (!participant) {
      return errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено');
    }

    if (matchId === null) {
      participant.watchingMatchId = null;
      this.broadcastState();
      return okResult();
    }

    if (!this.activeMatches.has(matchId)) {
      return errorResult('MATCH_NOT_ACTIVE', 'Цей матч зараз не активний');
    }

    participant.watchingMatchId = matchId;
    this.broadcastState();
    return okResult();
  }

  public applyMove(actorId: string, move: unknown): RoomActionResult {
    const runner = this.findActiveMatchByPlayer(actorId);
    if (!runner) {
      return errorResult('NO_ACTIVE_MATCH', 'У вас зараз немає активного матчу');
    }
    return runner.applyMove(actorId, move);
  }

  public resign(actorId: string): RoomActionResult {
    const runner = this.findActiveMatchByPlayer(actorId);
    if (!runner) {
      return errorResult('NO_ACTIVE_MATCH', 'У вас зараз немає активного матчу');
    }
    return runner.resign(actorId);
  }

  public offerDraw(actorId: string): RoomActionResult {
    const runner = this.findActiveMatchByPlayer(actorId);
    if (!runner) {
      return errorResult('NO_ACTIVE_MATCH', 'У вас зараз немає активного матчу');
    }
    return runner.offerDraw(actorId);
  }

  public respondDraw(actorId: string, accept: boolean): RoomActionResult {
    const runner = this.findActiveMatchByPlayer(actorId);
    if (!runner) {
      return errorResult('NO_ACTIVE_MATCH', 'У вас зараз немає активного матчу');
    }
    return runner.respondDraw(actorId, accept);
  }

  public hostForfeitMatch(
    actorId: string,
    matchId: string,
    winnerId: string,
  ): RoomActionResult {
    if (actorId !== this.hostId) {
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

    const winnerName = this.participants.get(winnerId)?.nickname ?? 'Гравець';
    this.finalizeMatch(matchId, {
      winnerId,
      winReasonUk: `Технічна перемога за рішенням організатора (${winnerName})`,
      isForfeit: true,
    });
    return okResult();
  }

  public getStateForParticipant(participantId: string): TournamentStateView {
    const participant = this.participants.get(participantId);
    if (!participant) {
      throw new RoomDomainError('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено в турнірі');
    }

    const ownActiveMatch = this.findActiveMatchByPlayer(participant.id);
    const viewedRunner = ownActiveMatch
      ? ownActiveMatch
      : participant.watchingMatchId
        ? this.activeMatches.get(participant.watchingMatchId) ?? null
        : null;

    const rounds: TournamentRoundView[] = this.bracket
      ? this.bracket.rounds.map((round) => ({
          roundIndex: round.roundIndex,
          titleUk: round.titleUk,
          matches: round.matches.map((match): TournamentMatchView => {
            const runner = this.activeMatches.get(match.id);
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
              spectatorCount: this.countSpectatorsForMatch(match.id),
            };
          }),
        }))
      : [];

    const participantViews: TournamentParticipantView[] = Array.from(
      this.participants.values(),
    ).map((p) => ({
      id: p.id,
      nickname: p.nickname,
      avatarSeed: p.avatarSeed,
      avatarUrl: p.avatarUrl,
      role: p.role,
      isHost: p.id === this.hostId,
      isConnected: p.sockets.size > 0,
      eliminated: p.eliminated,
      seed: p.seed,
    }));

    return {
      code: this.code,
      gameId: this.gameId,
      status: this.status,
      bestOf: this.bestOf,
      turnTimerSec: this.turnTimerSec,
      gameConfig: this.plugin.sanitizeConfigForClient
        ? this.plugin.sanitizeConfigForClient(this.gameConfig)
        : this.gameConfig,
      hostId: this.hostId,
      championId: this.bracket?.championId ?? null,
      me: {
        id: participant.id,
        role: participant.role,
        isHost: participant.id === this.hostId,
        activeMatchId: ownActiveMatch?.matchId ?? null,
        watchingMatchId: ownActiveMatch ? null : (viewedRunner?.matchId ?? null),
      },
      participants: participantViews,
      rounds,
      activeMatchRoom: viewedRunner
        ? viewedRunner.buildRoomStateView(
            participant.id,
            participant.id === this.hostId,
            this.hostId,
          )
        : null,
      activeMatchId: viewedRunner?.matchId ?? null,
      serverNowMs: Date.now(),
    };
  }

  public broadcastState(): void {
    for (const participant of this.participants.values()) {
      if (participant.sockets.size === 0) continue;
      const personalState = this.getStateForParticipant(participant.id);
      for (const sock of participant.sockets) {
        sock.emit('tournament:state', personalState);
      }
    }
  }

  public dispose(): void {
    this.clearHostTransferTimer();
    this.disposeActiveMatches();
  }

  private getPlayers(): TournamentParticipantRecord[] {
    return Array.from(this.participants.values()).filter((p) => p.role === 'player');
  }

  private findByToken(token: string): TournamentParticipantRecord | undefined {
    for (const p of this.participants.values()) {
      if (p.sessionToken === token) {
        return p;
      }
    }
    return undefined;
  }

  private findActiveMatchByPlayer(playerId: string): TournamentMatchRunner | null {
    for (const runner of this.activeMatches.values()) {
      if (runner.playerAId === playerId || runner.playerBId === playerId) {
        return runner;
      }
    }
    return null;
  }

  private countSpectatorsForMatch(matchId: string): number {
    let count = 0;
    for (const p of this.participants.values()) {
      if (p.sockets.size > 0 && p.watchingMatchId === matchId) {
        count += 1;
      }
    }
    return count;
  }

  private getPlayerMeta(playerId: string): TournamentMatchPlayerMeta {
    const p = this.participants.get(playerId);
    if (!p) {
      return {
        id: playerId,
        nickname: 'Гравець',
        avatarSeed: playerId.slice(0, 8),
        avatarUrl: null,
        isConnected: false,
      };
    }
    return {
      id: p.id,
      nickname: p.nickname,
      avatarSeed: p.avatarSeed,
      avatarUrl: p.avatarUrl,
      isConnected: p.sockets.size > 0,
    };
  }

  private startReadyMatches(): void {
    if (!this.bracket || this.status !== 'running') {
      return;
    }

    let progressed = true;
    while (progressed && this.bracket && !this.bracket.isFinished) {
      progressed = false;
      const ready = getReadyPendingMatches(this.bracket);
      for (const match of ready) {
        const playerA = this.participants.get(match.playerAId!);
        const playerB = this.participants.get(match.playerBId!);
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
          progressed = true;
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
          getPlayerMeta: (id) => this.getPlayerMeta(id),
          onEmitNotice: (type, messageUk) => this.emitNoticeToMatch(match.id, type, messageUk),
          onStateChanged: () => this.broadcastState(),
          onSeriesCompleted: (outcome) => this.finalizeMatch(match.id, outcome),
        });
        this.activeMatches.set(match.id, runner);
        runner.start();
      }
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
      if (outcome.winnerId === null) {
        if (match.playerAId) this.markEliminated(match.playerAId);
        if (match.playerBId) this.markEliminated(match.playerBId);
      } else {
        const loserId =
          outcome.winnerId === match.playerAId ? match.playerBId : match.playerAId;
        if (loserId) this.markEliminated(loserId);
      }
    }

    for (const p of this.participants.values()) {
      if (p.watchingMatchId === matchId) {
        p.watchingMatchId = null;
      }
    }

    completeBracketMatch(this.bracket, matchId, outcome);

    if (outcome.winnerId) {
      const winnerName = this.participants.get(outcome.winnerId)?.nickname ?? 'Гравець';
      this.emitNotice('info', `${winnerName} перемагає в матчі та проходить далі!`);
    }

    if (this.bracket.isFinished) {
      this.finishTournament();
    } else {
      this.startReadyMatches();
    }
    this.broadcastState();
  }

  private finishTournament(): void {
    this.status = 'finished';
    this.disposeActiveMatches();
    const championId = this.bracket?.championId;
    if (championId) {
      const name = this.participants.get(championId)?.nickname ?? 'Гравець';
      this.emitNotice('info', `🏆 ${name} стає чемпіоном турніру!`);
    } else {
      this.emitNotice('warning', 'Турнір завершено без переможця');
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

  private markEliminated(playerId: string): void {
    const p = this.participants.get(playerId);
    if (p) {
      p.eliminated = true;
    }
  }

  private syncMatchConnectionsForPlayer(playerId: string): void {
    const runner = this.findActiveMatchByPlayer(playerId);
    runner?.syncConnections();
  }

  private emitNotice(type: NoticeSeverity, messageUk: string): void {
    const event = { type, messageUk, timestampMs: Date.now() };
    for (const p of this.participants.values()) {
      for (const sock of p.sockets) {
        sock.emit('tournament:notice', event);
      }
    }
  }

  private emitNoticeToMatch(matchId: string, type: NoticeSeverity, messageUk: string): void {
    const runner = this.activeMatches.get(matchId);
    if (!runner) return;
    const event = { type, messageUk, timestampMs: Date.now() };
    for (const p of this.participants.values()) {
      const isRelevant =
        p.id === runner.playerAId ||
        p.id === runner.playerBId ||
        p.watchingMatchId === matchId;
      if (!isRelevant) continue;
      for (const sock of p.sockets) {
        sock.emit('tournament:notice', event);
      }
    }
  }

  private scheduleHostTransfer(): void {
    this.clearHostTransferTimer();
    this.hostTransferTimer = setTimeout(() => {
      this.hostTransferTimer = null;
      const host = this.participants.get(this.hostId);
      if (host && host.sockets.size > 0) {
        return;
      }
      this.transferHostToNextConnected();
      this.broadcastState();
    }, this.hostTransferDelayMs);
  }

  private clearHostTransferTimer(): void {
    if (this.hostTransferTimer !== null) {
      clearTimeout(this.hostTransferTimer);
      this.hostTransferTimer = null;
    }
  }

  private transferHostToNextConnected(): void {
    this.clearHostTransferTimer();
    for (const p of this.participants.values()) {
      if (p.id !== this.hostId && p.sockets.size > 0) {
        this.hostId = p.id;
        this.emitNotice('info', `${p.nickname} став новим організатором турніру`);
        return;
      }
    }
  }

  private disposeActiveMatches(): void {
    for (const runner of this.activeMatches.values()) {
      runner.dispose();
    }
    this.activeMatches.clear();
  }
}
