import { describe, expect, it, vi } from 'vitest';
import type { TournamentStateView } from '@boardgame/shared';
import { TournamentManager } from '../tournament-manager';
import type { ParticipantSocket } from '../room-types';
import type {
  MatchStatEntry,
  SupabaseBackendService,
  TournamentTrophyEntry,
} from '../supabase-service';

class FakeSocket implements ParticipantSocket {
  public readonly id: string;
  public latestState: TournamentStateView | null = null;
  public notices: string[] = [];
  public reactions: Array<{ playerId: string; emoji: string }> = [];

  public constructor(id: string) {
    this.id = id;
  }

  public emit(event: string, ...args: unknown[]): boolean {
    if (event === 'tournament:state') {
      this.latestState = args[0] as TournamentStateView;
    } else if (event === 'tournament:notice') {
      const payload = args[0] as { messageUk: string };
      this.notices.push(payload.messageUk);
    } else if (event === 'tournament:reaction') {
      const payload = args[0] as { playerId: string; emoji: string };
      this.reactions.push(payload);
    }
    return true;
  }
}

describe('TournamentManager', () => {
  it('runs a 3-player tournament with a spectator host to a champion', () => {
    const manager = new TournamentManager({
      nextGameDelayMs: 10,
      seriesCompleteDelayMs: 0,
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

    // Фінал сформовано, але він чекає запуску від ведучого
    const pendingFinal = hostSock.latestState!.rounds[1]!.matches[0]!;
    expect(pendingFinal.status).toBe('pending');
    expect(pendingFinal.playerAId).toBeTruthy();
    expect(pendingFinal.playerBId).toBeTruthy();

    // Звичайний гравець не може запустити наступний етап
    expect(manager.startNextStage(p1Sock.id).ok).toBe(false);

    // Ведучий запускає фінал вручну
    expect(manager.startNextStage(hostSock.id).ok).toBe(true);
    const finalMatch = hostSock.latestState!.rounds[1]!.matches[0]!;
    expect(finalMatch.status).toBe('playing');

    // Повторний запуск без готових столів повертає помилку
    expect(manager.startNextStage(hostSock.id).ok).toBe(false);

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
    const manager = new TournamentManager({
      nextGameDelayMs: 15,
      seriesCompleteDelayMs: 0,
    });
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

  it('switches spectator between active tables and persists tournament stats and trophy', () => {
    const recordedMatches: MatchStatEntry[][] = [];
    const recordedTrophies: TournamentTrophyEntry[] = [];
    const mockSupabase: SupabaseBackendService = {
      isEnabled: () => true,
      verifyAuthToken: vi.fn().mockResolvedValue(null),
      recordMatchStats: vi.fn(async (entries) => {
        recordedMatches.push([...entries]);
      }),
      recordTournamentTrophy: vi.fn(async (entry) => {
        recordedTrophies.push(entry);
      }),
    };

    const manager = new TournamentManager({
      nextGameDelayMs: 10,
      seriesCompleteDelayMs: 0,
      supabaseService: mockSupabase,
    });
    const s1 = new FakeSocket('s1');
    const s2 = new FakeSocket('s2');
    const s3 = new FakeSocket('s3');
    const s4 = new FakeSocket('s4');
    const spec = new FakeSocket('spec');

    const created = manager.createTournament(
      s1,
      {
        nickname: 'Олена',
        gameId: 'tictactoe',
        bestOf: 1,
        turnTimerSec: 0,
        hostRole: 'player',
      },
      { userId: 'uid-1', avatarUrl: null },
    );
    if (!created.ok) throw new Error('Expected create ok');

    manager.joinTournament(
      s2,
      { code: created.code, nickname: 'Тарас' },
      { userId: 'uid-2', avatarUrl: null },
    );
    manager.joinTournament(
      s3,
      { code: created.code, nickname: 'Іван' },
      { userId: 'uid-3', avatarUrl: null },
    );
    manager.joinTournament(
      s4,
      { code: created.code, nickname: 'Марія' },
      { userId: 'uid-4', avatarUrl: null },
    );
    manager.joinTournament(spec, {
      code: created.code,
      nickname: 'Глядач',
      preferredRole: 'spectator',
    });

    expect(manager.startTournament(s1.id)).toEqual({ ok: true });

    const round0 = spec.latestState?.rounds[0]?.matches ?? [];
    expect(round0).toHaveLength(2);
    const matchA = round0[0]!;
    const matchB = round0[1]!;

    // Активний гравець не може перемикатися на перегляд іншого столу
    const playerWatchRes = manager.watchMatch(s1.id, { matchId: matchB.id });
    expect(playerWatchRes.ok).toBe(false);

    // Глядач перемикається між 1-м і 2-м столом напряму
    expect(manager.watchMatch(spec.id, { matchId: matchA.id })).toEqual({ ok: true });
    expect(spec.latestState?.me.watchingMatchId).toBe(matchA.id);
    expect(spec.latestState?.activeMatchId).toBe(matchA.id);

    expect(manager.watchMatch(spec.id, { matchId: matchB.id })).toEqual({ ok: true });
    expect(spec.latestState?.me.watchingMatchId).toBe(matchB.id);
    expect(spec.latestState?.activeMatchId).toBe(matchB.id);
    expect(spec.latestState?.rounds[0]?.matches[0]?.spectatorCount).toBe(0);
    expect(spec.latestState?.rounds[0]?.matches[1]?.spectatorCount).toBe(1);

    // Завершуємо обидва півфінали й фінал
    const allSockets = [s1, s2, s3, s4];
    const resignLoser = (match: { playerAId: string | null; playerBId: string | null }) => {
      const loserSock = allSockets.find(
        (sock) => sock.latestState?.me.id === match.playerBId,
      );
      expect(loserSock).toBeDefined();
      expect(manager.resign(loserSock!.id).ok).toBe(true);
    };

    resignLoser(matchA);
    resignLoser(matchB);

    const pendingFinal = spec.latestState?.rounds[1]?.matches[0];
    expect(pendingFinal?.status).toBe('pending');
    expect(manager.startNextStage(s1.id)).toEqual({ ok: true });

    const finalMatch = spec.latestState?.rounds[1]?.matches[0];
    expect(finalMatch?.status).toBe('playing');
    resignLoser(finalMatch!);

    expect(spec.latestState?.status).toBe('finished');
    expect(recordedMatches).toHaveLength(3);
    expect(recordedMatches[0]?.every((e) => e.source === 'tournament')).toBe(true);
    expect(recordedTrophies).toHaveLength(1);
    expect(recordedTrophies[0]).toMatchObject({
      gameId: 'tictactoe',
      tournamentCode: created.code,
      playersCount: 4,
      bestOf: 1,
    });

    manager.dispose();
  });

  it('broadcasts updated game state to both players after each tournament move', () => {
    const manager = new TournamentManager();
    const s1 = new FakeSocket('s1');
    const s2 = new FakeSocket('s2');

    const created = manager.createTournament(s1, {
      nickname: 'Ы',
      gameId: 'durak',
      bestOf: 1,
      turnTimerSec: 60,
      hostRole: 'player',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    manager.joinTournament(s2, { code: created.code, nickname: 'Амбуш' });
    expect(manager.startTournament(s1.id)).toEqual({ ok: true });

    const s1View = s1.latestState?.activeMatchRoom?.gameView as {
      phase: string;
      attackerId: string;
      legalActions: { playableCardIds: string[] };
    };
    const attackerSock = s1View.attackerId === s1.latestState?.me.id ? s1 : s2;
    const defenderSock = attackerSock === s1 ? s2 : s1;
    const attackerView = attackerSock.latestState?.activeMatchRoom?.gameView as {
      legalActions: { playableCardIds: string[] };
    };
    const firstCardId = attackerView.legalActions.playableCardIds[0]!;

    expect(
      manager.applyMove(attackerSock.id, { move: { type: 'attack', cardId: firstCardId } }),
    ).toEqual({ ok: true });

    const defenderViewAfterAttack = defenderSock.latestState?.activeMatchRoom?.gameView as {
      phase: string;
      tablePairs: unknown[];
    };
    expect(defenderViewAfterAttack.phase).toBe('defending');
    expect(defenderViewAfterAttack.tablePairs).toHaveLength(1);

    expect(manager.applyMove(defenderSock.id, { move: { type: 'take' } })).toEqual({ ok: true });

    const defenderViewAfterTake = defenderSock.latestState?.activeMatchRoom?.gameView as {
      phase: string;
    };
    expect(defenderViewAfterTake.phase).not.toBe('defending');

    manager.dispose();
  });

  it('delays transition to the next table so players can see match result', async () => {
    const manager = new TournamentManager({
      nextGameDelayMs: 30,
      seriesCompleteDelayMs: 40,
    });
    const s1 = new FakeSocket('s1');
    const s2 = new FakeSocket('s2');

    const created = manager.createTournament(s1, {
      nickname: 'Аліса',
      gameId: 'tictactoe',
      bestOf: 1,
      turnTimerSec: 0,
      hostRole: 'player',
    });
    if (!created.ok) return;

    manager.joinTournament(s2, { code: created.code, nickname: 'Богдан' });
    manager.startTournament(s1.id);

    expect(manager.resign(s2.id)).toEqual({ ok: true });
    // Одразу після завершення стіл показує результат, а турнір ще не перемикнувся
    expect(s1.latestState?.status).toBe('running');
    expect(s1.latestState?.activeMatchRoom?.status).toBe('finished');
    expect(s1.latestState?.activeMatchRoom?.result?.winnerId).toBe(created.playerId);

    await new Promise((resolve) => setTimeout(resolve, 70));
    expect(s1.latestState?.status).toBe('finished');
    expect(s1.latestState?.championId).toBe(created.playerId);

    manager.dispose();
  });

  it('delivers tournament reactions via shared ReactionPlugin with rate limit', () => {
    const manager = new TournamentManager();
    const s1 = new FakeSocket('s1');
    const s2 = new FakeSocket('s2');

    const created = manager.createTournament(s1, {
      nickname: 'Аліса',
      gameId: 'tictactoe',
      bestOf: 1,
      turnTimerSec: 0,
      hostRole: 'player',
    });
    if (!created.ok) return;

    manager.joinTournament(s2, { code: created.code, nickname: 'Богдан' });
    manager.startTournament(s1.id);

    expect(manager.sendReaction(s1.id, { emoji: '🔥' })).toEqual({ ok: true });
    expect(s1.reactions).toHaveLength(1);
    expect(s2.reactions).toHaveLength(1);
    expect(s2.reactions[0]?.emoji).toBe('🔥');

    // Повторна реакція одразу ж блокується кулдауном плагіна
    const second = manager.sendReaction(s1.id, { emoji: '👏' });
    expect(second.ok).toBe(false);

    manager.dispose();
  });
});
