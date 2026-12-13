import type {
  AckResponse,
  ClientToServerEvents,
  RoomErrorEvent,
  RoomSessionAckData,
  RoomStateView,
  ServerToClientEvents,
} from '@boardgame/shared';
import { io as ioClient, type Socket as ClientSocket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createServer, type ServerBundle } from '../server';
import { registerMockPlugins, type MockGameView } from './mock-plugin';

type TypedClientSocket = ClientSocket<ServerToClientEvents, ClientToServerEvents>;

function emitWithAck<T = Record<string, never>>(
  emitFn: (ack: (res: AckResponse<T>) => void) => void,
): Promise<AckResponse<T>> {
  return new Promise((resolve) => {
    emitFn((res) => resolve(res));
  });
}

function waitForNextState(
  socket: TypedClientSocket,
  predicate: (state: RoomStateView) => boolean = () => true,
): Promise<RoomStateView> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('room:state', onState);
      reject(new Error('Timed out waiting for room:state'));
    }, 3_000);

    const onState = (state: RoomStateView): void => {
      if (predicate(state)) {
        clearTimeout(timer);
        socket.off('room:state', onState);
        resolve(state);
      }
    };
    socket.on('room:state', onState);
  });
}

describe('Fastify + Socket.IO Server Integration', () => {
  let bundle: ServerBundle;
  let baseUrl: string;
  const clients: TypedClientSocket[] = [];

  async function connectClient(): Promise<TypedClientSocket> {
    const client: TypedClientSocket = ioClient(baseUrl, {
      transports: ['websocket'],
      forceNew: true,
    });
    clients.push(client);
    await new Promise<void>((resolve, reject) => {
      client.once('connect', () => resolve());
      client.once('connect_error', reject);
    });
    return client;
  }

  beforeEach(async () => {
    registerMockPlugins();
    bundle = await createServer({ corsOrigin: true });
    const address = await bundle.fastify.listen({ port: 0, host: '127.0.0.1' });
    baseUrl = address;
  });

  afterEach(async () => {
    for (const client of clients) {
      client.disconnect();
    }
    clients.length = 0;
    await bundle.fastify.close();
    vi.restoreAllMocks();
  });

  it('serves GET /health and delivers strictly personalized RoomStateView per socket', async () => {
    const healthRes = await bundle.fastify.inject({ method: 'GET', url: '/health' });
    expect(healthRes.statusCode).toBe(200);
    const healthBody = healthRes.json<{
      status: string;
      activeRooms: number;
      revision: string;
      protocolGames: string[];
      registeredGames: string[];
      timestamp: string;
    }>();
    expect(healthBody.status).toBe('ok');
    expect(healthBody.activeRooms).toBe(0);
    expect(healthBody.protocolGames).toContain('roulette');
    expect(healthBody.registeredGames).toContain('roulette');
    expect(healthBody.protocolGames).toContain('smishno');
    expect(healthBody.registeredGames).toContain('smishno');
    expect(typeof healthBody.timestamp).toBe('string');

    const clientA = await connectClient();
    const clientB = await connectClient();
    const clientSpec = await connectClient();

    const created = await emitWithAck<RoomSessionAckData>((ack) =>
      clientA.emit('room:create', { nickname: 'Аліса', gameId: 'checkers', turnTimerSec: 30 }, ack),
    );
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error('Create failed');

    const joinedB = await emitWithAck<RoomSessionAckData>((ack) =>
      clientB.emit('room:join', { code: created.code, nickname: 'Богдан' }, ack),
    );
    expect(joinedB.ok).toBe(true);
    if (!joinedB.ok) throw new Error('Join B failed');

    const joinedSpec = await emitWithAck<RoomSessionAckData>((ack) =>
      clientSpec.emit(
        'room:join',
        { code: created.code, nickname: 'Віктор', preferredRole: 'spectator' },
        ack,
      ),
    );
    expect(joinedSpec.ok).toBe(true);
    if (!joinedSpec.ok) throw new Error('Join Spec failed');

    // Start game and verify each socket gets its own individualized gameView + me
    const stateAPromise = waitForNextState(clientA, (s) => s.status === 'playing');
    const stateBPromise = waitForNextState(clientB, (s) => s.status === 'playing');
    const stateSpecPromise = waitForNextState(clientSpec, (s) => s.status === 'playing');

    const startAck = await emitWithAck((ack) => clientA.emit('game:start', {}, ack));
    expect(startAck).toEqual({ ok: true });

    const [stateA, stateB, stateSpec] = await Promise.all([
      stateAPromise,
      stateBPromise,
      stateSpecPromise,
    ]);

    const viewA = stateA.gameView as MockGameView;
    const viewB = stateB.gameView as MockGameView;
    const viewSpec = stateSpec.gameView as MockGameView;

    expect(stateA.me).toEqual({ id: created.playerId, role: 'player', isHost: true });
    expect(stateB.me).toEqual({ id: joinedB.playerId, role: 'player', isHost: false });
    expect(stateSpec.me).toEqual({ id: joinedSpec.playerId, role: 'spectator', isHost: false });

    expect(viewA.mySecret).toContain('SECRET_Аліса');
    expect(viewB.mySecret).toContain('SECRET_Богдан');
    expect(viewA.mySecret).not.toBe(viewB.mySecret);
    expect(viewSpec.mySecret).toBeNull();

    // Move -> Pause (blocks move) -> Unpause -> Winning move -> Restart
    expect(await emitWithAck((ack) => clientA.emit('game:move', { move: { type: 'step' } }, ack))).toEqual({
      ok: true,
    });

    expect(await emitWithAck((ack) => clientA.emit('host:togglePause', {}, ack))).toEqual({
      ok: true,
    });
    const pausedMove = await emitWithAck((ack) =>
      clientB.emit('game:move', { move: { type: 'step' } }, ack),
    );
    expect(pausedMove).toEqual({
      ok: false,
      code: 'GAME_PAUSED',
      errorUk: 'Гра зараз на паузі',
    });

    expect(await emitWithAck((ack) => clientA.emit('host:togglePause', {}, ack))).toEqual({
      ok: true,
    });

    const finishedPromise = waitForNextState(clientA, (s) => s.status === 'finished');
    expect(await emitWithAck((ack) => clientB.emit('game:move', { move: { type: 'win' } }, ack))).toEqual({
      ok: true,
    });
    const finishedState = await finishedPromise;
    expect(finishedState.result?.winnerId).toBe(joinedB.playerId);

    const returnedToLobbyPromise = waitForNextState(clientA, (s) => s.status === 'lobby');
    expect(await emitWithAck((ack) => clientA.emit('game:restart', {}, ack))).toEqual({
      ok: true,
    });
    const lobbyState = await returnedToLobbyPromise;
    expect(lobbyState.gameView).toBeNull();
    expect(lobbyState.result).toBeNull();
  });

  it('validates payloads with Zod and safely handles omitted ack callbacks', async () => {
    const client = await connectClient();
    const validationLogs: string[] = [];
    vi.spyOn(console, 'warn').mockImplementation((message) => {
      validationLogs.push(String(message));
    });

    const errorPromise = new Promise<RoomErrorEvent>((resolve) => {
      client.once('room:error', resolve);
    });

    const invalidAck = await emitWithAck<RoomSessionAckData>((ack) =>
      client.emit('room:create', { nickname: '', gameId: 'checkers', turnTimerSec: 30 }, ack),
    );
    expect(invalidAck.ok).toBe(false);
    if (!invalidAck.ok) {
      expect(invalidAck.code).toBe('VALIDATION_ERROR');
    }

    const emittedError = await errorPromise;
    expect(emittedError.code).toBe('VALIDATION_ERROR');

    const rawClient = client as unknown as {
      emit: (
        event: string,
        payload: unknown,
        ack: (response: AckResponse<RoomSessionAckData>) => void,
      ) => void;
    };
    const invalidGame = await emitWithAck<RoomSessionAckData>((ack) =>
      rawClient.emit(
        'room:create',
        { nickname: 'Гравець', gameId: 'old-roulette', turnTimerSec: 30 },
        ack,
      ),
    );
    expect(invalidGame.ok).toBe(false);
    expect(validationLogs.some((line) =>
      line.includes('"field":"gameId"') && line.includes('"submittedGameId":"old-roulette"'),
    )).toBe(true);

    // Omitting ack callback must not crash server and should emit room:error
    const noAckErrorPromise = new Promise<RoomErrorEvent>((resolve) => {
      client.once('room:error', resolve);
    });
    (client as unknown as { emit: (ev: string, payload: unknown) => void }).emit('room:join', {
      code: 'BAD',
    });
    const noAckError = await noAckErrorPromise;
    expect(noAckError.code).toBe('VALIDATION_ERROR');
  });

  it('exposes public rooms and room status via HTTP and supports game:rematch over Socket.IO', async () => {
    const clientA = await connectClient();
    const clientB = await connectClient();

    const created = await emitWithAck<RoomSessionAckData>((ack) =>
      clientA.emit(
        'room:create',
        { nickname: 'Перший', gameId: 'checkers', turnTimerSec: 0, isPublic: true },
        ack,
      ),
    );
    if (!created.ok) throw new Error('Create failed');

    const publicRes = await fetch(`${baseUrl}/rooms/public`);
    expect(publicRes.status).toBe(200);
    const publicJson = (await publicRes.json()) as { rooms: Array<{ code: string; hostNickname: string }> };
    expect(publicJson.rooms.some((r) => r.code === created.code && r.hostNickname === 'Перший')).toBe(true);

    const statusRes = await fetch(`${baseUrl}/rooms/${created.code}/status`);
    expect(statusRes.status).toBe(200);
    expect(await statusRes.json()).toEqual({
      exists: true,
      code: created.code,
      gameId: 'checkers',
      status: 'lobby',
      playerCount: 1,
    });

    const missingStatusRes = await fetch(`${baseUrl}/rooms/NOPE99/status`);
    expect(await missingStatusRes.json()).toEqual({ exists: false });

    const joined = await emitWithAck<RoomSessionAckData>((ack) =>
      clientB.emit('room:join', { code: created.code, nickname: 'Другий' }, ack),
    );
    expect(joined.ok).toBe(true);

    const playingPromise = waitForNextState(clientA, (s) => s.status === 'playing');
    expect(await emitWithAck((ack) => clientA.emit('game:start', {}, ack))).toEqual({ ok: true });
    await playingPromise;

    const finishedPromise = waitForNextState(clientA, (s) => s.status === 'finished');
    expect(await emitWithAck((ack) => clientA.emit('game:move', { move: { type: 'win' } }, ack))).toEqual({
      ok: true,
    });
    const finished = await finishedPromise;
    expect(finished.participants.find((p) => p.id === created.playerId)?.wins).toBe(1);

    const offerPromise = waitForNextState(clientB, (s) => Boolean(s.rematchOffer));
    expect(await emitWithAck((ack) => clientA.emit('game:rematch', {}, ack))).toEqual({ ok: true });
    const offered = await offerPromise;
    expect(offered.status).toBe('finished');
    expect(offered.rematchOffer?.fromPlayerId).toBe(created.playerId);

    const rematchPromise = waitForNextState(clientA, (s) => s.status === 'playing');
    expect(
      await emitWithAck((ack) => clientB.emit('game:respondRematch', { accept: true }, ack)),
    ).toEqual({ ok: true });
    const rematched = await rematchPromise;
    expect(rematched.result).toBeNull();
    expect(rematched.rematchOffer).toBeNull();
  });
});
