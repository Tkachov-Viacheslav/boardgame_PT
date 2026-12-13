import { pathToFileURL } from 'node:url';
import { GAME_IDS, listGameMetas } from '@boardgame/shared';
import { createServer, type ServerBundle } from './server';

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

function attachGracefulShutdown(bundle: ServerBundle): void {
  let isShuttingDown = false;

  const shutdown = async (signal: string): Promise<void> => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    process.stdout.write(`Отримано ${signal}. Завершення роботи сервера...\n`);

    try {
      await bundle.fastify.close();
      process.exit(0);
    } catch (err: unknown) {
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

  try {
    await bundle.fastify.listen({ port, host });
    process.stdout.write(`Сервер запущено на http://${host}:${port}\n`);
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
