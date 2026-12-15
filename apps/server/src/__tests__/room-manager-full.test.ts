import { describe, expect, it } from 'vitest';
import { RoomManager } from '../room-manager';
import type { ParticipantSocket } from '../room-types';

function makeSocket(id: string): ParticipantSocket {
  return {
    id,
    emit: () => {},
  };
}

describe('RoomManager full action delegation & limits', () => {
  it('enforces maxRooms, lists public rooms with limit, and rejects actions from unbound sockets', () => {
    const manager = new RoomManager({ maxRooms: 2, emptyRoomTtlMs: 30 });
    const s1 = makeSocket('s1');
    const s2 = makeSocket('s2');
    const s3 = makeSocket('s3');
    const unbound = makeSocket('unbound');

    // Unbound socket actions all return NOT_IN_ROOM
    expect(manager.startGame(unbound.id).ok).toBe(false);
    expect(manager.restartGame(unbound.id).ok).toBe(false);
    expect(manager.rematchGame(unbound.id).ok).toBe(false);
    expect(manager.respondRematch(unbound.id, { accept: true }).ok).toBe(false);
    expect(manager.applyMove(unbound.id, { move: {} }).ok).toBe(false);
    expect(manager.resignGame(unbound.id).ok).toBe(false);
    expect(manager.offerDraw(unbound.id).ok).toBe(false);
    expect(manager.respondDraw(unbound.id, { accept: true }).ok).toBe(false);
    expect(manager.togglePause(unbound.id).ok).toBe(false);
    expect(manager.forceSkip(unbound.id).ok).toBe(false);
    expect(manager.setRole(unbound.id, { targetPlayerId: 'x', role: 'player' }).ok).toBe(false);
    expect(manager.transferHost(unbound.id, { targetPlayerId: 'x' }).ok).toBe(false);
    expect(manager.kickParticipant(unbound.id, { targetPlayerId: 'x' }).ok).toBe(false);
    expect(manager.updateSettings(unbound.id, { turnTimerSec: 30 }).ok).toBe(false);
    expect(manager.updateNickname(unbound.id, { nickname: 'Test' }).ok).toBe(false);
    expect(manager.selectTeam(unbound.id, { teamIndex: 0 }).ok).toBe(false);
    expect(manager.toggleNextGameQueue(unbound.id).ok).toBe(false);
    expect(manager.draftNextPlayers(unbound.id).ok).toBe(false);
    expect(manager.sendReaction(unbound.id, { emoji: '🔥' }).ok).toBe(false);

    const r1 = manager.createRoom(s1, {
      nickname: 'Аліса',
      gameId: 'tictactoe',
      turnTimerSec: 30,
      isPublic: true,
    });
    const r2 = manager.createRoom(s2, {
      nickname: 'Богдан',
      gameId: 'checkers',
      turnTimerSec: 0,
      isPublic: true,
    });
    expect(r1.ok && r2.ok).toBe(true);
    expect(manager.listPublicRooms(1)).toHaveLength(1);
    expect(manager.listPublicRooms()).toHaveLength(2);

    // 3rd room hits maxRooms
    const r3 = manager.createRoom(s3, {
      nickname: 'Віктор',
      gameId: 'tictactoe',
      turnTimerSec: 0,
    });
    expect(r3.ok).toBe(false);
    if (!r3.ok) expect(r3.code).toBe('MAX_ROOMS_REACHED');

    expect(manager.getRoomStatus('ZZZZZZ')).toEqual({ exists: false });

    manager.dispose();
  });

  it('delegates pause, forceSkip, draw, resign, rematch, restart, team, queue, transferHost, and cleanup', async () => {
    const manager = new RoomManager({ emptyRoomTtlMs: 30 });
    const s1 = makeSocket('s1');
    const s2 = makeSocket('s2');
    const s3 = makeSocket('s3');

    const created = manager.createRoom(s1, {
      nickname: 'Аліса',
      gameId: 'tictactoe',
      turnTimerSec: 30,
      gameConfig: { variant: 'classic' },
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const j2 = manager.joinRoom(s2, { code: created.code, nickname: 'Богдан' });
    const j3 = manager.joinRoom(s3, {
      code: created.code,
      nickname: 'Глядач',
      preferredRole: 'spectator',
    });
    expect(j2.ok && j3.ok).toBe(true);
    if (!j2.ok || !j3.ok) return;

    expect(manager.updateNickname(s2.id, { nickname: 'Богдан 2' }).ok).toBe(true);
    expect(manager.updateSettings(s1.id, { turnTimerSec: 60 }).ok).toBe(true);
    expect(manager.sendReaction(s1.id, { emoji: '👏' }).ok).toBe(true);
    expect(manager.toggleNextGameQueue(s3.id).ok).toBe(true);

    // Start match -> pause -> unpause -> forceSkip -> draw offer/decline -> resign
    expect(manager.startGame(s1.id).ok).toBe(true);
    expect(manager.togglePause(s1.id).ok).toBe(true);
    expect(manager.togglePause(s1.id).ok).toBe(true);
    expect(manager.forceSkip(s1.id).ok).toBe(true);

    expect(manager.offerDraw(s1.id).ok).toBe(true);
    expect(manager.respondDraw(s2.id, { accept: false }).ok).toBe(true);
    expect(manager.resignGame(s2.id).ok).toBe(true);

    // Rematch offer & accept -> then restart back to lobby
    expect(manager.rematchGame(s1.id).ok).toBe(true);
    expect(manager.respondRematch(s2.id, { accept: true }).ok).toBe(true);
    expect(manager.restartGame(s1.id).ok).toBe(true);

    // Draft next players, transfer host, kick spectator, switch to durak teamMode
    expect(manager.draftNextPlayers(s1.id).ok).toBe(true);
    expect(manager.transferHost(s1.id, { targetPlayerId: j2.playerId }).ok).toBe(true);
    expect(manager.kickParticipant(s2.id, { targetPlayerId: j3.playerId }).ok).toBe(true);

    // Durak teamMode selectTeam
    expect(
      manager.updateSettings(s2.id, {
        gameId: 'durak',
        gameConfig: { teamMode: true },
      }).ok,
    ).toBe(true);
    expect(manager.selectTeam(s2.id, { teamIndex: 1 }).ok).toBe(true);

    // Everyone leaves -> room gets garbage-collected after emptyRoomTtlMs
    manager.leaveRoom(s1.id);
    manager.leaveRoom(s2.id);
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(manager.getActiveRoomCount()).toBe(0);

    manager.dispose();
  });
});
