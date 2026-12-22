import { randomInt } from 'node:crypto';
import type {
  GameId,
  NoticeSeverity,
  RoomReactionPayload,
  TournamentCreateParsed,
  TournamentHostForfeitMatchPayload,
  TournamentJoinPayload,
  TournamentKickParticipantPayload,
  TournamentMovePayload,
  TournamentRespondDrawPayload,
  TournamentSetRolePayload,
  TournamentStatusSummary,
  TournamentUpdateNicknamePayload,
  TournamentUpdateSettingsPayload,
  TournamentWatchMatchPayload,
} from '@boardgame/shared';
import type { AdminActivityLog } from './admin-activity-log';
import type { AdminTournamentSummary } from './admin-types';
import type { SupabaseBackendService, VerifiedAuthUser } from './supabase-service';
import {
  DEFAULT_EMPTY_ROOM_TTL_MS,
  DEFAULT_HOST_TRANSFER_DELAY_MS,
  RoomDomainError,
  errorResult,
  okResult,
  type ParticipantSocket,
  type RoomActionResult,
} from './room-types';
import {
  TournamentSession,
  type TournamentJoinResult,
} from './tournament-session';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const DEFAULT_MAX_TOURNAMENTS = 200;

interface SocketTournamentBinding {
  code: string;
  playerId: string;
}

export interface TournamentManagerOptions {
  emptyTtlMs?: number;
  hostTransferDelayMs?: number;
  disconnectForfeitMs?: number;
  nextGameDelayMs?: number;
  seriesCompleteDelayMs?: number;
  maxTournaments?: number;
  supabaseService?: SupabaseBackendService;
  activityLog?: AdminActivityLog;
}

export class TournamentManager {
  private readonly tournaments = new Map<string, TournamentSession>();
  private readonly socketBindings = new Map<string, SocketTournamentBinding>();
  private readonly emptyTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly emptyTtlMs: number;
  private readonly hostTransferDelayMs: number;
  private readonly disconnectForfeitMs?: number;
  private readonly nextGameDelayMs?: number;
  private readonly seriesCompleteDelayMs?: number;
  private readonly maxTournaments: number;
  private readonly supabaseService?: SupabaseBackendService;
  private readonly activityLog?: AdminActivityLog;
  private readonly disabledGames = new Set<GameId>();
  private maintenanceMode = false;

  public constructor(options: TournamentManagerOptions = {}) {
    this.emptyTtlMs = options.emptyTtlMs ?? DEFAULT_EMPTY_ROOM_TTL_MS;
    this.hostTransferDelayMs = options.hostTransferDelayMs ?? DEFAULT_HOST_TRANSFER_DELAY_MS;
    this.disconnectForfeitMs = options.disconnectForfeitMs;
    this.nextGameDelayMs = options.nextGameDelayMs;
    this.seriesCompleteDelayMs = options.seriesCompleteDelayMs;
    this.maxTournaments = options.maxTournaments ?? DEFAULT_MAX_TOURNAMENTS;
    this.supabaseService = options.supabaseService;
    this.activityLog = options.activityLog;
  }

  public getActiveCount(): number {
    return this.tournaments.size;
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

  public listAdminTournaments(): AdminTournamentSummary[] {
    const result: AdminTournamentSummary[] = [];
    for (const session of this.tournaments.values()) {
      result.push(session.getAdminSummary());
    }
    return result.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public forceCloseTournament(
    rawCode: string,
    reasonUk = 'Турнір закрито адміністратором',
  ): boolean {
    const code = rawCode.trim().toUpperCase();
    const session = this.tournaments.get(code);
    if (!session) {
      return false;
    }
    const timer = this.emptyTimers.get(code);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.emptyTimers.delete(code);
    }
    session.forceClose(reasonUk);
    this.tournaments.delete(code);
    for (const [socketId, binding] of this.socketBindings.entries()) {
      if (binding.code === code) {
        this.socketBindings.delete(socketId);
      }
    }
    return true;
  }

  public broadcastAdminNotice(messageUk: string, severity: NoticeSeverity = 'warning'): number {
    let notified = 0;
    for (const session of this.tournaments.values()) {
      session.emitAdminNotice(severity, messageUk);
      notified += 1;
    }
    return notified;
  }

  public getTournament(code: string): TournamentSession | undefined {
    return this.tournaments.get(code.toUpperCase());
  }

  public getTournamentStatus(rawCode: string): TournamentStatusSummary {
    const code = rawCode.trim().toUpperCase();
    const session = this.tournaments.get(code);
    if (!session) {
      return { exists: false };
    }
    return {
      exists: true,
      code: session.code,
      gameId: session.gameId,
      status: session.getStatus(),
      participantCount: session.getConnectedCount(),
    };
  }

  public createTournament(
    socket: ParticipantSocket,
    payload: TournamentCreateParsed,
    authUser?: VerifiedAuthUser | null,
  ): TournamentJoinResult {
    this.detachSocketIfBound(socket.id);

    if (this.maintenanceMode) {
      return errorResult(
        'MAINTENANCE_MODE',
        'Сервер у режимі обслуговування. Створення нових турнірів тимчасово призупинено',
      );
    }

    if (this.disabledGames.has(payload.gameId)) {
      return errorResult(
        'GAME_DISABLED',
        'Ця гра тимчасово на технічному обслуговуванні',
      );
    }

    if (this.tournaments.size >= this.maxTournaments) {
      return errorResult(
        'MAX_TOURNAMENTS_REACHED',
        'Сервер перевантажений. Спробуйте створити турнір трохи пізніше',
      );
    }

    try {
      const code = this.generateUniqueCode();
      const session = new TournamentSession({
        code,
        gameId: payload.gameId,
        bestOf: payload.bestOf,
        turnTimerSec: payload.turnTimerSec,
        hostRole: payload.hostRole,
        hostNickname: payload.nickname,
        hostSocket: socket,
        hostSessionToken: payload.sessionToken,
        hostUserId: authUser?.userId ?? null,
        hostAvatarUrl: authUser?.avatarUrl ?? null,
        gameConfig: payload.gameConfig,
        hostTransferDelayMs: this.hostTransferDelayMs,
        disconnectForfeitMs: this.disconnectForfeitMs,
        nextGameDelayMs: this.nextGameDelayMs,
        seriesCompleteDelayMs: this.seriesCompleteDelayMs,
        onPersistMatchStats: this.supabaseService
          ? (entries) => {
              void this.supabaseService?.recordMatchStats(entries);
            }
          : undefined,
        onPersistTournamentTrophy: this.supabaseService?.recordTournamentTrophy
          ? (entry) => {
              void this.supabaseService?.recordTournamentTrophy?.(entry);
            }
          : undefined,
      });

      this.tournaments.set(code, session);
      const ackData = session.getHostSessionAck();
      this.socketBindings.set(socket.id, { code, playerId: ackData.playerId });
      this.syncEmptyTimer(session);
      session.broadcastState();
      return { ok: true, ...ackData };
    } catch (err: unknown) {
      if (err instanceof RoomDomainError) {
        return errorResult(err.code, err.errorUk);
      }
      return errorResult('TOURNAMENT_CREATE_FAILED', 'Не вдалося створити турнір');
    }
  }

  public joinTournament(
    socket: ParticipantSocket,
    payload: TournamentJoinPayload,
    authUser?: VerifiedAuthUser | null,
  ): TournamentJoinResult {
    const code = payload.code.toUpperCase();
    const session = this.tournaments.get(code);
    if (!session) {
      return errorResult('TOURNAMENT_NOT_FOUND', 'Турнір із таким кодом не знайдено');
    }

    const existingBinding = this.socketBindings.get(socket.id);
    if (existingBinding) {
      const same =
        existingBinding.code === code &&
        session.matchesParticipantToken(existingBinding.playerId, payload.sessionToken);
      if (!same) {
        this.detachSocketIfBound(socket.id);
      }
    }

    const res = session.join({
      socket,
      nickname: payload.nickname,
      sessionToken: payload.sessionToken,
      userId: authUser?.userId ?? null,
      avatarUrl: authUser?.avatarUrl ?? null,
      preferredRole: payload.preferredRole,
    });

    if (res.ok) {
      this.socketBindings.set(socket.id, { code, playerId: res.playerId });
      this.syncEmptyTimer(session);
    }
    return res;
  }

  public leaveTournament(socketId: string): RoomActionResult {
    const binding = this.socketBindings.get(socketId);
    if (!binding) {
      return okResult();
    }
    this.socketBindings.delete(socketId);
    const session = this.tournaments.get(binding.code);
    if (!session) {
      return okResult();
    }
    const detached = session.leaveParticipant(binding.playerId);
    for (const sock of detached) {
      this.socketBindings.delete(sock.id);
    }
    this.syncEmptyTimer(session);
    return okResult();
  }

  public handleDisconnect(socketId: string): void {
    const binding = this.socketBindings.get(socketId);
    if (!binding) {
      return;
    }
    this.socketBindings.delete(socketId);
    const session = this.tournaments.get(binding.code);
    if (!session) {
      return;
    }
    session.disconnectSocket(socketId);
    this.syncEmptyTimer(session);
  }

  public startTournament(socketId: string): RoomActionResult {
    return this.withBound(socketId, (s, id) => s.start(id));
  }

  public startNextStage(socketId: string): RoomActionResult {
    return this.withBound(socketId, (s, id) => s.startNextStage(id));
  }

  public restartTournament(socketId: string): RoomActionResult {
    return this.withBound(socketId, (s, id) => s.restart(id));
  }

  public updateSettings(
    socketId: string,
    payload: TournamentUpdateSettingsPayload,
  ): RoomActionResult {
    return this.withBound(socketId, (s, id) => s.updateSettings(id, payload));
  }

  public setRole(socketId: string, payload: TournamentSetRolePayload): RoomActionResult {
    return this.withBound(socketId, (s, id) =>
      s.setRole(id, payload.targetPlayerId, payload.role),
    );
  }

  public kickParticipant(
    socketId: string,
    payload: TournamentKickParticipantPayload,
  ): RoomActionResult {
    const binding = this.socketBindings.get(socketId);
    if (!binding) {
      return errorResult('NOT_IN_TOURNAMENT', 'Ви не перебуваєте в турнірі');
    }
    const session = this.tournaments.get(binding.code);
    if (!session) {
      this.socketBindings.delete(socketId);
      return errorResult('TOURNAMENT_NOT_FOUND', 'Турнір не знайдено');
    }
    const { result, detachedSockets } = session.kickParticipant(
      binding.playerId,
      payload.targetPlayerId,
    );
    if (result.ok) {
      for (const sock of detachedSockets) {
        this.socketBindings.delete(sock.id);
      }
      this.syncEmptyTimer(session);
    }
    return result;
  }

  public updateNickname(
    socketId: string,
    payload: TournamentUpdateNicknamePayload,
  ): RoomActionResult {
    return this.withBound(socketId, (s, id) => s.updateNickname(id, payload.nickname));
  }

  public watchMatch(
    socketId: string,
    payload: TournamentWatchMatchPayload,
  ): RoomActionResult {
    return this.withBound(socketId, (s, id) => s.watchMatch(id, payload.matchId));
  }

  public applyMove(socketId: string, payload: TournamentMovePayload): RoomActionResult {
    return this.withBound(socketId, (s, id) => s.applyMove(id, payload.move));
  }

  public resign(socketId: string): RoomActionResult {
    return this.withBound(socketId, (s, id) => s.resign(id));
  }

  public offerDraw(socketId: string): RoomActionResult {
    return this.withBound(socketId, (s, id) => s.offerDraw(id));
  }

  public respondDraw(
    socketId: string,
    payload: TournamentRespondDrawPayload,
  ): RoomActionResult {
    return this.withBound(socketId, (s, id) => s.respondDraw(id, payload.accept));
  }

  public hostForfeitMatch(
    socketId: string,
    payload: TournamentHostForfeitMatchPayload,
  ): RoomActionResult {
    return this.withBound(socketId, (s, id) =>
      s.hostForfeitMatch(id, payload.matchId, payload.winnerId),
    );
  }

  public sendReaction(
    socketId: string,
    payload: RoomReactionPayload,
  ): RoomActionResult {
    return this.withBound(socketId, (s, id) => s.sendReaction(id, payload.emoji));
  }

  public dispose(): void {
    for (const timer of this.emptyTimers.values()) {
      clearTimeout(timer);
    }
    this.emptyTimers.clear();
    for (const session of this.tournaments.values()) {
      session.dispose();
    }
    this.tournaments.clear();
    this.socketBindings.clear();
  }

  private detachSocketIfBound(socketId: string): void {
    const prev = this.socketBindings.get(socketId);
    if (!prev) return;
    this.socketBindings.delete(socketId);
    const session = this.tournaments.get(prev.code);
    if (session) {
      session.disconnectSocket(socketId);
      this.syncEmptyTimer(session);
    }
  }

  private withBound(
    socketId: string,
    fn: (session: TournamentSession, playerId: string) => RoomActionResult,
  ): RoomActionResult {
    const binding = this.socketBindings.get(socketId);
    if (!binding) {
      return errorResult('NOT_IN_TOURNAMENT', 'Ви не перебуваєте в турнірі');
    }
    const session = this.tournaments.get(binding.code);
    if (!session) {
      this.socketBindings.delete(socketId);
      return errorResult('TOURNAMENT_NOT_FOUND', 'Турнір не знайдено');
    }
    return fn(session, binding.playerId);
  }

  private syncEmptyTimer(session: TournamentSession): void {
    if (session.getConnectedCount() > 0) {
      const existing = this.emptyTimers.get(session.code);
      if (existing !== undefined) {
        clearTimeout(existing);
        this.emptyTimers.delete(session.code);
      }
      return;
    }
    if (this.emptyTimers.has(session.code)) {
      return;
    }
    const handle = setTimeout(() => {
      this.emptyTimers.delete(session.code);
      const target = this.tournaments.get(session.code);
      if (target && target.getConnectedCount() === 0) {
        target.dispose();
        this.tournaments.delete(session.code);
        this.activityLog?.record(
          'tournament',
          `Закрито порожній турнір ${session.code} (${target.gameId})`,
        );
      }
    }, this.emptyTtlMs);
    this.emptyTimers.set(session.code, handle);
  }

  private generateUniqueCode(): string {
    for (let attempt = 0; attempt < 128; attempt += 1) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i += 1) {
        code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
      }
      if (!this.tournaments.has(code)) {
        return code;
      }
    }
    throw new RoomDomainError('CODE_GENERATION_FAILED', 'Не вдалося згенерувати код турніру');
  }
}
