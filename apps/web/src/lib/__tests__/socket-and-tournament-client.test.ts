import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { ioMock, createFakeSocket } = vi.hoisted(() => {
  type Handler = (...args: unknown[]) => void;
  const makeFakeSocket = (id = 'sock-1') => {
    const handlers = new Map<string, Set<Handler>>();
    const socket = {
      id,
      connected: false,
      active: false,
      on(event: string, fn: Handler) {
        if (!handlers.has(event)) handlers.set(event, new Set());
        handlers.get(event)!.add(fn);
        return socket;
      },
      off(event: string, fn: Handler) {
        handlers.get(event)?.delete(fn);
        return socket;
      },
      removeAllListeners() {
        handlers.clear();
        return socket;
      },
      trigger(event: string, ...args: unknown[]) {
        handlers.get(event)?.forEach((fn) => fn(...args));
      },
      connect: vi.fn(() => {
        socket.connected = true;
        socket.active = true;
        socket.trigger('connect');
        return socket;
      }),
      disconnect: vi.fn(() => {
        socket.connected = false;
        socket.active = false;
        socket.trigger('disconnect');
        return socket;
      }),
      emit: vi.fn(),
    };
    return socket;
  };
  let current = makeFakeSocket();
  const io = vi.fn(() => current);
  return {
    ioMock: io,
    createFakeSocket: (id?: string) => {
      current = makeFakeSocket(id);
      return current;
    },
  };
});

vi.mock('socket.io-client', () => ({
  io: ioMock,
}));

import {
  cancelScheduledDisconnect,
  clearBufferedRoomState,
  clearSilentSocketRefresh,
  createRoomViaSocket,
  disconnectRoomSocket,
  ensureSocketConnected,
  getLatestBufferedRoomState,
  getRoomSocket,
  isSilentSocketRefresh,
  joinRoomViaSocket,
  scheduleDisconnectRoomSocket,
  subscribeSocketReplaced,
  withAckTimeout,
  type TypedRoomSocket,
} from '@/lib/socketClient';
import {
  consumeCreatedTournamentHandoff,
  createTournamentViaSocket,
  joinTournamentViaSocket,
  saveCreatedTournamentHandoff,
} from '@/lib/tournamentClient';
import { setCurrentAuthToken } from '@/lib/supabaseClient';

beforeEach(() => {
  vi.clearAllMocks();
  disconnectRoomSocket();
  setCurrentAuthToken(null);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  disconnectRoomSocket();
});

describe('socketClient', () => {
  it('handles withAckTimeout success and timeout', async () => {
    vi.useFakeTimers();
    const okPromise = withAckTimeout<{ x: number }>((ack) => ack({ ok: true, x: 42 }));
    expect(await okPromise).toEqual({ ok: true, x: 42 });

    const timeoutPromise = withAckTimeout(() => {
      // never acks
    });
    vi.advanceTimersByTime(8_100);
    const timedOut = await timeoutPromise;
    expect(timedOut.ok).toBe(false);
    if (!timedOut.ok) expect(timedOut.code).toBe('TIMEOUT');
  });

  it('connects, buffers room:state, creates/joins rooms, and schedules disconnect', async () => {
    const fake = createFakeSocket('sock-room-1');
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
      location: { protocol: 'http:', hostname: 'localhost' },
    });
    setCurrentAuthToken('auth-jwt');

    const unsub = subscribeSocketReplaced(() => {});
    unsub();

    fake.emit.mockImplementation((event: string, _payload: unknown, ack: (res: unknown) => void) => {
      if (event === 'room:create') {
        ack({
          ok: true,
          code: 'ROOM01',
          playerId: 'p1',
          sessionToken: 'tok-room',
          state: { code: 'ROOM01' },
        });
      } else if (event === 'room:join') {
        ack({ ok: true, code: 'ROOM01', playerId: 'p2', sessionToken: 'tok-2' });
      }
    });

    const created = await createRoomViaSocket({
      nickname: 'Олена',
      gameId: 'chess',
      turnTimerSec: 60,
    });
    expect(created.ok).toBe(true);
    expect(getLatestBufferedRoomState('room01')).toEqual({ code: 'ROOM01' });

    clearBufferedRoomState();
    expect(getLatestBufferedRoomState('ROOM01')).toBeNull();

    // Buffer via room:state event
    const sock = getRoomSocket();
    fake.trigger('room:state', { code: 'ROOM02' });
    expect(getLatestBufferedRoomState('ROOM02')).toEqual({ code: 'ROOM02' });

    const joined = await joinRoomViaSocket(sock, { code: 'ROOM01', nickname: 'Тарас' });
    expect(joined.ok).toBe(true);

    expect(isSilentSocketRefresh()).toBe(false);
    clearSilentSocketRefresh();

    // Scheduled disconnect + cancel
    vi.useFakeTimers();
    scheduleDisconnectRoomSocket();
    cancelScheduledDisconnect();
    expect(fake.connected).toBe(true);

    scheduleDisconnectRoomSocket();
    vi.advanceTimersByTime(60);
    expect(fake.connected).toBe(false);

    // Ensure reconnect works cleanly
    const reconnected = await ensureSocketConnected();
    expect(reconnected).toBe(sock);
  });
});

describe('tournamentClient', () => {
  it('saves/consumes tournament handoff and creates/joins tournaments via socket', async () => {
    expect(consumeCreatedTournamentHandoff('TRN001', 'sock-1')).toBeNull();
    saveCreatedTournamentHandoff({
      code: 'TRN001',
      socketId: 'sock-1',
      state: { code: 'TRN001' } as never,
      createdAtMs: Date.now(),
    });
    expect(consumeCreatedTournamentHandoff('TRN001', 'wrong-sock')).toBeNull();
    expect(consumeCreatedTournamentHandoff('trn001', 'sock-1')).toEqual({ code: 'TRN001' });
    expect(consumeCreatedTournamentHandoff('trn001', 'sock-1')).toBeNull();

    const sock = getRoomSocket() as unknown as {
      emit: ReturnType<typeof vi.fn>;
      connected: boolean;
      id: string;
    };
    sock.connected = true;
    sock.id = 'sock-trn';
    sock.emit.mockImplementation((event: string, _payload: unknown, ack: (res: unknown) => void) => {
      if (event === 'tournament:create') {
        ack({
          ok: true,
          code: 'CUP999',
          playerId: 'p1',
          sessionToken: 'tok-trn',
          state: { code: 'CUP999' },
        });
      } else if (event === 'tournament:join') {
        ack({ ok: true, code: 'CUP999', playerId: 'p2', sessionToken: 'tok-trn-2' });
      }
    });

    const created = await createTournamentViaSocket({
      nickname: 'Організатор',
      gameId: 'tictactoe',
      bestOf: 3,
      turnTimerSec: 0,
      hostRole: 'player',
    });
    expect(created.ok).toBe(true);

    const joined = await joinTournamentViaSocket(sock as unknown as TypedRoomSocket, {
      code: 'CUP999',
      nickname: 'Гравець',
    });
    expect(joined.ok).toBe(true);
  });
});
