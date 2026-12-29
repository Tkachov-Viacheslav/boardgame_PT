import { io as createClient, type Socket } from 'socket.io-client';
import { describe, expect, it } from 'vitest';
import { createServer } from '../server';

function connectClient(url: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = createClient(url, {
      transports: ['websocket'],
      forceNew: true,
    });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

describe('Socket.IO integration tests', () => {
  it('runs room:create -> room:join -> game:start without a browser', async () => {
    const bundle = await createServer({ corsOrigin: true });
    await bundle.fastify.listen({ port: 0, host: '127.0.0.1' });
    const address = bundle.fastify.server.address();
    const port = typeof address === 'object' && address !== null ? address.port : 0;
    const url = `http://127.0.0.1:${port}`;

    let host: Socket | null = null;
    let guest: Socket | null = null;

    try {
      host = await connectClient(url);
      guest = await connectClient(url);

      const createRes = await host.emitWithAck('room:create', {
        gameId: 'checkers',
        nickname: 'Хост',
        sessionToken: 'int_host_tok_123456',
        turnTimerSec: 0,
      });
      expect(createRes.ok).toBe(true);
      const roomCode = (createRes.code ?? createRes.roomCode ?? createRes.data?.roomCode) as string;
      expect(roomCode).toBeTruthy();

      const joinRes = await guest.emitWithAck('room:join', {
        code: roomCode,
        nickname: 'Гість',
        sessionToken: 'int_guest_tok_123456',
      });
      expect(joinRes.ok).toBe(true);

      const startRes = await host.emitWithAck('game:start', {});
      expect(startRes.ok).toBe(true);
    } finally {
      host?.disconnect();
      guest?.disconnect();
      bundle.io.close();
      await bundle.fastify.close();
    }
  });
});
