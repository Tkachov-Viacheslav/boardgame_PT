import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import { validateClueWord } from './clue-validation';
import {
  CODENAMES_BOARD_SIZE,
  CODENAMES_MAX_WORD_LENGTH,
  buildWordPool,
  getNormalizedPackWords,
  selectBoardWords,
} from './dictionary';
import {
  applyCodenamesMove,
  createInitialCodenamesState,
  handleCodenamesPlayerAdded,
  validateCodenamesMove,
} from './rules';
import { CODENAMES_PACK_IDS, type CodenamesState } from './types';
import { getCodenamesView, sanitizeCodenamesConfig, updateCodenamesConfigOnMatchEnd } from './view';

const PLAYERS: PlayerInfo[] = [
  { id: 'p1', nickname: 'Капітан Ч', avatarSeed: 'a' },
  { id: 'p2', nickname: 'Капітан С', avatarSeed: 'b' },
  { id: 'p3', nickname: 'Агент Ч', avatarSeed: 'c' },
  { id: 'p4', nickname: 'Агент С', avatarSeed: 'd' },
];

function makeFixedRng(values: number[]): () => number {
  let i = 0;
  return () => {
    const val = values[i % values.length] ?? 0.1;
    i += 1;
    return val;
  };
}

describe('codenames dictionary', () => {
  it('contains >= 400 unique normalized nouns in base pack and valid lengths in all packs', () => {
    const base = getNormalizedPackWords('base');
    expect(base.length).toBeGreaterThanOrEqual(400);

    for (const packId of CODENAMES_PACK_IDS) {
      const words = getNormalizedPackWords(packId);
      expect(words.length).toBeGreaterThanOrEqual(250);
      expect(new Set(words).size).toBe(words.length);
      for (const word of words) {
        expect(word).toBe(word.toUpperCase());
        expect(word.length).toBeLessThanOrEqual(CODENAMES_MAX_WORD_LENGTH);
        expect(word).not.toMatch(/\s/);
      }
    }
  });

  it('filters out usedWords and resets history when fewer than 25 remain', () => {
    const pool = buildWordPool(['base']);
    const first = selectBoardWords(['base'], [], makeFixedRng([0.1, 0.3, 0.7]));
    expect(first.words).toHaveLength(CODENAMES_BOARD_SIZE);
    expect(first.nextUsedWords).toHaveLength(CODENAMES_BOARD_SIZE);

    const second = selectBoardWords(['base'], first.nextUsedWords, makeFixedRng([0.2, 0.5]));
    const overlap = second.words.filter((w) => first.words.includes(w));
    expect(overlap).toHaveLength(0);

    const almostExhausted = pool.slice(0, pool.length - 10);
    const reset = selectBoardWords(['base'], almostExhausted, makeFixedRng([0.4]));
    expect(reset.words).toHaveLength(CODENAMES_BOARD_SIZE);
    expect(reset.nextUsedWords).toHaveLength(CODENAMES_BOARD_SIZE);
  });
});

describe('codenames clue validation', () => {
  const sampleCards = [
    { id: 0, word: 'ПІРАМІДА', role: 'red' as const, isRevealed: false },
    { id: 1, word: 'КІШКА', role: 'blue' as const, isRevealed: false },
  ];

  it('rejects exact matches, substrings, likely roots, and multi-word clues', () => {
    expect(validateClueWord('піраміда', sampleCards).valid).toBe(false);
    expect(validateClueWord('ПІРАМ', sampleCards).valid).toBe(false);
    expect(validateClueWord('ПІРАМІДНИЙ', sampleCards).valid).toBe(false);
    expect(validateClueWord('КІШКИ', sampleCards).valid).toBe(false);
    expect(validateClueWord('ДВА СЛОВА', sampleCards).valid).toBe(false);
    expect(validateClueWord('ЄГИПЕТ', sampleCards).valid).toBe(true);
  });
});

describe('codenames state machine & anti-cheat', () => {
  it('generates 9/8/7/1 role distribution and hides roles from operatives', () => {
    const state = createInitialCodenamesState(PLAYERS, { packs: ['base'] }, makeFixedRng([0.1, 0.2, 0.8]));
    expect(state.startingTeam).toBe('red');
    expect(state.cards).toHaveLength(25);

    const counts = { red: 0, blue: 0, neutral: 0, assassin: 0 };
    for (const card of state.cards) counts[card.role] += 1;
    expect(counts).toEqual({ red: 9, blue: 8, neutral: 7, assassin: 1 });

    const captainView = getCodenamesView(state, 'p1', 'player');
    expect(captainView.cards.every((c) => c.role !== 'hidden')).toBe(true);

    const operativeView = getCodenamesView(state, 'p3', 'player');
    expect(operativeView.cards.every((c) => c.role === 'hidden')).toBe(true);

    const spectatorView = getCodenamesView(state, 'spec', 'spectator');
    expect(spectatorView.cards.every((c) => c.role === 'hidden')).toBe(true);
  });

  it('handles clue -> mark -> bonus guess -> neutral switch -> assassin loss', () => {
    let state: CodenamesState = createInitialCodenamesState(
      PLAYERS,
      { packs: ['base', 'it'] },
      makeFixedRng([0.1, 0.4, 0.6]),
    );
    expect(validateCodenamesMove(state, 'p3', { type: 'give_clue', word: 'СОНЦЕ', count: 1 }).valid).toBe(false);
    expect(validateCodenamesMove(state, 'p1', { type: 'give_clue', word: 'СОНЦЕ', count: 1 }).valid).toBe(true);

    state = applyCodenamesMove(state, 'p1', { type: 'give_clue', word: 'СОНЦЕ', count: 1 });
    expect(state.phase).toBe('GUESSING');
    expect(state.remainingGuesses).toBe(2);

    const redCard = state.cards.find((c) => c.role === 'red')!;
    const neutralCard = state.cards.find((c) => c.role === 'neutral')!;
    const assassinCard = state.cards.find((c) => c.role === 'assassin')!;

    state = applyCodenamesMove(state, 'p3', { type: 'toggle_mark', cardId: redCard.id });
    expect(state.marks[redCard.id]).toEqual(['p3']);

    state = applyCodenamesMove(state, 'p3', { type: 'reveal_card', cardId: redCard.id });
    expect(state.redRemaining).toBe(8);
    expect(state.remainingGuesses).toBe(1);
    expect(state.phase).toBe('GUESSING');

    state = applyCodenamesMove(state, 'p3', { type: 'reveal_card', cardId: neutralCard.id });
    expect(state.phase).toBe('GIVING_CLUE');
    expect(state.activeTeam).toBe('blue');

    state = applyCodenamesMove(state, 'p2', { type: 'give_clue', word: 'ВІТЕР', count: 'infinity' });
    expect(state.remainingGuesses).toBeNull();

    state = applyCodenamesMove(state, 'p4', { type: 'reveal_card', cardId: assassinCard.id });
    expect(state.phase).toBe('GAME_OVER');
    expect(state.winnerTeam).toBe('red');
    expect(getCodenamesView(state, 'p3', 'player').cards.every((c) => c.role !== 'hidden')).toBe(true);
  });

  it('sanitizes config and preserves usedWords via onMatchEndedConfig hook', () => {
    const state = createInitialCodenamesState(PLAYERS, { packs: ['base'] }, makeFixedRng([0.2]));
    const updated = updateCodenamesConfigOnMatchEnd({ packs: ['base'] }, state);
    expect(updated.usedWords).toHaveLength(25);
    expect(sanitizeCodenamesConfig(updated)).toEqual({ packs: ['base'] });

    const joined = handleCodenamesPlayerAdded(state, { id: 'p5', nickname: 'Новачок', avatarSeed: 'e' });
    expect(joined.nextState.players).toHaveLength(5);
    expect(joined.nextState.players[4]?.role).toBe('operative');
  });
});
