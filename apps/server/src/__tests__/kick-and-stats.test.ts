import type { RoomKickedEvent, RoomStateView } from '@boardgame/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RoomManager } from '../room-manager';
import type { ParticipantSocket } from '../room-types';
import type { MatchStatEntry, SupabaseBackendService } from '../supabase-service';
import { registerMockPlugins } from './mock-plugin';

interface MockSocket {
  socket: ParticipantSocket;
  states: RoomStateView[];
  kicked: RoomKickedEvent[];
}

function createMockSocket(id: string): MockSocket {
  const states: RoomStateView[] = [];
  const kicked: RoomKickedEvent[] = [];

  const socket: ParticipantSocket = {
    id,
    emit(event, ...args) {
      if (event === 'room:state') states.push(args[0] as RoomStateView);
      if (event === 'room:kicked') kicked.push(args[0] as RoomKickedEvent);
      return true;
    },
  };

  return { socket, states, kicked };
}

describe('Host kick & Supabase stats persistence', () => {
  beforeEach(() => {
    registerMockPlugins();
  });

  it('allows host to kick a participant in lobby and lets them rejoin later', () => {
    const manager = new RoomManager();
    const hostSock = createMockSocket('s-host');
    const guestSock = createMockSocket('s-guest');
    const rejoinSock = createMockSocket('s-rejoin');

    const created = manager.createRoom(hostSock.socket, {
      nickname: 'Хост',
      gameId: 'checkers',
      turnTimerSec: 30,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) throw new Error('Expected create ok');

    const joined = manager.joinRoom(guestSock.socket, {
      code: created.code,
      nickname: 'Гість',
    });
    expect(joined.ok).toBe(true);
    if (!joined.ok) throw new Error('Expected join ok');

    // Non-host cannot kick
    const forbidden = manager.kickParticipant('s-guest', {
      targetPlayerId: created.playerId,
    });
    expect(forbidden).toEqual({
      ok: false,
      code: 'FORBIDDEN',
      errorUk: 'Тільки хост може виконати цю дію',
    });

    // Host cannot kick self
    const selfKick = manager.kickParticipant('s-host', {
      targetPlayerId: created.playerId,
    });
    expect(selfKick).toEqual({
      ok: false,
      code: 'CANNOT_KICK_SELF',
      errorUk: 'Не можна виключити самого себе',
    });

    // Host kicks guest
    const kickedRes = manager.kickParticipant('s-host', {
      targetPlayerId: joined.playerId,
    });
    expect(kickedRes).toEqual({ ok: true });
    expect(guestSock.kicked).toHaveLength(1);
    expect(guestSock.kicked[0]?.code).toBe(created.code);

    // Kicked socket is unbound
    const afterKickAction = manager.sendReaction('s-guest', { emoji: '👏' });
    expect(afterKickAction.ok).toBe(false);

    // Kicked player is NOT permanently banned and can rejoin by code
    const rejoined = manager.joinRoom(rejoinSock.socket, {
      code: created.code,
      nickname: 'Гість',
    });
    expect(rejoined.ok).toBe(true);
    manager.dispose();
  });

  it('allows host to kick an active player mid-game and removes them from match', () => {
    const manager = new RoomManager();
    const hostSock = createMockSocket('s-host');
    const guestSock = createMockSocket('s-guest');

    const created = manager.createRoom(hostSock.socket, {
      nickname: 'Хост',
      gameId: 'checkers',
      turnTimerSec: 30,
    });
    if (!created.ok) throw new Error('Expected create ok');

    const joined = manager.joinRoom(guestSock.socket, {
      code: created.code,
      nickname: 'Гравець2',
    });
    if (!joined.ok) throw new Error('Expected join ok');

    expect(manager.startGame('s-host')).toEqual({ ok: true });

    const kickedRes = manager.kickParticipant('s-host', {
      targetPlayerId: joined.playerId,
    });
    expect(kickedRes).toEqual({ ok: true });
    expect(guestSock.kicked).toHaveLength(1);

    const room = manager.getRoom(created.code);
    expect(room?.getStatus()).toBe('finished');
    expect(room?.getResult()?.winnerId).toBe(created.playerId);
    manager.dispose();
  });

  it('propagates Discord avatarUrl and records win/loss stats for authenticated players only', () => {
    const recorded: MatchStatEntry[][] = [];
    const mockSupabase: SupabaseBackendService = {
      isEnabled: () => true,
      verifyAuthToken: vi.fn().mockResolvedValue(null),
      recordMatchStats: vi.fn(async (entries) => {
        recorded.push([...entries]);
      }),
    };

    const manager = new RoomManager({ supabaseService: mockSupabase });
    const hostSock = createMockSocket('s-host');
    const guestSock = createMockSocket('s-guest');

    const created = manager.createRoom(
      hostSock.socket,
      { nickname: 'DiscordHost', gameId: 'checkers', turnTimerSec: 30 },
      { userId: 'user-host-uuid', avatarUrl: 'https://cdn.discordapp.com/avatars/1/a.png' },
    );
    if (!created.ok) throw new Error('Expected create ok');

    expect(created.state?.participants[0]?.avatarUrl).toBe(
      'https://cdn.discordapp.com/avatars/1/a.png',
    );

    const joined = manager.joinRoom(
      guestSock.socket,
      { code: created.code, nickname: 'GuestPlayer' },
      null,
    );
    if (!joined.ok) throw new Error('Expected join ok');
    expect(joined.state?.participants[1]?.avatarUrl).toBeNull();

    expect(manager.startGame('s-host')).toEqual({ ok: true });
    // Guest resigns -> host wins
    expect(manager.resignGame('s-guest')).toEqual({ ok: true });

    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toEqual([
      {
        userId: 'user-host-uuid',
        gameId: 'checkers',
        outcome: 'win',
        source: 'room',
        roomCode: created.code,
        opponents: ['GuestPlayer'],
        reasonUk: 'GuestPlayer здався',
        gameConfig: {},
      },
    ]);

    manager.dispose();
  });
});
