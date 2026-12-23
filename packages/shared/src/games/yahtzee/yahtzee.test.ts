import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  YAHTZEE_CATEGORIES,
  applyKregMove,
  applyYahtzeeMove,
  applyYahtzeeTimeoutOrSkip,
  calculateYahtzeeCategoryScore,
  chooseYahtzeeBotTurn,
  createEmptyScoreSheet,
  createInitialKregState,
  createInitialYahtzeeState,
  detectYahtzeeComboBadgeUk,
  getYahtzeeView,
  handleKregPlayerRemoved,
  handleYahtzeePlayerRemoved,
  shouldPreserveYahtzeeTimer,
  validateYahtzeeMove,
  yahtzeePlugin,
  type YahtzeeConfig,
  type YahtzeeState,
} from './index';

const P1: PlayerInfo = { id: 'p1', nickname: 'Олена', avatarSeed: 's1' };
const P2: PlayerInfo = { id: 'p2', nickname: 'Тарас', avatarSeed: 's2' };
const P3: PlayerInfo = { id: 'p3', nickname: 'Марія', avatarSeed: 's3' };

const CLASSIC_CFG: YahtzeeConfig = { variant: 'classic', yahtzeeBonus: true };
const ORDERED_CFG: YahtzeeConfig = { variant: 'ordered', yahtzeeBonus: true };

function createDetRng(seed = 101): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Yahtzee scoring & categories', () => {
  it('computes all 13 standard categories accurately', () => {
    const empty = createEmptyScoreSheet();

    expect(calculateYahtzeeCategoryScore('ones', [1, 1, 3, 5, 1], empty, CLASSIC_CFG)).toBe(3);
    expect(calculateYahtzeeCategoryScore('sixes', [6, 6, 6, 2, 4], empty, CLASSIC_CFG)).toBe(18);
    expect(calculateYahtzeeCategoryScore('threeOfAKind', [4, 4, 4, 2, 5], empty, CLASSIC_CFG)).toBe(19);
    expect(calculateYahtzeeCategoryScore('threeOfAKind', [4, 4, 3, 2, 5], empty, CLASSIC_CFG)).toBe(0);
    expect(calculateYahtzeeCategoryScore('fourOfAKind', [5, 5, 5, 5, 2], empty, CLASSIC_CFG)).toBe(22);
    expect(calculateYahtzeeCategoryScore('fourOfAKind', [5, 5, 5, 2, 2], empty, CLASSIC_CFG)).toBe(0);
    expect(calculateYahtzeeCategoryScore('fullHouse', [3, 3, 3, 6, 6], empty, CLASSIC_CFG)).toBe(25);
    expect(calculateYahtzeeCategoryScore('fullHouse', [3, 3, 3, 3, 3], empty, CLASSIC_CFG)).toBe(0);
    expect(calculateYahtzeeCategoryScore('smallStraight', [1, 2, 3, 4, 4], empty, CLASSIC_CFG)).toBe(30);
    expect(calculateYahtzeeCategoryScore('smallStraight', [1, 2, 4, 5, 6], empty, CLASSIC_CFG)).toBe(0);
    expect(calculateYahtzeeCategoryScore('largeStraight', [2, 3, 4, 5, 6], empty, CLASSIC_CFG)).toBe(40);
    expect(calculateYahtzeeCategoryScore('yahtzee', [5, 5, 5, 5, 5], empty, CLASSIC_CFG)).toBe(50);
    expect(calculateYahtzeeCategoryScore('chance', [1, 3, 4, 5, 6], empty, CLASSIC_CFG)).toBe(19);
  });

  it('awards +35 upper bonus at 63+ and +100 Yahtzee bonus with Joker rule', () => {
    let state = createInitialYahtzeeState([P1], CLASSIC_CFG, createDetRng());

    // Набираємо 63 у верхній секції: 3×1 + 3×2 + 3×3 + 3×4 + 3×5 + 3×6 = 63
    const upperRolls: Array<[typeof YAHTZEE_CATEGORIES[number], [number, number, number, number, number]]> = [
      ['ones', [1, 1, 1, 2, 3]],
      ['twos', [2, 2, 2, 4, 5]],
      ['threes', [3, 3, 3, 1, 2]],
      ['fours', [4, 4, 4, 1, 2]],
      ['fives', [5, 5, 5, 1, 2]],
      ['sixes', [6, 6, 6, 1, 2]],
    ];

    for (const [cat, forcedDice] of upperRolls) {
      state = { ...state, rollsUsed: 1, dice: forcedDice };
      state = applyYahtzeeMove(state, P1.id, { type: 'score', category: cat });
    }

    expect(state.players[0]?.upperSubtotal).toBe(63);
    expect(state.players[0]?.upperBonus).toBe(35);
    expect(state.players[0]?.totalScore).toBe(98);

    // Записуємо перший Яцзи (50)
    state = { ...state, rollsUsed: 1, dice: [6, 6, 6, 6, 6] };
    state = applyYahtzeeMove(state, P1.id, { type: 'score', category: 'yahtzee' });
    expect(state.players[0]?.scores.yahtzee).toBe(50);
    expect(state.players[0]?.yahtzeeBonusPoints).toBe(0);

    // Повторний Яцзи з шісток (оскільки 'sixes' та 'yahtzee' уже закриті, діє Joker -> Великий стріт дає 40 + 100 бонус!)
    state = { ...state, rollsUsed: 1, dice: [6, 6, 6, 6, 6] };
    state = applyYahtzeeMove(state, P1.id, { type: 'score', category: 'largeStraight' });
    expect(state.players[0]?.scores.largeStraight).toBe(40);
    expect(state.players[0]?.yahtzeeBonusCount).toBe(1);
    expect(state.players[0]?.yahtzeeBonusPoints).toBe(100);
    expect(state.players[0]?.totalScore).toBe(98 + 50 + 40 + 100);
  });

  it('detects combo badges correctly', () => {
    expect(detectYahtzeeComboBadgeUk([4, 4, 4, 4, 4])).toBe('Яцзи!');
    expect(detectYahtzeeComboBadgeUk([1, 2, 3, 4, 5])).toBe('Великий стріт');
    expect(detectYahtzeeComboBadgeUk([2, 2, 5, 5, 5])).toBe('Фул-хаус');
    expect(detectYahtzeeComboBadgeUk([2, 3, 4, 5, 5])).toBe('Малий стріт');
    expect(detectYahtzeeComboBadgeUk([3, 3, 3, 3, 1])).toBe('Каре');
    expect(detectYahtzeeComboBadgeUk([2, 2, 2, 4, 6])).toBe('Сет');
    expect(detectYahtzeeComboBadgeUk([1, 1, 3, 4, 6])).toBeNull();
  });
});

describe('Yahtzee turn flow, ordered mode, solo & multiplayer', () => {
  it('enforces 3-roll limit, hold locks, timer preservation, and view security', () => {
    const initial = createInitialYahtzeeState([P1, P2], CLASSIC_CFG, createDetRng(77));

    // До першого кидка не можна фіксувати кубики чи записувати очки
    expect(validateYahtzeeMove(initial, P1.id, { type: 'toggleHold', index: 0 }).valid).toBe(false);
    expect(validateYahtzeeMove(initial, P1.id, { type: 'score', category: 'chance' }).valid).toBe(false);

    // Кидок 1
    const afterRoll1 = applyYahtzeeMove(initial, P1.id, { type: 'roll' });
    expect(afterRoll1.rollsUsed).toBe(1);
    expect(shouldPreserveYahtzeeTimer(initial, afterRoll1)).toBe(true);

    // Не можна перекидати, якщо всі 5 кубиків зафіксовані
    expect(
      validateYahtzeeMove(afterRoll1, P1.id, {
        type: 'roll',
        held: [true, true, true, true, true],
      }).valid,
    ).toBe(false);

    // Фіксуємо перші 2 кубики та робимо кидки 2 і 3
    const held2 = applyYahtzeeMove(afterRoll1, P1.id, { type: 'toggleHold', index: 0 });
    const afterRoll2 = applyYahtzeeMove(held2, P1.id, {
      type: 'roll',
      held: [true, true, false, false, false],
    });
    expect(afterRoll2.dice[0]).toBe(afterRoll1.dice[0]);
    expect(afterRoll2.dice[1]).toBe(afterRoll1.dice[1]);

    // Після 2-го кидка можна вільно знімати бронь і бронювати інші кубики через setHeld / toggleHold
    const viewAfterRoll2 = getYahtzeeView(afterRoll2, P1.id, 'player');
    expect(viewAfterRoll2.canToggleHold).toBe(true);
    const reheld = applyYahtzeeMove(afterRoll2, P1.id, {
      type: 'setHeld',
      held: [false, true, true, false, false],
    });
    expect(reheld.held).toEqual([false, true, true, false, false]);

    const afterRoll3 = applyYahtzeeMove(reheld, P1.id, { type: 'roll' });
    expect(afterRoll3.rollsUsed).toBe(3);
    expect(validateYahtzeeMove(afterRoll3, P1.id, { type: 'roll' }).valid).toBe(false);

    // Перевіряємо, що rngSeed ніколи не витікає у клієнтський view
    const view = getYahtzeeView(afterRoll3, P1.id, 'player');
    expect('rngSeed' in (view as unknown as Record<string, unknown>)).toBe(false);
    expect(view.canRoll).toBe(false);
    expect(view.canScore).toBe(true);

    // Записуємо категорію -> хід переходить до P2 і таймер НЕ зберігається (новий хід)
    const afterScore = applyYahtzeeMove(afterRoll3, P1.id, { type: 'score', category: 'chance' });
    expect(afterScore.activePlayerId).toBe(P2.id);
    expect(shouldPreserveYahtzeeTimer(afterRoll3, afterScore)).toBe(false);
  });

  it('enforces strict top-to-bottom sequence in ordered variant', () => {
    let state = createInitialYahtzeeState([P1], ORDERED_CFG, createDetRng(12));
    state = applyYahtzeeMove(state, P1.id, { type: 'roll' });

    // На 1-му раунді можна записати лише 'ones'
    expect(validateYahtzeeMove(state, P1.id, { type: 'score', category: 'chance' }).valid).toBe(false);
    expect(validateYahtzeeMove(state, P1.id, { type: 'score', category: 'ones' }).valid).toBe(true);

    state = applyYahtzeeMove(state, P1.id, { type: 'score', category: 'ones' });
    state = applyYahtzeeMove(state, P1.id, { type: 'roll' });
    expect(validateYahtzeeMove(state, P1.id, { type: 'score', category: 'twos' }).valid).toBe(true);
  });

  it('completes a full 13-round solo match cleanly', () => {
    let state: YahtzeeState = createInitialYahtzeeState([P1], ORDERED_CFG, createDetRng(55));

    for (const cat of YAHTZEE_CATEGORIES) {
      const prevTurn = state.turnNumber;
      state = applyYahtzeeMove(state, P1.id, { type: 'roll' });
      const next = applyYahtzeeMove(state, P1.id, { type: 'score', category: cat });
      if (next.result === null) {
        expect(next.turnNumber).toBe(prevTurn + 1);
        expect(shouldPreserveYahtzeeTimer(state, next)).toBe(false);
      }
      state = next;
    }

    expect(state.result).not.toBeNull();
    expect(state.result?.status).toBe('win');
    expect(state.result?.winnerId).toBe(P1.id);
  });

  it('handles timeout auto-play and player removal in 2p and 3p rooms', () => {
    const twoP = createInitialYahtzeeState([P1, P2], CLASSIC_CFG, createDetRng(9));
    const skipped = applyYahtzeeTimeoutOrSkip(twoP, P1.id);
    expect(skipped.nextState.activePlayerId).toBe(P2.id);
    expect(skipped.nextState.players[0]?.filledCount).toBe(1);

    // Вихід у дуелі -> технічна перемога суперника
    const forfeit = handleYahtzeePlayerRemoved(twoP, P1.id);
    expect(forfeit.nextState.result?.status).toBe('win');
    expect(forfeit.nextState.result?.winnerId).toBe(P2.id);

    // Вихід у 3-гравцевій партії -> гра триває між двома іншими
    const threeP = createInitialYahtzeeState([P1, P2, P3], CLASSIC_CFG, createDetRng(9));
    const removedOne = handleYahtzeePlayerRemoved(threeP, P1.id);
    expect(removedOne.nextState.result).toBeNull();
    expect(removedOne.nextState.activePlayerId).toBe(P2.id);
  });

  it('hard bot keeps 4-of-a-kind to hunt Yahtzee and scores immediate Yahtzee', () => {
    const rng = createDetRng(33);
    const base = createInitialYahtzeeState([P1, P2], CLASSIC_CFG, rng);

    // Випав Яцзи на 1-му кидку -> Hard бот одразу записує 'yahtzee' за 50!
    const yahtzeeRolled: YahtzeeState = {
      ...base,
      rollsUsed: 1,
      dice: [6, 6, 6, 6, 6],
    };
    const scoreDecision = chooseYahtzeeBotTurn({
      state: yahtzeeRolled,
      botId: P1.id,
      difficulty: 'hard',
      rng,
    });
    expect(scoreDecision?.move).toEqual({ type: 'score', category: 'yahtzee' });

    // Випало чотири шістки [6, 6, 2, 6, 6] на 1-му кидку -> Hard бот фіксує всі 4 шістки й перекидає двійку!
    const fourSixes: YahtzeeState = {
      ...base,
      rollsUsed: 1,
      dice: [6, 6, 2, 6, 6],
    };
    const rerollDecision = chooseYahtzeeBotTurn({
      state: fourSixes,
      botId: P1.id,
      difficulty: 'hard',
      rng,
    });
    expect(rerollDecision?.move).toEqual({
      type: 'roll',
      held: [true, true, false, true, true],
    });

    // Перевіряємо повну симуляцію партії двох ботів через плагін
    let sim = yahtzeePlugin.createInitialState(
      [P1, P2],
      { gameMode: 'yahtzee', ...CLASSIC_CFG },
      createDetRng(123),
    );
    let safety = 0;
    while (yahtzeePlugin.getResult(sim) === null && safety < 200) {
      safety += 1;
      const actor = yahtzeePlugin.getTimerTargetPlayerId(sim)!;
      const turn = yahtzeePlugin.chooseBotMove!({
        state: sim,
        botId: actor,
        difficulty: actor === P1.id ? 'hard' : 'easy',
        rng: createDetRng(100 + safety),
      });
      expect(turn).not.toBeNull();
      sim = yahtzeePlugin.applyMove(sim, actor, turn!.move);
    }
    expect(yahtzeePlugin.getResult(sim)).not.toBeNull();
  });

  it('updates lastActionUk/lastScored and resets dice state on Kreg finish, and recalculates round on removal', () => {
    let solo = createInitialKregState([P1], { gameMode: 'kreg', rounds: 5 }, createDetRng(7));
    for (let i = 0; i < 5; i += 1) {
      solo = applyKregMove(solo, P1.id, { type: 'kregRoll' });
      solo = applyKregMove(solo, P1.id, { type: 'kregScore' });
    }
    expect(solo.result).not.toBeNull();
    expect(solo.rollsUsed).toBe(0);
    expect(solo.rolledMask).toEqual([false, false, false]);
    expect(solo.held).toEqual([false, false, false]);
    expect(solo.lastScored?.playerId).toBe(P1.id);
    expect(solo.lastActionUk).toContain(P1.nickname);

    let threeP = createInitialKregState([P1, P2, P3], { gameMode: 'kreg', rounds: 5 }, createDetRng(9));
    threeP = {
      ...threeP,
      round: 1,
      activePlayerId: P1.id,
      players: [
        { ...threeP.players[0]!, roundScores: [10], totalScore: 10 },
        { ...threeP.players[1]!, roundScores: [20, 10], totalScore: 30 },
        { ...threeP.players[2]!, roundScores: [25, 20], totalScore: 45 },
      ],
    };
    const afterRemoval = handleKregPlayerRemoved(threeP, P1.id).nextState;
    expect(afterRemoval.round).toBe(3);
  });
});
