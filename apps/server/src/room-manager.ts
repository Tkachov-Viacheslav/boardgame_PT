import { randomInt } from 'node:crypto';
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
import type { SupabaseBackendService, VerifiedAuthUser } from './supabase-service';
import {
  DEFAULT_EMPTY_ROOM_TTL_MS,
  DEFAULT_HOST_TRANSFER_DELAY_MS,
  DEFAULT_REACTION_COOLDOWN_MS,
  RoomDomainError,
  errorResult,
  okResult,
  type ParticipantSocket,
  type RoomActionResult,
  type RoomJoinResult,
} from './room-types';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;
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
}

export class RoomManager {
  private readonly rooms = new Map<string, RoomSession>();
  private readonly socketBindings = new Map<string, SocketRoomBinding>();
  private readonly emptyRoomTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly emptyRoomTtlMs: number;
  private readonly hostTransferDelayMs: number;
  private readonly reactionCooldownMs: number;
  private readonly maxRooms: number;
  private readonly supabaseService?: SupabaseBackendService;
  private readonly activityLog?: AdminActivityLog;
  private readonly disabledGames = new Set<GameId>();
  private maintenanceMode = false;

  public constructor(options: RoomManagerOptions = {}) {
    this.emptyRoomTtlMs = options.emptyRoomTtlMs ?? DEFAULT_EMPTY_ROOM_TTL_MS;
    this.hostTransferDelayMs = options.hostTransferDelayMs ?? DEFAULT_HOST_TRANSFER_DELAY_MS;
    this.reactionCooldownMs = options.reactionCooldownMs ?? DEFAULT_REACTION_COOLDOWN_MS;
    this.maxRooms = options.maxRooms ?? DEFAULT_MAX_ROOMS;
    this.supabaseService = options.supabaseService;
    this.activityLog = options.activityLog;
  }

  public getActiveRoomCount(): number {
    return this.rooms.size;
  }

  public isMaintenanceMode(): boolean {
    return this.maintenanceMode;
  }

  public setMaintenanceMode(enabled: boolean): void {
    this.maintenanceMode = enabled;
  }

  public setGameDisabled(gameId: GameId, disabled: boolean): void {
    if (disabled) {
      this.disabledGames.add(gameId);
    } else {
      this.disabledGames.delete(gameId);
    }
  }

  public getDisabledGames(): GameId[] {
    return [...this.disabledGames];
  }

  public adminKickParticipant(rawCode: string, targetId: string): RoomActionResult {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return errorResult('ROOM_NOT_FOUND', 'Кімнату не знайдено');
    }
    const result = room.adminKickParticipant(targetId);
    if (result.ok) {
      for (const [socketId, binding] of this.socketBindings.entries()) {
        if (binding.code === code && binding.playerId === targetId) {
          this.socketBindings.delete(socketId);
        }
      }
      this.syncEmptyRoomTimer(room);
    }
    return result;
  }

  public adminTransferHost(rawCode: string, targetId: string): RoomActionResult {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return errorResult('ROOM_NOT_FOUND', 'Кімнату не знайдено');
    }
    return room.adminTransferHost(targetId);
  }

  public listAdminRooms(): AdminRoomSummary[] {
    const rooms: AdminRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      rooms.push(room.getAdminSummary());
    }
    return rooms.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public forceCloseRoom(
    rawCode: string,
    reasonUk = 'Кімнату закрито адміністратором',
  ): boolean {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return false;
    }
    this.clearEmptyTimer(code);
    room.forceClose(reasonUk);
    this.rooms.delete(code);
    for (const [socketId, binding] of this.socketBindings.entries()) {
      if (binding.code === code) {
        this.socketBindings.delete(socketId);
      }
    }
    return true;
  }

  public broadcastAdminNotice(messageUk: string, severity: NoticeSeverity = 'warning'): number {
    let notified = 0;
    for (const room of this.rooms.values()) {
      room.emitAdminNotice(severity, messageUk);
      notified += 1;
    }
    return notified;
  }

  public getRoom(code: string): RoomSession | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  public listPublicRooms(limit = MAX_PUBLIC_ROOMS_LIST): PublicRoomSummary[] {
    const result: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      const summary = room.getPublicSummary();
      if (summary) {
        result.push(summary);
        if (result.length >= limit) {
          break;
        }
      }
    }
    return result;
  }

  public getRoomStatus(rawCode: string): RoomStatusSummary {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { exists: false };
    }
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
    this.detachSocketIfBound(socket.id);

    if (this.maintenanceMode) {
      return errorResult(
        'MAINTENANCE_MODE',
        'Сервер у режимі обслуговування. Створення нових кімнат тимчасово призупинено',
      );
    }

    if (this.disabledGames.has(payload.gameId)) {
      return errorResult(
        'GAME_DISABLED',
        'Ця гра тимчасово на технічному обслуговуванні',
      );
    }

    if (this.rooms.size >= this.maxRooms) {
      return errorResult(
        'MAX_ROOMS_REACHED',
        'Сервер перевантажений. Спробуйте створити кімнату трохи пізніше',
      );
    }

    try {
      const code = this.generateUniqueCode();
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

      this.rooms.set(code, room);
      const ackData = room.getHostSessionAck();
      this.socketBindings.set(socket.id, { code, playerId: ackData.playerId });
      this.syncEmptyRoomTimer(room);
      room.broadcastState();
      this.activityLog?.record(
        'room',
        `Створено кімнату ${code} (${payload.gameId} · ${payload.isPublic ? 'публічна' : 'приватна'} · хост: ${payload.nickname})`,
      );

      return { ok: true, ...ackData };
    } catch (err: unknown) {
      if (err instanceof RoomDomainError) {
        console.error(JSON.stringify({
          severity: 'ERROR',
          message: 'Room creation failed',
          gameId: payload.gameId,
          code: err.code,
          reasonUk: err.errorUk,
        }));
        return errorResult(err.code, err.errorUk);
      }
      console.error(JSON.stringify({
        severity: 'ERROR',
        message: 'Room creation failed unexpectedly',
        gameId: payload.gameId,
        errorName: err instanceof Error ? err.name : 'UnknownError',
        errorMessage: err instanceof Error ? err.message.slice(0, 400) : 'Unknown error',
      }));
      return errorResult('ROOM_CREATE_FAILED', 'Не вдалося створити кімнату');
    }
  }

  public joinRoom(
    socket: ParticipantSocket,
    payload: RoomJoinPayload,
    authUser?: VerifiedAuthUser | null,
  ): RoomJoinResult {
    const code = payload.code.toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return errorResult('ROOM_NOT_FOUND', 'Кімнату з таким кодом не знайдено');
    }

    const existingBinding = this.socketBindings.get(socket.id);
    if (existingBinding) {
      const sameParticipant =
        existingBinding.code === code &&
        room.matchesParticipantToken(existingBinding.playerId, payload.sessionToken);
      if (!sameParticipant) {
        this.detachSocketIfBound(socket.id);
      }
    }

    const joinRes = room.join({
      socket,
      nickname: payload.nickname,
      sessionToken: payload.sessionToken,
      userId: authUser?.userId ?? null,
      avatarUrl: authUser?.avatarUrl ?? null,
      preferredRole: payload.preferredRole,
    });

    if (joinRes.ok) {
      this.socketBindings.set(socket.id, { code, playerId: joinRes.playerId });
      this.syncEmptyRoomTimer(room);
    }
    return joinRes;
  }

  public leaveRoom(socketId: string): RoomActionResult {
    const binding = this.socketBindings.get(socketId);
    if (!binding) {
      return okResult();
    }

    const room = this.rooms.get(binding.code);
    this.socketBindings.delete(socketId);
    if (!room) {
      return okResult();
    }

    const detached = room.leaveParticipant(binding.playerId);
    for (const sock of detached) {
      this.socketBindings.delete(sock.id);
    }
    this.syncEmptyRoomTimer(room);
    return okResult();
  }

  public handleDisconnect(socketId: string): void {
    const binding = this.socketBindings.get(socketId);
    if (!binding) {
      return;
    }

    this.socketBindings.delete(socketId);
    const room = this.rooms.get(binding.code);
    if (!room) {
      return;
    }

    room.disconnectSocket(socketId);
    this.syncEmptyRoomTimer(room);
  }

  public startGame(socketId: string): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) => room.startGame(playerId));
  }

  public restartGame(socketId: string): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) => room.restartGame(playerId));
  }

  public rematchGame(socketId: string): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) => room.rematchGame(playerId));
  }

  public respondRematch(socketId: string, payload: GameRespondRematchPayload): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) =>
      room.respondRematch(playerId, payload.accept),
    );
  }

  public applyMove(socketId: string, payload: GameMovePayload): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) =>
      room.applyMove(playerId, payload.move),
    );
  }

  public togglePause(socketId: string): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) => room.togglePause(playerId));
  }

  public forceSkip(socketId: string): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) => room.forceSkip(playerId));
  }

  public setRole(socketId: string, payload: HostSetRolePayload): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) =>
      room.setRole(playerId, payload.targetPlayerId, payload.role),
    );
  }

  public transferHost(socketId: string, payload: HostTransferHostPayload): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) =>
      room.transferHost(playerId, payload.targetPlayerId),
    );
  }

  public kickParticipant(
    socketId: string,
    payload: HostKickParticipantPayload,
  ): RoomActionResult {
    const binding = this.socketBindings.get(socketId);
    if (!binding) {
      return errorResult('NOT_IN_ROOM', 'Ви не перебуваєте в кімнаті');
    }
    const room = this.rooms.get(binding.code);
    if (!room) {
      this.socketBindings.delete(socketId);
      return errorResult('ROOM_NOT_FOUND', 'Кімнату не знайдено');
    }
    const { result, detachedSockets } = room.kickParticipant(
      binding.playerId,
      payload.targetPlayerId,
    );
    if (result.ok) {
      for (const sock of detachedSockets) {
        this.socketBindings.delete(sock.id);
      }
      this.syncEmptyRoomTimer(room);
    }
    return result;
  }

  public updateSettings(socketId: string, payload: HostUpdateSettingsPayload): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) =>
      room.updateSettings(playerId, payload),
    );
  }

  public resignGame(socketId: string): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) => room.resignGame(playerId));
  }

  public offerDraw(socketId: string): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) => room.offerDraw(playerId));
  }

  public respondDraw(socketId: string, payload: GameRespondDrawPayload): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) =>
      room.respondDraw(playerId, payload.accept),
    );
  }

  public sendReaction(socketId: string, payload: RoomReactionPayload): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) =>
      room.sendReaction(playerId, payload.emoji),
    );
  }

  public updateNickname(socketId: string, payload: RoomUpdateNicknamePayload): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) =>
      room.updateNickname(playerId, payload.nickname),
    );
  }

  public selectTeam(socketId: string, payload: RoomSelectTeamPayload): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) =>
      room.selectTeam(playerId, payload.teamIndex),
    );
  }

  public toggleNextGameQueue(socketId: string): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) =>
      room.toggleNextGameQueue(playerId),
    );
  }

  public joinGame(socketId: string): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) =>
      room.joinActiveGame(playerId),
    );
  }

  public draftNextPlayers(socketId: string): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) =>
      room.draftNextPlayers(playerId),
    );
  }

  public addBot(socketId: string, payload: HostAddBotPayload): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) =>
      room.addBot(playerId, payload),
    );
  }

  public updateBot(socketId: string, payload: HostUpdateBotPayload): RoomActionResult {
    return this.withBoundParticipant(socketId, (room, playerId) =>
      room.updateBot(playerId, payload),
    );
  }

  public dispose(): void {
    for (const timer of this.emptyRoomTimers.values()) {
      clearTimeout(timer);
    }
    this.emptyRoomTimers.clear();

    for (const room of this.rooms.values()) {
      room.dispose();
    }
    this.rooms.clear();
    this.socketBindings.clear();
  }

  private detachSocketIfBound(socketId: string): void {
    const prev = this.socketBindings.get(socketId);
    if (!prev) {
      return;
    }
    this.socketBindings.delete(socketId);
    const prevRoom = this.rooms.get(prev.code);
    if (prevRoom) {
      prevRoom.disconnectSocket(socketId);
      this.syncEmptyRoomTimer(prevRoom);
    }
  }

  private withBoundParticipant(
    socketId: string,
    fn: (room: RoomSession, playerId: string) => RoomActionResult,
  ): RoomActionResult {
    const binding = this.socketBindings.get(socketId);
    if (!binding) {
      return errorResult('NOT_IN_ROOM', 'Ви не перебуваєте в кімнаті');
    }
    const room = this.rooms.get(binding.code);
    if (!room) {
      this.socketBindings.delete(socketId);
      return errorResult('ROOM_NOT_FOUND', 'Кімнату не знайдено');
    }
    return fn(room, binding.playerId);
  }

  private syncEmptyRoomTimer(room: RoomSession): void {
    if (room.getConnectedCount() > 0) {
      this.clearEmptyTimer(room.code);
      return;
    }
    if (this.emptyRoomTimers.has(room.code)) {
      return;
    }

    const handle = setTimeout(() => {
      this.emptyRoomTimers.delete(room.code);
      const targetRoom = this.rooms.get(room.code);
      if (targetRoom && targetRoom.getConnectedCount() === 0) {
        targetRoom.dispose();
        this.rooms.delete(room.code);
        this.activityLog?.record(
          'room',
          `Закрито порожню кімнату ${room.code} (${targetRoom.gameId})`,
        );
      }
    }, this.emptyRoomTtlMs);
    this.emptyRoomTimers.set(room.code, handle);
  }

  private clearEmptyTimer(code: string): void {
    const existing = this.emptyRoomTimers.get(code);
    if (existing !== undefined) {
      clearTimeout(existing);
      this.emptyRoomTimers.delete(code);
    }
  }

  private generateUniqueCode(): string {
    for (let attempt = 0; attempt < 128; attempt += 1) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
        code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) {
        return code;
      }
    }
    throw new RoomDomainError('CODE_GENERATION_FAILED', 'Не вдалося згенерувати код кімнати');
  }
}
