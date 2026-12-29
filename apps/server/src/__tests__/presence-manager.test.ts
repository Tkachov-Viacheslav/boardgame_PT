import { describe, expect, it, vi } from 'vitest';
import { PresenceManager, type PresenceSocketLike } from '../presence-manager';

function createMockSocket(id: string): PresenceSocketLike & {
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

describe('PresenceManager', () => {
  it('tracks multi-tab online/offline accurately without false offline', () => {
    const manager = new PresenceManager();
    const watcher = createMockSocket('watcher-1');
    const tab1 = createMockSocket('u1-tab1');
    const tab2 = createMockSocket('u1-tab2');

    const initial = manager.subscribe(watcher, ['user-1']);
    expect(initial.ok).toBe(true);
    if (initial.ok) {
      expect(initial.statuses['user-1']?.online).toBe(false);
    }

    // First tab connects -> transitions offline -> online
    manager.registerAuthenticatedSocket(tab1, {
      userId: 'user-1',
      nickname: 'Олена',
      avatarUrl: null,
    });
    expect(manager.isUserOnline('user-1')).toBe(true);
    expect(watcher.emitted).toHaveLength(1);
    expect(watcher.emitted[0]).toEqual({
      event: 'presence:update',
      payload: {
        userId: 'user-1',
        presence: { online: true, roomCode: null, gameId: null, roomStatus: null },
      },
    });

    // Second tab connects -> already online, no duplicate broadcast
    manager.registerAuthenticatedSocket(tab2, {
      userId: 'user-1',
      nickname: 'Олена',
      avatarUrl: null,
    });
    expect(watcher.emitted).toHaveLength(1);

    // First tab closes -> STILL online because tab2 is open
    manager.handleDisconnect('u1-tab1');
    expect(manager.isUserOnline('user-1')).toBe(true);
    expect(watcher.emitted).toHaveLength(1);

    // Last tab closes -> transitions online -> offline
    manager.handleDisconnect('u1-tab2');
    expect(manager.isUserOnline('user-1')).toBe(false);
    expect(watcher.emitted).toHaveLength(2);
    expect(watcher.emitted[1]).toEqual({
      event: 'presence:update',
      payload: {
        userId: 'user-1',
        presence: { online: false, roomCode: null, gameId: null, roomStatus: null },
      },
    });
  });

  it('delivers room invites to all active tabs of online friend and enforces cooldown', () => {
    let nowMs = 10_000;
    const manager = new PresenceManager({
      getRoomInfoByCode: (code) => (code === 'ABC123' ? { code: 'ABC123', gameId: 'checkers' } : null),
      inviteCooldownMs: 5_000,
      now: () => nowMs,
    });

    const sender = createMockSocket('sender-1');
    const receiverTab1 = createMockSocket('recv-1');
    const receiverTab2 = createMockSocket('recv-2');

    manager.registerAuthenticatedSocket(sender, {
      userId: 'user-a',
      nickname: 'Олена',
      avatarUrl: null,
    });
    manager.registerAuthenticatedSocket(receiverTab1, {
      userId: 'user-b',
      nickname: 'Тарас',
      avatarUrl: null,
    });
    manager.registerAuthenticatedSocket(receiverTab2, {
      userId: 'user-b',
      nickname: 'Тарас',
      avatarUrl: null,
    });

    const res1 = manager.sendRoomInvite('sender-1', {
      toUserId: 'user-b',
      roomCode: 'ABC123',
      nickname: 'Олена',
    });
    expect(res1.ok).toBe(true);
    expect(receiverTab1.emitted).toHaveLength(1);
    expect(receiverTab2.emitted).toHaveLength(1);

    // Cooldown active
    const res2 = manager.sendRoomInvite('sender-1', {
      toUserId: 'user-b',
      roomCode: 'ABC123',
    });
    expect(res2.ok).toBe(false);

    // After cooldown expires -> succeeds
    nowMs += 5_001;
    const res3 = manager.sendRoomInvite('sender-1', {
      toUserId: 'user-b',
      roomCode: 'ABC123',
    });
    expect(res3.ok).toBe(true);
  });

  it('rejects invite when recipient is offline', () => {
    const manager = new PresenceManager({
      getRoomInfoByCode: () => ({ code: 'XYZ789', gameId: 'chess' }),
    });
    const sender = createMockSocket('sender-1');
    manager.registerAuthenticatedSocket(sender, {
      userId: 'user-a',
      nickname: 'Олена',
      avatarUrl: null,
    });

    const res = manager.sendRoomInvite('sender-1', {
      toUserId: 'offline-user',
      roomCode: 'XYZ789',
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('USER_OFFLINE');
    }
  });
});
