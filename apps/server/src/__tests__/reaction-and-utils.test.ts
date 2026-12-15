import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ReactionPlugin } from '../reaction-plugin';
import type { ParticipantSocket } from '../room-types';
import { bindValidatedEvent, type TypedSocket } from '../socket-handler-utils';

function createMockParticipantSocket(id: string): ParticipantSocket & {
  emitted: Array<{ event: string; payload: unknown }>;
} {
  const emitted: Array<{ event: string; payload: unknown }> = [];
  return {
    id,
    emitted,
    emit(event: string, payload: unknown) {
      emitted.push({ event, payload });
    },
  };
}

function createMockTypedSocket(): {
  socket: TypedSocket;
  emitted: Array<{ event: string; payload: unknown }>;
} {
  const emitted: Array<{ event: string; payload: unknown }> = [];
  const socket = {
    id: 'sock-1',
    emit(event: string, payload: unknown) {
      emitted.push({ event, payload });
      return true;
    },
  } as unknown as TypedSocket;
  return { socket, emitted };
}

describe('ReactionPlugin', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-15T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('broadcasts reactions, enforces cooldown, and resets via clearPlayer and clear', () => {
    const plugin = new ReactionPlugin({ eventName: 'tournament:reaction', cooldownMs: 2_000 });
    const s1 = createMockParticipantSocket('s1');
    const s2 = createMockParticipantSocket('s2');

    const first = plugin.send({ id: 'p1', nickname: 'Олена' }, 'owls:book', [s1, s2]);
    expect(first.ok).toBe(true);
    expect(s1.emitted).toHaveLength(1);
    expect(s2.emitted).toHaveLength(1);
    expect(s1.emitted[0]?.event).toBe('tournament:reaction');

    // Immediate second send is rate-limited
    const blocked = plugin.send({ id: 'p1', nickname: 'Олена' }, 'beaver:hype', [s1, s2]);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.code).toBe('RATE_LIMITED');
    }

    // clearPlayer lifts cooldown immediately
    plugin.clearPlayer('p1');
    expect(plugin.send({ id: 'p1', nickname: 'Олена' }, 'beaver:hype', [s1]).ok).toBe(true);

    // clear resets all players
    plugin.clear();
    expect(plugin.send({ id: 'p1', nickname: 'Олена' }, 'owls:crossbow', [s1]).ok).toBe(true);
  });
});

describe('bindValidatedEvent', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('emits validation error, handles handler errors without ack, and catches thrown exceptions', async () => {
    const { socket, emitted } = createMockTypedSocket();
    const schema = z.object({ gameId: z.string().min(1) });

    // Validation error emits room:error and acks
    const ack = vi.fn();
    const validationListener = bindValidatedEvent(socket, 'room:create', schema, () => ({
      ok: true,
    }));
    validationListener({ gameId: '' }, ack);
    await vi.waitFor(() => expect(ack).toHaveBeenCalled());
    expect(ack).toHaveBeenCalledWith(
      expect.objectContaining({ ok: false, code: 'VALIDATION_ERROR' }),
    );
    expect(emitted.some((e) => e.event === 'room:error')).toBe(true);

    // Handler returning error without ack emits tournament:error for tournament:* events
    const tournamentListener = bindValidatedEvent(socket, 'tournament:start', schema, () => ({
      ok: false,
      code: 'NOT_HOST',
      errorUk: 'Тільки організатор може почати турнір',
    }));
    tournamentListener({ gameId: 'chess' });
    await vi.waitFor(() =>
      expect(emitted.some((e) => e.event === 'tournament:error')).toBe(true),
    );

    // Thrown exception is caught and mapped to INTERNAL_ERROR
    const errorAck = vi.fn();
    const crashingListener = bindValidatedEvent(socket, 'room:create', schema, async () => {
      throw new Error('Unexpected crash');
    });
    crashingListener({ gameId: 'chess' }, errorAck);
    await vi.waitFor(() => expect(errorAck).toHaveBeenCalled());
    expect(errorAck).toHaveBeenCalledWith(
      expect.objectContaining({ ok: false, code: 'INTERNAL_ERROR' }),
    );
  });

  it('enforces per-socket rate limit after 40 events in 10 seconds', () => {
    const { socket, emitted } = createMockTypedSocket();
    const schema = z.object({}).optional().transform(() => ({}));
    const listener = bindValidatedEvent(socket, 'tournament:leave', schema, () => ({ ok: true }));

    for (let i = 0; i < 40; i += 1) {
      listener({});
    }
    // 41st call without ack emits tournament:error with RATE_LIMITED
    listener({});
    expect(
      emitted.some(
        (e) =>
          e.event === 'tournament:error' &&
          (e.payload as { code?: string }).code === 'RATE_LIMITED',
      ),
    ).toBe(true);
  });
});
