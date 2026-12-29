import { describe, expect, it } from 'vitest';
import { RoomManager } from '../room-manager';

describe('RoomManager load / stress checks', () => {
  it('creates and cleans up 60 concurrent rooms without leaks', () => {
    const manager = new RoomManager({ emptyRoomTtlMs: 1_000 });
    const roomCodes: string[] = [];

    for (let i = 0; i < 60; i += 1) {
      const mockSocket = {
        id: `sock_${i}`,
        emit: () => true,
        join: () => undefined,
        leave: () => undefined,
      };
      const created = manager.createRoom(mockSocket as never, {
        gameId: i % 2 === 0 ? 'checkers' : 'cities',
        nickname: `Host-${i}`,
        sessionToken: `stress_tok_${i}_000000`,
        turnTimerSec: 0,
        isPublic: false,
      });
      expect(created.ok).toBe(true);
      if (created.ok) {
        roomCodes.push(created.code);
      }
    }

    expect(roomCodes).toHaveLength(60);
    expect(new Set(roomCodes).size).toBe(60);

    for (const roomCode of roomCodes) {
      const closed = manager.forceCloseRoom(roomCode);
      expect(closed).toBe(true);
    }

    for (const roomCode of roomCodes) {
      expect(manager.getRoomStatus(roomCode)).toEqual({ exists: false });
    }
  });
});
