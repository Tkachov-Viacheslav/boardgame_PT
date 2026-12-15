import { randomUUID } from 'node:crypto';
import type {
  NoticeSeverity,
  ParticipantRole,
  ParticipantView,
  PlayerInfo,
  ReactionEmoji,
  RoomReactionEvent,
} from '@boardgame/shared';
import {
  errorResult,
  okResult,
  type ParticipantRecord,
  type ParticipantSocket,
  type RoomActionResult,
} from './room-types';

export interface ParticipantRosterOptions {
  hostNickname: string;
  hostSocket: ParticipantSocket;
  hostSessionToken?: string;
  hostUserId?: string | null;
  hostAvatarUrl?: string | null;
  hostTransferDelayMs: number;
  reactionCooldownMs: number;
  onAutoHostTransferred: () => void;
}

export function normalizeSessionToken(rawToken?: string): string | null {
  if (typeof rawToken !== 'string') {
    return null;
  }
  const trimmed = rawToken.trim();
  return trimmed.length > 0 && trimmed.length <= 128 ? trimmed : null;
}

export class ParticipantRoster {
  private readonly participants = new Map<string, ParticipantRecord>();
  private readonly hostTransferDelayMs: number;
  private readonly reactionCooldownMs: number;
  private readonly onAutoHostTransferred: () => void;
  private hostId: string;
  private hostTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingHostTransfer = false;

  public constructor(options: ParticipantRosterOptions) {
    this.hostTransferDelayMs = options.hostTransferDelayMs;
    this.reactionCooldownMs = options.reactionCooldownMs;
    this.onAutoHostTransferred = options.onAutoHostTransferred;
    const host = this.buildRecord({
      nickname: options.hostNickname,
      role: 'player',
      seatIndex: 0,
      socket: options.hostSocket,
      sessionToken: options.hostSessionToken,
      userId: options.hostUserId,
      avatarUrl: options.hostAvatarUrl,
    });
    this.participants.set(host.id, host);
    this.hostId = host.id;
  }

  public getHostId(): string {
    return this.hostId;
  }

  public get(id: string): ParticipantRecord | undefined {
    return this.participants.get(id);
  }

  public values(): IterableIterator<ParticipantRecord> {
    return this.participants.values();
  }

  public getTotalCount(): number {
    return this.participants.size;
  }

  public getConnectedCount(): number {
    let count = 0;
    for (const item of this.participants.values()) {
      if (item.sockets.size > 0) count += 1;
    }
    return count;
  }

  public findByToken(rawToken?: string): ParticipantRecord | null {
    const token = normalizeSessionToken(rawToken);
    if (!token) return null;
    for (const item of this.participants.values()) {
      if (item.sessionToken === token) return item;
    }
    return null;
  }

  public attachExisting(
    record: ParticipantRecord,
    socket: ParticipantSocket,
    auth?: { userId?: string | null; avatarUrl?: string | null },
  ): void {
    if (auth?.userId) {
      record.userId = auth.userId;
    }
    if (auth?.avatarUrl !== undefined && auth.avatarUrl !== null) {
      record.avatarUrl = auth.avatarUrl;
    }
    record.sockets.add(socket);
    this.onConnected(record);
  }

  public addNew(params: {
    nickname: string;
    role: ParticipantRole;
    seatIndex: number | null;
    teamIndex?: 0 | 1 | null;
    socket: ParticipantSocket;
    sessionToken?: string;
    userId?: string | null;
    avatarUrl?: string | null;
  }): ParticipantRecord {
    const record = this.buildRecord(params);
    this.participants.set(record.id, record);
    if (!this.participants.has(this.hostId)) {
      this.hostId = record.id;
    }
    this.onConnected(record);
    return record;
  }

  public disconnectSocket(socketId: string): string | null {
    for (const item of this.participants.values()) {
      for (const socket of item.sockets) {
        if (socket.id !== socketId) continue;
        item.sockets.delete(socket);
        if (item.id === this.hostId && item.sockets.size === 0) {
          this.scheduleHostAutoTransfer();
        }
        return item.id;
      }
    }
    return null;
  }

  public remove(playerId: string): {
    record: ParticipantRecord | null;
    detachedSockets: ParticipantSocket[];
  } {
    const record = this.participants.get(playerId) ?? null;
    if (!record) return { record: null, detachedSockets: [] };

    const detachedSockets = Array.from(record.sockets);
    record.sockets.clear();
    const wasHost = record.id === this.hostId;
    this.participants.delete(playerId);

    if (wasHost) {
      this.clearHostTimer();
      const next = this.pickNextConnectedHost() ?? this.participants.values().next().value;
      if (next) {
        this.hostId = next.id;
        this.emitNotice('info', `Права хоста автоматично передано учаснику ${next.nickname}`);
      }
    }
    return { record, detachedSockets };
  }

  public transferHost(targetPlayerId: string): RoomActionResult {
    const target = this.participants.get(targetPlayerId);
    if (!target) return errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено');
    if (target.sockets.size === 0) {
      return errorResult('TARGET_OFFLINE', 'Не можна передати права хоста відключеному учаснику');
    }
    if (target.id !== this.hostId) {
      this.clearHostTimer();
      this.hostId = target.id;
      this.emitNotice('info', `Права хоста передано учаснику ${target.nickname}`);
    }
    return okResult();
  }

  public updateNickname(
    playerId: string,
    rawNickname: string,
  ): { result: RoomActionResult; changed: boolean } {
    const participant = this.participants.get(playerId);
    if (!participant) {
      return {
        result: errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено'),
        changed: false,
      };
    }

    const trimmed = rawNickname.trim();
    if (trimmed.length === 0) {
      return {
        result: errorResult('INVALID_NICKNAME', 'Введіть нікнейм'),
        changed: false,
      };
    }
    if (trimmed.length > 24) {
      return {
        result: errorResult('INVALID_NICKNAME', 'Нікнейм може містити щонайбільше 24 символи'),
        changed: false,
      };
    }
    if (trimmed === participant.nickname) {
      return { result: okResult(), changed: false };
    }

    participant.nickname = trimmed;
    return { result: okResult(), changed: true };
  }

  public toggleNextGameQueue(playerId: string): {
    result: RoomActionResult;
    wantsNextGame?: boolean;
  } {
    const participant = this.participants.get(playerId);
    if (!participant) {
      return { result: errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено') };
    }
    if (participant.role !== 'spectator') {
      return {
        result: errorResult(
          'NOT_A_SPECTATOR',
          'Лише глядачі можуть записатися в чергу на наступну партію',
        ),
      };
    }
    participant.wantsNextGame = !participant.wantsNextGame;
    return { result: okResult(), wantsNextGame: participant.wantsNextGame };
  }

  public getQueuedConnectedSpectators(): ParticipantRecord[] {
    return Array.from(this.participants.values()).filter(
      (p) => p.role === 'spectator' && p.wantsNextGame && p.sockets.size > 0,
    );
  }

  public sendReaction(playerId: string, emoji: ReactionEmoji): RoomActionResult {
    const sender = this.participants.get(playerId);
    if (!sender) return errorResult('PARTICIPANT_NOT_FOUND', 'Учасника не знайдено');

    const nowMs = Date.now();
    if (
      sender.lastReactionAtMs !== null &&
      nowMs - sender.lastReactionAtMs < this.reactionCooldownMs
    ) {
      return errorResult('RATE_LIMITED', 'Зачекайте 2 секунди перед наступною реакцією');
    }

    sender.lastReactionAtMs = nowMs;
    const event: RoomReactionEvent = {
      id: randomUUID(),
      playerId: sender.id,
      nickname: sender.nickname,
      emoji,
      timestampMs: nowMs,
    };
    for (const item of this.participants.values()) {
      for (const socket of item.sockets) socket.emit('room:reaction', event);
    }
    return okResult();
  }

  public emitNotice(type: NoticeSeverity, messageUk: string): void {
    const event = { type, messageUk, timestampMs: Date.now() };
    for (const item of this.participants.values()) {
      for (const socket of item.sockets) socket.emit('room:notice', event);
    }
  }

  public getSeatedPlayers(): ParticipantRecord[] {
    const players = Array.from(this.participants.values()).filter((p) => p.role === 'player');
    players.sort(
      (a, b) =>
        (a.seatIndex ?? Number.MAX_SAFE_INTEGER) - (b.seatIndex ?? Number.MAX_SAFE_INTEGER),
    );
    return players;
  }

  public getPlayerInfos(): PlayerInfo[] {
    return this.getSeatedPlayers().map((p) => ({
      id: p.id,
      nickname: p.nickname,
      avatarSeed: p.avatarSeed,
    }));
  }

  public compactSeats(): void {
    this.getSeatedPlayers().forEach((player, idx) => {
      player.seatIndex = idx;
    });
    for (const item of this.participants.values()) {
      if (item.role === 'spectator') item.seatIndex = null;
    }
  }

  public rotateSeats(): void {
    const seated = this.getSeatedPlayers();
    if (seated.length <= 1) {
      return;
    }
    seated.forEach((player, idx) => {
      player.seatIndex = (idx + 1) % seated.length;
    });
  }

  public incrementWins(playerId: string): void {
    const record = this.participants.get(playerId);
    if (record) {
      record.wins += 1;
    }
  }

  public resetWins(): void {
    for (const item of this.participants.values()) {
      item.wins = 0;
    }
  }

  public getTeamCounts(): { team0: number; team1: number } {
    let team0 = 0;
    let team1 = 0;
    for (const player of this.getSeatedPlayers()) {
      if (player.teamIndex === 0) team0 += 1;
      else if (player.teamIndex === 1) team1 += 1;
    }
    return { team0, team1 };
  }

  public pickSmallerTeam(): 0 | 1 {
    const { team0, team1 } = this.getTeamCounts();
    return team0 <= team1 ? 0 : 1;
  }

  public syncTeamSeats(): void {
    const team0: ParticipantRecord[] = [];
    const team1: ParticipantRecord[] = [];
    const unassigned: ParticipantRecord[] = [];

    for (const player of this.getSeatedPlayers()) {
      if (player.teamIndex === 0 && team0.length < 2) team0.push(player);
      else if (player.teamIndex === 1 && team1.length < 2) team1.push(player);
      else unassigned.push(player);
    }

    for (const player of unassigned) {
      if (team0.length <= team1.length && team0.length < 2) {
        player.teamIndex = 0;
        team0.push(player);
      } else if (team1.length < 2) {
        player.teamIndex = 1;
        team1.push(player);
      }
    }

    const ordered: ParticipantRecord[] = [];
    for (let i = 0; i < 2; i += 1) {
      if (team0[i]) ordered.push(team0[i]!);
      if (team1[i]) ordered.push(team1[i]!);
    }
    ordered.forEach((player, idx) => {
      player.seatIndex = idx;
    });
    for (const item of this.participants.values()) {
      if (item.role === 'spectator') {
        item.seatIndex = null;
        item.teamIndex = null;
      }
    }
  }

  public assignInitialTeams(): void {
    this.getSeatedPlayers().forEach((player, idx) => {
      player.teamIndex = (idx % 2) as 0 | 1;
    });
    this.syncTeamSeats();
  }

  public clearTeams(): void {
    for (const item of this.participants.values()) {
      item.teamIndex = null;
    }
    this.compactSeats();
  }

  public buildViews(): ParticipantView[] {
    const players = this.getSeatedPlayers();
    const spectators = Array.from(this.participants.values()).filter((p) => p.role === 'spectator');
    return [...players, ...spectators].map((p) => ({
      id: p.id,
      nickname: p.nickname,
      avatarSeed: p.avatarSeed,
      avatarUrl: p.avatarUrl,
      role: p.role,
      isHost: p.id === this.hostId,
      isConnected: p.sockets.size > 0,
      seatIndex: p.role === 'player' ? p.seatIndex : null,
      teamIndex: p.role === 'player' ? p.teamIndex : null,
      wantsNextGame: p.role === 'spectator' && p.wantsNextGame,
      wins: p.wins,
    }));
  }

  public dispose(): void {
    this.clearHostTimer();
    for (const item of this.participants.values()) item.sockets.clear();
  }

  private buildRecord(params: {
    nickname: string;
    role: ParticipantRole;
    seatIndex: number | null;
    teamIndex?: 0 | 1 | null;
    socket: ParticipantSocket;
    sessionToken?: string;
    userId?: string | null;
    avatarUrl?: string | null;
  }): ParticipantRecord {
    const candidate = normalizeSessionToken(params.sessionToken);
    const sessionToken =
      candidate !== null && this.findByToken(candidate) === null ? candidate : randomUUID();
    return {
      id: randomUUID(),
      sessionToken,
      userId: params.userId ?? null,
      nickname: params.nickname.trim(),
      avatarSeed: randomUUID().slice(0, 8),
      avatarUrl: params.avatarUrl ?? null,
      role: params.role,
      seatIndex: params.seatIndex,
      teamIndex: params.role === 'player' ? (params.teamIndex ?? null) : null,
      wantsNextGame: false,
      wins: 0,
      sockets: new Set<ParticipantSocket>([params.socket]),
      lastReactionAtMs: null,
    };
  }

  private onConnected(participant: ParticipantRecord): void {
    if (participant.id === this.hostId) {
      this.clearHostTimer();
    } else if (this.pendingHostTransfer) {
      this.clearHostTimer();
      this.hostId = participant.id;
      this.emitNotice('info', `Права хоста автоматично передано учаснику ${participant.nickname}`);
    }
  }

  private scheduleHostAutoTransfer(): void {
    this.clearHostTimer();
    this.hostTimer = setTimeout(() => {
      this.hostTimer = null;
      if ((this.participants.get(this.hostId)?.sockets.size ?? 0) > 0) return;
      const nextHost = this.pickNextConnectedHost(this.hostId);
      if (!nextHost) {
        this.pendingHostTransfer = true;
        return;
      }
      this.pendingHostTransfer = false;
      this.hostId = nextHost.id;
      this.emitNotice('info', `Права хоста автоматично передано учаснику ${nextHost.nickname}`);
      this.onAutoHostTransferred();
    }, this.hostTransferDelayMs);
  }

  private pickNextConnectedHost(excludeId?: string): ParticipantRecord | null {
    const player = this.getSeatedPlayers().find((p) => p.id !== excludeId && p.sockets.size > 0);
    if (player) return player;
    for (const item of this.participants.values()) {
      if (item.role === 'spectator' && item.id !== excludeId && item.sockets.size > 0) return item;
    }
    return null;
  }

  private clearHostTimer(): void {
    if (this.hostTimer !== null) {
      clearTimeout(this.hostTimer);
      this.hostTimer = null;
    }
    this.pendingHostTransfer = false;
  }
}
