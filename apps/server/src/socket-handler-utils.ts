import type {
  AckCallback,
  AckResponse,
  ClientToServerEvents,
  ServerToClientEvents,
  ValidationSchema,
} from '@boardgame/shared';
import type { Server as SocketIOServer, Socket } from 'socket.io';
import type { SupabaseBackendService, VerifiedAuthUser } from './supabase-service';

export type TypedServer = SocketIOServer<ClientToServerEvents, ServerToClientEvents>;
export type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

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

const socketRateLimiters = new WeakMap<TypedSocket, SocketRateLimiter>();

function getRateLimiter(socket: TypedSocket): SocketRateLimiter {
  let limiter = socketRateLimiters.get(socket);
  if (!limiter) {
    limiter = new SocketRateLimiter();
    socketRateLimiters.set(socket, limiter);
  }
  return limiter;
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

export function bindValidatedEvent<TInput, TResponse = Record<string, never>>(
  socket: TypedSocket,
  eventName: string,
  schema: ValidationSchema<TInput>,
  handler: (payload: TInput) => AckResponse<TResponse> | Promise<AckResponse<TResponse>>,
): (...args: unknown[]) => void {
  const rateLimiter = getRateLimiter(socket);
  const errorEvent = eventName.startsWith('tournament:') ? 'tournament:error' : 'room:error';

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
        socket.emit(errorEvent, { code: 'RATE_LIMITED', errorUk });
      }
      return;
    }

    const run = async (): Promise<void> => {
      try {
        const parsed = schema.safeParse(rawPayload);
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          const errorUk = issue?.message ?? 'Некоректні вхідні дані запиту';
          console.warn(
            JSON.stringify({
              severity: 'WARNING',
              message: 'Socket event payload rejected',
              event: eventName,
              reasonUk: errorUk,
              field: issue?.path.join('.'),
              submittedGameId: getSubmittedGameId(eventName, rawPayload),
            }),
          );
          const errRes: AckResponse<TResponse> = {
            ok: false,
            code: 'VALIDATION_ERROR',
            errorUk,
          };
          ack?.(errRes);
          socket.emit(errorEvent, { code: 'VALIDATION_ERROR', errorUk });
          return;
        }

        const result = await handler(parsed.data);
        ack?.(result);
        if (!result.ok && !ack) {
          socket.emit(errorEvent, { code: result.code, errorUk: result.errorUk });
        }
      } catch (err: unknown) {
        console.error(
          JSON.stringify({
            severity: 'ERROR',
            message: 'Socket event handler failed',
            event: eventName,
            errorName: err instanceof Error ? err.name : 'UnknownError',
            errorMessage: err instanceof Error ? err.message.slice(0, 400) : 'Unknown error',
          }),
        );
        const errorUk = 'Внутрішня помилка обробки події';
        const errRes: AckResponse<TResponse> = {
          ok: false,
          code: 'INTERNAL_ERROR',
          errorUk,
        };
        ack?.(errRes);
        socket.emit(errorEvent, { code: 'INTERNAL_ERROR', errorUk });
      }
    };

    void run();
  };
}

export async function withVerifiedAuthUser<TResponse>(
  socket: TypedSocket,
  authToken: string | undefined,
  supabaseService: SupabaseBackendService | undefined,
  handler: (
    authUser: VerifiedAuthUser | null,
  ) => AckResponse<TResponse> | Promise<AckResponse<TResponse>>,
): Promise<AckResponse<TResponse>> {
  const authUser =
    authToken && supabaseService
      ? await supabaseService.verifyAuthToken(authToken)
      : null;
  if (!socket.connected) {
    return { ok: false, code: 'SOCKET_DISCONNECTED', errorUk: 'Зʼєднання перервано' };
  }
  return handler(authUser);
}
