import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  DEFAULT_MEMORY_CONFIG,
  MEMORY_BOARD_LAYOUTS,
  MEMORY_CARD_COUNT,
  MEMORY_META,
  MEMORY_OWL_NAMES_UK,
  MEMORY_TOTAL_PAIRS,
  memoryPlugin,
  type MemoryState,
} from './index';

function makePlayers(count: number): PlayerInfo[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    nickname: `Гравець ${idx + 1}`,
    avatarSeed: `seed-${idx + 1}`,
  }));
}

function createSeededRng(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function getUniqueOwlIds(state: MemoryState): number[] {
  return Array.from(new Set(state.cards.map((c) => c.owlId)));
}

function findPairIndices(state: MemoryState, owlId: number): [number, number] {
  const found = state.cards.filter((c) => c.owlId === owlId).map((c) => c.index);
  return [found[0], found[1]];
}

function findMismatchPair(state: MemoryState): [number, number] {
  const first = state.cards.find((c) => c.matchedBy === null)!;
  const second = state.cards.find((c) => c.matchedBy === null && c.owlId !== first.owlId)!;
  return [first.index, second.index];
}

describe('memoryPlugin — setup & shuffle', () => {
  it('exposes valid meta, owl catalog, and rejects invalid player counts', () => {
    expect(MEMORY_META.id).toBe('memory');
    expect(MEMORY_OWL_NAMES_UK.length).toBeGreaterThanOrEqual(MEMORY_BOARD_LAYOUTS['6x6'].totalPairs);
    expect(() => memoryPlugin.createInitialState(makePlayers(1), DEFAULT_MEMORY_CONFIG)).toThrow();
    expect(() => memoryPlugin.createInitialState(makePlayers(5), DEFAULT_MEMORY_CONFIG)).toThrow();
  });

  it('creates 16 shuffled cards with 8 random unique owls from the full catalog', () => {
    const state = memoryPlugin.createInitialState(makePlayers(2), DEFAULT_MEMORY_CONFIG, createSeededRng(7));
    expect(state.cards).toHaveLength(MEMORY_CARD_COUNT);
    const counts = new Map<number, number>();
    for (const card of state.cards) {
      counts.set(card.owlId, (counts.get(card.owlId) ?? 0) + 1);
      expect(card.owlId).toBeGreaterThanOrEqual(0);
      expect(card.owlId).toBeLessThan(MEMORY_OWL_NAMES_UK.length);
      expect(card.matchedBy).toBeNull();
    }
    expect(counts.size).toBe(MEMORY_TOTAL_PAIRS);
    for (const count of counts.values()) {
      expect(count).toBe(2);
    }

    const other = memoryPlugin.createInitialState(makePlayers(2), DEFAULT_MEMORY_CONFIG, createSeededRng(99));
    expect(getUniqueOwlIds(state).sort((a, b) => a - b)).not.toEqual(
      getUniqueOwlIds(other).sort((a, b) => a - b),
    );
  });

  it('supports 4x5 (20 cards) and 6x6 (36 cards) board layouts', () => {
    const state4x5 = memoryPlugin.createInitialState(
      makePlayers(2),
      { boardSize: '4x5', comboBonus: true },
      createSeededRng(101),
    );
    expect(state4x5.cards).toHaveLength(20);
    expect(state4x5.totalPairs).toBe(10);

    const state6x6 = memoryPlugin.createInitialState(
      makePlayers(2),
      { boardSize: '6x6', comboBonus: false },
      createSeededRng(102),
    );
    expect(state6x6.cards).toHaveLength(36);
    expect(state6x6.totalPairs).toBe(18);
  });
});

describe('memoryPlugin — turns, matches & mismatches', () => {
  it('keeps turn and increments score on match, and rejects duplicate/matched flips', () => {
    let state = memoryPlugin.createInitialState(makePlayers(2), DEFAULT_MEMORY_CONFIG, createSeededRng(11));
    const targetOwlId = getUniqueOwlIds(state)[0];
    const [a, b] = findPairIndices(state, targetOwlId);

    state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: a });
    expect(state.currentFlips).toEqual([a]);
    expect(state.activePlayerId).toBe('p1');
    expect(memoryPlugin.validateMove(state, 'p1', { type: 'flip', index: a }).valid).toBe(false);
    expect(memoryPlugin.validateMove(state, 'p2', { type: 'flip', index: b }).valid).toBe(false);

    state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: b });
    expect(state.activePlayerId).toBe('p1');
    expect(state.currentFlips).toEqual([]);
    expect(state.matchedPairs).toBe(1);
    expect(state.players[0].score).toBe(1);
    expect(state.players[0].pairsFound).toBe(1);
    expect(state.players[0].streak).toBe(1);
    expect(state.lastMatch).toEqual({
      playerId: 'p1',
      owlId: targetOwlId,
      indices: [a, b],
      pointsEarned: 1,
      streak: 1,
    });
    expect(memoryPlugin.validateMove(state, 'p1', { type: 'flip', index: a }).valid).toBe(false);
  });

  it('awards combo bonus points (+1, +2, +3 capped) and resets streak on mismatch', () => {
    let state = memoryPlugin.createInitialState(
      makePlayers(2),
      { boardSize: '4x4', comboBonus: true },
      createSeededRng(15),
    );
    const owls = getUniqueOwlIds(state);
    for (let i = 0; i < 4; i += 1) {
      const [a, b] = findPairIndices(state, owls[i]);
      state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: a });
      state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: b });
    }
    // 1 + 2 + 3 + 3 = 9 points for 4 consecutive matches
    expect(state.players[0].score).toBe(9);
    expect(state.players[0].pairsFound).toBe(4);
    expect(state.players[0].streak).toBe(4);
    expect(state.players[0].bestStreak).toBe(4);
    expect(state.lastMatch?.pointsEarned).toBe(3);

    const [m1, m2] = findMismatchPair(state);
    state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: m1 });
    state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: m2 });
    expect(state.players[0].streak).toBe(0);
    expect(state.players[0].bestStreak).toBe(4);
  });

  it('records lastMismatch with turnSeq and switches turn on mismatch', () => {
    let state = memoryPlugin.createInitialState(makePlayers(3), DEFAULT_MEMORY_CONFIG, createSeededRng(19));
    const [a, b] = findMismatchPair(state);

    state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: a });
    state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: b });

    expect(state.activePlayerId).toBe('p2');
    expect(state.currentFlips).toEqual([]);
    expect(state.lastMismatch).toEqual({
      playerId: 'p1',
      cards: [
        { index: a, owlId: state.cards[a].owlId },
        { index: b, owlId: state.cards[b].owlId },
      ],
      turnSeq: 1,
    });

    // Next player's first flip clears lastMismatch
    const nextState = memoryPlugin.applyMove(state, 'p2', { type: 'flip', index: a });
    expect(nextState.lastMismatch).toBeNull();
  });
});

describe('memoryPlugin — finish win & draw', () => {
  it('declares winner with highest score when all 8 pairs are matched', () => {
    let state = memoryPlugin.createInitialState(makePlayers(2), DEFAULT_MEMORY_CONFIG, createSeededRng(23));
    for (const owlId of getUniqueOwlIds(state)) {
      const [a, b] = findPairIndices(state, owlId);
      state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: a });
      state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: b });
    }
    expect(state.matchedPairs).toBe(MEMORY_TOTAL_PAIRS);
    expect(memoryPlugin.getTimerTargetPlayerId(state)).toBeNull();
    expect(memoryPlugin.getResult(state)).toMatchObject({ status: 'win', winnerId: 'p1' });
  });

  it('declares draw when top players tie for first place (4-4)', () => {
    let state = memoryPlugin.createInitialState(makePlayers(2), DEFAULT_MEMORY_CONFIG, createSeededRng(29));
    const owls = getUniqueOwlIds(state);
    for (let i = 0; i < 4; i += 1) {
      const [a, b] = findPairIndices(state, owls[i]);
      state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: a });
      state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: b });
    }
    const [m1, m2] = findMismatchPair(state);
    state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: m1 });
    state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: m2 });
    expect(state.activePlayerId).toBe('p2');

    for (let i = 4; i < MEMORY_TOTAL_PAIRS; i += 1) {
      const [a, b] = findPairIndices(state, owls[i]);
      state = memoryPlugin.applyMove(state, 'p2', { type: 'flip', index: a });
      state = memoryPlugin.applyMove(state, 'p2', { type: 'flip', index: b });
    }
    expect(memoryPlugin.getResult(state)?.status).toBe('draw');
    expect(memoryPlugin.getResult(state)?.reasonUk).toBe('Нічия! Кілька гравців набрали по 9 балів');

    let noCombo = memoryPlugin.createInitialState(
      makePlayers(2),
      { boardSize: '4x4', comboBonus: false },
      createSeededRng(29),
    );
    const ncOwls = getUniqueOwlIds(noCombo);
    for (let i = 0; i < 4; i += 1) {
      const [a, b] = findPairIndices(noCombo, ncOwls[i]);
      noCombo = memoryPlugin.applyMove(noCombo, 'p1', { type: 'flip', index: a });
      noCombo = memoryPlugin.applyMove(noCombo, 'p1', { type: 'flip', index: b });
    }
    const [ncM1, ncM2] = findMismatchPair(noCombo);
    noCombo = memoryPlugin.applyMove(noCombo, 'p1', { type: 'flip', index: ncM1 });
    noCombo = memoryPlugin.applyMove(noCombo, 'p1', { type: 'flip', index: ncM2 });
    for (let i = 4; i < MEMORY_TOTAL_PAIRS; i += 1) {
      const [a, b] = findPairIndices(noCombo, ncOwls[i]);
      noCombo = memoryPlugin.applyMove(noCombo, 'p2', { type: 'flip', index: a });
      noCombo = memoryPlugin.applyMove(noCombo, 'p2', { type: 'flip', index: b });
    }
    expect(memoryPlugin.getResult(noCombo)?.reasonUk).toBe('Нічия! Кілька гравців набрали по 4 пари');
  });
});

describe('memoryPlugin — timeout bot & player removal', () => {
  it('completes a full turn on timeout from 0 flips and from 1 flip', () => {
    const initial = memoryPlugin.createInitialState(makePlayers(2), DEFAULT_MEMORY_CONFIG, createSeededRng(31));
    const fromZero = memoryPlugin.applyTimeoutOrSkip(initial, 'p1');
    expect(fromZero.nextState.currentFlips).toEqual([]);
    expect(fromZero.nextState.turnSeq).toBe(1);

    const afterOne = memoryPlugin.applyMove(initial, 'p1', { type: 'flip', index: 0 });
    const fromOne = memoryPlugin.applyTimeoutOrSkip(afterOne, 'p1');
    expect(fromOne.nextState.currentFlips).toEqual([]);
    expect(fromOne.nextState.turnSeq).toBe(1);
  });

  it('handles player removal by advancing turn in 3p and technical win in 2p', () => {
    let state3 = memoryPlugin.createInitialState(makePlayers(3), DEFAULT_MEMORY_CONFIG, createSeededRng(37));
    state3 = memoryPlugin.applyMove(state3, 'p1', { type: 'flip', index: 0 });
    const removedActive = memoryPlugin.handlePlayerRemoved(state3, 'p1');
    expect(removedActive.nextState.players[0].isRemoved).toBe(true);
    expect(removedActive.nextState.currentFlips).toEqual([]);
    expect(removedActive.nextState.activePlayerId).toBe('p2');
    expect(removedActive.nextState.result).toBeNull();

    const state2 = memoryPlugin.createInitialState(makePlayers(2), DEFAULT_MEMORY_CONFIG, createSeededRng(41));
    const techWin = memoryPlugin.handlePlayerRemoved(state2, 'p1');
    expect(techWin.nextState.result).toMatchObject({ status: 'win', winnerId: 'p2' });
    expect(memoryPlugin.getTimerTargetPlayerId(techWin.nextState)).toBeNull();
  });
});

describe('memoryPlugin — strict getView privacy', () => {
  it('never leaks owlId of unflipped unmatched cards and scopes canFlipIndices', () => {
    let state = memoryPlugin.createInitialState(makePlayers(2), DEFAULT_MEMORY_CONFIG, createSeededRng(53));
    const [m1, m2] = findMismatchPair(state);
    state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: m1 });

    const p1View = memoryPlugin.getView(state, 'p1', 'player');
    const p2View = memoryPlugin.getView(state, 'p2', 'player');
    const specView = memoryPlugin.getView(state, 'spec', 'spectator');

    expect(p1View.cards[m1].isRevealed).toBe(true);
    expect(p1View.cards[m1].owlId).toBe(state.cards[m1].owlId);
    expect(p1View.canFlipIndices).toHaveLength(MEMORY_CARD_COUNT - 1);
    expect(p1View.canFlipIndices).not.toContain(m1);
    expect(p2View.canFlipIndices).toEqual([]);
    expect(specView.canFlipIndices).toEqual([]);

    for (const card of p1View.cards) {
      if (card.index !== m1) {
        expect(card.isRevealed).toBe(false);
        expect(card.owlId).toBeNull();
      }
    }

    // After mismatch, cards stay hidden in view.cards while lastMismatch carries both owls
    state = memoryPlugin.applyMove(state, 'p1', { type: 'flip', index: m2 });
    const afterMismatch = memoryPlugin.getView(state, 'p2', 'player');
    expect(afterMismatch.lastMismatch?.cards).toHaveLength(2);
    for (const card of afterMismatch.cards) {
      expect(card.owlId).toBeNull();
      expect(card.isRevealed).toBe(false);
    }
  });
});
