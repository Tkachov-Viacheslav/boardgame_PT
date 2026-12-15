import {
  CLIENT_EVENT_SCHEMAS,
  type AckCallback,
  type AckResponse,
  type ClientToServerEvents,
  type ServerToClientEvents,
  type ValidationSchema,
} from '@boardgame/shared';
import type { Server as SocketIOServer, Socket } from 'socket.io';
import type { RoomManager } from './room-manager';
import type { SupabaseBackendService } from './supabase-service';
import type { TournamentManager } from './tournament-manager';

type TypedServer = SocketIOServer<ClientToServerEvents, ServerToClientEvents>;
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

const SOCKET_RATE_LIMIT_MAX_EVENTS = 40;
const SOCKET_RATE_LIMIT_WINDOW_MS = 10_000;

class SocketRateLimiter {
  private readonly timestamps: number[] = [];

  public tryConsume(now = Date.now()): boolean {
    const cutoff = now - SOCKET_RATE_LIMIT_WINDOW_MS;
    while (this.timestamps.length > 0 && (this.timestamps[0] ?? 0) <= cutoff) {
      this.timestamps.shift();
    }
    if (this.timestamps.length >= SOCKET_RATE_LIMIT_MAX_EVENTS) {
      return false;
    }
    this.timestamps.push(now);
    return true;
  }
}

function isAckFunction<T>(value: unknown): value is AckCallback<T> {
  return typeof value === 'function';
}

function getSubmittedGameId(eventName: string, payload: unknown): string | undefined {
  if (
    (eventName !== 'room:create' && eventName !== 'host:updateSettings') ||
    payload === null ||
    typeof payload !== 'object'
  ) {
    return undefined;
  }
  const gameId = Reflect.get(payload, 'gameId');
  return typeof gameId === 'string' ? gameId.slice(0, 48) : undefined;
}

const socketRateLimiters = new WeakMap<TypedSocket, SocketRateLimiter>();

function getRateLimiter(socket: TypedSocket): SocketRateLimiter {
  let limiter = socketRateLimiters.get(socket);
  if (!limiter) {
    limiter = new SocketRateLimiter();
    socketRateLimiters.set(socket, limiter);
  }
  return limiter;
}

function bindValidatedEvent<TInput, TResponse = Record<string, never>>(
  socket: TypedSocket,
  eventName: string,
  schema: ValidationSchema<TInput>,
  handler: (payload: TInput) => AckResponse<TResponse> | Promise<AckResponse<TResponse>>,
): (...args: unknown[]) => void {
  const rateLimiter = getRateLimiter(socket);
  return (arg1?: unknown, arg2?: unknown): void => {
    const hasPayloadArg = !isAckFunction<TResponse>(arg1);
    const rawPayload = hasPayloadArg ? arg1 : undefined;
    const ack = isAckFunction<TResponse>(arg1)
      ? arg1
      : isAckFunction<TResponse>(arg2)
        ? arg2
        : undefined;

    if (!rateLimiter.tryConsume()) {
      const errorUk = 'Забагато дій підряд. Зачекайте секунду';
      const errRes: AckResponse<TResponse> = {
        ok: false,
        code: 'RATE_LIMITED',
        errorUk,
      };
      ack?.(errRes);
      if (!ack) {
        socket.emit('room:error', { code: 'RATE_LIMITED', errorUk });
      }
      return;
    }

    const run = async (): Promise<void> => {
      try {
        const parsed = schema.safeParse(rawPayload);
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          const errorUk = issue?.message ?? 'Некоректні вхідні дані запиту';
          console.warn(JSON.stringify({
            severity: 'WARNING',
            message: 'Socket event payload rejected',
            event: eventName,
            reasonUk: errorUk,
            field: issue?.path.join('.'),
            submittedGameId: getSubmittedGameId(eventName, rawPayload),
          }));
          const errRes: AckResponse<TResponse> = {
            ok: false,
            code: 'VALIDATION_ERROR',
            errorUk,
          };
          ack?.(errRes);
          socket.emit('room:error', { code: 'VALIDATION_ERROR', errorUk });
          return;
        }

        const result = await handler(parsed.data);
        ack?.(result);
        if (!result.ok && !ack) {
          socket.emit('room:error', { code: result.code, errorUk: result.errorUk });
        }
      } catch (err: unknown) {
        console.error(JSON.stringify({
          severity: 'ERROR',
          message: 'Socket event handler failed',
          event: eventName,
          errorName: err instanceof Error ? err.name : 'UnknownError',
          errorMessage: err instanceof Error ? err.message.slice(0, 400) : 'Unknown error',
        }));
        const errorUk = 'Внутрішня помилка обробки події';
        const errRes: AckResponse<TResponse> = {
          ok: false,
          code: 'INTERNAL_ERROR',
          errorUk,
        };
        ack?.(errRes);
        socket.emit('room:error', { code: 'INTERNAL_ERROR', errorUk });
      }
    };

    void run();
  };
}

function registerTournamentSocketEvents(
  socket: TypedSocket,
  tournamentManager: TournamentManager,
  supabaseService?: SupabaseBackendService,
): void {
  socket.on(
    'tournament:create',
    bindValidatedEvent(
      socket,
      'tournament:create',
      CLIENT_EVENT_SCHEMAS['tournament:create'],
      async (payload) => {
        const authUser = payload.authToken
          ? await supabaseService?.verifyAuthToken(payload.authToken)
          : null;
        if (!socket.connected) {
          return { ok: false, code: 'SOCKET_DISCONNECTED', errorUk: 'Зʼєднання перервано' };
        }
        return tournamentManager.createTournament(socket, payload, authUser);
      },
    ),
  );

  socket.on(
    'tournament:join',
    bindValidatedEvent(
      socket,
      'tournament:join',
      CLIENT_EVENT_SCHEMAS['tournament:join'],
      async (payload) => {
        const authUser = payload.authToken
          ? await supabaseService?.verifyAuthToken(payload.authToken)
          : null;
        if (!socket.connected) {
          return { ok: false, code: 'SOCKET_DISCONNECTED', errorUk: 'Зʼєднання перервано' };
        }
        return tournamentManager.joinTournament(socket, payload, authUser);
      },
    ),
  );

  socket.on(
    'tournament:leave',
    bindValidatedEvent(socket, 'tournament:leave', CLIENT_EVENT_SCHEMAS['tournament:leave'], () =>
      tournamentManager.leaveTournament(socket.id),
    ),
  );

  socket.on(
    'tournament:start',
    bindValidatedEvent(socket, 'tournament:start', CLIENT_EVENT_SCHEMAS['tournament:start'], () =>
      tournamentManager.startTournament(socket.id),
    ),
  );

  socket.on(
    'tournament:restart',
    bindValidatedEvent(
      socket,
      'tournament:restart',
      CLIENT_EVENT_SCHEMAS['tournament:restart'],
      () => tournamentManager.restartTournament(socket.id),
    ),
  );

  socket.on(
    'tournament:updateSettings',
    bindValidatedEvent(
      socket,
      'tournament:updateSettings',
      CLIENT_EVENT_SCHEMAS['tournament:updateSettings'],
      (payload) => tournamentManager.updateSettings(socket.id, payload),
    ),
  );

  socket.on(
    'tournament:setRole',
    bindValidatedEvent(
      socket,
      'tournament:setRole',
      CLIENT_EVENT_SCHEMAS['tournament:setRole'],
      (payload) => tournamentManager.setRole(socket.id, payload),
    ),
  );

  socket.on(
    'tournament:kickParticipant',
    bindValidatedEvent(
      socket,
      'tournament:kickParticipant',
      CLIENT_EVENT_SCHEMAS['tournament:kickParticipant'],
      (payload) => tournamentManager.kickParticipant(socket.id, payload),
    ),
  );

  socket.on(
    'tournament:updateNickname',
    bindValidatedEvent(
      socket,
      'tournament:updateNickname',
      CLIENT_EVENT_SCHEMAS['tournament:updateNickname'],
      (payload) => tournamentManager.updateNickname(socket.id, payload),
    ),
  );

  socket.on(
    'tournament:watchMatch',
    bindValidatedEvent(
      socket,
      'tournament:watchMatch',
      CLIENT_EVENT_SCHEMAS['tournament:watchMatch'],
      (payload) => tournamentManager.watchMatch(socket.id, payload),
    ),
  );

  socket.on(
    'tournament:move',
    bindValidatedEvent(
      socket,
      'tournament:move',
      CLIENT_EVENT_SCHEMAS['tournament:move'],
      (payload) => tournamentManager.applyMove(socket.id, payload),
    ),
  );

  socket.on(
    'tournament:resign',
    bindValidatedEvent(socket, 'tournament:resign', CLIENT_EVENT_SCHEMAS['tournament:resign'], () =>
      tournamentManager.resign(socket.id),
    ),
  );

  socket.on(
    'tournament:offerDraw',
    bindValidatedEvent(
      socket,
      'tournament:offerDraw',
      CLIENT_EVENT_SCHEMAS['tournament:offerDraw'],
      () => tournamentManager.offerDraw(socket.id),
    ),
  );

  socket.on(
    'tournament:respondDraw',
    bindValidatedEvent(
      socket,
      'tournament:respondDraw',
      CLIENT_EVENT_SCHEMAS['tournament:respondDraw'],
      (payload) => tournamentManager.respondDraw(socket.id, payload),
    ),
  );

  socket.on(
    'tournament:hostForfeitMatch',
    bindValidatedEvent(
      socket,
      'tournament:hostForfeitMatch',
      CLIENT_EVENT_SCHEMAS['tournament:hostForfeitMatch'],
      (payload) => tournamentManager.hostForfeitMatch(socket.id, payload),
    ),
  );
}

export function registerSocketHandlers(
  io: TypedServer,
  roomManager: RoomManager,
  supabaseService?: SupabaseBackendService,
  tournamentManager?: TournamentManager,
): void {
  io.on('connection', (socket: TypedSocket) => {
    socket.on(
      'room:create',
      bindValidatedEvent(
        socket,
        'room:create',
        CLIENT_EVENT_SCHEMAS['room:create'],
        async (payload) => {
          const authUser = payload.authToken
            ? await supabaseService?.verifyAuthToken(payload.authToken)
            : null;
          if (!socket.connected) {
            return { ok: false, code: 'SOCKET_DISCONNECTED', errorUk: 'Зʼєднання перервано' };
          }
          return roomManager.createRoom(socket, payload, authUser);
        },
      ),
    );

    socket.on(
      'room:join',
      bindValidatedEvent(
        socket,
        'room:join',
        CLIENT_EVENT_SCHEMAS['room:join'],
        async (payload) => {
          const authUser = payload.authToken
            ? await supabaseService?.verifyAuthToken(payload.authToken)
            : null;
          if (!socket.connected) {
            return { ok: false, code: 'SOCKET_DISCONNECTED', errorUk: 'Зʼєднання перервано' };
          }
          return roomManager.joinRoom(socket, payload, authUser);
        },
      ),
    );

    socket.on(
      'room:leave',
      bindValidatedEvent(socket, 'room:leave', CLIENT_EVENT_SCHEMAS['room:leave'], () =>
        roomManager.leaveRoom(socket.id),
      ),
    );

    socket.on(
      'game:start',
      bindValidatedEvent(socket, 'game:start', CLIENT_EVENT_SCHEMAS['game:start'], () =>
        roomManager.startGame(socket.id),
      ),
    );

    socket.on(
      'game:restart',
      bindValidatedEvent(socket, 'game:restart', CLIENT_EVENT_SCHEMAS['game:restart'], () =>
        roomManager.restartGame(socket.id),
      ),
    );

    socket.on(
      'game:rematch',
      bindValidatedEvent(socket, 'game:rematch', CLIENT_EVENT_SCHEMAS['game:rematch'], () =>
        roomManager.rematchGame(socket.id),
      ),
    );

    socket.on(
      'game:respondRematch',
      bindValidatedEvent(
        socket,
        'game:respondRematch',
        CLIENT_EVENT_SCHEMAS['game:respondRematch'],
        (payload) => roomManager.respondRematch(socket.id, payload),
      ),
    );

    socket.on(
      'game:move',
      bindValidatedEvent(socket, 'game:move', CLIENT_EVENT_SCHEMAS['game:move'], (payload) =>
        roomManager.applyMove(socket.id, payload),
      ),
    );

    socket.on(
      'host:togglePause',
      bindValidatedEvent(socket, 'host:togglePause', CLIENT_EVENT_SCHEMAS['host:togglePause'], () =>
        roomManager.togglePause(socket.id),
      ),
    );

    socket.on(
      'host:forceSkip',
      bindValidatedEvent(socket, 'host:forceSkip', CLIENT_EVENT_SCHEMAS['host:forceSkip'], () =>
        roomManager.forceSkip(socket.id),
      ),
    );

    socket.on(
      'host:setRole',
      bindValidatedEvent(socket, 'host:setRole', CLIENT_EVENT_SCHEMAS['host:setRole'], (payload) =>
        roomManager.setRole(socket.id, payload),
      ),
    );

    socket.on(
      'host:transferHost',
      bindValidatedEvent(socket, 'host:transferHost', CLIENT_EVENT_SCHEMAS['host:transferHost'], (payload) =>
        roomManager.transferHost(socket.id, payload),
      ),
    );

    socket.on(
      'host:kickParticipant',
      bindValidatedEvent(
        socket,
        'host:kickParticipant',
        CLIENT_EVENT_SCHEMAS['host:kickParticipant'],
        (payload) => roomManager.kickParticipant(socket.id, payload),
      ),
    );

    socket.on(
      'host:updateSettings',
      bindValidatedEvent(socket, 'host:updateSettings', CLIENT_EVENT_SCHEMAS['host:updateSettings'], (payload) =>
        roomManager.updateSettings(socket.id, payload),
      ),
    );

    socket.on(
      'game:resign',
      bindValidatedEvent(socket, 'game:resign', CLIENT_EVENT_SCHEMAS['game:resign'], () =>
        roomManager.resignGame(socket.id),
      ),
    );

    socket.on(
      'game:offerDraw',
      bindValidatedEvent(socket, 'game:offerDraw', CLIENT_EVENT_SCHEMAS['game:offerDraw'], () =>
        roomManager.offerDraw(socket.id),
      ),
    );

    socket.on(
      'game:respondDraw',
      bindValidatedEvent(socket, 'game:respondDraw', CLIENT_EVENT_SCHEMAS['game:respondDraw'], (payload) =>
        roomManager.respondDraw(socket.id, payload),
      ),
    );

    socket.on(
      'room:reaction',
      bindValidatedEvent(socket, 'room:reaction', CLIENT_EVENT_SCHEMAS['room:reaction'], (payload) =>
        roomManager.sendReaction(socket.id, payload),
      ),
    );

    socket.on(
      'room:updateNickname',
      bindValidatedEvent(
        socket,
        'room:updateNickname',
        CLIENT_EVENT_SCHEMAS['room:updateNickname'],
        (payload) => roomManager.updateNickname(socket.id, payload),
      ),
    );

    socket.on(
      'room:selectTeam',
      bindValidatedEvent(
        socket,
        'room:selectTeam',
        CLIENT_EVENT_SCHEMAS['room:selectTeam'],
        (payload) => roomManager.selectTeam(socket.id, payload),
      ),
    );

    socket.on(
      'room:toggleNextGameQueue',
      bindValidatedEvent(
        socket,
        'room:toggleNextGameQueue',
        CLIENT_EVENT_SCHEMAS['room:toggleNextGameQueue'],
        () => roomManager.toggleNextGameQueue(socket.id),
      ),
    );

    socket.on(
      'host:draftNextPlayers',
      bindValidatedEvent(
        socket,
        'host:draftNextPlayers',
        CLIENT_EVENT_SCHEMAS['host:draftNextPlayers'],
        () => roomManager.draftNextPlayers(socket.id),
      ),
    );

    if (tournamentManager) {
      registerTournamentSocketEvents(socket, tournamentManager, supabaseService);
    }

    socket.on('disconnect', () => {
      roomManager.handleDisconnect(socket.id);
      tournamentManager?.handleDisconnect(socket.id);
    });
  });
}
