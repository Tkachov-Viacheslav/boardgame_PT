import { describe, expect, it } from 'vitest';
import { codenamesPlugin } from './codenames/index.js';

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

describe('Property-based game invariants', () => {
  it('Codenames preserves board composition and secrecy across 50 random seeds', () => {
    const players = [
      { id: 'p1', nickname: 'P1', seat: 0, connected: true, team: 'red' as const },
      { id: 'p2', nickname: 'P2', seat: 1, connected: true, team: 'red' as const },
      { id: 'p3', nickname: 'P3', seat: 2, connected: true, team: 'blue' as const },
      { id: 'p4', nickname: 'P4', seat: 3, connected: true, team: 'blue' as const },
    ];

    for (let seed = 1; seed <= 50; seed += 1) {
      const rng = createSeededRng(seed);
      const state = codenamesPlugin.createInitialState(
        players,
        { packs: ['base'], usedWords: [] },
        rng,
      );

      expect(state.cards).toHaveLength(25);
      expect(new Set(state.cards.map((c) => c.word)).size).toBe(25);

      const assassins = state.cards.filter((c) => c.role === 'assassin').length;
      const neutrals = state.cards.filter((c) => c.role === 'neutral').length;
      const red = state.cards.filter((c) => c.role === 'red').length;
      const blue = state.cards.filter((c) => c.role === 'blue').length;

      expect(assassins).toBe(1);
      expect(neutrals).toBe(7);
      expect(red + blue).toBe(17);

      const operativeViews = players
        .map((p) => codenamesPlugin.getView(state, p.id, 'player'))
        .filter((v) => v.viewerRole === 'operative');

      expect(operativeViews).toHaveLength(2);
      for (const view of operativeViews) {
        const leaked = view.cards.filter((c) => !c.isRevealed && c.role !== 'hidden').length;
        expect(leaked).toBe(0);
      }
    }
  });
});
