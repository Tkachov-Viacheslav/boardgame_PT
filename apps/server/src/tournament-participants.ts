import { randomUUID } from 'node:crypto';
import {
  TOURNAMENT_MAX_PLAYERS,
  type NoticeSeverity,
  type ParticipantRole,
  type TournamentStatus,
} from '@boardgame/shared';
import { normalizeSessionToken } from './room-participants';
import {
  errorResult,
  okResult,
  type ParticipantSocket,
  type RoomActionResult,
} from './room-types';
import type { TournamentMatchPlayerMeta } from './tournament-match';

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

export interface TournamentParticipantsOptions {
  code: string;
  hostNickname: string;
  hostRole: ParticipantRole;
  hostSocket: ParticipantSocket;
  hostSessionToken?: string;
  hostUserId?: string | null;
  hostAvatarUrl?: string | null;
  hostTransferDelayMs: number;
  onHostAutoTransferred: () => void;
}

export interface JoinParticipantInput {
  socket: ParticipantSocket;
  nickname?: string;
  sessionToken?: string;
  userId?: string | null;
  avatarUrl?: string | null;
  preferredRole?: ParticipantRole;
  tournamentStatus: TournamentStatus;
}

export type JoinParticipantOutcome =
  | { ok: true; participant: TournamentParticipantRecord; reconnected: boolean }
  | { ok: false; code?: string; errorUk: string };

export class TournamentParticipants {
  private readonly code: string;
  private readonly participants = new Map<string, TournamentParticipantRecord>();
  private readonly hostTransferDelayMs: number;
  private readonly onHostAutoTransferred: () => void;
  private hostId: string;
  private hostTransferTimer: ReturnType<typeof setTimeout> | null = null;

  public constructor(options: TournamentParticipantsOptions) {
    this.code = options.code;
    this.hostTransferDelayMs = options.hostTransferDelayMs;
    this.onHostAutoTransferred = options.onHostAutoTransferred;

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

  public getHostId(): string {
    return this.hostId;
  }

  public get(id: string): TournamentParticipantRecord | undefined {
    return this.participants.get(id);
  }

  public delete(id: string): void {
    this.participants.delete(id);
  }

  public entriesMap(): ReadonlyMap<string, TournamentParticipantRecord> {
    return this.participants;
  }

  public values(): IterableIterator<TournamentParticipantRecord> {
    return this.participants.values();
  }

  public getPlayers(): TournamentParticipantRecord[] {
    return Array.from(this.participants.values()).filter((p) => p.role === 'player');
  }

  public getConnectedCount(): number {
    let count = 0;
    for (const participant of this.participants.values()) {
      if (participant.sockets.size > 0) count += 1;
    }
    return count;
  }

  public matchesToken(playerId: string, sessionToken?: string): boolean {
    const normalized = normalizeSessionToken(sessionToken);
    return normalized !== null && this.participants.get(playerId)?.sessionToken === normalized;
  }

  public joinOrReconnect(input: JoinParticipantInput): JoinParticipantOutcome {
    const token = normalizeSessionToken(input.sessionToken);
    const existing = token ? this.findByToken(token) : undefined;
    if (existing) {
      existing.sockets.add(input.socket);
      if (input.userId !== undefined) existing.userId = input.userId;
      if (input.avatarUrl !== undefined) existing.avatarUrl = input.avatarUrl;
      if (existing.id === this.hostId) {
        this.clearHostTransferTimer();
      }
      return { ok: true, participant: existing, reconnected: true };
    }

    const nickname = input.nickname?.trim();
    if (!nickname) {
      return errorResult('NICKNAME_REQUIRED', 'Введіть нікнейм для входу в турнір');
    }

    const canJoinAsPlayer =
      input.tournamentStatus === 'lobby' &&
      input.preferredRole !== 'spectator' &&
      this.getPlayers().length < TOURNAMENT_MAX_PLAYERS;

    const id = randomUUID();
    const record: TournamentParticipantRecord = {
      id,
      sessionToken: token ?? randomUUID(),
      userId: input.userId ?? null,
      nickname,
      avatarSeed: id.slice(0, 8),
      avatarUrl: input.avatarUrl ?? null,
      role: canJoinAsPlayer ? 'player' : 'spectator',
      eliminated: false,
      seed: null,
      watchingMatchId: null,
      sockets: new Set([input.socket]),
    };

    this.participants.set(record.id, record);
    this.emitNotice('info', `${record.nickname} приєднався до турніру`);
    return { ok: true, participant: record, reconnected: false };
  }

  public disconnectSocket(socketId: string): {
    participantId: string;
    wentOffline: boolean;
  } | null {
    for (const participant of this.participants.values()) {
      for (const sock of participant.sockets) {
        if (sock.id !== socketId) continue;
        participant.sockets.delete(sock);
        const wentOffline = participant.sockets.size === 0;
        if (wentOffline && participant.id === this.hostId) {
          this.scheduleHostTransfer();
        }
        return { participantId: participant.id, wentOffline };
      }
    }
    return null;
  }

  public setRole(
    actorId: string,
    targetPlayerId: string,
    role: ParticipantRole,
    status: TournamentStatus,
  ): { result: RoomActionResult; changed: boolean } {
    if (status !== 'lobby') {
      return {
        result: errorResult('INVALID_STATE', 'Ролі можна змінювати лише у лобі турніру'),
        changed: false,
      };
    }
    if (actorId !== this.hostId && actorId !== targetPlayerId) {
      return {
        result: errorResult('FORBIDDEN', 'Лише організатор може змінювати ролі інших учасників'),
        changed: false,
      };
    }

    const target = this.participants.get(targetPlayerId);
    if (!target) {
      return { result: errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено'), changed: false };
    }
    if (target.role === role) {
      return { result: okResult(), changed: false };
    }
    if (role === 'player' && this.getPlayers().length >= TOURNAMENT_MAX_PLAYERS) {
      return {
        result: errorResult(
          'MAX_PLAYERS_REACHED',
          `У турнірі може бути щонайбільше ${TOURNAMENT_MAX_PLAYERS} учасників`,
        ),
        changed: false,
      };
    }

    target.role = role;
    return { result: okResult(), changed: true };
  }

  public kick(
    actorId: string,
    targetPlayerId: string,
    status: TournamentStatus,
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
    if (status !== 'lobby') {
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
    return okResult();
  }

  public resetForLobby(pruneOffline: boolean): void {
    for (const participant of this.participants.values()) {
      participant.eliminated = false;
      participant.seed = null;
      participant.watchingMatchId = null;
    }
    if (pruneOffline) {
      for (const [id, p] of this.participants.entries()) {
        if (p.sockets.size === 0 && id !== this.hostId) {
          this.participants.delete(id);
        }
      }
    }
  }

  public markEliminated(playerId: string): void {
    const p = this.participants.get(playerId);
    if (p) p.eliminated = true;
  }

  public clearWatchingMatch(matchId: string): void {
    for (const p of this.participants.values()) {
      if (p.watchingMatchId === matchId) {
        p.watchingMatchId = null;
      }
    }
  }

  public countSpectatorsForMatch(matchId: string): number {
    let count = 0;
    for (const p of this.participants.values()) {
      if (p.sockets.size > 0 && p.watchingMatchId === matchId) count += 1;
    }
    return count;
  }

  public getPlayerMeta(playerId: string): TournamentMatchPlayerMeta {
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

  public emitNotice(type: NoticeSeverity, messageUk: string): void {
    const event = { type, messageUk, timestampMs: Date.now() };
    for (const p of this.participants.values()) {
      for (const sock of p.sockets) sock.emit('tournament:notice', event);
    }
  }

  public transferHostToNextConnected(): void {
    this.clearHostTransferTimer();
    for (const p of this.participants.values()) {
      if (p.id !== this.hostId && p.sockets.size > 0) {
        this.hostId = p.id;
        this.emitNotice('info', `${p.nickname} став новим організатором турніру`);
        return;
      }
    }
  }

  public dispose(): void {
    this.clearHostTransferTimer();
  }

  private findByToken(token: string): TournamentParticipantRecord | undefined {
    for (const p of this.participants.values()) {
      if (p.sessionToken === token) return p;
    }
    return undefined;
  }

  private scheduleHostTransfer(): void {
    this.clearHostTransferTimer();
    this.hostTransferTimer = setTimeout(() => {
      this.hostTransferTimer = null;
      const host = this.participants.get(this.hostId);
      if (host && host.sockets.size > 0) return;
      this.transferHostToNextConnected();
      this.onHostAutoTransferred();
    }, this.hostTransferDelayMs);
  }

  private clearHostTransferTimer(): void {
    if (this.hostTransferTimer !== null) {
      clearTimeout(this.hostTransferTimer);
      this.hostTransferTimer = null;
    }
  }
}
