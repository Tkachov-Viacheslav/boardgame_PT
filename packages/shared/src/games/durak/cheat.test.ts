import { describe, expect, it } from 'vitest';
import {
  DurakConfigSchema,
  applyDurakMove,
  computeDurakLegalActions,
  createInitialDurakState,
  getDurakView,
  validateDurakMove,
  type DurakCard,
  type DurakState,
} from './index';

function card(suit: DurakCard['suit'], rank: DurakCard['rank']): DurakCard {
  return { id: `${suit}-${rank}`, suit, rank };
}

function createCheatState(cheatPenalty: 'return' | 'take_table' = 'return'): DurakState {
  const base = createInitialDurakState(
    [
      { id: 'p1', nickname: 'Олег', avatarSeed: 'p1' },
      { id: 'p2', nickname: 'Анна', avatarSeed: 'p2' },
    ],
    DurakConfigSchema.parse({ cheatMode: true, cheatPenalty }),
    () => 0.5,
  );
  return {
    ...base,
    trumpSuit: 'hearts',
    trumpCard: card('hearts', 14),
    attackerId: 'p1',
    defenderId: 'p2',
    phase: 'attacking',
    tablePairs: [],
    tableCheats: [],
    players: [
      {
        ...base.players[0]!,
        id: 'p1',
        hand: [card('spades', 14), card('clubs', 7), card('diamonds', 8)],
      },
      {
        ...base.players[1]!,
        id: 'p2',
        hand: [card('spades', 6), card('clubs', 9), card('diamonds', 10)],
      },
    ],
  };
}

describe('Durak cheat mode', () => {
  it('parses cheatMode and cheatPenalty in DurakConfigSchema', () => {
    expect(DurakConfigSchema.parse({})).toMatchObject({
      cheatMode: false,
      cheatPenalty: 'return',
    });
    expect(DurakConfigSchema.parse({ cheatMode: true, cheatPenalty: 'take_table' })).toMatchObject({
      cheatMode: true,
      cheatPenalty: 'take_table',
    });
  });

  it('allows defending with an invalid card and catching it with return penalty', () => {
    let state = createCheatState('return');
    state = applyDurakMove(state, 'p1', { type: 'attack', cardId: 'spades-14' });

    const defLegal = computeDurakLegalActions(state, 'p2', 'player');
    expect(defLegal.playableCardIds).toContain('spades-6');

    state = applyDurakMove(state, 'p2', { type: 'defend', cardId: 'spades-6', pairIndex: 0 });
    expect(state.tableCheats).toHaveLength(1);
    expect(state.phase).toBe('throwing');

    // View must not leak tableCheats
    const view = getDurakView(state, 'p1', 'player');
    expect('tableCheats' in view).toBe(false);

    // Honest card cannot be caught
    expect(
      validateDurakMove(state, 'p1', { type: 'catch_cheat', pairIndex: 0, slot: 'attack' }).valid,
    ).toBe(false);

    // Cheater cannot catch themselves
    expect(
      validateDurakMove(state, 'p2', { type: 'catch_cheat', pairIndex: 0, slot: 'defense' }).valid,
    ).toBe(false);

    // Attacker catches the cheated defense
    state = applyDurakMove(state, 'p1', { type: 'catch_cheat', pairIndex: 0, slot: 'defense' });
    expect(state.tablePairs[0]!.defense).toBeNull();
    expect(state.phase).toBe('defending');
    expect(state.players[1]!.hand.some((c) => c.id === 'spades-6')).toBe(true);
    expect(state.lastCheatCatch?.cheaterId).toBe('p2');
    expect(state.lastCheatCatch?.catcherId).toBe('p1');
  });

  it('allows throwing an invalid rank and catching it with take_table penalty', () => {
    let state = createCheatState('take_table');
    state = applyDurakMove(state, 'p1', { type: 'attack', cardId: 'spades-14' });
    state = applyDurakMove(state, 'p2', { type: 'defend', cardId: 'spades-6', pairIndex: 0 });

    // Attacker throws clubs-7 even though rank 7 is not on table
    state = applyDurakMove(state, 'p1', { type: 'attack', cardId: 'clubs-7' });
    expect(state.tableCheats).toHaveLength(2);
    expect(state.phase).toBe('defending');

    // Defender catches attacker's cheated throw
    state = applyDurakMove(state, 'p2', { type: 'catch_cheat', pairIndex: 1, slot: 'attack' });
    expect(state.tablePairs).toHaveLength(0);
    expect(state.tableCheats).toHaveLength(0);
    expect(state.lastCheatCatch?.cheaterId).toBe('p1');
    expect(state.lastCheatCatch?.penalty).toBe('take_table');
    // Attacker took all 3 table cards
    expect(state.players[0]!.hand.some((c) => c.id === 'spades-14')).toBe(true);
    expect(state.players[0]!.hand.some((c) => c.id === 'spades-6')).toBe(true);
    expect(state.players[0]!.hand.some((c) => c.id === 'clubs-7')).toBe(true);
    // Next attacker is p2
    expect(state.attackerId).toBe('p2');
  });
});
