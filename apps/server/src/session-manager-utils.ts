import { randomInt } from 'node:crypto';
import type { AckError, GameId, NoticeSeverity } from '@boardgame/shared';
import {
  RoomDomainError,
  errorResult,
  okResult,
  type ParticipantSocket,
  type RoomActionResult,
} from './room-types';

const SESSION_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SESSION_CODE_LENGTH = 6;
const CODE_GENERATION_MAX_ATTEMPTS = 128;

export interface SocketSessionBinding {
  code: string;
  playerId: string;
}

export interface ManagedSession {
  readonly code: string;
  readonly gameId: GameId;
  getConnectedCount(): number;
  disconnectSocket(socketId: string): void;
  leaveParticipant(playerId: string): ParticipantSocket[];
  matchesParticipantToken(playerId: string, sessionToken?: string): boolean;
  emitAdminNotice(type: NoticeSeverity, messageUk: string): void;
  forceClose(reasonUk: string): ParticipantSocket[];
  dispose(): void;
}

export interface BoundLookupErrors {
  readonly notInSessionCode: string;
  readonly notInSessionUk: string;
  readonly notFoundCode: string;
  readonly notFoundUk: string;
}

export function generateUniqueSessionCode(
  existingCodes: { has(code: string): boolean },
  errorMessageUk: string,
): string {
  for (let attempt = 0; attempt < CODE_GENERATION_MAX_ATTEMPTS; attempt += 1) {
    let code = '';
    for (let i = 0; i < SESSION_CODE_LENGTH; i += 1) {
      code += SESSION_CODE_ALPHABET[randomInt(SESSION_CODE_ALPHABET.length)];
    }
    if (!existingCodes.has(code)) {
      return code;
    }
  }
  throw new RoomDomainError('CODE_GENERATION_FAILED', errorMessageUk);
}

export class SessionAvailabilityPolicy {
  private readonly disabledGames = new Set<GameId>();
  private maintenanceMode = false;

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

  public checkCreationAllowed(gameId: GameId, maintenanceErrorUk: string): AckError | null {
    if (this.maintenanceMode) {
      return errorResult('MAINTENANCE_MODE', maintenanceErrorUk);
    }
    if (this.disabledGames.has(gameId)) {
      return errorResult('GAME_DISABLED', 'Ця гра тимчасово на технічному обслуговуванні');
    }
    return null;
  }
}

export class EmptySessionTimers<
  TSession extends { code: string; getConnectedCount(): number; dispose(): void },
> {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();

  public constructor(
    private readonly ttlMs: number,
    private readonly sessions: Map<string, TSession>,
    private readonly onExpired?: (session: TSession) => void,
  ) {}

  public sync(session: TSession): void {
    if (session.getConnectedCount() > 0) {
      this.clear(session.code);
      return;
    }
    if (this.timers.has(session.code)) {
      return;
    }

    const handle = setTimeout(() => {
      this.timers.delete(session.code);
      const target = this.sessions.get(session.code);
      if (target && target.getConnectedCount() === 0) {
        target.dispose();
        this.sessions.delete(session.code);
        this.onExpired?.(target);
      }
    }, this.ttlMs);
    this.timers.set(session.code, handle);
  }

  public clear(code: string): void {
    const existing = this.timers.get(code);
    if (existing !== undefined) {
      clearTimeout(existing);
      this.timers.delete(code);
    }
  }

  public clearAll(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
  }
}

export class SocketSessionRegistry<TSession extends ManagedSession> {
  public readonly sessions = new Map<string, TSession>();
  public readonly socketBindings = new Map<string, SocketSessionBinding>();

  public constructor(private readonly errors: BoundLookupErrors) {}

  public bind(socketId: string, code: string, playerId: string): void {
    this.socketBindings.set(socketId, { code, playerId });
  }

  public unbindSockets(sockets: readonly ParticipantSocket[]): void {
    for (const sock of sockets) {
      this.socketBindings.delete(sock.id);
    }
  }

  public detachSocketIfBound(
    socketId: string,
    onAfterDetach: (session: TSession) => void,
  ): void {
    const prev = this.socketBindings.get(socketId);
    if (!prev) return;
    this.socketBindings.delete(socketId);
    const session = this.sessions.get(prev.code);
    if (session) {
      session.disconnectSocket(socketId);
      onAfterDetach(session);
    }
  }

  public detachIfDifferentParticipant(
    socketId: string,
    code: string,
    session: TSession,
    sessionToken: string | undefined,
    onAfterDetach: (detachedSession: TSession) => void,
  ): void {
    const existing = this.socketBindings.get(socketId);
    if (!existing) return;
    const sameParticipant =
      existing.code === code &&
      session.matchesParticipantToken(existing.playerId, sessionToken);
    if (!sameParticipant) {
      this.detachSocketIfBound(socketId, onAfterDetach);
    }
  }

  public leaveParticipant(
    socketId: string,
    onAfterLeave: (session: TSession) => void,
  ): RoomActionResult {
    const binding = this.socketBindings.get(socketId);
    if (!binding) {
      return okResult();
    }
    this.socketBindings.delete(socketId);
    const session = this.sessions.get(binding.code);
    if (!session) {
      return okResult();
    }
    const detached = session.leaveParticipant(binding.playerId);
    this.unbindSockets(detached);
    onAfterLeave(session);
    return okResult();
  }

  public handleDisconnect(
    socketId: string,
    onAfterDisconnect: (session: TSession) => void,
  ): void {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return;
    this.socketBindings.delete(socketId);
    const session = this.sessions.get(binding.code);
    if (!session) return;
    session.disconnectSocket(socketId);
    onAfterDisconnect(session);
  }

  public withBound(
    socketId: string,
    fn: (session: TSession, playerId: string) => RoomActionResult,
  ): RoomActionResult {
    const binding = this.socketBindings.get(socketId);
    if (!binding) {
      return errorResult(this.errors.notInSessionCode, this.errors.notInSessionUk);
    }
    const session = this.sessions.get(binding.code);
    if (!session) {
      this.socketBindings.delete(socketId);
      return errorResult(this.errors.notFoundCode, this.errors.notFoundUk);
    }
    return fn(session, binding.playerId);
  }

  public forceClose(
    rawCode: string,
    reasonUk: string,
    clearEmptyTimer: (code: string) => void,
  ): boolean {
    const code = rawCode.trim().toUpperCase();
    const session = this.sessions.get(code);
    if (!session) return false;
    clearEmptyTimer(code);
    const detachedSockets = session.forceClose(reasonUk);
    this.sessions.delete(code);
    this.unbindSockets(detachedSockets);
    return true;
  }

  public broadcastAdminNotice(messageUk: string, severity: NoticeSeverity): number {
    let notified = 0;
    for (const session of this.sessions.values()) {
      session.emitAdminNotice(severity, messageUk);
      notified += 1;
    }
    return notified;
  }

  public disposeAll(): void {
    for (const session of this.sessions.values()) {
      session.dispose();
    }
    this.sessions.clear();
    this.socketBindings.clear();
  }
}
