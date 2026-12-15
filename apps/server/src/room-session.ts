import { randomInt } from 'node:crypto';
import {
  getGamePlugin,
  type GameId,
  type GamePlugin,
  type GameResult,
  type ParticipantRole,
  type PublicRoomSummary,
  type ReactionEmoji,
  type RoomSessionAckData,
  type RoomStateView,
  type RoomStatus,
  type TurnTimerOption,
} from '@boardgame/shared';
import { RoomMatch } from './room-match';
import { ParticipantRoster, normalizeSessionToken } from './room-participants';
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

function pickRandomItems<T>(
  items: readonly T[],
  count: number,
  rng?: () => number,
): T[] {
  const pool = [...items];
  const limit = Math.min(count, pool.length);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = rng ? Math.floor(rng() * (i + 1)) : randomInt(i + 1);
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }
  return pool.slice(0, limit);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export class RoomSession {
  public readonly code: string;
  public gameId: GameId;
  public turnTimerSec: TurnTimerOption;
  public gameConfig: unknown;
  public isPublic: boolean;

  private plugin: GamePlugin;
  private readonly roster: ParticipantRoster;
  private readonly match: RoomMatch;
  private readonly onPersistMatchStats?: (entries: MatchStatEntry[]) => void;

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
        onMatchFinished: (result) => this.recordMatchResult(result),
      },
    });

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
    if (affectedId !== null) this.broadcastState();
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

    const { result, readyToStart } = this.match.offerRematch(
      player.id,
      player.nickname,
      this.roster.getSeatedPlayers().length,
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
    if (res.ok) this.broadcastState();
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

    const kickedNotice = `${record.nickname} виключено з кімнати хостом`;
    if (this.match.getStatus() === 'playing' && record.role === 'player') {
      this.match.removeActivePlayer(targetPlayerId, kickedNotice);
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

    const res = this.match.offerDraw(player.id, player.nickname, this.roster.getSeatedPlayers().length);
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
        ? this.fillFreeSeatsFromQueue(queued, seated.length, freeSlots, isTeamMode, rng)
        : this.rotateFullSeatsFromQueue(queued, seated, maxSeats, isTeamMode, rng);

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

  public dispose(): void {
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
    if (!this.onPersistMatchStats) {
      return;
    }
    const seated = this.roster.getSeatedPlayers();
    const entries: MatchStatEntry[] = [];
    for (const player of seated) {
      if (!player.userId) continue;
      const outcome: MatchStatEntry['outcome'] =
        result.status === 'draw'
          ? 'draw'
          : result.winnerId === player.id
            ? 'win'
            : 'loss';
      entries.push({ userId: player.userId, gameId: this.gameId, outcome });
    }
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
    const demotedCount = this.trimSeatedPlayersToMax(nextPlugin.meta.maxPlayers);
    const noticeUk =
      demotedCount > 0
        ? `Гру змінено на «${nextPlugin.meta.titleUk}» (зайвих гравців переведено у глядачі)`
        : `Гру змінено на «${nextPlugin.meta.titleUk}»`;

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
    return (
      this.gameId === 'durak' &&
      this.gameConfig !== null &&
      typeof this.gameConfig === 'object' &&
      Boolean((this.gameConfig as Record<string, unknown>).teamMode)
    );
  }

  private syncTeamModeAfterSettingsChange(wasTeamMode: boolean): void {
    const nowTeamMode = this.isDurakTeamMode();
    if (nowTeamMode && !wasTeamMode) {
      this.trimSeatedPlayersToMax(4);
      this.roster.assignInitialTeams();
    } else if (!nowTeamMode && wasTeamMode) {
      this.roster.clearTeams();
    }
  }

  private fillFreeSeatsFromQueue(
    queued: readonly ParticipantRecord[],
    seatedCount: number,
    freeSlots: number,
    isTeamMode: boolean,
    rng?: () => number,
  ): ParticipantRecord[] {
    const selected = pickRandomItems(queued, Math.min(freeSlots, queued.length), rng);
    selected.forEach((candidate, idx) => {
      candidate.role = 'player';
      candidate.wantsNextGame = false;
      candidate.seatIndex = seatedCount + idx;
      candidate.teamIndex = isTeamMode ? this.roster.pickSmallerTeam() : null;
    });
    return selected;
  }

  private rotateFullSeatsFromQueue(
    queued: readonly ParticipantRecord[],
    seated: readonly ParticipantRecord[],
    maxSeats: number,
    isTeamMode: boolean,
    rng?: () => number,
  ): ParticipantRecord[] {
    const swapCount = Math.min(maxSeats, queued.length);
    const selected = pickRandomItems(queued, swapCount, rng);
    const toDemote = pickRandomItems(seated, swapCount, rng);

    for (const outgoing of toDemote) {
      outgoing.role = 'spectator';
      outgoing.seatIndex = null;
      outgoing.teamIndex = null;
      outgoing.wantsNextGame = false;
    }
    for (const incoming of selected) {
      incoming.role = 'player';
      incoming.wantsNextGame = false;
      incoming.seatIndex = null;
      incoming.teamIndex = isTeamMode ? this.roster.pickSmallerTeam() : null;
    }
    return selected;
  }

  private trimSeatedPlayersToMax(maxPlayers: number): number {
    const seated = this.roster.getSeatedPlayers();
    if (seated.length <= maxPlayers) return 0;

    const hostId = this.roster.getHostId();
    const kept = new Set<string>();
    const hostPlayer = seated.find((p) => p.id === hostId);
    if (hostPlayer && kept.size < maxPlayers) kept.add(hostPlayer.id);
    for (const player of seated) {
      if (kept.size >= maxPlayers) break;
      kept.add(player.id);
    }
    let demoted = 0;
    for (const player of seated) {
      if (!kept.has(player.id)) {
        player.role = 'spectator';
        player.seatIndex = null;
        player.wantsNextGame = false;
        demoted += 1;
      }
    }
    this.roster.compactSeats();
    return demoted;
  }

  private promoteToPlayer(target: ParticipantRecord): RoomActionResult {
    if (this.match.getStatus() === 'playing') {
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
