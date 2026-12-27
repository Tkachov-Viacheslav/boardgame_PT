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
import {
  DEFAULT_EMPTY_ROOM_TTL_MS,
  DEFAULT_HOST_TRANSFER_DELAY_MS,
  RoomDomainError,
  errorResult,
  type ParticipantSocket,
  type RoomActionResult,
} from './room-types';
import {
  EmptySessionTimers,
  SessionAvailabilityPolicy,
  SocketSessionRegistry,
  generateUniqueSessionCode,
} from './session-manager-utils';
import type { SupabaseBackendService, VerifiedAuthUser } from './supabase-service';
import {
  TournamentSession,
  type TournamentJoinResult,
} from './tournament-session';

const DEFAULT_MAX_TOURNAMENTS = 200;

export interface TournamentManagerOptions {
  emptyTtlMs?: number;
  hostTransferDelayMs?: number;
  disconnectForfeitMs?: number;
  nextGameDelayMs?: number;
  seriesCompleteDelayMs?: number;
  maxTournaments?: number;
  supabaseService?: SupabaseBackendService;
  activityLog?: AdminActivityLog;
  onTournamentCreated?: () => void;
}

export class TournamentManager {
  private readonly registry = new SocketSessionRegistry<TournamentSession>({
    notInSessionCode: 'NOT_IN_TOURNAMENT',
    notInSessionUk: 'Ви не перебуваєте в турнірі',
    notFoundCode: 'TOURNAMENT_NOT_FOUND',
    notFoundUk: 'Турнір не знайдено',
  });
  private readonly emptyTimers: EmptySessionTimers<TournamentSession>;
  private readonly availability = new SessionAvailabilityPolicy();
  private readonly hostTransferDelayMs: number;
  private readonly disconnectForfeitMs?: number;
  private readonly nextGameDelayMs?: number;
  private readonly seriesCompleteDelayMs?: number;
  private readonly maxTournaments: number;
  private readonly supabaseService?: SupabaseBackendService;
  private readonly activityLog?: AdminActivityLog;
  private readonly onTournamentCreated?: () => void;

  public constructor(options: TournamentManagerOptions = {}) {
    this.hostTransferDelayMs = options.hostTransferDelayMs ?? DEFAULT_HOST_TRANSFER_DELAY_MS;
    this.disconnectForfeitMs = options.disconnectForfeitMs;
    this.nextGameDelayMs = options.nextGameDelayMs;
    this.seriesCompleteDelayMs = options.seriesCompleteDelayMs;
    this.maxTournaments = options.maxTournaments ?? DEFAULT_MAX_TOURNAMENTS;
    this.supabaseService = options.supabaseService;
    this.activityLog = options.activityLog;
    this.onTournamentCreated = options.onTournamentCreated;
    this.emptyTimers = new EmptySessionTimers(
      options.emptyTtlMs ?? DEFAULT_EMPTY_ROOM_TTL_MS,
      this.registry.sessions,
      (session) => {
        this.activityLog?.record(
          'tournament',
          `Закрито порожній турнір ${session.code} (${session.gameId})`,
        );
      },
    );
  }

  public getActiveCount(): number {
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

  public listAdminTournaments(): AdminTournamentSummary[] {
    const result: AdminTournamentSummary[] = [];
    for (const session of this.registry.sessions.values()) {
      result.push(session.getAdminSummary());
    }
    return result.sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  public forceCloseTournament(
    rawCode: string,
    reasonUk = 'Турнір закрито адміністратором',
  ): boolean {
    return this.registry.forceClose(rawCode, reasonUk, (code) => this.emptyTimers.clear(code));
  }

  public broadcastAdminNotice(messageUk: string, severity: NoticeSeverity = 'warning'): number {
    return this.registry.broadcastAdminNotice(messageUk, severity);
  }

  public getTournament(code: string): TournamentSession | undefined {
    return this.registry.sessions.get(code.toUpperCase());
  }

  public getTournamentStatus(rawCode: string): TournamentStatusSummary {
    const session = this.registry.sessions.get(rawCode.trim().toUpperCase());
    if (!session) return { exists: false };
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
    this.registry.detachSocketIfBound(socket.id, (s) => this.emptyTimers.sync(s));

    const blocked = this.availability.checkCreationAllowed(
      payload.gameId,
      'Сервер у режимі обслуговування. Створення нових турнірів тимчасово призупинено',
    );
    if (blocked) return blocked;

    if (this.registry.sessions.size >= this.maxTournaments) {
      return errorResult(
        'MAX_TOURNAMENTS_REACHED',
        'Сервер перевантажений. Спробуйте створити турнір трохи пізніше',
      );
    }

    try {
      const code = generateUniqueSessionCode(
        this.registry.sessions,
        'Не вдалося згенерувати код турніру',
      );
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

      this.registry.sessions.set(code, session);
      this.onTournamentCreated?.();
      const ackData = session.getHostSessionAck();
      this.registry.bind(socket.id, code, ackData.playerId);
      this.emptyTimers.sync(session);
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
    const session = this.registry.sessions.get(code);
    if (!session) {
      return errorResult('TOURNAMENT_NOT_FOUND', 'Турнір із таким кодом не знайдено');
    }

    this.registry.detachIfDifferentParticipant(
      socket.id,
      code,
      session,
      payload.sessionToken,
      (detachedSession) => this.emptyTimers.sync(detachedSession),
    );

    const res = session.join({
      socket,
      nickname: payload.nickname,
      sessionToken: payload.sessionToken,
      userId: authUser?.userId ?? null,
      avatarUrl: authUser?.avatarUrl ?? null,
      preferredRole: payload.preferredRole,
    });

    if (res.ok) {
      this.registry.bind(socket.id, code, res.playerId);
      this.emptyTimers.sync(session);
    }
    return res;
  }

  public leaveTournament(socketId: string): RoomActionResult {
    return this.registry.leaveParticipant(socketId, (s) => this.emptyTimers.sync(s));
  }

  public handleDisconnect(socketId: string): void {
    this.registry.handleDisconnect(socketId, (s) => this.emptyTimers.sync(s));
  }

  public startTournament(socketId: string): RoomActionResult {
    return this.registry.withBound(socketId, (s, id) => s.start(id));
  }

  public startNextStage(socketId: string): RoomActionResult {
    return this.registry.withBound(socketId, (s, id) => s.startNextStage(id));
  }

  public restartTournament(socketId: string): RoomActionResult {
    return this.registry.withBound(socketId, (s, id) => s.restart(id));
  }

  public updateSettings(
    socketId: string,
    payload: TournamentUpdateSettingsPayload,
  ): RoomActionResult {
    return this.registry.withBound(socketId, (s, id) => s.updateSettings(id, payload));
  }

  public setRole(socketId: string, payload: TournamentSetRolePayload): RoomActionResult {
    return this.registry.withBound(socketId, (s, id) =>
      s.setRole(id, payload.targetPlayerId, payload.role),
    );
  }

  public kickParticipant(
    socketId: string,
    payload: TournamentKickParticipantPayload,
  ): RoomActionResult {
    return this.registry.withBound(socketId, (s, id) => {
      const { result, detachedSockets } = s.kickParticipant(id, payload.targetPlayerId);
      if (result.ok) {
        this.registry.unbindSockets(detachedSockets);
        this.emptyTimers.sync(s);
      }
      return result;
    });
  }

  public updateNickname(
    socketId: string,
    payload: TournamentUpdateNicknamePayload,
  ): RoomActionResult {
    return this.registry.withBound(socketId, (s, id) => s.updateNickname(id, payload.nickname));
  }

  public watchMatch(
    socketId: string,
    payload: TournamentWatchMatchPayload,
  ): RoomActionResult {
    return this.registry.withBound(socketId, (s, id) => s.watchMatch(id, payload.matchId));
  }

  public applyMove(socketId: string, payload: TournamentMovePayload): RoomActionResult {
    return this.registry.withBound(socketId, (s, id) => s.applyMove(id, payload.move));
  }

  public resign(socketId: string): RoomActionResult {
    return this.registry.withBound(socketId, (s, id) => s.resign(id));
  }

  public offerDraw(socketId: string): RoomActionResult {
    return this.registry.withBound(socketId, (s, id) => s.offerDraw(id));
  }

  public respondDraw(
    socketId: string,
    payload: TournamentRespondDrawPayload,
  ): RoomActionResult {
    return this.registry.withBound(socketId, (s, id) => s.respondDraw(id, payload.accept));
  }

  public hostForfeitMatch(
    socketId: string,
    payload: TournamentHostForfeitMatchPayload,
  ): RoomActionResult {
    return this.registry.withBound(socketId, (s, id) =>
      s.hostForfeitMatch(id, payload.matchId, payload.winnerId),
    );
  }

  public sendReaction(
    socketId: string,
    payload: RoomReactionPayload,
  ): RoomActionResult {
    return this.registry.withBound(socketId, (s, id) => s.sendReaction(id, payload.emoji));
  }

  public dispose(): void {
    this.emptyTimers.clearAll();
    this.registry.disposeAll();
  }
}
