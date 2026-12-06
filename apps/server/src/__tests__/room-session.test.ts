import type { RoomNoticeEvent, RoomReactionEvent, RoomStateView } from '@boardgame/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RoomManager } from '../room-manager';
import { RoomSession } from '../room-session';
import type { ParticipantSocket } from '../room-types';
import { registerMockPlugins } from './mock-plugin';

interface MockSocketBundle {
  socket: ParticipantSocket;
  states: RoomStateView[];
  notices: RoomNoticeEvent[];
  reactions: RoomReactionEvent[];
}

function createMockSocket(id: string): MockSocketBundle {
  const states: RoomStateView[] = [];
  const notices: RoomNoticeEvent[] = [];
  const reactions: RoomReactionEvent[] = [];

  const socket: ParticipantSocket = {
    id,
    emit(event, ...args) {
      if (event === 'room:state') states.push(args[0] as RoomStateView);
      if (event === 'room:notice') notices.push(args[0] as RoomNoticeEvent);
      if (event === 'room:reaction') reactions.push(args[0] as RoomReactionEvent);
      return true;
    },
  };

  return { socket, states, notices, reactions };
}

describe('RoomSession & RoomManager', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T12:00:00.000Z'));
    registerMockPlugins();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('creates room, seats players up to maxPlayers, and reconnects via sessionToken without nickname', () => {
    const s1 = createMockSocket('s1');
    const s2 = createMockSocket('s2');
    const s3 = createMockSocket('s3');
    const s2Re = createMockSocket('s2-re');

    const room = new RoomSession({
      code: 'ABC123',
      gameId: 'checkers',
      turnTimerSec: 30,
      hostNickname: 'Олена',
      hostSocket: s1.socket,
    });

    const missingNick = room.join({ socket: s2.socket });
    expect(missingNick).toEqual({
      ok: false,
      code: 'NICKNAME_REQUIRED',
      errorUk: 'Введіть нікнейм для входу в кімнату',
    });

    const p2 = room.join({ socket: s2.socket, nickname: 'Іван' });
    expect(p2.ok).toBe(true);
    if (!p2.ok) throw new Error('Expected join ok');
    expect(p2.state?.me.role).toBe('player');

    // Checkers maxPlayers = 2 -> 3rd participant becomes spectator
    const p3 = room.join({ socket: s3.socket, nickname: 'Глядач' });
    expect(p3.ok).toBe(true);
    if (!p3.ok) throw new Error('Expected join ok');
    expect(p3.state?.me.role).toBe('spectator');

    // Disconnect & auto-reconnect p2 using ONLY sessionToken (no nickname)
    room.disconnectSocket('s2');
    expect(room.getStateForParticipant(p2.playerId).participants.find((p) => p.id === p2.playerId)?.isConnected).toBe(false);

    const reconnected = room.join({ socket: s2Re.socket, sessionToken: p2.sessionToken });
    expect(reconnected.ok).toBe(true);
    if (!reconnected.ok) throw new Error('Expected reconnect ok');
    expect(reconnected.playerId).toBe(p2.playerId);
    expect(reconnected.state?.me.role).toBe('player');
    expect(reconnected.state?.participants.find((p) => p.id === p2.playerId)?.isConnected).toBe(true);

    room.dispose();
  });

  it('handles lobby & mid-game setRole, pause blocking moves, and forceSkip', () => {
    const s1 = createMockSocket('s1');
    const s2 = createMockSocket('s2');
    const s3 = createMockSocket('s3');

    const room = new RoomSession({
      code: 'DUR123',
      gameId: 'durak',
      turnTimerSec: 30,
      hostNickname: 'Хост',
      hostSocket: s1.socket,
    });
    const hostId = room.getHostId();
    const j2 = room.join({ socket: s2.socket, nickname: 'Гравець2' });
    const j3 = room.join({ socket: s3.socket, nickname: 'Глядач', preferredRole: 'spectator' });
    if (!j2.ok || !j3.ok) throw new Error('Join failed');

    // Lobby: spectator -> player, then player -> spectator with clean compacted seats
    expect(room.setRole(hostId, j3.playerId, 'player')).toEqual({ ok: true });
    expect(room.setRole(hostId, j2.playerId, 'spectator')).toEqual({ ok: true });
    const lobbyPlayers = room
      .getStateForParticipant(hostId)
      .participants.filter((p) => p.role === 'player');
    expect(lobbyPlayers.map((p) => p.seatIndex)).toEqual([0, 1]);

    // Start game with Host & j3
    expect(room.startGame(hostId)).toEqual({ ok: true });
    expect(room.getStatus()).toBe('playing');

    // Mid-game: spectator -> player must be blocked
    const addMidGame = room.setRole(hostId, j2.playerId, 'player');
    expect(addMidGame).toEqual({
      ok: false,
      code: 'CANNOT_ADD_PLAYER_MID_GAME',
      errorUk: 'Не можна додати гравця під час активної партії',
    });

    // Pause blocks moves and freezes timer
    vi.advanceTimersByTime(10_000);
    expect(room.togglePause(hostId)).toEqual({ ok: true });
    expect(room.applyMove(hostId, { type: 'step' })).toEqual({
      ok: false,
      code: 'GAME_PAUSED',
      errorUk: 'Гра зараз на паузі',
    });
    expect(room.getStateForParticipant(hostId).timer.paused).toBe(true);
    expect(room.getStateForParticipant(hostId).timer.remainingMs).toBe(20_000);

    // Resume & forceSkip
    expect(room.togglePause(hostId)).toEqual({ ok: true });
    expect(room.forceSkip(hostId)).toEqual({ ok: true });
    expect(s1.notices.some((n) => n.type === 'warning')).toBe(true);
    expect(room.getStateForParticipant(hostId).timer.targetPlayerId).toBe(j3.playerId);

    // Mid-game: player -> spectator calls handlePlayerRemoved and finishes 2-player match
    expect(room.setRole(hostId, j3.playerId, 'spectator')).toEqual({ ok: true });
    expect(room.getStatus()).toBe('finished');
    expect(room.getResult()?.winnerId).toBe(hostId);

    room.dispose();
  });

  it('auto-transfers host after 90s disconnect and cancels if host reconnects earlier', () => {
    const s1 = createMockSocket('s1');
    const s1Re = createMockSocket('s1-re');
    const s2 = createMockSocket('s2');
    const s3 = createMockSocket('s3');

    const room = new RoomSession({
      code: 'HST900',
      gameId: 'durak',
      turnTimerSec: 0,
      hostNickname: 'Хост',
      hostSocket: s1.socket,
      hostSessionToken: 'tok-host',
    });
    const hostId = room.getHostId();
    const spec = room.join({ socket: s3.socket, nickname: 'Глядач', preferredRole: 'spectator' });
    const player = room.join({ socket: s2.socket, nickname: 'Гравець2' });
    if (!spec.ok || !player.ok) throw new Error('Join failed');

    // Disconnect host, advance 89s, reconnect -> host stays host
    room.disconnectSocket('s1');
    vi.advanceTimersByTime(89_000);
    expect(room.getHostId()).toBe(hostId);
    room.join({ socket: s1Re.socket, sessionToken: 'tok-host' });
    vi.advanceTimersByTime(5_000);
    expect(room.getHostId()).toBe(hostId);

    // Disconnect host again, wait full 90s -> transfers to connected player (preferred over spectator)
    room.disconnectSocket('s1-re');
    vi.advanceTimersByTime(90_000);
    expect(room.getHostId()).toBe(player.playerId);
    expect(s2.notices.some((n) => n.messageUk.includes('Права хоста автоматично передано'))).toBe(
      true,
    );

    room.dispose();
  });

  it('enforces 2-second reaction anti-spam cooldown', () => {
    const s1 = createMockSocket('s1');
    const room = new RoomSession({
      code: 'RCT111',
      gameId: 'checkers',
      turnTimerSec: 0,
      hostNickname: 'Хост',
      hostSocket: s1.socket,
    });
    const hostId = room.getHostId();

    expect(room.sendReaction(hostId, '🔥')).toEqual({ ok: true });
    expect(s1.reactions).toHaveLength(1);

    vi.advanceTimersByTime(1_999);
    expect(room.sendReaction(hostId, '👏')).toEqual({
      ok: false,
      code: 'RATE_LIMITED',
      errorUk: 'Зачекайте 2 секунди перед наступною реакцією',
    });

    vi.advanceTimersByTime(1);
    expect(room.sendReaction(hostId, '👏')).toEqual({ ok: true });
    expect(s1.reactions).toHaveLength(2);

    room.dispose();
  });

  it('cleans up empty rooms after 15 minutes in RoomManager and cancels GC on reconnect', () => {
    const manager = new RoomManager();
    const s1 = createMockSocket('s1');
    const s1Re = createMockSocket('s1-re');

    const created = manager.createRoom(s1.socket, {
      nickname: 'Хост',
      gameId: 'checkers',
      turnTimerSec: 30,
    });
    if (!created.ok) throw new Error('Create failed');
    expect(manager.getActiveRoomCount()).toBe(1);

    // Disconnect -> empty timer starts, reconnect at 14m cancels GC
    manager.handleDisconnect('s1');
    vi.advanceTimersByTime(14 * 60 * 1000);
    expect(manager.getActiveRoomCount()).toBe(1);

    const rejoined = manager.joinRoom(s1Re.socket, {
      code: created.code,
      sessionToken: created.sessionToken,
    });
    expect(rejoined.ok).toBe(true);

    vi.advanceTimersByTime(20 * 60 * 1000);
    expect(manager.getActiveRoomCount()).toBe(1);

    // Disconnect again -> cleaned up at exact 15 minutes (900_000 ms)
    manager.handleDisconnect('s1-re');
    vi.advanceTimersByTime(15 * 60 * 1000 - 1);
    expect(manager.getActiveRoomCount()).toBe(1);

    vi.advanceTimersByTime(1);
    expect(manager.getActiveRoomCount()).toBe(0);

    manager.dispose();
  });
});
