import { pathToFileURL } from 'node:url';
import { GAME_IDS, listGameMetas } from '@boardgame/shared';
import { startKeepAliveFromEnv, type KeepAlivePinger } from './keep-alive';
import { createServer, type ServerBundle } from './server';

export {
  DEFAULT_KEEP_ALIVE_INTERVAL_MS,
  DEFAULT_KEEP_ALIVE_TIMEOUT_MS,
  KeepAlivePinger,
  MIN_KEEP_ALIVE_INTERVAL_MS,
  parseKeepAliveIntervalMs,
  resolveKeepAliveUrl,
  startKeepAliveFromEnv,
  type KeepAliveOptions,
} from './keep-alive';

export { TurnTimer, type TurnTimerOptions } from './turn-timer';
export { RoomSession } from './room-session';
export { RoomManager, type RoomManagerOptions, type SocketRoomBinding } from './room-manager';
export { registerSocketHandlers } from './socket-handlers';
export {
  createServer,
  parseCorsOrigin,
  type ServerBundle,
  type ServerOptions,
} from './server';
export {
  DEFAULT_EMPTY_ROOM_TTL_MS,
  DEFAULT_HOST_TRANSFER_DELAY_MS,
  DEFAULT_REACTION_COOLDOWN_MS,
  RoomDomainError,
  type ParticipantSocket,
  type RoomActionResult,
  type RoomJoinParams,
  type RoomJoinResult,
  type RoomSessionOptions,
} from './room-types';

const SHUTDOWN_FORCE_EXIT_MS = 10_000;

function attachGracefulShutdown(bundle: ServerBundle): void {
  let isShuttingDown = false;

  const shutdown = async (signal: string): Promise<void> => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    process.stdout.write(`Отримано ${signal}. Завершення роботи сервера...\n`);

    const forceTimer = setTimeout(() => {
      process.stderr.write('Примусове завершення роботи сервера через таймаут зупинки.\n');
      process.exit(1);
    }, SHUTDOWN_FORCE_EXIT_MS);
    forceTimer.unref?.();

    try {
      await bundle.fastify.close();
      clearTimeout(forceTimer);
      process.exit(0);
    } catch (err: unknown) {
      clearTimeout(forceTimer);
      const msg = err instanceof Error ? err.message : 'Невідома помилка зупинки';
      process.stderr.write(`Помилка під час зупинки сервера: ${msg}\n`);
      process.exit(1);
    }
  };

  process.once('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
  process.once('SIGINT', () => {
    void shutdown('SIGINT');
  });
}

async function startFromCli(): Promise<void> {
  try {
    process.loadEnvFile?.();
  } catch {
    // Локальний .env опціональний
  }
  const port = Number(process.env.PORT ?? 8080);
  const host = process.env.HOST ?? '0.0.0.0';
  const bundle = await createServer({ corsOrigin: process.env.CORS_ORIGIN ?? true });
  process.stdout.write(`${JSON.stringify({
    severity: 'INFO',
    message: 'Backend initialized',
    revision: process.env.K_REVISION ?? 'local',
    protocolGames: GAME_IDS,
    registeredGames: listGameMetas().map((game) => game.id),
  })}\n`);
  attachGracefulShutdown(bundle);
  process.on('unhandledRejection', (reason: unknown) => {
    const message = reason instanceof Error ? reason.message : String(reason);
    process.stderr.write(`${JSON.stringify({
      severity: 'ERROR',
      message: 'Unhandled promise rejection',
      errorMessage: message.slice(0, 400),
    })}\n`);
  });
  process.on('uncaughtException', (err: Error) => {
    process.stderr.write(`${JSON.stringify({
      severity: 'CRITICAL',
      message: 'Uncaught exception',
      errorName: err.name,
      errorMessage: err.message.slice(0, 400),
    })}\n`);
    process.exit(1);
  });

  let keepAlive: KeepAlivePinger | null = null;
  bundle.fastify.addHook('preClose', async () => {
    keepAlive?.dispose();
    keepAlive = null;
  });

  try {
    await bundle.fastify.listen({ port, host });
    process.stdout.write(`Сервер запущено на http://${host}:${port}\n`);
    keepAlive = startKeepAliveFromEnv();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Невідома помилка запуску сервера';
    process.stderr.write(`Помилка запуску сервера: ${message}\n`);
    process.exit(1);
  }
}

const isEntryPoint =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntryPoint) {
  void startFromCli();
}
