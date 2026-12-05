import { pathToFileURL } from 'node:url';
import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import { Server as SocketIOServer } from 'socket.io';
import {
  GAME_IDS,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from '@boardgame/shared';

export interface ServerBundle {
  fastify: FastifyInstance;
  io: SocketIOServer<ClientToServerEvents, ServerToClientEvents>;
}

export async function createServer(corsOrigin: string | boolean = true): Promise<ServerBundle> {
  const fastify = Fastify({ logger: false });
  await fastify.register(cors, { origin: corsOrigin });

  fastify.get('/health', async () => ({
    status: 'ok',
    supportedGames: GAME_IDS,
  }));

  const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(fastify.server, {
    cors: { origin: corsOrigin },
  });

  fastify.addHook('onClose', async () => {
    await io.close();
  });

  return { fastify, io };
}

async function startFromCli(): Promise<void> {
  const port = Number(process.env.PORT ?? 4000);
  const host = process.env.HOST ?? '0.0.0.0';
  const { fastify } = await createServer(process.env.CORS_ORIGIN ?? true);

  try {
    await fastify.listen({ port, host });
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
