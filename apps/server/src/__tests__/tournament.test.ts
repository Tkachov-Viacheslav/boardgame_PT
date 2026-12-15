import { describe, expect, it } from 'vitest';
import type { TournamentStateView } from '@boardgame/shared';
import { TournamentManager } from '../tournament-manager';
import type { ParticipantSocket } from '../room-types';

class FakeSocket implements ParticipantSocket {
  public readonly id: string;
  public latestState: TournamentStateView | null = null;
  public notices: string[] = [];

  public constructor(id: string) {
    this.id = id;
  }

  public emit(event: string, ...args: unknown[]): boolean {
    if (event === 'tournament:state') {
      this.latestState = args[0] as TournamentStateView;
    } else if (event === 'tournament:notice') {
      const payload = args[0] as { messageUk: string };
      this.notices.push(payload.messageUk);
    }
    return true;
  }
}

describe('TournamentManager', () => {
  it('runs a 3-player tournament with a spectator host to a champion', () => {
    const manager = new TournamentManager({
      nextGameDelayMs: 10,
      disconnectForfeitMs: 500,
    });

    const hostSock = new FakeSocket('s-host');
    const p1Sock = new FakeSocket('s-p1');
    const p2Sock = new FakeSocket('s-p2');
    const p3Sock = new FakeSocket('s-p3');

    const created = manager.createTournament(hostSock, {
      nickname: 'Організатор',
      gameId: 'tictactoe',
      bestOf: 1,
      turnTimerSec: 0,
      hostRole: 'spectator',
      gameConfig: { variant: 'classic' },
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const code = created.code;
    expect(hostSock.latestState?.me.role).toBe('spectator');
    expect(hostSock.latestState?.me.isHost).toBe(true);

    const j1 = manager.joinTournament(p1Sock, { code, nickname: 'Аліса' });
    const j2 = manager.joinTournament(p2Sock, { code, nickname: 'Богдан' });
    const j3 = manager.joinTournament(p3Sock, { code, nickname: 'Віктор' });
    expect(j1.ok && j2.ok && j3.ok).toBe(true);

    const started = manager.startTournament(hostSock.id);
    expect(started.ok).toBe(true);
    expect(hostSock.latestState?.status).toBe('running');
    expect(hostSock.latestState?.rounds).toHaveLength(2);

    const round0 = hostSock.latestState!.rounds[0]!;
    expect(round0.matches.filter((m) => m.status === 'bye')).toHaveLength(1);
    const activeMatch = round0.matches.find((m) => m.status === 'playing');
    expect(activeMatch).toBeTruthy();

    // Хост-наглядач підключається до перегляду активного матчу
    const watchRes = manager.watchMatch(hostSock.id, { matchId: activeMatch!.id });
    expect(watchRes.ok).toBe(true);
    expect(hostSock.latestState?.activeMatchId).toBe(activeMatch!.id);
    expect(hostSock.latestState?.activeMatchRoom?.me.role).toBe('spectator');

    // Один з гравців півфіналу здається → інший проходить у фінал
    const socketsById = new Map<string, FakeSocket>([
      [j1.ok ? j1.playerId : '', p1Sock],
      [j2.ok ? j2.playerId : '', p2Sock],
      [j3.ok ? j3.playerId : '', p3Sock],
    ]);

    const semiLoserSock = socketsById.get(activeMatch!.playerBId!)!;
    const resignSemi = manager.resign(semiLoserSock.id);
    expect(resignSemi.ok).toBe(true);

    // Фінал автоматично стартував
    const finalMatch = hostSock.latestState!.rounds[1]!.matches[0]!;
    expect(finalMatch.status).toBe('playing');
    expect(finalMatch.playerAId).toBeTruthy();
    expect(finalMatch.playerBId).toBeTruthy();

    // Завершуємо фінал здачею одного з фіналістів
    const finalWinnerId = finalMatch.playerAId!;
    const finalLoserSock = socketsById.get(finalMatch.playerBId!)!;
    expect(manager.resign(finalLoserSock.id).ok).toBe(true);

    expect(hostSock.latestState?.status).toBe('finished');
    expect(hostSock.latestState?.championId).toBe(finalWinnerId);

    // Рестарт повертає в лобі
    expect(manager.restartTournament(hostSock.id).ok).toBe(true);
    expect(hostSock.latestState?.status).toBe('lobby');
    expect(hostSock.latestState?.championId).toBeNull();

    manager.dispose();
  });

  it('auto-forfeits a player who leaves during a running tournament', () => {
    const manager = new TournamentManager({ nextGameDelayMs: 10 });
    const s1 = new FakeSocket('s1');
    const s2 = new FakeSocket('s2');

    const created = manager.createTournament(s1, {
      nickname: 'Гравець 1',
      gameId: 'tictactoe',
      bestOf: 3,
      turnTimerSec: 0,
      hostRole: 'player',
      gameConfig: { variant: 'classic' },
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const j2 = manager.joinTournament(s2, { code: created.code, nickname: 'Гравець 2' });
    expect(j2.ok).toBe(true);
    if (!j2.ok) return;

    expect(manager.startTournament(s1.id).ok).toBe(true);
    expect(s1.latestState?.status).toBe('running');

    // Гравець 2 виходить із турніру → Гравець 1 одразу стає чемпіоном (технічна перемога)
    manager.leaveTournament(s2.id);
    expect(s1.latestState?.status).toBe('finished');
    expect(s1.latestState?.championId).toBe(created.playerId);
    expect(s1.latestState?.rounds[0]?.matches[0]?.isForfeit).toBe(true);

    manager.dispose();
  });

  it('auto-forfeits a disconnected player after disconnectForfeitMs', async () => {
    const manager = new TournamentManager({
      nextGameDelayMs: 10,
      disconnectForfeitMs: 40,
    });
    const s1 = new FakeSocket('s1');
    const s2 = new FakeSocket('s2');

    const created = manager.createTournament(s1, {
      nickname: 'Гравець 1',
      gameId: 'tictactoe',
      bestOf: 1,
      turnTimerSec: 0,
      hostRole: 'player',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    manager.joinTournament(s2, { code: created.code, nickname: 'Гравець 2' });
    manager.startTournament(s1.id);

    manager.handleDisconnect(s2.id);
    expect(s1.latestState?.rounds[0]?.matches[0]?.disconnectDeadlineMs).toBeTruthy();

    await new Promise((resolve) => setTimeout(resolve, 90));
    expect(s1.latestState?.status).toBe('finished');
    expect(s1.latestState?.championId).toBe(created.playerId);

    manager.dispose();
  });

  it('supports Bo3 series requiring 2 wins', async () => {
    const manager = new TournamentManager({ nextGameDelayMs: 15 });
    const s1 = new FakeSocket('s1');
    const s2 = new FakeSocket('s2');

    const created = manager.createTournament(s1, {
      nickname: 'Гравець 1',
      gameId: 'tictactoe',
      bestOf: 3,
      turnTimerSec: 0,
      hostRole: 'player',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    manager.joinTournament(s2, { code: created.code, nickname: 'Гравець 2' });
    manager.startTournament(s1.id);

    // Партія 1: s2 здається → рахунок 1:0, матч ще триває
    expect(manager.resign(s2.id).ok).toBe(true);
    expect(s1.latestState?.status).toBe('running');

    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(s1.latestState?.rounds[0]?.matches[0]?.gameNumber).toBe(2);

    // Партія 2: s2 здається → рахунок 2:0, серія завершена!
    expect(manager.resign(s2.id).ok).toBe(true);
    expect(s1.latestState?.status).toBe('finished');
    expect(s1.latestState?.championId).toBe(created.playerId);

    manager.dispose();
  });
});
