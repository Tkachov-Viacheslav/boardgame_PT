import { describe, expect, it } from 'vitest';
import { RoomManager } from '../room-manager';
import { loadSmishnoDeckFromDisk, resolveSmishnoDeckDir } from '../smishno-deck';
import type { ParticipantSocket } from '../room-types';

function createStubSocket(id: string): ParticipantSocket {
  return {
    id,
    emit: () => {},
  };
}

describe('smishno server deck & room minPlayers', () => {
  it('loads black.txt and white.txt from apps/server/data/smishno-hrishno', () => {
    const dir = resolveSmishnoDeckDir();
    expect(dir).not.toBeNull();
    const deck = loadSmishnoDeckFromDisk(dir ?? undefined);
    expect(deck.black.length).toBeGreaterThanOrEqual(15);
    expect(deck.white.length).toBeGreaterThanOrEqual(45);
  });

  it('allows starting fortune mode with 1 player but requires 3+ players in classic mode', () => {
    const manager = new RoomManager();

    const fortuneJoin = manager.createRoom(createStubSocket('s1'), {
      nickname: 'Аліса',
      gameId: 'smishno',
      turnTimerSec: 0,
      gameConfig: { mode: 'fortune' },
    });
    expect(fortuneJoin.ok).toBe(true);
    if (!fortuneJoin.ok) throw new Error('Fortune room create failed');
    const fortuneRoom = manager.getRoom(fortuneJoin.code)!;
    expect(fortuneRoom.startGame(fortuneJoin.playerId).ok).toBe(true);

    const classicJoin = manager.createRoom(createStubSocket('s2'), {
      nickname: 'Богдан',
      gameId: 'smishno',
      turnTimerSec: 0,
      gameConfig: { mode: 'classic' },
    });
    expect(classicJoin.ok).toBe(true);
    if (!classicJoin.ok) throw new Error('Classic room create failed');

    const classicRoom = manager.getRoom(classicJoin.code)!;
    manager.joinRoom(createStubSocket('s3'), {
      code: classicJoin.code,
      nickname: 'Віктор',
    });

    const failStart = classicRoom.startGame(classicJoin.playerId);
    expect(failStart.ok).toBe(false);
    if (!failStart.ok) {
      expect(failStart.code).toBe('INVALID_PLAYER_COUNT');
    }

    manager.joinRoom(createStubSocket('s4'), {
      code: classicJoin.code,
      nickname: 'Галина',
    });
    expect(classicRoom.startGame(classicJoin.playerId).ok).toBe(true);

    manager.dispose();
  });
});
