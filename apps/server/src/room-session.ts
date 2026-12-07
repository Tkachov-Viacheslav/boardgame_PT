import {
  getGamePlugin,
  type GameId,
  type GamePlugin,
  type GameResult,
  type ParticipantRole,
  type ReactionEmoji,
  type RoomSessionAckData,
  type RoomStateView,
  type RoomStatus,
  type TurnTimerOption,
} from '@boardgame/shared';
import { RoomMatch } from './room-match';
import { ParticipantRoster, normalizeSessionToken } from './room-participants';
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

export class RoomSession {
  public readonly code: string;
  public readonly gameId: GameId;
  public turnTimerSec: TurnTimerOption;
  public gameConfig: unknown;

  private readonly plugin: GamePlugin;
  private readonly roster: ParticipantRoster;
  private readonly match: RoomMatch;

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

    this.roster = new ParticipantRoster({
      hostNickname: options.hostNickname,
      hostSocket: options.hostSocket,
      hostSessionToken: options.hostSessionToken,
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
      },
    });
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
      gameConfig: this.gameConfig,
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
      this.roster.attachExisting(existing, params.socket);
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

    const seatedCount = this.roster.getSeatedPlayers().length;
    const canSeat =
      this.match.getStatus() === 'lobby' &&
      params.preferredRole !== 'spectator' &&
      seatedCount < this.plugin.meta.maxPlayers;

    const role: ParticipantRole = canSeat ? 'player' : 'spectator';
    const created = this.roster.addNew({
      nickname: trimmedNickname,
      role,
      seatIndex: role === 'player' ? seatedCount : null,
      socket: params.socket,
      sessionToken: params.sessionToken,
    });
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
      this.roster.compactSeats();
    }
    this.broadcastState();
    return detachedSockets;
  }

  public startGame(callerId: string): RoomActionResult {
    const hostErr = this.requireHost(callerId);
    if (hostErr) return hostErr;

    this.roster.compactSeats();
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

    this.roster.compactSeats();
    const res = this.match.restart(this.roster.getPlayerInfos());
    if (res.ok) this.broadcastState();
    return res;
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

  public updateSettings(
    callerId: string,
    payload: { turnTimerSec?: TurnTimerOption; gameConfig?: unknown },
  ): RoomActionResult {
    const hostErr = this.requireHost(callerId);
    if (hostErr) return hostErr;

    let validatedConfig: unknown;
    if (payload.gameConfig !== undefined) {
      const parsed = this.plugin.configSchema.safeParse(payload.gameConfig);
      if (!parsed.success) {
        const msg = parsed.error.issues[0]?.message ?? 'Некоректні налаштування гри';
        return errorResult('INVALID_GAME_CONFIG', msg);
      }
      validatedConfig = parsed.data;
    }

    const res = this.match.updateSettings(payload.turnTimerSec, validatedConfig);
    if (!res.ok) return res;

    if (payload.turnTimerSec !== undefined) this.turnTimerSec = payload.turnTimerSec;
    if (validatedConfig !== undefined) this.gameConfig = validatedConfig;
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

  public dispose(): void {
    this.match.dispose();
    this.roster.dispose();
  }

  private promoteToPlayer(target: ParticipantRecord): RoomActionResult {
    if (this.match.getStatus() === 'playing') {
      return errorResult(
        'CANNOT_ADD_PLAYER_MID_GAME',
        'Не можна додати гравця під час активної партії',
      );
    }
    if (this.roster.getSeatedPlayers().length >= this.plugin.meta.maxPlayers) {
      return errorResult('ROOM_FULL', 'Усі місця для гравців уже зайняті');
    }

    target.role = 'player';
    target.seatIndex = this.roster.getSeatedPlayers().length;
    this.roster.compactSeats();
    this.roster.emitNotice('info', `${target.nickname} тепер гравець`);
    this.broadcastState();
    return okResult();
  }

  private demoteToSpectator(target: ParticipantRecord): RoomActionResult {
    target.role = 'spectator';
    target.seatIndex = null;

    if (this.match.getStatus() === 'playing') {
      this.match.removeActivePlayer(target.id, `${target.nickname} перейшов у глядачі`);
    } else {
      this.roster.compactSeats();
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
