import { describe, expect, it } from 'vitest';
import {
  DurakConfigSchema,
  DurakMoveSchema,
  canBeatCard,
  createDurakDeck,
  durakPlugin,
  findLowestTrumpPlayerSeat,
  getBoutLimit,
} from './index';
import { dealInitialCards } from './deck';
import { buildCustomState, card, createSeededRng, makePlayers } from './test-helpers';

const DEFAULT_CONFIG = {
  transferable: false,
  deckSize: 36 as const,
  teamMode: false,
  neighborsOnly: false,
  jokers: false,
  cheatMode: false,
  cheatPenalty: 'return' as const,
};

describe('durakPlugin — роздача, козир та перший хід', () => {
  it('коректно роздає 36 карт на 2 гравців і кладе козир під низ колоди', () => {
    const state = durakPlugin.createInitialState(
      makePlayers(2),
      DEFAULT_CONFIG,
      createSeededRng(101),
    );
    expect(state.players).toHaveLength(2);
    expect(state.players[0]!.hand).toHaveLength(6);
    expect(state.players[1]!.hand).toHaveLength(6);
    expect(state.deck).toHaveLength(24);
    expect(state.deck[state.deck.length - 1]!.id).toBe(state.trumpCard.id);
    expect(state.trumpSuit).toBe(state.trumpCard.suit);

    const allIds = new Set([
      ...state.players.flatMap((p) => p.hand.map((c) => c.id)),
      ...state.deck.map((c) => c.id),
    ]);
    expect(allIds.size).toBe(36);
  });

  it('обробляє роздачу на 6 гравців (колода порожня, козир — остання карта 6-го гравця)', () => {
    const state = durakPlugin.createInitialState(
      makePlayers(6),
      DEFAULT_CONFIG,
      createSeededRng(77),
    );
    expect(state.deck).toHaveLength(0);
    const lastPlayerLastCard = state.players[5]!.hand[5]!;
    expect(state.trumpCard.id).toBe(lastPlayerLastCard.id);
    expect(state.trumpSuit).toBe(lastPlayerLastCard.suit);

    const view = durakPlugin.getView(state, 'p1', 'player');
    expect(view.deckCount).toBe(0);
    expect(view.trumpCard).toBeNull();
  });

  it('обирає першим атакуючим власника найменшого козиря або місце 0 без козирів', () => {
    const seat = findLowestTrumpPlayerSeat(
      [
        { seatIndex: 0, hand: [card('hearts', 10), card('spades', 11)] },
        { seatIndex: 1, hand: [card('spades', 7), card('clubs', 14)] },
        { seatIndex: 2, hand: [card('spades', 9), card('diamonds', 6)] },
      ],
      'spades',
    );
    expect(seat).toBe(1);

    const fallbackSeat = findLowestTrumpPlayerSeat(
      [
        { seatIndex: 0, hand: [card('hearts', 6)] },
        { seatIndex: 1, hand: [card('clubs', 6)] },
      ],
      'spades',
    );
    expect(fallbackSeat).toBe(0);
  });

  it('валідує схеми конфігурації, ходів та межі кількості гравців', () => {
    expect(DurakConfigSchema.safeParse(undefined)).toEqual({
      success: true,
      data: DEFAULT_CONFIG,
    });
    expect(
      DurakConfigSchema.safeParse({
        transferable: true,
        deckSize: 52,
        teamMode: true,
        neighborsOnly: true,
        jokers: true,
      }),
    ).toEqual({
      success: true,
      data: {
        transferable: true,
        deckSize: 52,
        teamMode: true,
        neighborsOnly: true,
        jokers: true,
        cheatMode: false,
        cheatPenalty: 'return',
      },
    });
    expect(DurakConfigSchema.safeParse({ deckSize: 36, jokers: true })).toEqual({
      success: true,
      data: {
        ...DEFAULT_CONFIG,
        deckSize: 36,
        jokers: false,
      },
    });
    expect(DurakConfigSchema.safeParse({ deckSize: 40 }).success).toBe(false);
    expect(DurakMoveSchema.safeParse({ type: 'attack', cardId: 'hearts-6' }).success).toBe(true);
    expect(DurakMoveSchema.safeParse({ type: 'transfer', cardId: 'hearts-6' }).success).toBe(true);
    expect(DurakMoveSchema.safeParse({ type: 'unknown' }).success).toBe(false);
    expect(() => durakPlugin.createInitialState(makePlayers(1), DEFAULT_CONFIG)).toThrow();
    expect(() => durakPlugin.createInitialState(makePlayers(7), DEFAULT_CONFIG)).toThrow();
  });
});

describe('durakPlugin — атака, захист, ліміти та взяття', () => {
  it('перевіряє правила побиття карт і заборону підкидання невідповідного номіналу', () => {
    let state = buildCustomState({
      trumpSuit: 'spades',
      hands: [
        [card('hearts', 8), card('clubs', 10), card('diamonds', 8)],
        [card('hearts', 6), card('hearts', 11), card('spades', 6)],
      ],
    });
    expect(durakPlugin.validateMove(state, 'p2', { type: 'attack', cardId: 'hearts-6' }).valid).toBe(false);
    state = durakPlugin.applyMove(state, 'p1', { type: 'attack', cardId: 'hearts-8' });
    expect(state.phase).toBe('defending');
    expect(durakPlugin.validateMove(state, 'p2', { type: 'defend', cardId: 'hearts-6' }).valid).toBe(false);

    state = durakPlugin.applyMove(state, 'p2', { type: 'defend', cardId: 'spades-6' });
    expect(state.phase).toBe('throwing');
    expect(durakPlugin.validateMove(state, 'p1', { type: 'attack', cardId: 'clubs-10' }).valid).toBe(false);
    expect(durakPlugin.validateMove(state, 'p1', { type: 'attack', cardId: 'diamonds-8' }).valid).toBe(true);
  });

  it('застосовує ліміт 5 карт до першого відбою, 6 після нього та обмеження за картами захисника', () => {
    let state = buildCustomState({
      trumpSuit: 'spades',
      hasFirstDiscard: false,
      deck: [card('clubs', 14), card('spades', 14)],
      hands: [
        [card('hearts', 6), card('diamonds', 6), card('clubs', 6), card('hearts', 7), card('diamonds', 7), card('clubs', 10)],
        [card('hearts', 8), card('diamonds', 8), card('clubs', 7), card('hearts', 9), card('diamonds', 9), card('clubs', 9)],
      ],
    });
    expect(getBoutLimit(state)).toBe(5);
    const pairs: [string, string][] = [
      ['hearts-6', 'hearts-8'],
      ['diamonds-6', 'diamonds-8'],
      ['clubs-6', 'clubs-7'],
      ['hearts-7', 'hearts-9'],
      ['diamonds-7', 'diamonds-9'],
    ];
    for (const [atk, def] of pairs) {
      state = durakPlugin.applyMove(state, 'p1', { type: 'attack', cardId: atk });
      state = durakPlugin.applyMove(state, 'p2', { type: 'defend', cardId: def });
    }
    expect(state.hasFirstDiscard).toBe(true);
    expect(state.phase).toBe('attacking');
    expect(state.attackerId).toBe('p2');

    const afterDiscard = buildCustomState({
      hasFirstDiscard: true,
      hands: [
        [card('hearts', 6), card('clubs', 6), card('diamonds', 6), card('spades', 6), card('hearts', 7), card('clubs', 7)],
        [card('hearts', 8), card('clubs', 8), card('diamonds', 8), card('spades', 8), card('hearts', 9), card('clubs', 9)],
      ],
    });
    expect(getBoutLimit(afterDiscard)).toBe(6);

    const shortDefender = buildCustomState({
      hasFirstDiscard: true,
      hands: [
        [card('hearts', 6), card('clubs', 6), card('diamonds', 6)],
        [card('hearts', 9), card('clubs', 9)],
      ],
    });
    expect(getBoutLimit(shortDefender)).toBe(2);
  });

  it('дозволяє підкидати карти у фазі «taking» до пасу всіх атакуючих і передає хід за годинниковою', () => {
    let state = buildCustomState({
      trumpSuit: 'spades',
      hands: [
        [card('hearts', 7), card('clubs', 7), card('spades', 7), card('hearts', 10)],
        [card('diamonds', 8), card('clubs', 9), card('hearts', 12), card('diamonds', 12)],
        [card('diamonds', 7), card('clubs', 11)],
      ],
    });
    state = durakPlugin.applyMove(state, 'p1', { type: 'attack', cardId: 'hearts-7' });
    state = durakPlugin.applyMove(state, 'p2', { type: 'take' });
    expect(state.phase).toBe('taking');
    expect(durakPlugin.getTimerTargetPlayerId(state)).toBe('p1');
    expect(durakPlugin.getView(state, 'p1', 'player').legalActions.passLabelUk).toBe('Пас');

    state = durakPlugin.applyMove(state, 'p1', { type: 'attack', cardId: 'clubs-7' });
    state = durakPlugin.applyMove(state, 'p1', { type: 'pass' });
    expect(durakPlugin.getTimerTargetPlayerId(state)).toBe('p3');
    state = durakPlugin.applyMove(state, 'p3', { type: 'attack', cardId: 'diamonds-7' });

    expect(state.phase).toBe('attacking');
    expect(state.hasFirstDiscard).toBe(false);
    expect(state.players[1]!.hand).toHaveLength(7);
    expect(state.attackerId).toBe('p3');
    expect(state.defenderId).toBe('p1');
  });

  it('добирає карти в порядку: атакуючий -> інші за годинниковою -> захисник останнім', () => {
    let state = buildCustomState({
      trumpSuit: 'spades',
      deck: [card('hearts', 13), card('clubs', 13), card('spades', 14)],
      hands: [
        [card('hearts', 6), card('clubs', 6), card('clubs', 10), card('diamonds', 10), card('hearts', 11)],
        [card('hearts', 9), card('clubs', 9), card('diamonds', 9), card('hearts', 12), card('clubs', 12)],
        [card('diamonds', 6), card('clubs', 11), card('diamonds', 11), card('clubs', 14), card('diamonds', 14)],
      ],
    });
    state = durakPlugin.applyMove(state, 'p1', { type: 'attack', cardId: 'hearts-6' });
    state = durakPlugin.applyMove(state, 'p2', { type: 'defend', cardId: 'hearts-9' });
    state = durakPlugin.applyMove(state, 'p1', { type: 'pass' });
    state = durakPlugin.applyMove(state, 'p3', { type: 'pass' });

    expect(state.deck).toHaveLength(0);
    expect(state.players[0]!.hand.map((c) => c.id)).toEqual(
      expect.arrayContaining(['hearts-13', 'clubs-13']),
    );
    expect(state.players[2]!.hand.map((c) => c.id)).toContain('spades-14');
    expect(state.players[1]!.hand).toHaveLength(4);
  });
});

describe('durakPlugin — завершення партії, бот-таймаут, видалення гравця та приватність', () => {
  it('визначає перемогу при виході передостаннього гравця та нічию при одночасному виході', () => {
    let winState = buildCustomState({
      trumpSuit: 'spades',
      hands: [
        [card('hearts', 7)],
        [card('hearts', 10), card('clubs', 6)],
      ],
    });
    winState = durakPlugin.applyMove(winState, 'p1', { type: 'attack', cardId: 'hearts-7' });
    winState = durakPlugin.applyMove(winState, 'p2', { type: 'defend', cardId: 'hearts-10' });
    expect(winState.phase).toBe('finished');
    expect(durakPlugin.getResult(winState)).toMatchObject({
      status: 'win',
      winnerId: 'p1',
      loserId: 'p2',
    });

    let drawState = buildCustomState({
      trumpSuit: 'spades',
      hands: [[card('hearts', 7)], [card('hearts', 10)]],
    });
    drawState = durakPlugin.applyMove(drawState, 'p1', { type: 'attack', cardId: 'hearts-7' });
    drawState = durakPlugin.applyMove(drawState, 'p2', { type: 'defend', cardId: 'hearts-10' });
    expect(durakPlugin.getResult(drawState)).toEqual({
      status: 'draw',
      reasonUk: 'Нічия! Обидва гравці вийшли одночасно',
    });
  });

  it('виконує всі 3 сценарії applyTimeoutOrSkip (атака найменшою, миттєве взяття, пас)', () => {
    const attackState = buildCustomState({
      trumpSuit: 'spades',
      hands: [
        [card('spades', 6), card('hearts', 9), card('clubs', 7)],
        [card('hearts', 12), card('clubs', 12)],
      ],
    });
    const out1 = durakPlugin.applyTimeoutOrSkip(attackState, 'p1');
    expect(out1.noticeUk).toBe('Час вийшов — зроблено автоматичний хід з найменшої карти');
    expect(out1.nextState.tablePairs[0]!.attack.id).toBe('clubs-7');
    expect(out1.nextState.phase).toBe('defending');

    const out2 = durakPlugin.applyTimeoutOrSkip(out1.nextState, 'p2');
    expect(out2.noticeUk).toBe('Час вийшов — захисник забрав карти зі столу');
    expect(out2.nextState.phase).toBe('attacking');
    expect(out2.nextState.players[1]!.hand).toHaveLength(3);

    let throwState = buildCustomState({
      trumpSuit: 'spades',
      hands: [
        [card('hearts', 7), card('clubs', 7)],
        [card('hearts', 11), card('clubs', 12)],
      ],
    });
    throwState = durakPlugin.applyMove(throwState, 'p1', { type: 'attack', cardId: 'hearts-7' });
    throwState = durakPlugin.applyMove(throwState, 'p2', { type: 'defend', cardId: 'hearts-11' });
    const out3 = durakPlugin.applyTimeoutOrSkip(throwState, 'p1');
    expect(out3.noticeUk).toBe('Час вийшов — автоматично обрано «Бито / Пас»');
    expect(out3.nextState.phase).toBe('attacking');
    expect(out3.nextState.attackerId).toBe('p2');

    const onlyTrumps = buildCustomState({
      trumpSuit: 'spades',
      hands: [
        [card('spades', 12), card('spades', 8)],
        [card('hearts', 10)],
      ],
    });
    const out4 = durakPlugin.applyTimeoutOrSkip(onlyTrumps, 'p1');
    expect(out4.nextState.tablePairs[0]!.attack.id).toBe('spades-8');
  });

  it('коректно обробляє handlePlayerRemoved для 3 гравців (продовження) та 2 гравців (перемога)', () => {
    let threeState = buildCustomState({
      trumpSuit: 'spades',
      deck: [card('clubs', 13), card('spades', 13)],
      hands: [
        [card('hearts', 7), card('clubs', 7)],
        [card('hearts', 11), card('clubs', 12)],
        [card('diamonds', 7), card('diamonds', 9)],
      ],
    });
    threeState = durakPlugin.applyMove(threeState, 'p1', { type: 'attack', cardId: 'hearts-7' });
    const afterDefRemoved = durakPlugin.handlePlayerRemoved(threeState, 'p2').nextState;
    expect(afterDefRemoved.phase).toBe('attacking');
    expect(afterDefRemoved.discard).toHaveLength(3);
    expect(durakPlugin.getTimerTargetPlayerId(afterDefRemoved)).toBe('p3');

    const throwingThree = durakPlugin.applyMove(threeState, 'p2', { type: 'defend', cardId: 'hearts-11' });
    expect(durakPlugin.getView(throwingThree, 'p1', 'player').legalActions.passLabelUk).toBe('Бито');
    const afterThrowerRemoved = durakPlugin.handlePlayerRemoved(throwingThree, 'p1').nextState;
    expect(afterThrowerRemoved.phase).toBe('throwing');
    expect(durakPlugin.getTimerTargetPlayerId(afterThrowerRemoved)).toBe('p3');

    const afterAttRemoved = durakPlugin.handlePlayerRemoved(afterDefRemoved, 'p3').nextState;
    expect(afterAttRemoved.phase).toBe('finished');
    expect(durakPlugin.getResult(afterAttRemoved)).toMatchObject({
      status: 'win',
      winnerId: 'p1',
      reasonUk: 'Перемога: інші гравці залишили гру',
    });
  });

  it('гарантує сувору приватність getView для гравця та глядача', () => {
    const state = durakPlugin.createInitialState(
      makePlayers(2),
      DEFAULT_CONFIG,
      createSeededRng(2026),
    );
    const playerAView = durakPlugin.getView(state, 'p1', 'player');
    const spectatorView = durakPlugin.getView(state, 'spectator-1', 'spectator');

    const playerAJson = JSON.stringify(playerAView);
    const spectatorJson = JSON.stringify(spectatorView);

    expect(spectatorView.myHand).toEqual([]);
    expect(playerAView.myHand).toHaveLength(6);
    for (const p of playerAView.players) {
      expect('hand' in p).toBe(false);
    }

    const hiddenDeckCards = state.deck.slice(0, -1);
    for (const hiddenCard of [...state.players[1]!.hand, ...hiddenDeckCards]) {
      expect(playerAJson).not.toContain(`"${hiddenCard.id}"`);
      expect(spectatorJson).not.toContain(`"${hiddenCard.id}"`);
    }
    for (const playerACard of state.players[0]!.hand) {
      expect(spectatorJson).not.toContain(`"${playerACard.id}"`);
    }
  });
});

describe('durakPlugin — перевідний режим (transferable)', () => {
  it('підтримує перевід для 2 гравців та ланцюговий перевід A -> B -> C для 3 гравців', () => {
    let twoState = buildCustomState({
      transferable: true,
      trumpSuit: 'spades',
      hands: [
        [card('hearts', 7), card('hearts', 10), card('clubs', 11)],
        [card('clubs', 7), card('diamonds', 9)],
      ],
    });
    twoState = durakPlugin.applyMove(twoState, 'p1', { type: 'attack', cardId: 'hearts-7' });
    const p2View = durakPlugin.getView(twoState, 'p2', 'player');
    expect(p2View.transferable).toBe(true);
    expect(p2View.legalActions.transferableCardIds).toEqual(['clubs-7']);
    expect(p2View.legalActions.playableCardIds).toContain('clubs-7');

    twoState = durakPlugin.applyMove(twoState, 'p2', { type: 'transfer', cardId: 'clubs-7' });
    expect(twoState.attackerId).toBe('p2');
    expect(twoState.defenderId).toBe('p1');
    expect(twoState.phase).toBe('defending');
    expect(twoState.tablePairs).toHaveLength(2);

    let chain = buildCustomState({
      transferable: true,
      trumpSuit: 'spades',
      hands: [
        [card('hearts', 8), card('hearts', 12), card('clubs', 12), card('diamonds', 12)],
        [card('clubs', 8), card('clubs', 10)],
        [card('diamonds', 8), card('hearts', 11), card('clubs', 11)],
      ],
    });
    chain = durakPlugin.applyMove(chain, 'p1', { type: 'attack', cardId: 'hearts-8' });
    chain = durakPlugin.applyMove(chain, 'p2', { type: 'transfer', cardId: 'clubs-8' });
    expect(chain.attackerId).toBe('p2');
    expect(chain.defenderId).toBe('p3');
    chain = durakPlugin.applyMove(chain, 'p3', { type: 'transfer', cardId: 'diamonds-8' });
    expect(chain.attackerId).toBe('p3');
    expect(chain.defenderId).toBe('p1');
    expect(chain.tablePairs).toHaveLength(3);
  });

  it('відхиляє перевід при вимкненому режимі, після початку захисту або при нестачі карт у наступного захисника', () => {
    const disabled = durakPlugin.applyMove(
      buildCustomState({
        transferable: false,
        hands: [
          [card('hearts', 7), card('clubs', 10), card('diamonds', 10)],
          [card('clubs', 7), card('hearts', 11)],
        ],
      }),
      'p1',
      { type: 'attack', cardId: 'hearts-7' },
    );
    expect(durakPlugin.validateMove(disabled, 'p2', { type: 'transfer', cardId: 'clubs-7' }).valid).toBe(false);

    const lowCards = durakPlugin.applyMove(
      buildCustomState({
        transferable: true,
        hands: [
          [card('hearts', 7), card('clubs', 10)],
          [card('clubs', 7), card('hearts', 11)],
        ],
      }),
      'p1',
      { type: 'attack', cardId: 'hearts-7' },
    );
    expect(durakPlugin.validateMove(lowCards, 'p2', { type: 'transfer', cardId: 'clubs-7' }).valid).toBe(false);

    let partiallyDefended = buildCustomState({
      transferable: true,
      trumpSuit: 'spades',
      hands: [
        [card('hearts', 7), card('hearts', 10), card('clubs', 10)],
        [card('clubs', 7), card('diamonds', 7), card('hearts', 9)],
        [card('spades', 7), card('hearts', 12), card('clubs', 12), card('diamonds', 12)],
      ],
    });
    partiallyDefended = durakPlugin.applyMove(partiallyDefended, 'p1', { type: 'attack', cardId: 'hearts-7' });
    partiallyDefended = durakPlugin.applyMove(partiallyDefended, 'p2', { type: 'transfer', cardId: 'clubs-7' });
    partiallyDefended = durakPlugin.applyMove(partiallyDefended, 'p3', {
      type: 'defend',
      cardId: 'hearts-12',
      pairIndex: 0,
    });
    expect(
      durakPlugin.validateMove(partiallyDefended, 'p3', { type: 'transfer', cardId: 'spades-7' }).valid,
    ).toBe(false);
  });

  it('дозволяє перевід останньою картою при порожній колоді (попередній захисник виходить, наступний захищається)', () => {
    let state = buildCustomState({
      transferable: true,
      trumpSuit: 'spades',
      deck: [],
      hands: [
        [card('hearts', 7), card('hearts', 12), card('clubs', 12)],
        [card('clubs', 7)],
      ],
    });
    state = durakPlugin.applyMove(state, 'p1', { type: 'attack', cardId: 'hearts-7' });
    state = durakPlugin.applyMove(state, 'p2', { type: 'transfer', cardId: 'clubs-7' });

    expect(state.players[1]!.isOut).toBe(true);
    expect(state.players[1]!.outOrder).toBe(1);
    expect(state.phase).toBe('defending');
    expect(state.defenderId).toBe('p1');
    expect(durakPlugin.getTimerTargetPlayerId(state)).toBe('p1');

    state = durakPlugin.applyMove(state, 'p1', { type: 'defend', cardId: 'hearts-12', pairIndex: 0 });
    state = durakPlugin.applyMove(state, 'p1', { type: 'defend', cardId: 'clubs-12', pairIndex: 1 });
    expect(durakPlugin.getResult(state)).toEqual({
      status: 'draw',
      reasonUk: 'Нічия! Обидва гравці вийшли одночасно',
    });
  });
});

describe('durakPlugin — колода 52 карти (deckSize: 52)', () => {
  it('створює 52 унікальні карти включно з рангами 2..5 та роздає на 6 гравців із 16 картами в колоді', () => {
    const deck52 = createDurakDeck(52);
    expect(deck52).toHaveLength(52);
    expect(new Set(deck52.map((c) => c.id)).size).toBe(52);
    for (const rank of [2, 3, 4, 5] as const) {
      expect(deck52.filter((c) => c.rank === rank)).toHaveLength(4);
    }

    const state = durakPlugin.createInitialState(
      makePlayers(6),
      { ...DEFAULT_CONFIG, deckSize: 52 },
      createSeededRng(520),
    );
    expect(state.deckSize).toBe(52);
    expect(state.deck).toHaveLength(16);
    expect(state.deck[state.deck.length - 1]!.id).toBe(state.trumpCard.id);

    const view = durakPlugin.getView(state, 'p1', 'player');
    expect(view.deckSize).toBe(52);
    expect(view.deckCount).toBe(16);
    expect(view.trumpCard).toEqual(state.trumpCard);
  });

  it('обирає першим гравця з козирною двійкою та дозволяє шістці бити пʼятірку тієї ж масті', () => {
    const firstSeat = findLowestTrumpPlayerSeat(
      [
        { seatIndex: 0, hand: [card('spades', 6), card('hearts', 10)] },
        { seatIndex: 1, hand: [card('spades', 2), card('clubs', 5)] },
        { seatIndex: 2, hand: [card('spades', 3), card('diamonds', 4)] },
      ],
      'spades',
    );
    expect(firstSeat).toBe(1);

    expect(canBeatCard(card('hearts', 5), card('hearts', 6), 'spades')).toBe(true);
    expect(canBeatCard(card('hearts', 6), card('hearts', 5), 'spades')).toBe(false);

    let state = buildCustomState({
      deckSize: 52,
      trumpSuit: 'spades',
      hands: [
        [card('hearts', 5), card('clubs', 5)],
        [card('hearts', 6), card('diamonds', 4)],
      ],
    });
    state = durakPlugin.applyMove(state, 'p1', { type: 'attack', cardId: 'hearts-5' });
    state = durakPlugin.applyMove(state, 'p2', { type: 'defend', cardId: 'hearts-6' });
    expect(state.phase).toBe('throwing');
  });
});

describe('durakPlugin — командний режим 2v2, тільки сусіди та джокери', () => {
  it('у teamMode (2 на 2) напарник не підкидає своєму захиснику, а перемога зараховується при виході обох гравців команди', () => {
    const nonFour = durakPlugin.createInitialState(
      makePlayers(3),
      { ...DEFAULT_CONFIG, teamMode: true },
      createSeededRng(12),
    );
    expect(nonFour.teamMode).toBe(false);

    let state = buildCustomState({
      teamMode: true,
      trumpSuit: 'spades',
      deck: [],
      hands: [
        [card('hearts', 7)], // p1 (team 0) — вийде першим
        [card('hearts', 9), card('clubs', 10)], // p2 (team 1, defender)
        [card('diamonds', 7)], // p3 (team 0) — напарник p1
        [card('clubs', 7), card('diamonds', 11)], // p4 (team 1) — напарник p2 (НЕ може підкидати!)
      ],
    });
    expect(durakPlugin.getView(state, 'p1', 'player').teamMode).toBe(true);
    expect(state.players.map((p) => p.teamIndex)).toEqual([0, 1, 0, 1]);

    state = durakPlugin.applyMove(state, 'p1', { type: 'attack', cardId: 'hearts-7' });
    state = durakPlugin.applyMove(state, 'p2', { type: 'defend', cardId: 'hearts-9' });
    // p1 вже без карт, p4 — напарник захисника p2 (пропускається!), хід підкидання лише в p3!
    expect(state.phase).toBe('throwing');
    expect(durakPlugin.getTimerTargetPlayerId(state)).toBe('p3');

    state = durakPlugin.applyMove(state, 'p3', { type: 'attack', cardId: 'diamonds-7' });
    state = durakPlugin.applyMove(state, 'p2', { type: 'take' });
    // Обидва гравці команди 0 (p1 та p3) вийшли — перемога команди 0!
    expect(state.phase).toBe('finished');
    expect(durakPlugin.getResult(state)).toMatchObject({
      status: 'win',
      winnerId: 'p1',
    });
    expect(durakPlugin.getResult(state)?.reasonUk).toContain('Перемога команди');
  });

  it('у neighborsOnly дозволяє підкидати лише сусідам захисника зліва та справа, блокуючи гравця навпроти', () => {
    let state = buildCustomState({
      neighborsOnly: true,
      trumpSuit: 'spades',
      hands: [
        [card('hearts', 7), card('spades', 7)], // p1 (лівий сусід p2)
        [card('hearts', 9), card('clubs', 11)], // p2 (захисник)
        [card('diamonds', 9), card('clubs', 12)], // p3 (правий сусід p2)
        [card('clubs', 7), card('diamonds', 7)], // p4 (навпроти p2 — НЕ сусід!)
      ],
    });
    expect(durakPlugin.getView(state, 'p1', 'player').neighborsOnly).toBe(true);

    state = durakPlugin.applyMove(state, 'p1', { type: 'attack', cardId: 'hearts-7' });
    state = durakPlugin.applyMove(state, 'p2', { type: 'defend', cardId: 'hearts-9' });
    expect(durakPlugin.getTimerTargetPlayerId(state)).toBe('p1');
    state = durakPlugin.applyMove(state, 'p1', { type: 'pass' });
    expect(durakPlugin.getTimerTargetPlayerId(state)).toBe('p3');
    state = durakPlugin.applyMove(state, 'p3', { type: 'pass' });

    // p4 проігноровано, кон одразу завершується «Бито»!
    expect(state.phase).toBe('attacking');
    expect(state.attackerId).toBe('p2');
  });

  it('підтримує режим із двома джокерами (джокер бʼє козирного туза, червоний джокер бʼє чорного)', () => {
    const deck54 = createDurakDeck(52, true);
    expect(deck54).toHaveLength(54);
    const redJoker = deck54.find((c) => c.id === 'JOKER-RED')!;
    const blackJoker = deck54.find((c) => c.id === 'JOKER-BLACK')!;
    expect(redJoker).toMatchObject({ rank: 15, isJoker: true });
    expect(blackJoker).toMatchObject({ rank: 15, isJoker: true });

    const trumpAce = card('spades', 14);
    expect(canBeatCard(trumpAce, blackJoker, 'spades')).toBe(true);
    expect(canBeatCard(blackJoker, trumpAce, 'spades')).toBe(false);
    expect(canBeatCard(blackJoker, redJoker, 'spades')).toBe(true);
    expect(canBeatCard(redJoker, blackJoker, 'spades')).toBe(false);

    let state = buildCustomState({
      deckSize: 52,
      jokers: true,
      transferable: true,
      trumpSuit: 'spades',
      hands: [
        [trumpAce, card('hearts', 14)],
        [blackJoker, card('clubs', 10)],
      ],
    });
    expect(durakPlugin.getView(state, 'p1', 'player').jokers).toBe(true);
    state = durakPlugin.applyMove(state, 'p1', { type: 'attack', cardId: 'spades-14' });
    state = durakPlugin.applyMove(state, 'p2', { type: 'defend', cardId: 'JOKER-BLACK' });
    expect(state.phase).toBe('throwing');
  });

  it('не обирає Джокера відкритим козирем під колодою у dealInitialCards', () => {
    const deck54 = createDurakDeck(52, true);
    const nonJokers = deck54.filter((c) => !c.isJoker);
    const jokers = deck54.filter((c) => c.isJoker);
    const rigged = [
      ...nonJokers.slice(0, 12),
      ...jokers,
      ...nonJokers.slice(12),
    ];

    const dealt = dealInitialCards(rigged, 2);
    expect(dealt.trumpCard.isJoker).toBeFalsy();
    expect(dealt.trumpCard.id).toBe(nonJokers[12]!.id);
    expect(dealt.deck[dealt.deck.length - 1]!.id).toBe(dealt.trumpCard.id);
    expect(dealt.deck.some((c) => c.id === 'JOKER-RED')).toBe(true);
    expect(dealt.deck.some((c) => c.id === 'JOKER-BLACK')).toBe(true);
    expect(dealt.deck).toHaveLength(42);
  });
});

describe('durakPlugin — авто-пас без карт та підкидання по кругу', () => {
  it('автоматично завершує кон як «Бито» у фазі throwing, коли ні в кого немає карт для підкидання, і пропускає гравців без них', () => {
    let autoBito = buildCustomState({
      trumpSuit: 'spades',
      hands: [
        [card('hearts', 7), card('clubs', 10)],
        [card('hearts', 11), card('clubs', 12)],
        [card('diamonds', 8), card('diamonds', 9)],
      ],
    });
    autoBito = durakPlugin.applyMove(autoBito, 'p1', { type: 'attack', cardId: 'hearts-7' });
    autoBito = durakPlugin.applyMove(autoBito, 'p2', { type: 'defend', cardId: 'hearts-11' });
    expect(autoBito.phase).toBe('attacking');
    expect(autoBito.attackerId).toBe('p2');
    expect(autoBito.discard).toHaveLength(2);

    let skipToP3 = buildCustomState({
      trumpSuit: 'spades',
      hands: [
        [card('hearts', 7), card('clubs', 10)],
        [card('hearts', 11), card('clubs', 12)],
        [card('diamonds', 7), card('diamonds', 9)],
      ],
    });
    skipToP3 = durakPlugin.applyMove(skipToP3, 'p1', { type: 'attack', cardId: 'hearts-7' });
    skipToP3 = durakPlugin.applyMove(skipToP3, 'p2', { type: 'defend', cardId: 'hearts-11' });
    expect(skipToP3.phase).toBe('throwing');
    expect(durakPlugin.getTimerTargetPlayerId(skipToP3)).toBe('p3');
  });

  it('автоматично завершує взяття у фазі taking без відповідних карт і не дає повторного ходу тому, хто вже спасував', () => {
    let instantTake = buildCustomState({
      trumpSuit: 'spades',
      hands: [
        [card('hearts', 7), card('clubs', 10)],
        [card('hearts', 11), card('clubs', 12)],
        [card('diamonds', 8), card('diamonds', 9)],
      ],
    });
    instantTake = durakPlugin.applyMove(instantTake, 'p1', { type: 'attack', cardId: 'hearts-7' });
    instantTake = durakPlugin.applyMove(instantTake, 'p2', { type: 'take' });
    expect(instantTake.phase).toBe('attacking');
    expect(instantTake.attackerId).toBe('p3');
    expect(instantTake.players[1]!.hand).toHaveLength(3);

    let circleState = buildCustomState({
      trumpSuit: 'spades',
      hands: [
        [card('hearts', 7), card('clubs', 7), card('spades', 7)],
        [card('diamonds', 8), card('clubs', 9), card('hearts', 12), card('diamonds', 12)],
        [card('diamonds', 7), card('clubs', 11)],
      ],
    });
    circleState = durakPlugin.applyMove(circleState, 'p1', { type: 'attack', cardId: 'hearts-7' });
    circleState = durakPlugin.applyMove(circleState, 'p2', { type: 'take' });
    circleState = durakPlugin.applyMove(circleState, 'p1', { type: 'attack', cardId: 'clubs-7' });
    circleState = durakPlugin.applyMove(circleState, 'p1', { type: 'pass' });
    expect(durakPlugin.getTimerTargetPlayerId(circleState)).toBe('p3');

    circleState = durakPlugin.applyMove(circleState, 'p3', { type: 'attack', cardId: 'diamonds-7' });
    expect(circleState.phase).toBe('attacking');
    expect(circleState.attackerId).toBe('p3');
    expect(circleState.players[1]!.hand).toHaveLength(7);
  });

  it('сортує карти в руці за мастю з чергуванням кольорів, виносячи козирі й джокери праворуч', () => {
    const redJoker = createDurakDeck(52, true).find((c) => c.id === 'JOKER-RED')!;
    const state = buildCustomState({
      deckSize: 52,
      jokers: true,
      trumpSuit: 'spades',
      hands: [
        [
          card('diamonds', 12),
          card('hearts', 10),
          card('spades', 6),
          redJoker,
          card('clubs', 7),
          card('hearts', 7),
          card('diamonds', 10),
          card('spades', 14),
        ],
        [card('clubs', 9)],
      ],
    });
    const view = durakPlugin.getView(state, 'p1', 'player');
    expect(view.myHand.map((c) => c.id)).toEqual([
      'hearts-7',
      'hearts-10',
      'clubs-7',
      'diamonds-10',
      'diamonds-12',
      'spades-6',
      'spades-14',
      'JOKER-RED',
    ]);
  });

  it('зберігає lastBout із фінальними картами для анімації «Бито» та «Взяти»', () => {
    let state = buildCustomState({
      trumpSuit: 'spades',
      hands: [
        [card('hearts', 7), card('clubs', 10)],
        [card('hearts', 11), card('clubs', 12)],
        [card('diamonds', 8), card('diamonds', 9)],
      ],
    });
    expect(state.lastBout).toBeNull();

    state = durakPlugin.applyMove(state, 'p1', { type: 'attack', cardId: 'hearts-7' });
    state = durakPlugin.applyMove(state, 'p2', { type: 'defend', cardId: 'hearts-11' });

    const viewAfterBito = durakPlugin.getView(state, 'p1', 'player');
    expect(viewAfterBito.tablePairs).toHaveLength(0);
    expect(viewAfterBito.lastBout).toEqual({
      id: 1,
      outcome: 'bito',
      pairs: [{ attack: card('hearts', 7), defense: card('hearts', 11) }],
      defenderId: 'p2',
      defenderNickname: 'Гравець 2',
    });

    state = durakPlugin.applyMove(state, 'p2', { type: 'attack', cardId: 'clubs-12' });
    state = durakPlugin.applyMove(state, 'p3', { type: 'take' });

    const viewAfterTake = durakPlugin.getView(state, 'p3', 'player');
    expect(viewAfterTake.lastBout).toEqual({
      id: 2,
      outcome: 'take',
      pairs: [{ attack: card('clubs', 12), defense: null }],
      defenderId: 'p3',
      defenderNickname: 'Гравець 3',
    });
  });
});
