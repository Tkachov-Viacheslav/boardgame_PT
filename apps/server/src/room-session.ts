import {
  BOT_DIFFICULTY_LABELS_UK,
  getGamePlugin,
  isBotSupportedGame,
  type BotDifficulty,
  type GameId,
  type GamePlugin,
  type GameResult,
  type NoticeSeverity,
  type ParticipantRole,
  type PublicRoomSummary,
  type ReactionEmoji,
  type RoomSessionAckData,
  type RoomStateView,
  type RoomStatus,
  type TurnTimerOption,
} from '@boardgame/shared';
import type { AdminRoomSummary } from './admin-types';
import { BotOrchestrator } from './bot-orchestrator';
import { RoomMatch } from './room-match';
import { ParticipantRoster, normalizeSessionToken } from './room-participants';
import {
  buildRoomMatchStatEntries,
  fillFreeSeatsFromQueue,
  isDurakTeamModeConfig,
  rotateFullSeatsFromQueue,
  trimSeatedPlayersToMax,
} from './room-session-helpers';
import type { MatchStatEntry } from './supabase-service';
import {
  DEFAULT_HOST_TRANSFER_DELAY_MS,
  DEFAULT_REACTION_COOLDOWN_MS,
  RoomDomainError,
  errorResult,
  okResult,
  type ParticipantRecord,
  type ParticipantSocket,
  type RoomActionResult,
  type RoomJoinParams,
  type RoomJoinResult,
  type RoomSessionOptions,
} from './room-types';

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export class RoomSession {
  public readonly code: string;
  public readonly createdAtMs: number = Date.now();
  public gameId: GameId;
  public turnTimerSec: TurnTimerOption;
  public gameConfig: unknown;
  public isPublic: boolean;

  private plugin: GamePlugin;
  private readonly roster: ParticipantRoster;
  private readonly match: RoomMatch;
  private readonly bots: BotOrchestrator;
  private readonly onPersistMatchStats?: (entries: MatchStatEntry[]) => void;
  private matchStartParticipants: ParticipantRecord[] = [];
  private suppressStatPersist = false;

  public constructor(options: RoomSessionOptions) {
    const plugin = getGamePlugin(options.gameId);
    if (!plugin) {
      throw new RoomDomainError(
        'PLUGIN_NOT_FOUND',
        `Плагін гри "${options.gameId}" не зареєстровано`,
      );
    }

    const parsedConfig = plugin.configSchema.safeParse(options.gameConfig ?? {});
    if (!parsedConfig.success) {
      const msg = parsedConfig.error.issues[0]?.message ?? 'Некоректні налаштування гри';
      throw new RoomDomainError('INVALID_GAME_CONFIG', msg);
    }

    this.code = options.code.toUpperCase();
    this.gameId = options.gameId;
    this.plugin = plugin;
    this.turnTimerSec = options.turnTimerSec;
    this.gameConfig = parsedConfig.data;
    this.isPublic = Boolean(options.isPublic);
    this.onPersistMatchStats = options.onPersistMatchStats;

    this.roster = new ParticipantRoster({
      hostNickname: options.hostNickname,
      hostSocket: options.hostSocket,
      hostSessionToken: options.hostSessionToken,
      hostUserId: options.hostUserId,
      hostAvatarUrl: options.hostAvatarUrl,
      hostTransferDelayMs: options.hostTransferDelayMs ?? DEFAULT_HOST_TRANSFER_DELAY_MS,
      reactionCooldownMs: options.reactionCooldownMs ?? DEFAULT_REACTION_COOLDOWN_MS,
      onAutoHostTransferred: () => this.broadcastState(),
    });

    this.match = new RoomMatch({
      plugin: this.plugin,
      turnTimerSec: this.turnTimerSec,
      gameConfig: this.gameConfig,
      callbacks: {
        emitNotice: (type, messageUk) => this.roster.emitNotice(type, messageUk),
        onStateChanged: () => this.broadcastState(),
        onGameStateTransition: (prev, next) => this.bots.onStateChanged(prev, next),
        onTransitionResumed: () => this.bots.sync(),
        onMatchFinished: (result) => {
          this.bots.clearAll();
          this.recordMatchResult(result);
        },
      },
    });

    this.bots = new BotOrchestrator(
      {
        getPlugin: () => this.match.getPlugin(),
        isPlaying: () => this.match.getStatus() === 'playing',
        isPaused: () => this.match.getIsPaused(),
        isTransitionActive: () => this.match.getIsTransitionPaused(),
        getConnectedHumanCount: () => this.roster.getConnectedCount(),
        getGameState: () => this.match.getGameState(),
        getSeatedBots: () => this.roster.getSeatedBots(),
        executeBotMove: (botId, move) => this.applyMove(botId, move),
        onBotErrorFallback: () => {
          const skipRes = this.match.forceSkip();
          if (skipRes.ok) {
            this.broadcastState();
          }
        },
      },
      options.botMoveDelayMs,
    );

    if (this.isDurakTeamMode()) {
      this.roster.assignInitialTeams();
    }
  }

  public getStatus(): RoomStatus {
    return this.match.getStatus();
  }

  public getHostId(): string {
    return this.roster.getHostId();
  }

  public getResult(): GameResult | null {
    return this.match.getResult();
  }

  public getConnectedCount(): number {
    return this.roster.getConnectedCount();
  }

  public getAdminSummary(): AdminRoomSummary {
    const hostId = this.roster.getHostId();
    const host = this.roster.get(hostId);
    let playersCount = 0;
    let spectatorsCount = 0;
    let botsCount = 0;
    const participants = [];
    for (const participant of this.roster.values()) {
      if (participant.isBot) {
        botsCount += 1;
      }
      if (participant.role === 'player') {
        playersCount += 1;
      } else {
        spectatorsCount += 1;
      }
      participants.push({
        id: participant.id,
        nickname: participant.nickname,
        role: participant.role,
        isHost: participant.id === hostId,
        isBot: Boolean(participant.isBot),
        connected: participant.isBot ? true : participant.sockets.size > 0,
        userId: participant.userId ?? null,
      });
    }
    return {
      code: this.code,
      gameId: this.gameId,
      status: this.match.getStatus(),
      isPublic: this.isPublic,
      hostNickname: host?.nickname ?? '—',
      playersCount,
      spectatorsCount,
      connectedCount: this.roster.getConnectedCount(),
      botsCount,
      createdAtMs: this.createdAtMs,
      participants,
    };
  }

  public adminKickParticipant(targetId: string): RoomActionResult {
    const hostId = this.roster.getHostId();
    if (targetId === hostId) {
      return errorResult('CANNOT_KICK_HOST', 'Спочатку передайте права хоста іншому учаснику');
    }
    return this.kickParticipant(hostId, targetId).result;
  }

  public adminTransferHost(targetId: string): RoomActionResult {
    return this.transferHost(this.roster.getHostId(), targetId);
  }

  public emitAdminNotice(type: NoticeSeverity, messageUk: string): void {
    this.roster.emitNotice(type, messageUk, { fromAdmin: true });
  }

  public forceClose(reasonUk: string): void {
    for (const participant of this.roster.values()) {
      for (const socket of participant.sockets) {
        socket.emit('room:kicked', { code: this.code, reasonUk });
      }
    }
    this.dispose();
  }

  public matchesParticipantToken(playerId: string, sessionToken?: string): boolean {
    const normalized = normalizeSessionToken(sessionToken);
    return normalized !== null && this.roster.get(playerId)?.sessionToken === normalized;
  }

  public getHostSessionAck(): RoomSessionAckData {
    const host = this.roster.get(this.roster.getHostId());
    if (!host) {
      throw new RoomDomainError('HOST_NOT_FOUND', 'Хоста кімнати не знайдено');
    }
    return {
      code: this.code,
      playerId: host.id,
      sessionToken: host.sessionToken,
      state: this.getStateForParticipant(host.id),
    };
  }

  public getStateForParticipant(participantId: string): RoomStateView {
    const participant = this.roster.get(participantId);
    if (!participant) {
      throw new RoomDomainError('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено в кімнаті');
    }

    const hostId = this.roster.getHostId();
    return {
      code: this.code,
      gameId: this.gameId,
      status: this.match.getStatus(),
      turnTimerSec: this.turnTimerSec,
      gameConfig: this.getClientGameConfig(),
      isPublic: this.isPublic,
      allowMidGameJoin: this.match.supportsMidGameJoin(),
      isPaused: this.match.getIsPaused(),
      hostId,
      me: {
        id: participant.id,
        role: participant.role,
        isHost: participant.id === hostId,
      },
      participants: this.roster.buildViews(),
      timer: this.match.getTimerView(),
      gameView: this.match.getGameView(participant.id, participant.role),
      result: this.match.getResult(),
      drawOffer: this.match.getDrawOfferView(),
      rematchOffer: this.match.getRematchOfferView(),
    };
  }

  public broadcastState(): void {
    for (const participant of this.roster.values()) {
      if (participant.sockets.size === 0) continue;
      const personalState = this.getStateForParticipant(participant.id);
      for (const socket of participant.sockets) {
        socket.emit('room:state', personalState);
      }
    }
  }

  public join(params: RoomJoinParams): RoomJoinResult {
    const existing = this.roster.findByToken(params.sessionToken);
    if (existing) {
      this.roster.attachExisting(existing, params.socket, {
        userId: params.userId,
        avatarUrl: params.avatarUrl,
      });
      this.bots.sync();
      this.broadcastState();
      return {
        ok: true,
        code: this.code,
        playerId: existing.id,
        sessionToken: existing.sessionToken,
        state: this.getStateForParticipant(existing.id),
      };
    }

    const trimmedNickname = params.nickname?.trim() ?? '';
    if (trimmedNickname.length === 0) {
      return errorResult('NICKNAME_REQUIRED', 'Введіть нікнейм для входу в кімнату');
    }

    if (this.roster.getTotalCount() >= 32) {
      return errorResult('ROOM_FULL', 'У кімнаті досягнуто ліміту учасників');
    }

    const seatedCount = this.roster.getSeatedPlayers().length;
    const isTeamMode = this.isDurakTeamMode();
    const maxSeats = isTeamMode ? 4 : this.plugin.meta.maxPlayers;
    const canSeat =
      this.match.getStatus() === 'lobby' &&
      params.preferredRole !== 'spectator' &&
      seatedCount < maxSeats;

    const role: ParticipantRole = canSeat ? 'player' : 'spectator';
    const created = this.roster.addNew({
      nickname: trimmedNickname,
      role,
      seatIndex: role === 'player' ? seatedCount : null,
      teamIndex: role === 'player' && isTeamMode ? this.roster.pickSmallerTeam() : null,
      socket: params.socket,
      sessionToken: params.sessionToken,
      userId: params.userId,
      avatarUrl: params.avatarUrl,
    });
    if (role === 'player' && isTeamMode) {
      this.roster.syncTeamSeats();
    }
    this.broadcastState();

    return {
      ok: true,
      code: this.code,
      playerId: created.id,
      sessionToken: created.sessionToken,
      state: this.getStateForParticipant(created.id),
    };
  }

  public disconnectSocket(socketId: string): string | null {
    const affectedId = this.roster.disconnectSocket(socketId);
    if (affectedId !== null) {
      if (this.roster.getConnectedCount() === 0) {
        this.bots.clearAll();
      }
      this.broadcastState();
    }
    return affectedId;
  }

  public leaveParticipant(playerId: string): ParticipantSocket[] {
    const { record, detachedSockets } = this.roster.remove(playerId);
    if (!record) return [];

    if (this.match.getStatus() === 'playing' && record.role === 'player') {
      this.match.removeActivePlayer(playerId, `${record.nickname} залишив партію`);
    } else if (record.role === 'player') {
      this.match.clearRematchOffer();
      if (this.isDurakTeamMode()) {
        this.roster.syncTeamSeats();
      } else {
        this.roster.compactSeats();
      }
    }
    this.broadcastState();
    return detachedSockets;
  }

  public startGame(callerId: string): RoomActionResult {
    const hostErr = this.requireHost(callerId);
    if (hostErr) return hostErr;

    if (this.isDurakTeamMode()) {
      const { team0, team1 } = this.roster.getTeamCounts();
      if (team0 !== 2 || team1 !== 2) {
        return errorResult(
          'INVALID_TEAM_SETUP',
          'Для режиму «2 на 2» потрібно по 2 гравці в Команді 1 та Команді 2',
        );
      }
      this.roster.syncTeamSeats();
    } else {
      this.roster.compactSeats();
    }
    const seatedSnapshot = this.roster.getSeatedPlayers();
    this.matchStartParticipants = seatedSnapshot;
    const res = this.match.start(this.roster.getPlayerInfos());
    if (res.ok) this.broadcastState();
    return res;
  }

  public applyMove(playerId: string, rawMove: unknown): RoomActionResult {
    const participant = this.roster.get(playerId);
    if (!participant || participant.role !== 'player') {
      if (this.match.getStatus() !== 'playing') {
        return errorResult('GAME_NOT_ACTIVE', 'Партія зараз не активна');
      }
      if (this.match.getIsPaused()) {
        return errorResult('GAME_PAUSED', 'Гра зараз на паузі');
      }
      return errorResult('NOT_A_PLAYER', 'Лише активні гравці можуть робити ходи');
    }

    const res = this.match.applyMove(playerId, rawMove);
    if (res.ok) this.broadcastState();
    return res;
  }

  public restartGame(callerId: string): RoomActionResult {
    const hostErr = this.requireHost(callerId);
    if (hostErr) return hostErr;

    if (this.isDurakTeamMode()) {
      this.roster.syncTeamSeats();
    } else {
      this.roster.compactSeats();
    }
    const res = this.match.restart(this.roster.getPlayerInfos());
    if (res.ok) {
      this.bots.resetMatchMemory();
      this.clearEphemeralGameConfig();
      this.broadcastState();
    }
    return res;
  }

  public rematchGame(playerId: string): RoomActionResult {
    const player = this.requireSeatedPlayer(playerId);
    if ('error' in player) return player.error;
    if (this.match.getStatus() !== 'finished') {
      return errorResult('INVALID_STATE', 'Реванш доступний лише після завершення партії');
    }

    if (this.isDurakTeamMode()) {
      const { team0, team1 } = this.roster.getTeamCounts();
      if (team0 !== 2 || team1 !== 2) {
        return errorResult(
          'INVALID_TEAM_SETUP',
          'Для режиму «2 на 2» потрібно по 2 гравці в Команді 1 та Команді 2',
        );
      }
    }

    const botIds = this.roster.getSeatedBots().map((bot) => bot.id);
    const { result, readyToStart } = this.match.offerRematch(
      player.id,
      player.nickname,
      this.roster.getSeatedPlayers().length,
      botIds,
    );
    if (!result.ok) return result;
    if (readyToStart) {
      return this.executeRematch();
    }
    this.broadcastState();
    return okResult();
  }

  public respondRematch(playerId: string, accept: boolean): RoomActionResult {
    const player = this.requireSeatedPlayer(playerId);
    if ('error' in player) return player.error;

    const { result, readyToStart } = this.match.respondRematch(
      player.id,
      player.nickname,
      accept,
    );
    if (!result.ok) return result;
    if (readyToStart) {
      return this.executeRematch();
    }
    this.broadcastState();
    return okResult();
  }

  private executeRematch(): RoomActionResult {
    this.roster.rotateSeats();
    this.matchStartParticipants = this.roster.getSeatedPlayers();
    const res = this.match.rematch(this.roster.getPlayerInfos());
    if (res.ok) this.broadcastState();
    return res;
  }

  public getPublicSummary(): PublicRoomSummary | null {
    if (!this.isPublic || this.match.getStatus() !== 'lobby' || this.getConnectedCount() === 0) {
      return null;
    }
    const maxPlayers = this.isDurakTeamMode() ? 4 : this.plugin.meta.maxPlayers;
    const playerCount = this.roster.getSeatedPlayers().length;
    if (playerCount >= maxPlayers) {
      return null;
    }
    const hostNickname = this.roster.get(this.roster.getHostId())?.nickname ?? 'Хост';
    return {
      code: this.code,
      gameId: this.gameId,
      hostNickname,
      playerCount,
      maxPlayers,
      turnTimerSec: this.turnTimerSec,
      gameConfig: this.getClientGameConfig(),
    };
  }

  public togglePause(callerId: string): RoomActionResult {
    const hostErr = this.requireHost(callerId);
    if (hostErr) return hostErr;

    const res = this.match.togglePause();
    if (res.ok) {
      this.bots.sync();
      this.broadcastState();
    }
    return res;
  }

  public forceSkip(callerId: string): RoomActionResult {
    const hostErr = this.requireHost(callerId);
    if (hostErr) return hostErr;

    const res = this.match.forceSkip();
    if (res.ok) this.broadcastState();
    return res;
  }

  public setRole(
    callerId: string,
    targetPlayerId: string,
    role: ParticipantRole,
  ): RoomActionResult {
    const hostErr = this.requireHost(callerId);
    if (hostErr) return hostErr;

    const target = this.roster.get(targetPlayerId);
    if (!target) return errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено');
    if (target.isBot) {
      return errorResult(
        'BOT_ROLE_LOCKED',
        'Бота не можна перевести у глядачі — ви можете прибрати його зі столу',
      );
    }
    if (target.role === role) return okResult();

    return role === 'player' ? this.promoteToPlayer(target) : this.demoteToSpectator(target);
  }

  public transferHost(callerId: string, targetPlayerId: string): RoomActionResult {
    const hostErr = this.requireHost(callerId);
    if (hostErr) return hostErr;

    const res = this.roster.transferHost(targetPlayerId);
    if (res.ok) this.broadcastState();
    return res;
  }

  public kickParticipant(
    callerId: string,
    targetPlayerId: string,
  ): { result: RoomActionResult; detachedSockets: ParticipantSocket[] } {
    const hostErr = this.requireHost(callerId);
    if (hostErr) return { result: hostErr, detachedSockets: [] };

    if (callerId === targetPlayerId) {
      return {
        result: errorResult('CANNOT_KICK_SELF', 'Не можна виключити самого себе'),
        detachedSockets: [],
      };
    }

    const { record, detachedSockets } = this.roster.remove(targetPlayerId);
    if (!record) {
      return {
        result: errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено'),
        detachedSockets: [],
      };
    }

    const kickedNotice = record.isBot
      ? `Бота ${record.nickname} прибрано зі столу`
      : `${record.nickname} виключено з кімнати хостом`;
    if (this.match.getStatus() === 'playing' && record.role === 'player') {
      if (record.isBot) {
        this.suppressStatPersist = true;
      }
      try {
        this.match.removeActivePlayer(targetPlayerId, kickedNotice);
      } finally {
        this.suppressStatPersist = false;
      }
    } else {
      if (record.role === 'player') {
        this.match.clearRematchOffer();
        if (this.isDurakTeamMode()) {
          this.roster.syncTeamSeats();
        } else {
          this.roster.compactSeats();
        }
      }
      this.roster.emitNotice('info', kickedNotice);
    }

    for (const sock of detachedSockets) {
      sock.emit('room:kicked', {
        code: this.code,
        reasonUk: 'Хост виключив вас із кімнати. За потреби ви можете зайти знову.',
      });
    }

    this.broadcastState();
    return { result: okResult(), detachedSockets };
  }

  public updateSettings(
    callerId: string,
    payload: { gameId?: GameId; turnTimerSec?: TurnTimerOption; gameConfig?: unknown; isPublic?: boolean },
  ): RoomActionResult {
    const hostErr = this.requireHost(callerId);
    if (hostErr) return hostErr;
    if (this.match.getStatus() !== 'lobby') {
      return errorResult('INVALID_STATE', 'Налаштування можна змінювати лише у лобі');
    }

    if (payload.gameId !== undefined && payload.gameId !== this.gameId) {
      return this.switchLobbyGame(
        payload.gameId,
        payload.turnTimerSec,
        payload.gameConfig,
        payload.isPublic,
      );
    }

    let validatedConfig: unknown;
    if (payload.gameConfig !== undefined) {
      const mergedConfig =
        isPlainRecord(this.gameConfig) && isPlainRecord(payload.gameConfig)
          ? { ...this.gameConfig, ...payload.gameConfig }
          : payload.gameConfig;
      const parsed = this.plugin.configSchema.safeParse(mergedConfig);
      if (!parsed.success) {
        const msg = parsed.error.issues[0]?.message ?? 'Некоректні налаштування гри';
        return errorResult('INVALID_GAME_CONFIG', msg);
      }
      validatedConfig = parsed.data;
    }

    const wasTeamMode = this.isDurakTeamMode();
    const onlyVisibilityChanged =
      payload.isPublic !== undefined &&
      payload.turnTimerSec === undefined &&
      validatedConfig === undefined;
    const noticeUk = onlyVisibilityChanged
      ? payload.isPublic
        ? 'Кімнату відкрито у публічному списку'
        : 'Кімнату приховано з публічного списку'
      : undefined;

    const res = this.match.updateSettings({
      turnTimerSec: payload.turnTimerSec,
      gameConfig: validatedConfig,
      noticeUk,
    });
    if (!res.ok) return res;

    if (payload.turnTimerSec !== undefined) this.turnTimerSec = payload.turnTimerSec;
    if (payload.isPublic !== undefined) this.isPublic = payload.isPublic;
    if (validatedConfig !== undefined) {
      this.gameConfig = validatedConfig;
      this.syncTeamModeAfterSettingsChange(wasTeamMode);
    }
    this.broadcastState();
    return okResult();
  }

  public resignGame(playerId: string): RoomActionResult {
    const player = this.requireSeatedPlayer(playerId);
    if ('error' in player) return player.error;

    const res = this.match.resign(player.id, player.nickname, this.roster.getPlayerInfos());
    if (res.ok) this.broadcastState();
    return res;
  }

  public offerDraw(playerId: string): RoomActionResult {
    const player = this.requireSeatedPlayer(playerId);
    if ('error' in player) return player.error;

    const bots = this.roster.getSeatedBots().map((bot) => ({
      id: bot.id,
      nickname: bot.nickname,
      difficulty: bot.botDifficulty ?? 'medium',
    }));
    const res = this.match.offerDraw(
      player.id,
      player.nickname,
      this.roster.getSeatedPlayers().length,
      bots,
    );
    if (res.ok) this.broadcastState();
    return res;
  }

  public respondDraw(playerId: string, accept: boolean): RoomActionResult {
    const player = this.requireSeatedPlayer(playerId);
    if ('error' in player) return player.error;

    const res = this.match.respondDraw(player.id, player.nickname, accept);
    if (res.ok) this.broadcastState();
    return res;
  }

  public sendReaction(playerId: string, emoji: ReactionEmoji): RoomActionResult {
    return this.roster.sendReaction(playerId, emoji);
  }

  public updateNickname(playerId: string, nickname: string): RoomActionResult {
    if (this.match.getStatus() !== 'lobby') {
      return errorResult('INVALID_STATE', 'Нікнейм можна змінювати лише у лобі');
    }

    const { result, changed } = this.roster.updateNickname(playerId, nickname);
    if (result.ok && changed) {
      this.broadcastState();
    }
    return result;
  }

  public toggleNextGameQueue(playerId: string): RoomActionResult {
    const { result } = this.roster.toggleNextGameQueue(playerId);
    if (result.ok) {
      this.broadcastState();
    }
    return result;
  }

  public joinActiveGame(playerId: string): RoomActionResult {
    const participant = this.roster.get(playerId);
    if (!participant) {
      return errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено');
    }
    if (participant.role === 'player') {
      return okResult();
    }
    if (this.match.getStatus() !== 'playing') {
      return errorResult('INVALID_STATE', 'Вступити в процесі можна лише під час активної партії');
    }
    if (!this.match.supportsMidGameJoin()) {
      return errorResult(
        'CANNOT_ADD_PLAYER_MID_GAME',
        'У цій грі не можна приєднатися під час активної партії',
      );
    }
    return this.promoteToPlayer(participant);
  }

  public draftNextPlayers(callerId: string, rng?: () => number): RoomActionResult {
    const hostErr = this.requireHost(callerId);
    if (hostErr) return hostErr;
    if (this.match.getStatus() !== 'lobby') {
      return errorResult('INVALID_STATE', 'Випадковий вибір доступний лише у лобі');
    }

    const queued = this.roster.getQueuedConnectedSpectators();
    if (queued.length === 0) {
      return errorResult('QUEUE_EMPTY', 'Немає підключених глядачів у списку охочих');
    }

    const isTeamMode = this.isDurakTeamMode();
    const maxSeats = isTeamMode ? 4 : this.plugin.meta.maxPlayers;
    const seated = this.roster.getSeatedPlayers();
    const freeSlots = Math.max(0, maxSeats - seated.length);

    const selected =
      freeSlots > 0
        ? fillFreeSeatsFromQueue(this.roster, queued, seated.length, freeSlots, isTeamMode, rng)
        : rotateFullSeatsFromQueue(this.roster, queued, seated, maxSeats, isTeamMode, rng);

    if (isTeamMode) {
      this.roster.syncTeamSeats();
    } else {
      this.roster.compactSeats();
    }

    this.roster.emitNotice(
      'info',
      `Випадковий вибір: за стіл обрано ${selected.map((p) => p.nickname).join(', ')}`,
    );
    this.broadcastState();
    return okResult();
  }

  public selectTeam(playerId: string, teamIndex: 0 | 1): RoomActionResult {
    if (this.match.getStatus() !== 'lobby') {
      return errorResult('INVALID_STATE', 'Команду можна змінювати лише у лобі');
    }
    if (!this.isDurakTeamMode()) {
      return errorResult('TEAM_MODE_DISABLED', 'Вибір команд доступний лише в режимі «2 на 2»');
    }

    const participant = this.roster.get(playerId);
    if (!participant) {
      return errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено');
    }
    if (participant.role === 'player' && participant.teamIndex === teamIndex) {
      return okResult();
    }

    const counts = this.roster.getTeamCounts();
    const targetCount = teamIndex === 0 ? counts.team0 : counts.team1;
    if (targetCount >= 2) {
      return errorResult('TEAM_FULL', `Команда ${teamIndex + 1} вже заповнена (2/2)`);
    }
    if (participant.role === 'spectator' && this.roster.getSeatedPlayers().length >= 4) {
      return errorResult('ROOM_FULL', 'Усі місця для гравців уже зайняті');
    }

    participant.role = 'player';
    participant.teamIndex = teamIndex;
    participant.wantsNextGame = false;
    this.roster.syncTeamSeats();
    this.broadcastState();
    return okResult();
  }

  public addBot(
    callerId: string,
    payload: { difficulty: BotDifficulty; teamIndex?: 0 | 1 },
  ): RoomActionResult {
    const hostErr = this.requireHost(callerId);
    if (hostErr) return hostErr;
    if (this.match.getStatus() !== 'lobby') {
      return errorResult('INVALID_STATE', 'Бота можна додати лише у лобі');
    }
    if (!isBotSupportedGame(this.gameId) || !this.plugin.supportsBots) {
      return errorResult(
        'BOTS_NOT_SUPPORTED',
        `У грі «${this.plugin.meta.titleUk}» боти недоступні`,
      );
    }

    const isTeamMode = this.isDurakTeamMode();
    const maxSeats = isTeamMode ? 4 : this.plugin.meta.maxPlayers;
    const seated = this.roster.getSeatedPlayers();
    if (seated.length >= maxSeats) {
      return errorResult('ROOM_FULL', 'Усі місця для гравців уже зайняті');
    }

    let resolvedTeam: 0 | 1 | null = null;
    if (isTeamMode) {
      const counts = this.roster.getTeamCounts();
      if (payload.teamIndex !== undefined) {
        const count = payload.teamIndex === 0 ? counts.team0 : counts.team1;
        if (count >= 2) {
          return errorResult('TEAM_FULL', `Команда ${payload.teamIndex + 1} вже заповнена (2/2)`);
        }
        resolvedTeam = payload.teamIndex;
      } else {
        resolvedTeam = this.roster.pickSmallerTeam();
      }
    }

    const bot = this.roster.addBot({
      difficulty: payload.difficulty,
      seatIndex: seated.length,
      teamIndex: resolvedTeam,
    });
    if (isTeamMode) {
      this.roster.syncTeamSeats();
    } else {
      this.roster.compactSeats();
    }
    this.roster.emitNotice(
      'info',
      `Додано бота ${bot.nickname} (${BOT_DIFFICULTY_LABELS_UK[payload.difficulty]})`,
    );
    this.broadcastState();
    return okResult();
  }

  public updateBot(
    callerId: string,
    payload: { targetPlayerId: string; difficulty?: BotDifficulty; teamIndex?: 0 | 1 },
  ): RoomActionResult {
    const hostErr = this.requireHost(callerId);
    if (hostErr) return hostErr;
    if (this.match.getStatus() !== 'lobby') {
      return errorResult('INVALID_STATE', 'Параметри бота можна змінювати лише у лобі');
    }

    const target = this.roster.get(payload.targetPlayerId);
    if (!target || !target.isBot) {
      return errorResult('BOT_NOT_FOUND', 'Бота не знайдено');
    }

    if (payload.teamIndex !== undefined) {
      if (!this.isDurakTeamMode()) {
        return errorResult('TEAM_MODE_DISABLED', 'Вибір команд доступний лише в режимі «2 на 2»');
      }
      if (target.teamIndex !== payload.teamIndex) {
        const counts = this.roster.getTeamCounts();
        const destCount = payload.teamIndex === 0 ? counts.team0 : counts.team1;
        if (destCount >= 2) {
          return errorResult('TEAM_FULL', `Команда ${payload.teamIndex + 1} вже заповнена (2/2)`);
        }
        target.teamIndex = payload.teamIndex;
        this.roster.syncTeamSeats();
      }
    }

    if (payload.difficulty !== undefined) {
      this.roster.updateBotDifficulty(target.id, payload.difficulty);
    }

    this.broadcastState();
    return okResult();
  }

  public dispose(): void {
    this.bots.dispose();
    this.match.dispose();
    this.roster.dispose();
  }

  private getClientGameConfig(): unknown {
    return this.plugin.sanitizeConfigForClient
      ? this.plugin.sanitizeConfigForClient(this.gameConfig)
      : this.gameConfig;
  }

  private clearEphemeralGameConfig(): void {
    if (!this.plugin.onMatchEndedConfig) return;
    const nextConfig = this.plugin.onMatchEndedConfig(this.gameConfig);
    this.gameConfig = nextConfig;
    this.match.setGameConfig(nextConfig);
  }

  private recordMatchResult(result: GameResult): void {
    this.clearEphemeralGameConfig();
    if (result.status === 'win' && result.winnerId) {
      this.roster.incrementWins(result.winnerId);
    }
    if (!this.onPersistMatchStats || this.suppressStatPersist) {
      return;
    }
    const seatedForStats =
      this.matchStartParticipants.length > 0
        ? this.matchStartParticipants
        : this.roster.getSeatedPlayers();
    const entries = buildRoomMatchStatEntries({
      code: this.code,
      gameId: this.gameId,
      seated: seatedForStats,
      result,
    });
    if (entries.length > 0) {
      this.onPersistMatchStats(entries);
    }
  }

  private switchLobbyGame(
    nextGameId: GameId,
    turnTimerSec?: TurnTimerOption,
    rawConfig?: unknown,
    isPublic?: boolean,
  ): RoomActionResult {
    const nextPlugin = getGamePlugin(nextGameId);
    if (!nextPlugin) {
      return errorResult('PLUGIN_NOT_FOUND', `Плагін гри "${nextGameId}" не зареєстровано`);
    }
    const parsedConfig = nextPlugin.configSchema.safeParse(rawConfig ?? {});
    if (!parsedConfig.success) {
      const msg = parsedConfig.error.issues[0]?.message ?? 'Некоректні налаштування гри';
      return errorResult('INVALID_GAME_CONFIG', msg);
    }

    const wasTeamMode = this.isDurakTeamMode();
    const removedBots = !isBotSupportedGame(nextGameId) ? this.roster.removeAllBots().length : 0;
    const demotedCount = trimSeatedPlayersToMax(this.roster, nextPlugin.meta.maxPlayers);
    let noticeUk = `Гру змінено на «${nextPlugin.meta.titleUk}»`;
    if (removedBots > 0) {
      noticeUk += ' (ботів прибрано — ця гра лише для живих гравців)';
    } else if (demotedCount > 0) {
      noticeUk += ' (зайвих гравців переведено у глядачі)';
    }

    const res = this.match.updateSettings({
      plugin: nextPlugin,
      turnTimerSec,
      gameConfig: parsedConfig.data,
      noticeUk,
    });
    if (!res.ok) return res;

    this.gameId = nextGameId;
    this.plugin = nextPlugin;
    this.gameConfig = parsedConfig.data;
    if (turnTimerSec !== undefined) this.turnTimerSec = turnTimerSec;
    if (isPublic !== undefined) this.isPublic = isPublic;
    this.roster.resetWins();
    this.syncTeamModeAfterSettingsChange(wasTeamMode);
    this.broadcastState();
    return okResult();
  }

  private isDurakTeamMode(): boolean {
    return isDurakTeamModeConfig(this.gameId, this.gameConfig);
  }

  private syncTeamModeAfterSettingsChange(wasTeamMode: boolean): void {
    const nowTeamMode = this.isDurakTeamMode();
    if (nowTeamMode && !wasTeamMode) {
      trimSeatedPlayersToMax(this.roster, 4);
      this.roster.assignInitialTeams();
    } else if (!nowTeamMode && wasTeamMode) {
      this.roster.clearTeams();
    }
  }

  private promoteToPlayer(target: ParticipantRecord): RoomActionResult {
    const isPlaying = this.match.getStatus() === 'playing';
    if (isPlaying && !this.match.supportsMidGameJoin()) {
      return errorResult(
        'CANNOT_ADD_PLAYER_MID_GAME',
        'Не можна додати гравця під час активної партії',
      );
    }
    const isTeamMode = this.isDurakTeamMode();
    const maxSeats = isTeamMode ? 4 : this.plugin.meta.maxPlayers;
    if (this.roster.getSeatedPlayers().length >= maxSeats) {
      return errorResult('ROOM_FULL', 'Усі місця для гравців уже зайняті');
    }

    if (isPlaying) {
      const addRes = this.match.addActivePlayer(
        { id: target.id, nickname: target.nickname, avatarSeed: target.avatarSeed },
        `${target.nickname} вступив(ла) у гру`,
      );
      if (!addRes.ok) return addRes;

      target.role = 'player';
      target.wantsNextGame = false;
      target.teamIndex = null;
      target.seatIndex = this.roster.getSeatedPlayers().length;
      this.roster.compactSeats();
      if (!this.matchStartParticipants.some((p) => p.id === target.id)) {
        this.matchStartParticipants = [...this.matchStartParticipants, target];
      }
      this.broadcastState();
      return okResult();
    }

    target.role = 'player';
    target.wantsNextGame = false;
    target.seatIndex = this.roster.getSeatedPlayers().length;
    this.match.clearRematchOffer();
    if (isTeamMode) {
      target.teamIndex = this.roster.pickSmallerTeam();
      this.roster.syncTeamSeats();
    } else {
      target.teamIndex = null;
      this.roster.compactSeats();
    }
    this.roster.emitNotice('info', `${target.nickname} тепер гравець`);
    this.broadcastState();
    return okResult();
  }

  private demoteToSpectator(target: ParticipantRecord): RoomActionResult {
    target.role = 'spectator';
    target.seatIndex = null;
    target.teamIndex = null;
    target.wantsNextGame = false;

    if (this.match.getStatus() === 'playing') {
      this.match.removeActivePlayer(target.id, `${target.nickname} перейшов у глядачі`);
    } else {
      this.match.clearRematchOffer();
      if (this.isDurakTeamMode()) {
        this.roster.syncTeamSeats();
      } else {
        this.roster.compactSeats();
      }
      this.roster.emitNotice('info', `${target.nickname} перейшов у глядачі`);
    }
    this.broadcastState();
    return okResult();
  }

  private requireHost(callerId: string): RoomActionResult | null {
    return callerId === this.roster.getHostId()
      ? null
      : errorResult('FORBIDDEN', 'Тільки хост може виконати цю дію');
  }

  private requireSeatedPlayer(
    playerId: string,
  ): ParticipantRecord | { error: RoomActionResult } {
    const participant = this.roster.get(playerId);
    if (!participant || participant.role !== 'player') {
      return { error: errorResult('NOT_A_PLAYER', 'Лише активні гравці можуть виконати цю дію') };
    }
    return participant;
  }
}
