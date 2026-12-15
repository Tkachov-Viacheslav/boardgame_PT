import type {
  AckResponse,
  ClientToServerEvents,
  RoomSessionAckData,
  RoomStateView,
  ServerToClientEvents,
} from '@boardgame/shared';
import { io as ioClient, type Socket as ClientSocket } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';
import { RoomManager } from '../room-manager';
import { createServer, type ServerBundle } from '../server';
import type { ParticipantSocket } from '../room-types';

type TypedClientSocket = ClientSocket<ServerToClientEvents, ClientToServerEvents>;

function makeFakeSocket(id: string): ParticipantSocket {
  return {
    id,
    emit: () => true,
  };
}

function emitWithAck<T = Record<string, never>>(
  emitFn: (ack: (res: AckResponse<T>) => void) => void,
): Promise<AckResponse<T>> {
  return new Promise((resolve) => {
    emitFn((res) => resolve(res));
  });
}

describe('Server reliability & production safeguards', () => {
  const bundles: ServerBundle[] = [];
  const clients: TypedClientSocket[] = [];

  afterEach(async () => {
    while (clients.length > 0) {
      clients.pop()?.disconnect();
    }
    while (bundles.length > 0) {
      await bundles.pop()?.fastify.close();
    }
  });

  it('enforces maxRooms limit in RoomManager', () => {
    const manager = new RoomManager({ maxRooms: 2 });

    const r1 = manager.createRoom(makeFakeSocket('s1'), {
      nickname: 'Host1',
      gameId: 'checkers',
      turnTimerSec: 0,
    });
    const r2 = manager.createRoom(makeFakeSocket('s2'), {
      nickname: 'Host2',
      gameId: 'checkers',
      turnTimerSec: 0,
    });
    const r3 = manager.createRoom(makeFakeSocket('s3'), {
      nickname: 'Host3',
      gameId: 'checkers',
      turnTimerSec: 0,
    });

    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(r3.ok).toBe(false);
    if (!r3.ok) {
      expect(r3.code).toBe('MAX_ROOMS_REACHED');
    }
    manager.dispose();
  });

  it('enforces max participants per room while allowing existing participant reconnect', () => {
    const manager = new RoomManager();
    const created = manager.createRoom(makeFakeSocket('host'), {
      nickname: 'Host',
      gameId: 'checkers',
      turnTimerSec: 0,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    for (let i = 1; i < 32; i += 1) {
      const joined = manager.joinRoom(makeFakeSocket(`p-${i}`), {
        code: created.code,
        nickname: `Player${i}`,
      });
      expect(joined.ok).toBe(true);
    }

    const overflow = manager.joinRoom(makeFakeSocket('p-overflow'), {
      code: created.code,
      nickname: 'Overflow',
    });
    expect(overflow.ok).toBe(false);
    if (!overflow.ok) {
      expect(overflow.code).toBe('ROOM_FULL');
    }

    // Reconnecting existing participant still works
    const reconnect = manager.joinRoom(makeFakeSocket('host-reconnected'), {
      code: created.code,
      sessionToken: created.sessionToken,
    });
    expect(reconnect.ok).toBe(true);
    manager.dispose();
  });

  it('validates room code on GET /rooms/:code/status and closes gracefully with active clients', async () => {
    const bundle = await createServer({ corsOrigin: true });
    bundles.push(bundle);
    const address = await bundle.fastify.listen({ port: 0, host: '127.0.0.1' });

    const badRes = await fetch(`${address}/rooms/invalid-code-123/status`);
    expect(badRes.status).toBe(400);
    const badJson = (await badRes.json()) as { exists: boolean; errorUk?: string };
    expect(badJson.exists).toBe(false);
    expect(badJson.errorUk).toBeTruthy();

    const okRes = await fetch(`${address}/rooms/ABC123/status`);
    expect(okRes.status).toBe(200);
    const okJson = (await okRes.json()) as { exists: boolean };
    expect(okJson.exists).toBe(false);

    // Connect a client, create a room, and verify graceful close disposes rooms cleanly
    const client: TypedClientSocket = ioClient(address, {
      transports: ['websocket'],
      forceNew: true,
    });
    clients.push(client);
    await new Promise<void>((resolve, reject) => {
      client.once('connect', () => resolve());
      client.once('connect_error', reject);
    });

    const created = await emitWithAck<RoomSessionAckData>((ack) => {
      client.emit('room:create', { nickname: 'Alice', gameId: 'checkers', turnTimerSec: 30 }, ack);
    });
    expect(created.ok).toBe(true);
    expect(bundle.roomManager.getActiveRoomCount()).toBe(1);

    await bundle.fastify.close();
    bundles.pop();
    expect(bundle.roomManager.getActiveRoomCount()).toBe(0);
  });

  it('sanitizes Investigation customCards from room:state and clears them after match ends', async () => {
    const manager = new RoomManager();
    const created = manager.createRoom(makeFakeSocket('host'), {
      nickname: 'Детектив',
      gameId: 'investigation',
      turnTimerSec: 0,
      gameConfig: {
        targetScore: 10,
        caseTimerSec: 0,
        deckMode: 'custom',
        customCards: [
          {
            title: 'Секретна справа',
            question: 'Хто зʼїв торт?',
            answer: 'Кіт на кухні',
          },
        ],
      },
    });
    expect(created.ok).toBe(true);
    if (!created.ok || !created.state) return;

    const hostConfig = created.state.gameConfig as Record<string, unknown>;
    expect(hostConfig.customCards).toBeUndefined();
    expect(hostConfig.customCardsCount).toBe(1);
    expect(hostConfig.deckMode).toBe('custom');

    const guest = manager.joinRoom(makeFakeSocket('guest'), {
      code: created.code,
      nickname: 'Напарник',
    });
    expect(guest.ok).toBe(true);
    if (!guest.ok || !guest.state) return;

    const guestConfig = guest.state.gameConfig as Record<string, unknown>;
    expect(guestConfig.customCards).toBeUndefined();
    expect(guestConfig.customCardsCount).toBe(1);

    const started = manager.startGame('host');
    expect(started.ok).toBe(true);

    const finished = manager.applyMove('host', { move: { type: 'finish_game' } });
    expect(finished.ok).toBe(true);

    const room = manager.getRoom(created.code);
    expect(room).toBeDefined();
    const postState: RoomStateView = room!.getStateForParticipant(created.playerId);
    const postConfig = postState.gameConfig as Record<string, unknown>;
    expect(postConfig.customCards).toBeUndefined();
    expect(postConfig.customCardsCount).toBe(0);
    expect(postConfig.deckMode).toBe('default');

    manager.dispose();
  });

  it('rate-limits excessive rapid socket events from a single client', async () => {
    const bundle = await createServer({ corsOrigin: true });
    bundles.push(bundle);
    const address = await bundle.fastify.listen({ port: 0, host: '127.0.0.1' });

    const client: TypedClientSocket = ioClient(address, {
      transports: ['websocket'],
      forceNew: true,
    });
    clients.push(client);
    await new Promise<void>((resolve, reject) => {
      client.once('connect', () => resolve());
      client.once('connect_error', reject);
    });

    const responses: AckResponse<unknown>[] = [];
    for (let i = 0; i < 42; i += 1) {
      const res = await emitWithAck((ack) => {
        client.emit('room:leave', {}, ack);
      });
      responses.push(res);
    }

    const rateLimited = responses.filter((r) => !r.ok && r.code === 'RATE_LIMITED');
    expect(rateLimited.length).toBeGreaterThanOrEqual(2);
  });
});
