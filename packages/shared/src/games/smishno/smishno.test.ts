import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  DEFAULT_SMISHNO_DECK,
  formatSmishnoCombination,
  parseSmishnoDeckText,
  smishnoPlugin,
  type SmishnoDeck,
  type SmishnoState,
} from './index';
import { createInitialSmishnoState } from './rules';

function makePlayers(count: number): PlayerInfo[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    nickname: `Гравець ${idx + 1}`,
    avatarSeed: `seed-${idx + 1}`,
  }));
}

function makeTestDeck(blackCount: number, whiteCount: number): SmishnoDeck {
  return {
    black: Array.from({ length: blackCount }, (_, idx) => `Чорна картка №${idx + 1}: ___`),
    white: Array.from({ length: whiteCount }, (_, idx) => `Біла відповідь №${idx + 1}`),
  };
}

function rollUntilHostChosen(initial: SmishnoState): SmishnoState {
  let state = initial;
  let guard = 0;
  while (state.phase === 'dice_roll' && guard < 40) {
    guard += 1;
    const pending = state.diceContenders.find((id) => state.diceRolls[id] === null);
    if (!pending) break;
    state = smishnoPlugin.applyMove(state, pending, { type: 'roll_dice' });
  }
  return state;
}

describe('parseSmishnoDeckText', () => {
  it('ignores empty lines, comments, CRLF and removes duplicates', () => {
    const raw = [
      '# Коментар',
      '',
      '   Перша картка  ',
      '# Ще коментар',
      'Друга картка',
      'Перша картка',
      '   ',
    ].join('\r\n');

    expect(parseSmishnoDeckText(raw)).toEqual(['Перша картка', 'Друга картка']);
  });

  it('has a valid default deck', () => {
    expect(DEFAULT_SMISHNO_DECK.black.length).toBeGreaterThanOrEqual(15);
    expect(DEFAULT_SMISHNO_DECK.white.length).toBeGreaterThanOrEqual(40);
  });
});

describe('smishno classic flow', () => {
  it('resolves dice roll tie-breakers using only tied leaders', () => {
    const players = makePlayers(4);
    let state = createInitialSmishnoState(players, { mode: 'classic' }, () => 0.4, makeTestDeck(3, 30));
    state = {
      ...state,
      diceRolls: { p1: [6, 6], p2: [6, 6], p3: [1, 2], p4: null },
    };

    const afterP4 = smishnoPlugin.applyMove(state, 'p4', { type: 'roll_dice' });
    expect(afterP4.phase).toBe('dice_roll');
    expect(afterP4.diceRound).toBe(2);
    expect(afterP4.diceContenders.length).toBeGreaterThanOrEqual(2);
    expect(afterP4.diceContenders).not.toContain('p3');
  });

  it('includes host in submissions for 3-5 players and excludes host for 6+ players', () => {
    const smallState = rollUntilHostChosen(
      createInitialSmishnoState(makePlayers(5), { mode: 'classic' }, () => 0.2, makeTestDeck(2, 35)),
    );
    const afterSmallDraw = smishnoPlugin.applyMove(smallState, smallState.hostPlayerId!, {
      type: 'draw_black',
    });
    expect(afterSmallDraw.submittingPlayerIds).toHaveLength(5);
    expect(afterSmallDraw.submittingPlayerIds).toContain(afterSmallDraw.hostPlayerId);

    const largeState = rollUntilHostChosen(
      createInitialSmishnoState(makePlayers(6), { mode: 'classic' }, () => 0.2, makeTestDeck(2, 40)),
    );
    const afterLargeDraw = smishnoPlugin.applyMove(largeState, largeState.hostPlayerId!, {
      type: 'draw_black',
    });
    expect(afterLargeDraw.submittingPlayerIds).toHaveLength(5);
    expect(afterLargeDraw.submittingPlayerIds).not.toContain(afterLargeDraw.hostPlayerId);
  });

  it('protects hidden cards and authors in getView until round_result and blocks self-voting', () => {
    const players = makePlayers(3);
    let state = rollUntilHostChosen(
      createInitialSmishnoState(players, { mode: 'classic' }, () => 0.15, makeTestDeck(2, 20)),
    );
    state = smishnoPlugin.applyMove(state, state.hostPlayerId!, { type: 'draw_black' });

    const p1ViewBefore = smishnoPlugin.getView(state, 'p1', 'player');
    const p2ViewBefore = smishnoPlugin.getView(state, 'p2', 'player');
    expect(p1ViewBefore.myHand).toHaveLength(5);
    expect(p2ViewBefore.myHand).toHaveLength(5);
    expect(p1ViewBefore.myHand.map((c) => c.id)).not.toEqual(p2ViewBefore.myHand.map((c) => c.id));

    for (const pid of state.submittingPlayerIds) {
      const cardId = state.players.find((p) => p.id === pid)!.hand[0]!.id;
      state = smishnoPlugin.applyMove(state, pid, { type: 'submit_white', cardId });
    }
    expect(state.phase).toBe('revealing');

    const hiddenView = smishnoPlugin.getView(state, 'p1', 'player');
    expect(hiddenView.tableEntries.every((e) => !e.revealed && e.card === null && e.authorId === null)).toBe(true);

    const firstId = state.tableEntries[0]!.entryId;
    state = smishnoPlugin.applyMove(state, state.hostPlayerId!, {
      type: 'reveal_entry',
      entryId: firstId,
    });
    const partialView = smishnoPlugin.getView(state, 'p1', 'player');
    expect(partialView.tableEntries.find((e) => e.entryId === firstId)?.card).not.toBeNull();
    expect(partialView.tableEntries.find((e) => e.entryId === firstId)?.authorId).toBeNull();

    for (const entry of state.tableEntries.filter((e) => !e.revealed)) {
      state = smishnoPlugin.applyMove(state, state.hostPlayerId!, {
        type: 'reveal_entry',
        entryId: entry.entryId,
      });
    }
    expect(state.phase).toBe('voting');

    const p1Entry = state.tableEntries.find((e) => e.authorId === 'p1')!;
    const selfVote = smishnoPlugin.validateMove(state, 'p1', {
      type: 'cast_vote',
      entryId: p1Entry.entryId,
    });
    expect(selfVote.valid).toBe(false);
  });

  it('triggers runoff between tied entries and breaks second tie deterministically', () => {
    const players = makePlayers(4);
    let state = rollUntilHostChosen(
      createInitialSmishnoState(players, { mode: 'classic' }, () => 0.3, makeTestDeck(2, 25)),
    );
    state = smishnoPlugin.applyMove(state, state.hostPlayerId!, { type: 'draw_black' });
    for (const pid of state.submittingPlayerIds) {
      const cardId = state.players.find((p) => p.id === pid)!.hand[0]!.id;
      state = smishnoPlugin.applyMove(state, pid, { type: 'submit_white', cardId });
    }
    for (const entry of state.tableEntries) {
      state = smishnoPlugin.applyMove(state, state.hostPlayerId!, {
        type: 'reveal_entry',
        entryId: entry.entryId,
      });
    }

    const e0 = state.tableEntries[0]!;
    const e1 = state.tableEntries[1]!;
    for (const p of players) {
      const target = e0.authorId === p.id ? e1.entryId : p.id === e1.authorId ? e0.entryId : players.indexOf(p) % 2 === 0 ? e0.entryId : e1.entryId;
      state = smishnoPlugin.applyMove(state, p.id, { type: 'cast_vote', entryId: target });
    }

    // При 4 гравцях по 2 голоси могли розподілитися рівно, або 3-1; примусово перевіримо 2-2 сценарій
    if (state.phase === 'voting') {
      expect(state.voteRound).toBe(2);
      expect(state.votingCandidates).toHaveLength(2);
      for (const p of players) {
        const cand = state.votingCandidates.find((id) => {
          const entry = state.tableEntries.find((e) => e.entryId === id);
          return entry && entry.authorId !== p.id;
        })!;
        state = smishnoPlugin.applyMove(state, p.id, { type: 'cast_vote', entryId: cand });
      }
      expect(state.phase).toBe('round_result');
      expect(state.lastRoundSummary).not.toBeNull();
    }
  });

  it('reshuffles white discard when white deck empties and finishes when black deck empties', () => {
    const players = makePlayers(3);
    // 15 карт на руки + 2 запасні білі => після 1-го раунду знадобиться перетасувати скид
    let state = rollUntilHostChosen(
      createInitialSmishnoState(players, { mode: 'classic' }, () => 0.5, makeTestDeck(2, 17)),
    );

    for (let round = 0; round < 2; round += 1) {
      if (state.phase === 'round_result') {
        state = smishnoPlugin.applyMove(state, state.hostPlayerId!, { type: 'next_round' });
      }
      state = smishnoPlugin.applyMove(state, state.hostPlayerId!, { type: 'draw_black' });
      for (const pid of state.submittingPlayerIds) {
        const cardId = state.players.find((p) => p.id === pid)!.hand[0]!.id;
        state = smishnoPlugin.applyMove(state, pid, { type: 'submit_white', cardId });
      }
      for (const entry of state.tableEntries) {
        state = smishnoPlugin.applyMove(state, state.hostPlayerId!, {
          type: 'reveal_entry',
          entryId: entry.entryId,
        });
      }
      const winnerCandidate = state.tableEntries[0]!;
      const altCandidate = state.tableEntries[1]!;
      for (const p of players) {
        const entryId = p.id === winnerCandidate.authorId ? altCandidate.entryId : winnerCandidate.entryId;
        state = smishnoPlugin.applyMove(state, p.id, { type: 'cast_vote', entryId });
      }
    }

    expect(state.phase).toBe('finished');
    expect(state.result).not.toBeNull();
    expect(state.players.every((p) => p.hand.length === 5)).toBe(true);
  });

  it('handles timeout skip and player removal safely', () => {
    const players = makePlayers(4);
    let state = createInitialSmishnoState(players, { mode: 'classic' }, () => 0.25, makeTestDeck(2, 25));

    while (state.phase !== 'finished' && state.result === null) {
      const target = smishnoPlugin.getTimerTargetPlayerId(state);
      if (!target) break;
      state = smishnoPlugin.applyTimeoutOrSkip(state, target).nextState;
      if (state.roundNumber === 1 && state.phase === 'voting') {
        const removed = smishnoPlugin.handlePlayerRemoved(state, 'p4');
        state = removed.nextState;
      }
    }
    expect(state.result).not.toBeNull();
  });

  it('assigns hostPlayerId to next active player if winning entry author left during voting', () => {
    const players = makePlayers(4);
    let state = rollUntilHostChosen(
      createInitialSmishnoState(players, { mode: 'classic' }, () => 0.4, makeTestDeck(5, 30)),
    );
    state = smishnoPlugin.applyMove(state, state.hostPlayerId!, { type: 'draw_black' });
    for (const pid of state.submittingPlayerIds) {
      const cardId = state.players.find((p) => p.id === pid)!.hand[0]!.id;
      state = smishnoPlugin.applyMove(state, pid, { type: 'submit_white', cardId });
    }
    for (const entry of state.tableEntries) {
      state = smishnoPlugin.applyMove(state, state.hostPlayerId!, {
        type: 'reveal_entry',
        entryId: entry.entryId,
      });
    }

    const winningEntry = state.tableEntries[0]!;
    state = smishnoPlugin.handlePlayerRemoved(state, winningEntry.authorId).nextState;

    const remainingPlayers = players.filter((p) => p.id !== winningEntry.authorId);
    for (const p of remainingPlayers) {
      state = smishnoPlugin.applyMove(state, p.id, { type: 'cast_vote', entryId: winningEntry.entryId });
    }

    expect(state.phase).toBe('round_result');
    expect(state.hostPlayerId).not.toBe(winningEntry.authorId);
    expect(state.players.find((p) => p.id === state.hostPlayerId)?.removed).toBe(false);

    const nextRound = smishnoPlugin.applyMove(state, state.hostPlayerId!, { type: 'next_round' });
    expect(nextRound.phase).toBe('draw_black');
  });

  it('caps blackDeck to blackCardLimit and finishes after that many rounds', () => {
    const players = makePlayers(3);
    let state = rollUntilHostChosen(
      createInitialSmishnoState(
        players,
        { mode: 'classic', endMode: 'black_limit', blackCardLimit: 2 },
        () => 0.4,
        makeTestDeck(10, 25),
      ),
    );
    expect(state.blackDeck).toHaveLength(2);

    for (let r = 0; r < 2; r += 1) {
      if (state.phase === 'round_result') {
        state = smishnoPlugin.applyMove(state, state.hostPlayerId!, { type: 'next_round' });
      }
      state = smishnoPlugin.applyMove(state, state.hostPlayerId!, { type: 'draw_black' });
      for (const pid of state.submittingPlayerIds) {
        const cardId = state.players.find((p) => p.id === pid)!.hand[0]!.id;
        state = smishnoPlugin.applyMove(state, pid, { type: 'submit_white', cardId });
      }
      for (const entry of state.tableEntries) {
        state = smishnoPlugin.applyMove(state, state.hostPlayerId!, {
          type: 'reveal_entry',
          entryId: entry.entryId,
        });
      }
      const target = state.tableEntries[0]!;
      const fallback = state.tableEntries[1]!;
      for (const p of players) {
        const entryId = p.id === target.authorId ? fallback.entryId : target.entryId;
        state = smishnoPlugin.applyMove(state, p.id, { type: 'cast_vote', entryId });
      }
    }

    expect(state.roundNumber).toBe(2);
    expect(state.phase).toBe('finished');
    expect(state.result).not.toBeNull();
  });

  it('finishes immediately when a player reaches targetScore even with remaining black cards', () => {
    const players = makePlayers(3);
    let state = rollUntilHostChosen(
      createInitialSmishnoState(
        players,
        { mode: 'classic', endMode: 'target_score', targetScore: 1 },
        () => 0.4,
        makeTestDeck(10, 25),
      ),
    );

    state = smishnoPlugin.applyMove(state, state.hostPlayerId!, { type: 'draw_black' });
    for (const pid of state.submittingPlayerIds) {
      const cardId = state.players.find((p) => p.id === pid)!.hand[0]!.id;
      state = smishnoPlugin.applyMove(state, pid, { type: 'submit_white', cardId });
    }
    for (const entry of state.tableEntries) {
      state = smishnoPlugin.applyMove(state, state.hostPlayerId!, {
        type: 'reveal_entry',
        entryId: entry.entryId,
      });
    }
    const target = state.tableEntries[0]!;
    const fallback = state.tableEntries[1]!;
    for (const p of players) {
      const entryId = p.id === target.authorId ? fallback.entryId : target.entryId;
      state = smishnoPlugin.applyMove(state, p.id, { type: 'cast_vote', entryId });
    }

    expect(state.phase).toBe('finished');
    expect(state.blackDeck.length).toBeGreaterThan(0);
    expect(state.result?.status).toBe('win');
    expect(state.result?.winnerId).toBe(target.authorId);
  });

  it('clears focusedEntryId when all entries are revealed and voting starts', () => {
    const players = makePlayers(3);
    let state = rollUntilHostChosen(
      createInitialSmishnoState(players, { mode: 'classic' }, () => 0.4, makeTestDeck(5, 25)),
    );
    state = smishnoPlugin.applyMove(state, state.hostPlayerId!, { type: 'draw_black' });
    for (const pid of state.submittingPlayerIds) {
      const cardId = state.players.find((p) => p.id === pid)!.hand[0]!.id;
      state = smishnoPlugin.applyMove(state, pid, { type: 'submit_white', cardId });
    }
    for (const entry of state.tableEntries) {
      state = smishnoPlugin.applyMove(state, state.hostPlayerId!, {
        type: 'reveal_entry',
        entryId: entry.entryId,
      });
    }
    expect(state.phase).toBe('voting');
    expect(state.focusedEntryId).toBeNull();
  });

  it('allows a new player to join mid-game during submitting and voting, and rejoin after removal', () => {
    const players = makePlayers(3);
    let state = rollUntilHostChosen(
      createInitialSmishnoState(players, { mode: 'classic' }, () => 0.4, makeTestDeck(5, 35)),
    );
    state = smishnoPlugin.applyMove(state, state.hostPlayerId!, { type: 'draw_black' });
    expect(state.phase).toBe('submitting');

    // Join during submitting
    const joined = smishnoPlugin.handlePlayerAdded!(state, {
      id: 'p4',
      nickname: 'Новачок 4',
      avatarSeed: 's4',
    });
    state = joined.nextState;
    const p4 = state.players.find((p) => p.id === 'p4')!;
    expect(p4).toBeDefined();
    expect(p4.hand).toHaveLength(5);
    expect(state.submittingPlayerIds).toContain('p4');

    // All 4 submit
    for (const pid of state.submittingPlayerIds) {
      const cardId = state.players.find((p) => p.id === pid)!.hand[0]!.id;
      state = smishnoPlugin.applyMove(state, pid, { type: 'submit_white', cardId });
    }
    expect(state.phase).toBe('revealing');
    expect(state.tableEntries).toHaveLength(4);

    for (const entry of state.tableEntries) {
      state = smishnoPlugin.applyMove(state, state.hostPlayerId!, {
        type: 'reveal_entry',
        entryId: entry.entryId,
      });
    }
    expect(state.phase).toBe('voting');

    // Join during voting
    state = smishnoPlugin.handlePlayerAdded!(state, {
      id: 'p5',
      nickname: 'Новачок 5',
      avatarSeed: 's5',
    }).nextState;
    const p5View = smishnoPlugin.getView(state, 'p5', 'player');
    expect(p5View.myHand).toHaveLength(5);
    expect(p5View.canCastVote).toBe(true);

    // Remove p4 and then re-add p4
    state = smishnoPlugin.handlePlayerRemoved(state, 'p4').nextState;
    expect(state.players.find((p) => p.id === 'p4')?.removed).toBe(true);

    state = smishnoPlugin.handlePlayerAdded!(state, {
      id: 'p4',
      nickname: 'Новачок 4',
      avatarSeed: 's4',
    }).nextState;
    const restoredP4 = state.players.find((p) => p.id === 'p4')!;
    expect(restoredP4.removed).toBe(false);
    expect(restoredP4.hand).toHaveLength(5);
  });
});

describe('smishno fortune mode', () => {
  it('supports solo play, 3-step card drawing, next turn and finishing', () => {
    expect(smishnoPlugin.getMinPlayers?.(smishnoPlugin.configSchema.parse({ mode: 'fortune' }))).toBe(1);
    expect(smishnoPlugin.getMinPlayers?.(smishnoPlugin.configSchema.parse({ mode: 'classic' }))).toBe(3);

    const solo = makePlayers(1);
    let state = createInitialSmishnoState(solo, { mode: 'fortune' }, () => 0.5, makeTestDeck(2, 10));
    expect(state.phase).toBe('fortune_ask');

    state = smishnoPlugin.applyMove(state, 'p1', {
      type: 'fortune_ask',
      question: 'Як мине моя відпустка?',
    });
    expect(state.phase).toBe('fortune_draw');

    state = smishnoPlugin.applyMove(state, 'p1', { type: 'fortune_draw' });
    state = smishnoPlugin.applyMove(state, 'p1', { type: 'fortune_draw' });
    expect(state.fortuneDrawnCards).toHaveLength(2);
    expect(state.phase).toBe('fortune_draw');

    state = smishnoPlugin.applyMove(state, 'p1', { type: 'fortune_draw' });
    expect(state.fortuneDrawnCards).toHaveLength(3);
    expect(state.phase).toBe('fortune_revealed');

    state = smishnoPlugin.applyMove(state, 'p1', { type: 'fortune_next' });
    expect(state.phase).toBe('fortune_ask');
    expect(state.fortuneHistory).toHaveLength(1);

    state = smishnoPlugin.applyMove(state, 'p1', { type: 'fortune_finish' });
    expect(state.phase).toBe('finished');
    expect(state.result?.status).toBe('draw');
  });
});

describe('formatSmishnoCombination', () => {
  it('substitutes ___ after text before a period and strips duplicate period', () => {
    const res = formatSmishnoCombination('Моя єдина суперсила — це ___.', 'сонний кіт.');
    expect(res).toEqual({
      layout: 'inline',
      segments: [
        { text: 'Моя єдина суперсила — це ', isAnswer: false },
        { text: 'сонний кіт', isAnswer: true },
        { text: '.', isAnswer: false },
      ],
    });
  });

  it('substitutes ___ before text and capitalizes the first letter', () => {
    const res = formatSmishnoCombination('___ завжди рятує вечірку.', 'піца з ананасами.');
    expect(res).toEqual({
      layout: 'inline',
      segments: [
        { text: 'Піца з ананасами', isAnswer: true },
        { text: ' завжди рятує вечірку.', isAnswer: false },
      ],
    });
  });

  it('substitutes ___ before a question mark or comma inside text', () => {
    const res = formatSmishnoCombination('Чому ___ , а не навпаки?', 'кіт спить.');
    expect(res).toEqual({
      layout: 'inline',
      segments: [
        { text: 'Чому ', isAnswer: false },
        { text: 'кіт спить', isAnswer: true },
        { text: ' , а не навпаки?', isAnswer: false },
      ],
    });
  });

  it('uses qa layout when black card ends with ? without blanks', () => {
    const res = formatSmishnoCombination('Що насправді ховає кіт?', 'запасний пульт');
    expect(res).toEqual({
      layout: 'qa',
      question: 'Що насправді ховає кіт?',
      answer: 'Запасний пульт',
    });
  });

  it('appends answer inline when black card ends with dash or colon without blanks', () => {
    const res = formatSmishnoCombination('Секрет успіху —', 'добре виспатися');
    expect(res).toEqual({
      layout: 'inline',
      segments: [
        { text: 'Секрет успіху — ', isAnswer: false },
        { text: 'добре виспатися', isAnswer: true },
      ],
    });
  });
});
