import { describe, expect, it } from 'vitest';
import type { TournamentStateView } from '@boardgame/shared';
import { TournamentManager } from '../tournament-manager';
import type { ParticipantSocket } from '../room-types';

class FakeSocket implements ParticipantSocket {
  public readonly id: string;
  public latestState: TournamentStateView | null = null;
  public kickedEvents: Array<{ code: string; reasonUk: string }> = [];
  public notices: string[] = [];

  public constructor(id: string) {
    this.id = id;
  }

  public emit(event: string, ...args: unknown[]): boolean {
    if (event === 'tournament:state') {
      this.latestState = args[0] as TournamentStateView;
    } else if (event === 'tournament:kicked') {
      this.kickedEvents.push(args[0] as { code: string; reasonUk: string });
    } else if (event === 'tournament:notice') {
      this.notices.push((args[0] as { messageUk: string }).messageUk);
    }
    return true;
  }
}

describe('TournamentManager edge cases & participants', () => {
  it('supports setRole, kickParticipant, updateNickname, updateSettings, and permission checks', () => {
    const manager = new TournamentManager({ seriesCompleteDelayMs: 0 });
    const host = new FakeSocket('s-host');
    const p1 = new FakeSocket('s-p1');
    const p2 = new FakeSocket('s-p2');

    const created = manager.createTournament(host, {
      nickname: 'Хост',
      gameId: 'tictactoe',
      bestOf: 1,
      turnTimerSec: 0,
      hostRole: 'player',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const j1 = manager.joinTournament(p1, { code: created.code, nickname: 'Аліса' });
    const j2 = manager.joinTournament(p2, { code: created.code, nickname: 'Богдан' });
    if (!j1.ok || !j2.ok) return;

    // Non-host cannot update settings or change another player's role or kick
    expect(manager.updateSettings(p1.id, { bestOf: 3 }).ok).toBe(false);
    expect(manager.setRole(p1.id, { targetPlayerId: j2.playerId, role: 'spectator' }).ok).toBe(false);
    expect(manager.kickParticipant(p1.id, { targetPlayerId: j2.playerId }).ok).toBe(false);

    // Self role change works in lobby
    expect(manager.setRole(p1.id, { targetPlayerId: j1.playerId, role: 'spectator' }).ok).toBe(true);
    expect(p1.latestState?.me.role).toBe('spectator');
    expect(manager.setRole(host.id, { targetPlayerId: j1.playerId, role: 'player' }).ok).toBe(true);
    expect(p1.latestState?.me.role).toBe('player');

    // Host updates settings & participant updates nickname
    expect(
      manager.updateSettings(host.id, {
        gameId: 'checkers',
        bestOf: 3,
        turnTimerSec: 60,
        gameConfig: { giveaway: true },
      }).ok,
    ).toBe(true);
    expect(host.latestState?.gameId).toBe('checkers');
    expect(host.latestState?.bestOf).toBe(3);
    expect(host.latestState?.turnTimerSec).toBe(60);

    expect(manager.updateNickname(p1.id, { nickname: 'Аліса Нова' }).ok).toBe(true);
    expect(
      p1.latestState?.participants.find((p) => p.id === j1.playerId)?.nickname,
    ).toBe('Аліса Нова');
    expect(manager.updateNickname(p1.id, { nickname: '   ' }).ok).toBe(false);

    // Host cannot kick self, can kick p2
    expect(manager.kickParticipant(host.id, { targetPlayerId: created.playerId }).ok).toBe(false);
    expect(manager.kickParticipant(host.id, { targetPlayerId: j2.playerId }).ok).toBe(true);
    expect(p2.kickedEvents).toHaveLength(1);
    expect(host.latestState?.participants.some((p) => p.id === j2.playerId)).toBe(false);

    // Status info reflects lobby state
    const status = manager.getTournamentStatus(created.code);
    expect(status?.status).toBe('lobby');
    expect(status?.gameId).toBe('checkers');

    // Start tournament -> settings/role/kick locked
    expect(manager.startTournament(host.id).ok).toBe(true);
    expect(manager.updateSettings(host.id, { bestOf: 1 }).ok).toBe(false);
    expect(manager.setRole(host.id, { targetPlayerId: j1.playerId, role: 'spectator' }).ok).toBe(false);
    expect(manager.kickParticipant(host.id, { targetPlayerId: j1.playerId }).ok).toBe(false);

    manager.dispose();
  });

  it('reconnects by sessionToken and auto-transfers host after hostTransferDelayMs', async () => {
    const manager = new TournamentManager({
      hostTransferDelayMs: 30,
    });
    const host1 = new FakeSocket('s-host-1');
    const host2 = new FakeSocket('s-host-2');
    const p1 = new FakeSocket('s-p1');

    const created = manager.createTournament(host1, {
      nickname: 'Хост',
      gameId: 'tictactoe',
      bestOf: 1,
      turnTimerSec: 0,
      hostRole: 'player',
    });
    if (!created.ok) return;

    const j1 = manager.joinTournament(p1, { code: created.code, nickname: 'Аліса' });
    if (!j1.ok) return;

    // Missing nickname for fresh join fails
    expect(manager.joinTournament(new FakeSocket('s-anon'), { code: created.code }).ok).toBe(false);

    // Host disconnects and reconnects with same sessionToken before timeout -> stays host
    manager.handleDisconnect(host1.id);
    const reconnected = manager.joinTournament(host2, {
      code: created.code,
      sessionToken: created.sessionToken,
    });
    expect(reconnected.ok).toBe(true);
    expect(host2.latestState?.me.isHost).toBe(true);

    // Host disconnects and stays offline -> host transfers to p1
    manager.handleDisconnect(host2.id);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(p1.latestState?.me.isHost).toBe(true);

    manager.dispose();
  });

  it('handles draw offers, rejections, and hostForfeitMatch during an active match', () => {
    const manager = new TournamentManager({ seriesCompleteDelayMs: 0, nextGameDelayMs: 10 });
    const host = new FakeSocket('s-host');
    const p1 = new FakeSocket('s-p1');
    const p2 = new FakeSocket('s-p2');

    const created = manager.createTournament(host, {
      nickname: 'Суддя',
      gameId: 'tictactoe',
      bestOf: 1,
      turnTimerSec: 0,
      hostRole: 'spectator',
    });
    if (!created.ok) return;

    const j1 = manager.joinTournament(p1, { code: created.code, nickname: 'Аліса' });
    const j2 = manager.joinTournament(p2, { code: created.code, nickname: 'Богдан' });
    if (!j1.ok || !j2.ok) return;

    expect(manager.startTournament(host.id).ok).toBe(true);
    const matchId = host.latestState!.rounds[0]!.matches[0]!.id;

    // Offer and decline draw
    expect(manager.offerDraw(p1.id).ok).toBe(true);
    expect(p2.latestState?.activeMatchRoom?.drawOffer?.fromPlayerId).toBe(j1.playerId);
    expect(manager.respondDraw(p2.id, { accept: false }).ok).toBe(true);
    expect(p2.latestState?.activeMatchRoom?.drawOffer).toBeNull();

    // Non-host cannot forfeit a match
    expect(
      manager.hostForfeitMatch(p1.id, { matchId, winnerId: j1.playerId }).ok,
    ).toBe(false);

    // Host awards technical win to p2
    expect(
      manager.hostForfeitMatch(host.id, { matchId, winnerId: j2.playerId }).ok,
    ).toBe(true);
    expect(host.latestState?.status).toBe('finished');
    expect(host.latestState?.championId).toBe(j2.playerId);

    manager.dispose();
  });
});
