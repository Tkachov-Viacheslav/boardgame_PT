import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type {
  AckResponse,
  ClientToServerEvents,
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
  return new Promise((resolveAck) => {
    emitFn((res) => resolveAck(res));
  });
}

function waitForNextState(
  socket: TypedClientSocket,
  predicate: (state: RoomStateView) => boolean = () => true,
): Promise<RoomStateView> {
  return new Promise((resolveState, rejectState) => {
    const timer = setTimeout(() => {
      socket.off('room:state', onState);
      rejectState(new Error('Timed out waiting for room:state'));
    }, 3_000);

    const onState = (state: RoomStateView): void => {
      if (predicate(state)) {
        clearTimeout(timer);
        socket.off('room:state', onState);
        resolveState(state);
      }
    };
    socket.on('room:state', onState);
  });
}

describe('Security Invariants (Socket.IO, Validation, Views, RLS)', () => {
  let bundle: ServerBundle;
  let baseUrl: string;
  const clients: TypedClientSocket[] = [];

  async function connectClient(): Promise<TypedClientSocket> {
    const client: TypedClientSocket = ioClient(baseUrl, {
      transports: ['websocket'],
      forceNew: true,
    });
    clients.push(client);
    await new Promise<void>((resolveConn, rejectConn) => {
      client.once('connect', () => resolveConn());
      client.once('connect_error', rejectConn);
    });
    return client;
  }

  async function setupActiveMatch() {
    const host = await connectClient();
    const guest = await connectClient();
    const spectator = await connectClient();

    const created = await emitWithAck<RoomSessionAckData>((ack) =>
      host.emit('room:create', { nickname: 'Хост', gameId: 'checkers', turnTimerSec: 30 }, ack),
    );
    if (!created.ok) throw new Error('Failed to create room');

    const joinedGuest = await emitWithAck<RoomSessionAckData>((ack) =>
      guest.emit('room:join', { code: created.code, nickname: 'Гість' }, ack),
    );
    if (!joinedGuest.ok) throw new Error('Failed to join guest');

    const joinedSpec = await emitWithAck<RoomSessionAckData>((ack) =>
      spectator.emit(
        'room:join',
        { code: created.code, nickname: 'Глядач', preferredRole: 'spectator' },
        ack,
      ),
    );
    if (!joinedSpec.ok) throw new Error('Failed to join spectator');

    const hostStatePromise = waitForNextState(host, (s) => s.status === 'playing');
    const guestStatePromise = waitForNextState(guest, (s) => s.status === 'playing');
    const specStatePromise = waitForNextState(spectator, (s) => s.status === 'playing');

    const started = await emitWithAck((ack) => host.emit('game:start', {}, ack));
    expect(started.ok).toBe(true);

    const [hostState, guestState, specState] = await Promise.all([
      hostStatePromise,
      guestStatePromise,
      specStatePromise,
    ]);

    return {
      code: created.code,
      host,
      guest,
      spectator,
      hostId: created.playerId,
      guestId: joinedGuest.playerId,
      hostState,
      guestState,
      specState,
    };
  }

  beforeEach(async () => {
    registerMockPlugins();
    bundle = await createServer({ corsOrigin: true });
    baseUrl = await bundle.fastify.listen({ port: 0, host: '127.0.0.1' });
  });

  afterEach(async () => {
    for (const client of clients) {
      client.disconnect();
    }
    clients.length = 0;
    await bundle.fastify.close();
    vi.restoreAllMocks();
  });

  it('blocks non-host participants from calling host-only controls', async () => {
    const { guest, spectator, hostId, guestId } = await setupActiveMatch();

    const guestKick = await emitWithAck((ack) =>
      guest.emit('host:kickParticipant', { targetPlayerId: hostId }, ack),
    );
    expect(guestKick.ok).toBe(false);

    const guestPause = await emitWithAck((ack) => guest.emit('host:togglePause', {}, ack));
    expect(guestPause.ok).toBe(false);

    const guestSkip = await emitWithAck((ack) => guest.emit('host:forceSkip', {}, ack));
    expect(guestSkip.ok).toBe(false);

    const specTransfer = await emitWithAck((ack) =>
      spectator.emit('host:transferHost', { targetPlayerId: guestId }, ack),
    );
    expect(specTransfer.ok).toBe(false);

    const specRole = await emitWithAck((ack) =>
      spectator.emit('host:setRole', { targetPlayerId: guestId, role: 'spectator' }, ack),
    );
    expect(specRole.ok).toBe(false);
  });

  it('blocks spectators, outsiders, and out-of-turn players from making moves', async () => {
    const { host, guest, spectator, hostId, hostState } = await setupActiveMatch();
    const outsider = await connectClient();

    const view = hostState.gameView as MockGameView;
    const inactiveSocket = view.activePlayerId === hostId ? guest : host;

    const outOfTurnMove = await emitWithAck((ack) =>
      inactiveSocket.emit('game:move', { move: { type: 'step' } }, ack),
    );
    expect(outOfTurnMove.ok).toBe(false);

    const spectatorMove = await emitWithAck((ack) =>
      spectator.emit('game:move', { move: { type: 'step' } }, ack),
    );
    expect(spectatorMove.ok).toBe(false);

    const spectatorResign = await emitWithAck((ack) => spectator.emit('game:resign', {}, ack));
    expect(spectatorResign.ok).toBe(false);

    const outsiderMove = await emitWithAck((ack) =>
      outsider.emit('game:move', { move: { type: 'step' } }, ack),
    );
    expect(outsiderMove.ok).toBe(false);
  });

  it('never leaks opponent hidden state to players or spectators', async () => {
    const { hostState, guestState, specState } = await setupActiveMatch();

    const hostView = hostState.gameView as MockGameView;
    const guestView = guestState.gameView as MockGameView;
    const specView = specState.gameView as MockGameView;

    expect(hostView.mySecret).toContain('SECRET_Хост');
    expect(guestView.mySecret).toContain('SECRET_Гість');
    expect(specView.mySecret).toBeNull();

    expect(JSON.stringify(hostState)).not.toContain(guestView.mySecret as string);
    expect(JSON.stringify(guestState)).not.toContain(hostView.mySecret as string);
    expect(JSON.stringify(specState)).not.toContain('SECRET_');
  });

  it('rejects malformed payloads and invalid room codes without crashing', async () => {
    const client = await connectClient();

    const badRoomStatus = await bundle.fastify.inject({
      method: 'GET',
      url: '/rooms/INVALID-CODE-$$$/status',
    });
    expect(badRoomStatus.statusCode).toBe(400);

    const tooLongNick = await emitWithAck((ack) =>
      client.emit(
        'room:create',
        { nickname: 'A'.repeat(100), gameId: 'checkers', turnTimerSec: 30 },
        ack,
      ),
    );
    expect(tooLongNick.ok).toBe(false);

    const badTypes = await emitWithAck((ack) =>
      client.emit(
        'room:join',
        { code: 12345 as unknown as string, nickname: null as unknown as string },
        ack,
      ),
    );
    expect(badTypes.ok).toBe(false);

    const health = await bundle.fastify.inject({ method: 'GET', url: '/health' });
    expect(health.statusCode).toBe(200);
  });

  it('enforces RLS and service_role-only RPC grants in Supabase migrations', () => {
    const migrationsDir = resolve(__dirname, '../../../../supabase/migrations');
    const m1 = readFileSync(resolve(migrationsDir, '202612130001_profiles_and_stats.sql'), 'utf8');
    const m2 = readFileSync(
      resolve(migrationsDir, '202612150001_match_history_streaks_trophies.sql'),
      'utf8',
    );
    const sql = `${m1}\n${m2}`.toLowerCase();

    for (const table of [
      'public.profiles',
      'public.player_game_stats',
      'public.player_match_history',
      'public.player_tournament_trophies',
    ]) {
      expect(sql).toContain(`alter table ${table} enable row level security`);
    }

    expect(sql).not.toMatch(/grant\s+(insert|update|delete)[^;]+to\s+anon/);
    expect(sql).toContain(
      'revoke all on function public.record_player_match_result(uuid, text, text, text, text, text[], text) from public, anon, authenticated',
    );
    expect(sql).toContain(
      'grant execute on function public.record_player_match_result(uuid, text, text, text, text, text[], text) to service_role',
    );
    expect(sql).toContain(
      'revoke all on function public.record_tournament_trophy(uuid, text, text, integer, integer) from public, anon, authenticated',
    );
    expect(sql).toContain(
      'grant execute on function public.record_tournament_trophy(uuid, text, text, integer, integer) to service_role',
    );
  });
});
