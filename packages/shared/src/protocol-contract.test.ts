import { describe, expect, it } from 'vitest';
import { CLIENT_EVENT_SCHEMAS } from './protocol.js';
import { GAME_IDS } from './types.js';
import { codenamesPlugin } from './games/codenames/index.js';

describe('Protocol contract tests', () => {
  it('exposes Zod schemas for all critical room and tournament events', () => {
    const requiredEvents = [
      'room:create',
      'room:join',
      'room:leave',
      'game:start',
      'game:move',
      'game:resign',
      'tournament:create',
      'tournament:join',
      'tournament:start',
      'tournament:move',
    ] as const;

    for (const eventName of requiredEvents) {
      expect(CLIENT_EVENT_SCHEMAS).toHaveProperty(eventName);
      expect(typeof CLIENT_EVENT_SCHEMAS[eventName].safeParse).toBe('function');
    }
  });

  it('rejects unknown gameId on room:create', () => {
    const result = CLIENT_EVENT_SCHEMAS['room:create'].safeParse({
      gameId: 'nonexistent_game',
      nickname: 'Тест',
      sessionToken: 'tok_1234567890',
    });
    expect(result.success).toBe(false);
  });

  it('accepts every registered GAME_ID in room:create', () => {
    for (const gameId of GAME_IDS) {
      const result = CLIENT_EVENT_SCHEMAS['room:create'].safeParse({
        gameId,
        nickname: 'Гравець',
        sessionToken: 'tok_1234567890',
        turnTimerSec: 0,
      });
      expect(result.success, `expected room:create to accept ${gameId}`).toBe(true);
    }
  });

  it('never leaks unrevealed Codenames card colors to operatives', () => {
    const players = [
      { id: 'p1', nickname: 'P1', seat: 0, connected: true, team: 'red' as const },
      { id: 'p2', nickname: 'P2', seat: 1, connected: true, team: 'red' as const },
      { id: 'p3', nickname: 'P3', seat: 2, connected: true, team: 'blue' as const },
      { id: 'p4', nickname: 'P4', seat: 3, connected: true, team: 'blue' as const },
    ];
    const state = codenamesPlugin.createInitialState(
      players,
      { packs: ['base'], usedWords: [] },
      () => 0.2,
    );

    const hiddenRoleCounts = players.map((player) => {
      const view = codenamesPlugin.getView(state, player.id, 'player');
      return view.cards.filter((card) => !card.isRevealed && card.role !== 'hidden').length;
    });

    expect(hiddenRoleCounts.filter((count) => count === 25)).toHaveLength(2);
    expect(hiddenRoleCounts.filter((count) => count === 0)).toHaveLength(2);
  });
});
