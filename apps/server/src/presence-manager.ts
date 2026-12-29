import { randomUUID } from 'node:crypto';
import type {
  AckResponse,
  GameId,
  InviteSendPayload,
  PetVisitEvent,
  PetVisitPayload,
  PresenceSubscribeAckData,
  RoomInviteEvent,
  RoomStatus,
  UserPresenceView,
} from '@boardgame/shared';

export interface PresenceSocketLike {
  readonly id: string;
  emit(event: 'presence:update', payload: { userId: string; presence: UserPresenceView }): void;
  emit(event: 'invite:received', payload: RoomInviteEvent): void;
  emit(event: 'pet:visited', payload: PetVisitEvent): void;
}

export interface PresenceRoomInfo {
  roomCode: string;
  gameId: GameId;
  roomStatus: RoomStatus;
}

export interface PresenceManagerOptions {
  getUserRoomInfo?: (userId: string) => PresenceRoomInfo | null;
  getRoomInfoByCode?: (roomCode: string) => { code: string; gameId: GameId } | null;
  inviteCooldownMs?: number;
  now?: () => number;
}

interface SocketAuthMeta {
  userId: string;
  nickname: string;
  avatarUrl: string | null;
}

const DEFAULT_INVITE_COOLDOWN_MS = 5_000;
const DEFAULT_PET_VISIT_COOLDOWN_MS = 10_000;

export class PresenceManager {
  private readonly socketsById = new Map<string, PresenceSocketLike>();
  private readonly userSockets = new Map<string, Set<string>>();
  private readonly socketMeta = new Map<string, SocketAuthMeta>();
  private readonly socketSubscriptions = new Map<string, Set<string>>();
  private readonly targetSubscribers = new Map<string, Set<string>>();
  private readonly inviteCooldowns = new Map<string, number>();
  private readonly petVisitCooldowns = new Map<string, number>();

  private readonly getUserRoomInfo: (userId: string) => PresenceRoomInfo | null;
  private readonly getRoomInfoByCode: (
    roomCode: string,
  ) => { code: string; gameId: GameId } | null;
  private readonly inviteCooldownMs: number;
  private readonly now: () => number;

  public constructor(options: PresenceManagerOptions = {}) {
    this.getUserRoomInfo = options.getUserRoomInfo ?? (() => null);
    this.getRoomInfoByCode = options.getRoomInfoByCode ?? (() => null);
    this.inviteCooldownMs = options.inviteCooldownMs ?? DEFAULT_INVITE_COOLDOWN_MS;
    this.now = options.now ?? (() => Date.now());
  }

  public registerAuthenticatedSocket(
    socket: PresenceSocketLike,
    meta: SocketAuthMeta,
  ): AckResponse {
    const prev = this.socketMeta.get(socket.id);
    if (prev && prev.userId !== meta.userId) {
      this.detachSocketFromUser(socket.id, prev.userId);
    }

    this.socketsById.set(socket.id, socket);
    this.socketMeta.set(socket.id, meta);

    let set = this.userSockets.get(meta.userId);
    const wasOffline = !set || set.size === 0;
    if (!set) {
      set = new Set<string>();
      this.userSockets.set(meta.userId, set);
    }
    set.add(socket.id);

    if (wasOffline) {
      this.broadcastPresence(meta.userId);
    }

    return { ok: true };
  }

  public subscribe(
    socket: PresenceSocketLike,
    userIds: readonly string[],
  ): AckResponse<PresenceSubscribeAckData> {
    this.socketsById.set(socket.id, socket);
    this.clearSubscriptions(socket.id);

    const uniqueIds = new Set<string>();
    for (const rawId of userIds) {
      const id = rawId.trim();
      if (id) uniqueIds.add(id);
    }

    this.socketSubscriptions.set(socket.id, uniqueIds);
    const statuses: Record<string, UserPresenceView> = {};

    for (const targetId of uniqueIds) {
      let subs = this.targetSubscribers.get(targetId);
      if (!subs) {
        subs = new Set<string>();
        this.targetSubscribers.set(targetId, subs);
      }
      subs.add(socket.id);
      statuses[targetId] = this.getPresence(targetId);
    }

    return { ok: true, statuses };
  }

  public handleDisconnect(socketId: string): void {
    this.clearSubscriptions(socketId);
    const meta = this.socketMeta.get(socketId);
    this.socketMeta.delete(socketId);
    this.socketsById.delete(socketId);

    if (meta) {
      this.detachSocketFromUser(socketId, meta.userId);
    }
  }

  public getPresence(userId: string): UserPresenceView {
    const sockets = this.userSockets.get(userId);
    const online = Boolean(sockets && sockets.size > 0);
    if (!online) {
      return { online: false, roomCode: null, gameId: null, roomStatus: null };
    }
    const roomInfo = this.getUserRoomInfo(userId);
    if (!roomInfo) {
      return { online: true, roomCode: null, gameId: null, roomStatus: null };
    }
    return {
      online: true,
      roomCode: roomInfo.roomCode,
      gameId: roomInfo.gameId,
      roomStatus: roomInfo.roomStatus,
    };
  }

  public isUserOnline(userId: string): boolean {
    const sockets = this.userSockets.get(userId);
    return Boolean(sockets && sockets.size > 0);
  }

  public notifyUserPresenceChanged(userId: string): void {
    if (!userId) return;
    this.broadcastPresence(userId);
  }

  public sendRoomInvite(
    senderSocketId: string,
    payload: InviteSendPayload,
  ): AckResponse {
    const sender = this.socketMeta.get(senderSocketId);
    if (!sender) {
      return {
        ok: false,
        code: 'AUTH_REQUIRED',
        errorUk: 'Увійдіть через Discord, щоб запрошувати друзів',
      };
    }

    if (payload.toUserId === sender.userId) {
      return {
        ok: false,
        code: 'SELF_INVITE',
        errorUk: 'Не можна запросити самого себе',
      };
    }

    const room = this.getRoomInfoByCode(payload.roomCode);
    if (!room) {
      return {
        ok: false,
        code: 'ROOM_NOT_FOUND',
        errorUk: 'Кімнату не знайдено',
      };
    }

    const targetSockets = this.userSockets.get(payload.toUserId);
    if (!targetSockets || targetSockets.size === 0) {
      return {
        ok: false,
        code: 'USER_OFFLINE',
        errorUk: 'Гравець зараз не в мережі',
      };
    }

    const cooldownKey = `${sender.userId}:${payload.toUserId}`;
    const nowMs = this.now();
    const lastSentMs = this.inviteCooldowns.get(cooldownKey) ?? 0;
    if (nowMs - lastSentMs < this.inviteCooldownMs) {
      return {
        ok: false,
        code: 'INVITE_COOLDOWN',
        errorUk: 'Зачекайте кілька секунд перед повторним запрошенням',
      };
    }
    this.inviteCooldowns.set(cooldownKey, nowMs);

    const event: RoomInviteEvent = {
      inviteId: randomUUID(),
      fromUserId: sender.userId,
      fromNickname: payload.nickname?.trim() || sender.nickname || 'Гравець',
      fromAvatarUrl: sender.avatarUrl,
      roomCode: room.code,
      gameId: room.gameId,
      createdAtMs: nowMs,
    };

    for (const targetSocketId of targetSockets) {
      const targetSocket = this.socketsById.get(targetSocketId);
      targetSocket?.emit('invite:received', event);
    }

    return { ok: true };
  }

  public sendPetVisit(
    senderSocketId: string,
    payload: PetVisitPayload,
  ): AckResponse {
    const sender = this.socketMeta.get(senderSocketId);
    if (!sender) {
      return {
        ok: false,
        code: 'AUTH_REQUIRED',
        errorUk: 'Увійдіть через Discord, щоб відправити пета в гості',
      };
    }

    if (payload.toUserId === sender.userId) {
      return {
        ok: false,
        code: 'SELF_VISIT',
        errorUk: 'Пет і так уже вдома',
      };
    }

    const targetSockets = this.userSockets.get(payload.toUserId);
    if (!targetSockets || targetSockets.size === 0) {
      return {
        ok: false,
        code: 'USER_OFFLINE',
        errorUk: 'Гравець зараз не в мережі',
      };
    }

    const cooldownKey = `${sender.userId}:${payload.toUserId}`;
    const nowMs = this.now();
    const lastSentMs = this.petVisitCooldowns.get(cooldownKey) ?? 0;
    if (nowMs - lastSentMs < DEFAULT_PET_VISIT_COOLDOWN_MS) {
      return {
        ok: false,
        code: 'VISIT_COOLDOWN',
        errorUk: 'Зачекайте трохи, перш ніж знову відправляти пета',
      };
    }
    this.petVisitCooldowns.set(cooldownKey, nowMs);

    const event: PetVisitEvent = {
      visitId: randomUUID(),
      fromUserId: sender.userId,
      fromNickname: payload.nickname?.trim() || sender.nickname || 'Гравець',
      fromAvatarUrl: sender.avatarUrl,
      petId: payload.petId,
      petName: payload.petName?.trim() || 'Улюбленець',
      createdAtMs: nowMs,
    };

    for (const targetSocketId of targetSockets) {
      const targetSocket = this.socketsById.get(targetSocketId);
      targetSocket?.emit('pet:visited', event);
    }

    return { ok: true };
  }

  private detachSocketFromUser(socketId: string, userId: string): void {
    const set = this.userSockets.get(userId);
    if (!set) return;
    set.delete(socketId);
    if (set.size === 0) {
      this.userSockets.delete(userId);
      this.broadcastPresence(userId);
    }
  }

  private clearSubscriptions(socketId: string): void {
    const targets = this.socketSubscriptions.get(socketId);
    if (!targets) return;
    for (const targetId of targets) {
      const subs = this.targetSubscribers.get(targetId);
      if (subs) {
        subs.delete(socketId);
        if (subs.size === 0) {
          this.targetSubscribers.delete(targetId);
        }
      }
    }
    this.socketSubscriptions.delete(socketId);
  }

  private broadcastPresence(userId: string): void {
    const subs = this.targetSubscribers.get(userId);
    if (!subs || subs.size === 0) return;
    const presence = this.getPresence(userId);
    for (const subSocketId of subs) {
      const subSocket = this.socketsById.get(subSocketId);
      subSocket?.emit('presence:update', { userId, presence });
    }
  }
}
