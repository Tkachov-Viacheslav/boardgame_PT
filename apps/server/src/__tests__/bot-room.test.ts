import { describe, expect, it, vi } from 'vitest';
import type { RoomStateView } from '@boardgame/shared';
import { RoomSession } from '../room-session';
import type { MatchStatEntry } from '../supabase-service';
import type { ParticipantSocket } from '../room-types';

function createMockSocket(id: string): ParticipantSocket & { lastState: RoomStateView | null } {
  const sock: ParticipantSocket & { lastState: RoomStateView | null } = {
    id,
    lastState: null,
    emit(event, payload) {
      if (event === 'room:state') {
        sock.lastState = payload as RoomStateView;
      }
      return true;
    },
  };
  return sock;
}

describe('RoomSession bot lifecycle and orchestration', () => {
  it('allows host to add, update, and remove bots, and blocks unsupported games', () => {
    const hostSocket = createMockSocket('sock-host');
    const room = new RoomSession({
      code: 'BOT123',
      gameId: 'chess',
      turnTimerSec: 60,
      hostNickname: 'Олег',
      hostSocket,
      botMoveDelayMs: 5,
    });

    const hostId = room.getHostId();
    const addRes = room.addBot(hostId, { difficulty: 'medium' });
    expect(addRes.ok).toBe(true);

    const state1 = room.getStateForParticipant(hostId);
    const bot = state1.participants.find((p) => p.isBot);
    expect(bot).toBeDefined();
    expect(bot?.botDifficulty).toBe('medium');
    expect(bot?.isConnected).toBe(true);
    // Боти не рахуються як живі підключення для TTL порожньої кімнати
    expect(room.getConnectedCount()).toBe(1);

    // Оновлюємо складність бота
    const updRes = room.updateBot(hostId, { targetPlayerId: bot!.id, difficulty: 'hard' });
    expect(updRes.ok).toBe(true);
    const state2 = room.getStateForParticipant(hostId);
    const updatedBot = state2.participants.find((p) => p.id === bot!.id);
    expect(updatedBot?.botDifficulty).toBe('hard');

    // Не можна передати хоста або перевести у глядачі
    expect(room.transferHost(hostId, bot!.id).ok).toBe(false);
    expect(room.setRole(hostId, bot!.id, 'spectator').ok).toBe(false);

    // Перемикання на гру без ботів (investigation) прибирає ботів
    const switchRes = room.updateSettings(hostId, { gameId: 'investigation' });
    expect(switchRes.ok).toBe(true);
    expect(room.getStateForParticipant(hostId).participants.some((p) => p.isBot)).toBe(false);
    expect(room.addBot(hostId, { difficulty: 'hard' }).ok).toBe(false);

    room.dispose();
  });

  it('plays turns automatically with bot and auto-accepts rematch', async () => {
    const hostSocket = createMockSocket('sock-host-2');
    const room = new RoomSession({
      code: 'BOT456',
      gameId: 'tictactoe',
      turnTimerSec: 0,
      hostNickname: 'Анна',
      hostSocket,
      botMoveDelayMs: 10,
    });

    const hostId = room.getHostId();
    expect(room.addBot(hostId, { difficulty: 'hard' }).ok).toBe(true);
    expect(room.startGame(hostId).ok).toBe(true);

    // Хост робить хід за X
    expect(room.applyMove(hostId, { type: 'place', row: 0, col: 0 }).ok).toBe(true);

    // Зачекаємо поки бот відповість за O
    await new Promise((resolve) => setTimeout(resolve, 60));

    const view = room.getStateForParticipant(hostId).gameView as {
      board: Array<Array<'X' | 'O' | null>>;
    };
    const oCount = view.board.flat().filter((cell) => cell === 'O').length;
    expect(oCount).toBe(1);

    // Здаємося і перевіряємо миттєвий реванш (бот автоматично погоджується)
    expect(room.resignGame(hostId).ok).toBe(true);
    expect(room.getStatus()).toBe('finished');

    const rematchRes = room.rematchGame(hostId);
    expect(rematchRes.ok).toBe(true);
    expect(room.getStatus()).toBe('playing');

    room.dispose();
  });

  it('persists profile match stats ONLY for wins against hard bots', () => {
    const persisted: MatchStatEntry[][] = [];
    const onPersist = vi.fn((entries: MatchStatEntry[]) => {
      persisted.push(entries);
    });

    // 1. Поразка проти hard бота -> НЕ записується
    const sock1 = createMockSocket('s1');
    const room1 = new RoomSession({
      code: 'STAT01',
      gameId: 'tictactoe',
      turnTimerSec: 0,
      hostNickname: 'Гравець',
      hostSocket: sock1,
      hostUserId: 'user-1',
      botMoveDelayMs: 500,
      onPersistMatchStats: onPersist,
    });
    const h1 = room1.getHostId();
    room1.addBot(h1, { difficulty: 'hard' });
    room1.startGame(h1);
    room1.resignGame(h1); // людина програла hard боту
    expect(persisted.length).toBe(0);
    room1.dispose();

    // 2. Перемога проти easy бота -> НЕ записується
    const sock2 = createMockSocket('s2');
    const room2 = new RoomSession({
      code: 'STAT02',
      gameId: 'tictactoe',
      turnTimerSec: 0,
      hostNickname: 'Гравець',
      hostSocket: sock2,
      hostUserId: 'user-1',
      botMoveDelayMs: 500,
      onPersistMatchStats: onPersist,
    });
    const h2 = room2.getHostId();
    room2.addBot(h2, { difficulty: 'easy' });
    const bot2 = room2.getStateForParticipant(h2).participants.find((p) => p.isBot)!;
    room2.startGame(h2);
    room2.kickParticipant(h2, bot2.id); // технічна перемога над easy ботом
    expect(persisted.length).toBe(0);
    room2.dispose();

    // 3. Перемога проти hard бота -> ЗАПИСУЄТЬСЯ
    const sock3 = createMockSocket('s3');
    const room3 = new RoomSession({
      code: 'STAT03',
      gameId: 'tictactoe',
      turnTimerSec: 0,
      hostNickname: 'Гравець',
      hostSocket: sock3,
      hostUserId: 'user-1',
      botMoveDelayMs: 500,
      onPersistMatchStats: onPersist,
    });
    const h3 = room3.getHostId();
    room3.addBot(h3, { difficulty: 'hard' });
    const bot3 = room3.getStateForParticipant(h3).participants.find((p) => p.isBot)!;
    room3.startGame(h3);
    // Виграємо через видалення (або завершення): проте в removeActivePlayer бот вже видалений з roster!
    // Тож змоделюємо реальну перемогу у Хрестики-нулики:
    room3.applyMove(h3, { type: 'place', row: 0, col: 0 });
    room3.applyMove(bot3.id, { type: 'place', row: 1, col: 0 });
    room3.applyMove(h3, { type: 'place', row: 0, col: 1 });
    room3.applyMove(bot3.id, { type: 'place', row: 1, col: 1 });
    room3.applyMove(h3, { type: 'place', row: 0, col: 2 });
    expect(room3.getStatus()).toBe('finished');
    expect(persisted.length).toBe(1);
    expect(persisted[0]![0]?.outcome).toBe('win');
    expect(persisted[0]![0]?.userId).toBe('user-1');
    room3.dispose();
  });
});
