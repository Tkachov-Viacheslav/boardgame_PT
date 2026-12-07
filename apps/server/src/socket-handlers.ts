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

type TypedServer = SocketIOServer<ClientToServerEvents, ServerToClientEvents>;
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

function isAckFunction<T>(value: unknown): value is AckCallback<T> {
  return typeof value === 'function';
}

function bindValidatedEvent<TInput, TResponse = Record<string, never>>(
  socket: TypedSocket,
  schema: ValidationSchema<TInput>,
  handler: (payload: TInput) => AckResponse<TResponse>,
): (...args: unknown[]) => void {
  return (arg1?: unknown, arg2?: unknown): void => {
    const hasPayloadArg = !isAckFunction<TResponse>(arg1);
    const rawPayload = hasPayloadArg ? arg1 : undefined;
    const ack = isAckFunction<TResponse>(arg1)
      ? arg1
      : isAckFunction<TResponse>(arg2)
        ? arg2
        : undefined;

    try {
      const parsed = schema.safeParse(rawPayload);
      if (!parsed.success) {
        const errorUk = parsed.error.issues[0]?.message ?? 'Некоректні вхідні дані запиту';
        const errRes: AckResponse<TResponse> = {
          ok: false,
          code: 'VALIDATION_ERROR',
          errorUk,
        };
        ack?.(errRes);
        socket.emit('room:error', { code: 'VALIDATION_ERROR', errorUk });
        return;
      }

      const result = handler(parsed.data);
      ack?.(result);
      if (!result.ok && !ack) {
        socket.emit('room:error', { code: result.code, errorUk: result.errorUk });
      }
    } catch {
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
}

export function registerSocketHandlers(io: TypedServer, roomManager: RoomManager): void {
  io.on('connection', (socket: TypedSocket) => {
    socket.on(
      'room:create',
      bindValidatedEvent(socket, CLIENT_EVENT_SCHEMAS['room:create'], (payload) =>
        roomManager.createRoom(socket, payload),
      ),
    );

    socket.on(
      'room:join',
      bindValidatedEvent(socket, CLIENT_EVENT_SCHEMAS['room:join'], (payload) =>
        roomManager.joinRoom(socket, payload),
      ),
    );

    socket.on(
      'room:leave',
      bindValidatedEvent(socket, CLIENT_EVENT_SCHEMAS['room:leave'], () =>
        roomManager.leaveRoom(socket.id),
      ),
    );

    socket.on(
      'game:start',
      bindValidatedEvent(socket, CLIENT_EVENT_SCHEMAS['game:start'], () =>
        roomManager.startGame(socket.id),
      ),
    );

    socket.on(
      'game:restart',
      bindValidatedEvent(socket, CLIENT_EVENT_SCHEMAS['game:restart'], () =>
        roomManager.restartGame(socket.id),
      ),
    );

    socket.on(
      'game:move',
      bindValidatedEvent(socket, CLIENT_EVENT_SCHEMAS['game:move'], (payload) =>
        roomManager.applyMove(socket.id, payload),
      ),
    );

    socket.on(
      'host:togglePause',
      bindValidatedEvent(socket, CLIENT_EVENT_SCHEMAS['host:togglePause'], () =>
        roomManager.togglePause(socket.id),
      ),
    );

    socket.on(
      'host:forceSkip',
      bindValidatedEvent(socket, CLIENT_EVENT_SCHEMAS['host:forceSkip'], () =>
        roomManager.forceSkip(socket.id),
      ),
    );

    socket.on(
      'host:setRole',
      bindValidatedEvent(socket, CLIENT_EVENT_SCHEMAS['host:setRole'], (payload) =>
        roomManager.setRole(socket.id, payload),
      ),
    );

    socket.on(
      'host:transferHost',
      bindValidatedEvent(socket, CLIENT_EVENT_SCHEMAS['host:transferHost'], (payload) =>
        roomManager.transferHost(socket.id, payload),
      ),
    );

    socket.on(
      'host:updateSettings',
      bindValidatedEvent(socket, CLIENT_EVENT_SCHEMAS['host:updateSettings'], (payload) =>
        roomManager.updateSettings(socket.id, payload),
      ),
    );

    socket.on(
      'game:resign',
      bindValidatedEvent(socket, CLIENT_EVENT_SCHEMAS['game:resign'], () =>
        roomManager.resignGame(socket.id),
      ),
    );

    socket.on(
      'game:offerDraw',
      bindValidatedEvent(socket, CLIENT_EVENT_SCHEMAS['game:offerDraw'], () =>
        roomManager.offerDraw(socket.id),
      ),
    );

    socket.on(
      'game:respondDraw',
      bindValidatedEvent(socket, CLIENT_EVENT_SCHEMAS['game:respondDraw'], (payload) =>
        roomManager.respondDraw(socket.id, payload),
      ),
    );

    socket.on(
      'room:reaction',
      bindValidatedEvent(socket, CLIENT_EVENT_SCHEMAS['room:reaction'], (payload) =>
        roomManager.sendReaction(socket.id, payload),
      ),
    );

    socket.on('disconnect', () => {
      roomManager.handleDisconnect(socket.id);
    });
  });
}
