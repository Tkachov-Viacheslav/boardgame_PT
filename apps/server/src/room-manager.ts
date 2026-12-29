import type {
  GameId,
  GameMovePayload,
  GameRespondDrawPayload,
  GameRespondRematchPayload,
  HostAddBotPayload,
  HostKickParticipantPayload,
  HostSetRolePayload,
  HostTransferHostPayload,
  HostUpdateBotPayload,
  HostUpdateSettingsPayload,
  NoticeSeverity,
  PublicRoomSummary,
  RoomCreatePayload,
  RoomJoinPayload,
  RoomReactionPayload,
  RoomSelectTeamPayload,
  RoomStatus,
  RoomUpdateNicknamePayload,
} from '@boardgame/shared';
import type { AdminActivityLog } from './admin-activity-log';
import type { AdminRoomSummary } from './admin-types';
import { RoomSession } from './room-session';
import {
  DEFAULT_EMPTY_ROOM_TTL_MS,
  DEFAULT_HOST_TRANSFER_DELAY_MS,
  DEFAULT_REACTION_COOLDOWN_MS,
  RoomDomainError,
  errorResult,
  type ParticipantSocket,
  type RoomActionResult,
  type RoomJoinResult,
} from './room-types';
import {
  EmptySessionTimers,
  SessionAvailabilityPolicy,
  SocketSessionRegistry,
  generateUniqueSessionCode,
} from './session-manager-utils';
import type { SupabaseBackendService, VerifiedAuthUser } from './supabase-service';

export const DEFAULT_MAX_ROOMS = 500;
const MAX_PUBLIC_ROOMS_LIST = 50;

export interface RoomStatusSummary {
  exists: boolean;
  code?: string;
  gameId?: GameId;
  status?: RoomStatus;
  playerCount?: number;
}
export interface SocketRoomBinding {
  code: string;
  playerId: string;
}

export interface RoomManagerOptions {
  emptyRoomTtlMs?: number;
  hostTransferDelayMs?: number;
  reactionCooldownMs?: number;
  maxRooms?: number;
  supabaseService?: SupabaseBackendService;
  activityLog?: AdminActivityLog;
  onRoomCreated?: () => void;
}

export class RoomManager {
  private readonly registry = new SocketSessionRegistry<RoomSession>({
    notInSessionCode: 'NOT_IN_ROOM',
    notInSessionUk: 'Ви не перебуваєте в кімнаті',
    notFoundCode: 'ROOM_NOT_FOUND',
    notFoundUk: 'Кімнату не знайдено',
  });
  private readonly emptyTimers: EmptySessionTimers<RoomSession>;
  private readonly availability = new SessionAvailabilityPolicy();
  private readonly hostTransferDelayMs: number;
  private readonly reactionCooldownMs: number;
  private readonly maxRooms: number;
  private readonly supabaseService?: SupabaseBackendService;
  private readonly activityLog?: AdminActivityLog;
  private readonly onRoomCreated?: () => void;

  public constructor(options: RoomManagerOptions = {}) {
    this.hostTransferDelayMs = options.hostTransferDelayMs ?? DEFAULT_HOST_TRANSFER_DELAY_MS;
    this.reactionCooldownMs = options.reactionCooldownMs ?? DEFAULT_REACTION_COOLDOWN_MS;
    this.maxRooms = options.maxRooms ?? DEFAULT_MAX_ROOMS;
    this.supabaseService = options.supabaseService;
    this.activityLog = options.activityLog;
    this.onRoomCreated = options.onRoomCreated;
    this.emptyTimers = new EmptySessionTimers(
      options.emptyRoomTtlMs ?? DEFAULT_EMPTY_ROOM_TTL_MS,
      this.registry.sessions,
      (room) => {
        this.activityLog?.record('room', `Закрито порожню кімнату ${room.code} (${room.gameId})`);
      },
    );
  }

  public getActiveRoomCount(): number {
    return this.registry.sessions.size;
  }

  public isMaintenanceMode(): boolean {
    return this.availability.isMaintenanceMode();
  }

  public setMaintenanceMode(enabled: boolean): void {
    this.availability.setMaintenanceMode(enabled);
  }

  public setGameDisabled(gameId: GameId, disabled: boolean): void {
    this.availability.setGameDisabled(gameId, disabled);
  }

  public getDisabledGames(): GameId[] {
    return this.availability.getDisabledGames();
  }

  public adminKickParticipant(rawCode: string, targetId: string): RoomActionResult {
    const room = this.registry.sessions.get(rawCode.trim().toUpperCase());
    if (!room) {
      return errorResult('ROOM_NOT_FOUND', 'Кімнату не знайдено');
    }
    const { result, detachedSockets } = room.adminKickParticipant(targetId);
    if (result.ok) {
      this.registry.unbindSockets(detachedSockets);
      this.emptyTimers.sync(room);
    }
    return result;
  }

  public adminTransferHost(rawCode: string, targetId: string): RoomActionResult {
    const room = this.registry.sessions.get(rawCode.trim().toUpperCase());
    return room
      ? room.adminTransferHost(targetId)
      : errorResult('ROOM_NOT_FOUND', 'Кімнату не знайдено');
  }

  public listAdminRooms(): AdminRoomSummary[] {
    const rooms: AdminRoomSummary[] = [];
    for (const room of this.registry.sessions.values()) {
      rooms.push(room.getAdminSummary());
    }
    return rooms.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public forceCloseRoom(
    rawCode: string,
    reasonUk = 'Кімнату закрито адміністратором',
  ): boolean {
    return this.registry.forceClose(rawCode, reasonUk, (code) => this.emptyTimers.clear(code));
  }

  public broadcastAdminNotice(messageUk: string, severity: NoticeSeverity = 'warning'): number {
    return this.registry.broadcastAdminNotice(messageUk, severity);
  }

  public getRoom(code: string): RoomSession | undefined {
    return this.registry.sessions.get(code.toUpperCase());
  }

  public getUserActiveRoomInfo(
    userId: string,
  ): { roomCode: string; gameId: GameId; roomStatus: 'lobby' | 'playing' | 'finished' } | null {
    for (const room of this.registry.sessions.values()) {
      const state = room.getAdminSummary();
      const found = state.participants.some(
        (p) => !p.isBot && p.connected && p.userId === userId,
      );
      if (found) {
        return {
          roomCode: room.code,
          gameId: state.gameId,
          roomStatus: state.status,
        };
      }
    }
    return null;
  }

  public listPublicRooms(limit = MAX_PUBLIC_ROOMS_LIST): PublicRoomSummary[] {
    const result: PublicRoomSummary[] = [];
    for (const room of this.registry.sessions.values()) {
      const summary = room.getPublicSummary();
      if (summary) {
        result.push(summary);
        if (result.length >= limit) break;
      }
    }
    return result;
  }

  public getRoomStatus(rawCode: string): RoomStatusSummary {
    const room = this.registry.sessions.get(rawCode.trim().toUpperCase());
    if (!room) return { exists: false };
    return {
      exists: true,
      code: room.code,
      gameId: room.gameId,
      status: room.getStatus(),
      playerCount: room.getConnectedCount(),
    };
  }

  public createRoom(
    socket: ParticipantSocket,
    payload: RoomCreatePayload,
    authUser?: VerifiedAuthUser | null,
  ): RoomJoinResult {
    this.registry.detachSocketIfBound(socket.id, (room) => this.emptyTimers.sync(room));

    const blocked = this.availability.checkCreationAllowed(
      payload.gameId,
      'Сервер у режимі обслуговування. Створення нових кімнат тимчасово призупинено',
    );
    if (blocked) return blocked;

    if (this.registry.sessions.size >= this.maxRooms) {
      return errorResult(
        'MAX_ROOMS_REACHED',
        'Сервер перевантажений. Спробуйте створити кімнату трохи пізніше',
      );
    }

    try {
      const code = generateUniqueSessionCode(
        this.registry.sessions,
        'Не вдалося згенерувати код кімнати',
      );
      const room = new RoomSession({
        code,
        gameId: payload.gameId,
        turnTimerSec: payload.turnTimerSec,
        hostNickname: payload.nickname,
        hostSocket: socket,
        hostSessionToken: payload.sessionToken,
        hostUserId: authUser?.userId ?? null,
        hostAvatarUrl: authUser?.avatarUrl ?? null,
        gameConfig: payload.gameConfig,
        isPublic: payload.isPublic,
        hostTransferDelayMs: this.hostTransferDelayMs,
        reactionCooldownMs: this.reactionCooldownMs,
        onPersistMatchStats: this.supabaseService
          ? (entries) => {
              void this.supabaseService?.recordMatchStats(entries);
            }
          : undefined,
      });

      this.registry.sessions.set(code, room);
      this.onRoomCreated?.();
      const ackData = room.getHostSessionAck();
      this.registry.bind(socket.id, code, ackData.playerId);
      this.emptyTimers.sync(room);
      room.broadcastState();
      this.activityLog?.record(
        'room',
        `Створено кімнату ${code} (${payload.gameId} · ${payload.isPublic ? 'публічна' : 'приватна'} · хост: ${payload.nickname})`,
      );
      return { ok: true, ...ackData };
    } catch (err: unknown) {
      return this.handleCreateRoomError(payload.gameId, err);
    }
  }

  public joinRoom(
    socket: ParticipantSocket,
    payload: RoomJoinPayload,
    authUser?: VerifiedAuthUser | null,
  ): RoomJoinResult {
    const code = payload.code.toUpperCase();
    const room = this.registry.sessions.get(code);
    if (!room) {
      return errorResult('ROOM_NOT_FOUND', 'Кімнату з таким кодом не знайдено');
    }

    this.registry.detachIfDifferentParticipant(
      socket.id,
      code,
      room,
      payload.sessionToken,
      (detachedRoom) => this.emptyTimers.sync(detachedRoom),
    );

    const joinRes = room.join({
      socket,
      nickname: payload.nickname,
      sessionToken: payload.sessionToken,
      userId: authUser?.userId ?? null,
      avatarUrl: authUser?.avatarUrl ?? null,
      preferredRole: payload.preferredRole,
    });

    if (joinRes.ok) {
      this.registry.bind(socket.id, code, joinRes.playerId);
      this.emptyTimers.sync(room);
    }
    return joinRes;
  }

  public leaveRoom(socketId: string): RoomActionResult {
    return this.registry.leaveParticipant(socketId, (room) => this.emptyTimers.sync(room));
  }

  public handleDisconnect(socketId: string): void {
    this.registry.handleDisconnect(socketId, (room) => this.emptyTimers.sync(room));
  }

  public startGame(socketId: string): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) => room.startGame(playerId));
  }

  public restartGame(socketId: string): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) => room.restartGame(playerId));
  }

  public rematchGame(socketId: string): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) => room.rematchGame(playerId));
  }

  public respondRematch(socketId: string, payload: GameRespondRematchPayload): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) =>
      room.respondRematch(playerId, payload.accept),
    );
  }

  public applyMove(socketId: string, payload: GameMovePayload): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) =>
      room.applyMove(playerId, payload.move),
    );
  }

  public togglePause(socketId: string): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) => room.togglePause(playerId));
  }

  public forceSkip(socketId: string): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) => room.forceSkip(playerId));
  }

  public setRole(socketId: string, payload: HostSetRolePayload): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) =>
      room.setRole(playerId, payload.targetPlayerId, payload.role),
    );
  }

  public transferHost(socketId: string, payload: HostTransferHostPayload): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) =>
      room.transferHost(playerId, payload.targetPlayerId),
    );
  }

  public kickParticipant(
    socketId: string,
    payload: HostKickParticipantPayload,
  ): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) => {
      const { result, detachedSockets } = room.kickParticipant(playerId, payload.targetPlayerId);
      if (result.ok) {
        this.registry.unbindSockets(detachedSockets);
        this.emptyTimers.sync(room);
      }
      return result;
    });
  }

  public updateSettings(socketId: string, payload: HostUpdateSettingsPayload): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) =>
      room.updateSettings(playerId, payload),
    );
  }

  public resignGame(socketId: string): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) => room.resignGame(playerId));
  }

  public offerDraw(socketId: string): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) => room.offerDraw(playerId));
  }

  public respondDraw(socketId: string, payload: GameRespondDrawPayload): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) =>
      room.respondDraw(playerId, payload.accept),
    );
  }

  public sendReaction(socketId: string, payload: RoomReactionPayload): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) =>
      room.sendReaction(playerId, payload.emoji),
    );
  }

  public updateNickname(socketId: string, payload: RoomUpdateNicknamePayload): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) =>
      room.updateNickname(playerId, payload.nickname),
    );
  }

  public selectTeam(socketId: string, payload: RoomSelectTeamPayload): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) =>
      room.selectTeam(playerId, payload.teamIndex),
    );
  }

  public toggleNextGameQueue(socketId: string): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) =>
      room.toggleNextGameQueue(playerId),
    );
  }

  public joinGame(socketId: string): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) => room.joinActiveGame(playerId));
  }

  public draftNextPlayers(socketId: string): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) => room.draftNextPlayers(playerId));
  }

  public addBot(socketId: string, payload: HostAddBotPayload): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) =>
      room.addBot(playerId, payload),
    );
  }

  public updateBot(socketId: string, payload: HostUpdateBotPayload): RoomActionResult {
    return this.registry.withBound(socketId, (room, playerId) =>
      room.updateBot(playerId, payload),
    );
  }

  public dispose(): void {
    this.emptyTimers.clearAll();
    this.registry.disposeAll();
  }

  private handleCreateRoomError(gameId: GameId, err: unknown): RoomJoinResult {
    if (err instanceof RoomDomainError) {
      console.error(JSON.stringify({
        severity: 'ERROR',
        message: 'Room creation failed',
        gameId,
        code: err.code,
        reasonUk: err.errorUk,
      }));
      return errorResult(err.code, err.errorUk);
    }
    console.error(JSON.stringify({
      severity: 'ERROR',
      message: 'Room creation failed unexpectedly',
      gameId,
      errorName: err instanceof Error ? err.name : 'UnknownError',
      errorMessage: err instanceof Error ? err.message.slice(0, 400) : 'Unknown error',
    }));
    return errorResult('ROOM_CREATE_FAILED', 'Не вдалося створити кімнату');
  }
}
