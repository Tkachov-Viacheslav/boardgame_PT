import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  UNO_COLORS,
  UNO_META,
  UnoConfigSchema,
  UnoMoveSchema,
  createUnoDeck,
  unoPlugin,
  type UnoCard,
  type UnoColor,
  type UnoState,
} from './index';

function makePlayers(count: number): PlayerInfo[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    nickname: `Гравець ${idx + 1}`,
    avatarSeed: `seed-${idx + 1}`,
  }));
}

function card(
  color: UnoCard['color'],
  value: UnoCard['value'],
  suffix = '0',
): UnoCard {
  return { id: `${color}-${value}-${suffix}`, color, value };
}

function makeCustomState(overrides: Partial<UnoState> = {}): UnoState {
  const basePlayers = makePlayers(3).map((player, seatIndex) => ({
    ...player,
    seatIndex,
    hand: [card('red', '1', `p${seatIndex}`), card('blue', '2', `p${seatIndex}`)],
    calledUno: false,
    isRemoved: false,
  }));

  return {
    stacking: true,
    sevenZero: false,
    drawUntilPlayable: false,
    jumpIn: false,
    players: basePlayers,
    drawPile: [card('green', '9', 'd1'), card('yellow', '8', 'd2'), card('red', '7', 'd3')],
    discardPile: [card('red', '5', 'top')],
    activeColor: 'red',
    direction: 1,
    activePlayerId: 'p1',
    pendingDrawCount: 0,
    drawnPlayableCardId: null,
    lastActionUk: null,
    result: null,
    ...overrides,
  };
}

describe('UNO deck & setup', () => {
  it('builds a standard 108-card deck with unique ids and exact composition', () => {
    const deck = createUnoDeck();
    expect(deck).toHaveLength(108);
    expect(new Set(deck.map((c) => c.id)).size).toBe(108);

    for (const color of UNO_COLORS) {
      const colored = deck.filter((c) => c.color === color);
      expect(colored).toHaveLength(25);
      expect(colored.filter((c) => c.value === '0')).toHaveLength(1);
      expect(colored.filter((c) => c.value === 'skip')).toHaveLength(2);
      expect(colored.filter((c) => c.value === 'reverse')).toHaveLength(2);
      expect(colored.filter((c) => c.value === 'draw2')).toHaveLength(2);
    }

    expect(deck.filter((c) => c.value === 'wild')).toHaveLength(4);
    expect(deck.filter((c) => c.value === 'wild4')).toHaveLength(4);
  });

  it('defaults config stacking to true and deals 7 cards with a colored opening card', () => {
    expect(UnoConfigSchema.parse(undefined)).toEqual({
      stacking: true,
      sevenZero: false,
      drawUntilPlayable: false,
      jumpIn: false,
    });
    expect(UnoConfigSchema.parse({})).toEqual({
      stacking: true,
      sevenZero: false,
      drawUntilPlayable: false,
      jumpIn: false,
    });
    expect(UnoConfigSchema.parse({ stacking: false, sevenZero: true, jumpIn: true })).toEqual({
      stacking: false,
      sevenZero: true,
      drawUntilPlayable: false,
      jumpIn: true,
    });
    expect(unoPlugin.meta).toEqual(UNO_META);

    const state = unoPlugin.createInitialState(
      makePlayers(4),
      UnoConfigSchema.parse({ stacking: true }),
      () => 0.42,
    );
    expect(state.players.every((p) => p.hand.length === 7)).toBe(true);
    expect(state.discardPile).toHaveLength(1);
    expect(state.discardPile[0].color).not.toBe('wild');
    expect(state.activeColor).toBe(state.discardPile[0].color);
    expect(state.drawPile.length + 4 * 7 + 1).toBe(108);
  });

  it('validates moves with UnoMoveSchema', () => {
    expect(UnoMoveSchema.safeParse({ type: 'play', cardId: 'red-5-0' }).success).toBe(true);
    expect(
      UnoMoveSchema.safeParse({ type: 'play', cardId: 'wild-wild-0', chosenColor: 'green' })
        .success,
    ).toBe(true);
    expect(UnoMoveSchema.safeParse({ type: 'draw' }).success).toBe(true);
    expect(UnoMoveSchema.safeParse({ type: 'pass' }).success).toBe(true);
    expect(UnoMoveSchema.safeParse({ type: 'call_uno' }).success).toBe(true);
    expect(UnoMoveSchema.safeParse({ type: 'catch_uno', targetPlayerId: 'p2' }).success).toBe(
      true,
    );
    expect(UnoMoveSchema.safeParse({ type: 'play', cardId: '' }).success).toBe(false);
  });
});

describe('UNO core rules: skip, reverse, wild, victory', () => {
  it('skips next active player on skip card', () => {
    const state = makeCustomState();
    state.players[0].hand = [card('red', 'skip', 's1'), card('blue', '3', 'b1')];

    const next = unoPlugin.applyMove(state, 'p1', { type: 'play', cardId: 'red-skip-s1' });
    expect(next.activePlayerId).toBe('p3');
  });

  it('reverses turn direction with 3+ players and acts as skip with 2 players', () => {
    const state3 = makeCustomState();
    state3.players[0].hand = [card('red', 'reverse', 'r1'), card('blue', '3', 'b1')];
    const next3 = unoPlugin.applyMove(state3, 'p1', { type: 'play', cardId: 'red-reverse-r1' });
    expect(next3.direction).toBe(-1);
    expect(next3.activePlayerId).toBe('p3');

    const twoPlayers = makePlayers(2).map((p, idx) => ({
      ...p,
      seatIndex: idx,
      hand: [card('red', 'reverse', `r-${idx}`), card('green', '4', `g-${idx}`)],
      calledUno: false,
      isRemoved: false,
    }));
    const state2 = makeCustomState({ players: twoPlayers });
    const next2 = unoPlugin.applyMove(state2, 'p1', { type: 'play', cardId: 'red-reverse-r-0' });
    expect(next2.direction).toBe(-1);
    expect(next2.activePlayerId).toBe('p1');
  });

  it('requires chosenColor for wild cards and finishes immediately on last card', () => {
    const state = makeCustomState();
    state.players[0].hand = [card('wild', 'wild', 'w0')];

    const invalid = unoPlugin.validateMove(state, 'p1', { type: 'play', cardId: 'wild-wild-w0' });
    expect(invalid.valid).toBe(false);

    const next = unoPlugin.applyMove(state, 'p1', {
      type: 'play',
      cardId: 'wild-wild-w0',
      chosenColor: 'blue',
    });
    expect(next.activeColor).toBe('blue');
    expect(next.result).toEqual({
      status: 'win',
      winnerId: 'p1',
      reasonUk: 'Усі карти скинуто — перемога в UNO!',
    });
    expect(unoPlugin.getTimerTargetPlayerId(next)).toBeNull();
  });
});

describe('UNO draw2 & wild4 stacking vs non-stacking', () => {
  it('stacks draw2 -> draw2 -> wild4 when stacking is enabled, then forces penalty draw', () => {
    const state = makeCustomState({ stacking: true });
    state.players[0].hand = [card('red', 'draw2', 'a'), card('blue', '1', 'a2')];
    state.players[1].hand = [
      card('green', 'draw2', 'b'),
      card('red', '9', 'b2'),
    ];
    state.players[2].hand = [card('wild', 'wild4', 'c'), card('yellow', '3', 'c2')];
    state.drawPile = Array.from({ length: 12 }, (_, i) => card('blue', '4', `pile-${i}`));

    const s1 = unoPlugin.applyMove(state, 'p1', { type: 'play', cardId: 'red-draw2-a' });
    expect(s1.pendingDrawCount).toBe(2);
    expect(s1.activePlayerId).toBe('p2');
    expect(unoPlugin.validateMove(s1, 'p2', { type: 'play', cardId: 'red-9-b2' }).valid).toBe(
      false,
    );

    const s2 = unoPlugin.applyMove(s1, 'p2', { type: 'play', cardId: 'green-draw2-b' });
    expect(s2.pendingDrawCount).toBe(4);
    expect(s2.activePlayerId).toBe('p3');

    const s3 = unoPlugin.applyMove(s2, 'p3', {
      type: 'play',
      cardId: 'wild-wild4-c',
      chosenColor: 'yellow',
    });
    expect(s3.pendingDrawCount).toBe(8);
    expect(s3.activeColor).toBe('yellow');
    expect(s3.activePlayerId).toBe('p1');

    const s4 = unoPlugin.applyMove(s3, 'p1', { type: 'draw' });
    expect(s4.pendingDrawCount).toBe(0);
    expect(s4.players[0].hand).toHaveLength(9);
    expect(s4.activePlayerId).toBe('p2');
  });

  it('applies immediate penalty and skips victim when stacking is disabled', () => {
    const state = makeCustomState({ stacking: false });
    state.players[0].hand = [card('red', 'draw2', 'a'), card('blue', '1', 'a2')];
    state.drawPile = [card('green', '2', 'd1'), card('yellow', '3', 'd2')];

    const next = unoPlugin.applyMove(state, 'p1', { type: 'play', cardId: 'red-draw2-a' });
    expect(next.pendingDrawCount).toBe(0);
    expect(next.players[1].hand).toHaveLength(4);
    expect(next.activePlayerId).toBe('p3');
  });
});

describe('UNO draw, reshuffle, pass, UNO callout & catch', () => {
  it('reshuffles discard pile when drawPile is empty and supports draw-playable-then-pass', () => {
    const state = makeCustomState({
      drawPile: [],
      discardPile: [card('red', '9', 'recycled'), card('red', '5', 'top')],
    });
    state.players[0].hand = [card('blue', '1', 'p1-a'), card('green', '2', 'p1-b')];

    const afterDraw = unoPlugin.applyMove(state, 'p1', { type: 'draw' });
    expect(afterDraw.drawnPlayableCardId).toBe('red-9-recycled');
    expect(afterDraw.activePlayerId).toBe('p1');
    expect(afterDraw.discardPile).toHaveLength(1);
    expect(unoPlugin.validateMove(afterDraw, 'p1', { type: 'draw' }).valid).toBe(false);

    const afterPass = unoPlugin.applyMove(afterDraw, 'p1', { type: 'pass' });
    expect(afterPass.drawnPlayableCardId).toBeNull();
    expect(afterPass.activePlayerId).toBe('p2');
  });

  it('allows call_uno at 2 cards on turn, or catch_uno (+2 penalty) when forgotten', () => {
    const state = makeCustomState();
    state.players[0].hand = [card('red', '4', 'a1'), card('blue', '7', 'a2')];

    const forgotState = unoPlugin.applyMove(state, 'p1', { type: 'play', cardId: 'red-4-a1' });
    expect(forgotState.players[0].hand).toHaveLength(1);
    expect(forgotState.players[0].calledUno).toBe(false);

    const p2View = unoPlugin.getView(forgotState, 'p2', 'player');
    expect(p2View.legalActions.catchablePlayerIds).toEqual(['p1']);
    expect(p2View.players[0].canBeCaught).toBe(true);

    const caught = unoPlugin.applyMove(forgotState, 'p2', {
      type: 'catch_uno',
      targetPlayerId: 'p1',
    });
    expect(caught.players[0].hand).toHaveLength(3);
    expect(unoPlugin.validateMove(caught, 'p2', { type: 'catch_uno', targetPlayerId: 'p1' }).valid)
      .toBe(false);

    const called = unoPlugin.applyMove(state, 'p1', { type: 'call_uno' });
    const safeAfterPlay = unoPlugin.applyMove(called, 'p1', { type: 'play', cardId: 'red-4-a1' });
    expect(safeAfterPlay.players[0].calledUno).toBe(true);
    expect(
      unoPlugin.validateMove(safeAfterPlay, 'p2', { type: 'catch_uno', targetPlayerId: 'p1' })
        .valid,
    ).toBe(false);
  });
});

describe('UNO bot timeout, player removal & strict view privacy', () => {
  it('advances turn reliably on timeout for playable, penalty, and draw-playable states', () => {
    const state = makeCustomState();
    state.players[0].hand = [
      card('wild', 'wild', 'w1'),
      card('green', '3', 'g1'),
    ];
    const outcome = unoPlugin.applyTimeoutOrSkip(state, 'p1');
    expect(outcome.nextState.activePlayerId).toBe('p2');
    expect(outcome.nextState.activeColor).toBe('green');
    expect(outcome.nextState.players[0].calledUno).toBe(true);

    const drawPlayableState = makeCustomState({
      drawPile: [card('red', '8', 'drawn-playable')],
    });
    drawPlayableState.players[0].hand = [card('blue', '1', 'b1'), card('yellow', '2', 'y1')];
    const drawOutcome = unoPlugin.applyTimeoutOrSkip(drawPlayableState, 'p1');
    expect(drawOutcome.nextState.activePlayerId).toBe('p2');
    expect(drawOutcome.nextState.drawnPlayableCardId).toBeNull();
  });

  it('returns removed player cards to drawPile and wins when only 1 player remains', () => {
    const state = makeCustomState();
    const initialDrawCount = state.drawPile.length;
    const p1Cards = state.players[0].hand.length;

    const afterFirstRemoval = unoPlugin.handlePlayerRemoved(state, 'p1');
    expect(afterFirstRemoval.nextState.players[0].isRemoved).toBe(true);
    expect(afterFirstRemoval.nextState.players[0].hand).toHaveLength(0);
    expect(afterFirstRemoval.nextState.drawPile).toHaveLength(initialDrawCount + p1Cards);
    expect(afterFirstRemoval.nextState.activePlayerId).toBe('p2');
    expect(afterFirstRemoval.nextState.result).toBeNull();

    const afterSecondRemoval = unoPlugin.handlePlayerRemoved(afterFirstRemoval.nextState, 'p2');
    expect(afterSecondRemoval.nextState.result).toEqual({
      status: 'win',
      winnerId: 'p3',
      reasonUk: 'Перемога: інші гравці залишили гру',
    });
  });

  it('enforces strict getView privacy for players and spectators', () => {
    const state = makeCustomState({
      drawnPlayableCardId: 'red-1-p0',
    });

    const p1View = unoPlugin.getView(state, 'p1', 'player');
    const p2View = unoPlugin.getView(state, 'p2', 'player');
    const specView = unoPlugin.getView(state, 'spec-1', 'spectator');

    expect(p1View.myHand.map((c) => c.id)).toEqual(['red-1-p0', 'blue-2-p0']);
    expect(p1View.drawnPlayableCardId).toBe('red-1-p0');
    expect(p2View.myHand.map((c) => c.id)).toEqual(['red-1-p1', 'blue-2-p1']);
    expect(p2View.drawnPlayableCardId).toBeNull();
    expect(specView.myHand).toEqual([]);
    expect(specView.drawnPlayableCardId).toBeNull();
    expect(specView.legalActions.playableCardIds).toEqual([]);

    for (const playerView of p2View.players) {
      expect('hand' in playerView).toBe(false);
    }
    const serialized = JSON.stringify(p2View);
    expect(serialized).not.toContain('red-1-p0');
    expect(serialized).not.toContain('blue-2-p0');
    expect(serialized).not.toContain('green-9-d1');

    const validColors: readonly UnoColor[] = UNO_COLORS;
    expect(validColors).toContain(p2View.activeColor);
  });
});

describe('UNO new modes: 7-0, drawUntilPlayable, jumpIn', () => {
  it('rotates all active hands in play direction when 0 is played in sevenZero mode', () => {
    const state = makeCustomState({ sevenZero: true, direction: 1 });
    state.players[0].hand = [card('red', '0', 'z0'), card('blue', '1', 'h0')];
    state.players[1].hand = [card('green', '2', 'h1'), card('green', '3', 'h1b')];
    state.players[2].hand = [card('yellow', '4', 'h2')];

    const next = unoPlugin.applyMove(state, 'p1', { type: 'play', cardId: 'red-0-z0' });
    expect(next.players[0].hand.map((c) => c.id)).toEqual(['yellow-4-h2']);
    expect(next.players[1].hand.map((c) => c.id)).toEqual(['blue-1-h0']);
    expect(next.players[2].hand.map((c) => c.id)).toEqual(['green-2-h1', 'green-3-h1b']);
    expect(next.lastActionUk).toBe('0 — усі обмінялися картами по колу!');
    expect(next.activePlayerId).toBe('p2');
  });

  it('swaps hands on 7 in sevenZero mode (explicit target or fewest-cards auto-target)', () => {
    const state = makeCustomState({ sevenZero: true });
    state.players[0].hand = [card('red', '7', 's7'), card('blue', '1', 'p1-left')];
    state.players[1].hand = [card('green', '2', 'p2-a'), card('green', '3', 'p2-b')];
    state.players[2].hand = [card('yellow', '9', 'p3-only')];

    const autoSwap = unoPlugin.applyMove(state, 'p1', { type: 'play', cardId: 'red-7-s7' });
    expect(autoSwap.players[0].hand.map((c) => c.id)).toEqual(['yellow-9-p3-only']);
    expect(autoSwap.players[2].hand.map((c) => c.id)).toEqual(['blue-1-p1-left']);
    expect(autoSwap.lastActionUk).toContain('обмінявся картами');

    const explicitSwap = unoPlugin.applyMove(state, 'p1', {
      type: 'play',
      cardId: 'red-7-s7',
      swapTargetId: 'p2',
    });
    expect(explicitSwap.players[0].hand.map((c) => c.id)).toEqual(['green-2-p2-a', 'green-3-p2-b']);
    expect(explicitSwap.players[1].hand.map((c) => c.id)).toEqual(['blue-1-p1-left']);
  });

  it('draws multiple cards until a playable match when drawUntilPlayable is enabled', () => {
    const state = makeCustomState({
      drawUntilPlayable: true,
      drawPile: [
        card('red', '9', 'match'),
        card('yellow', '3', 'miss2'),
        card('blue', '4', 'miss1'),
      ],
    });
    state.players[0].hand = [card('green', '1', 'p1-a'), card('yellow', '2', 'p1-b')];

    const next = unoPlugin.applyMove(state, 'p1', { type: 'draw' });
    expect(next.players[0].hand).toHaveLength(5);
    expect(next.drawnPlayableCardId).toBe('red-9-match');
    expect(next.activePlayerId).toBe('p1');
    expect(next.drawPile).toHaveLength(0);
  });

  it('supports jump_in out-of-turn steal with card effect and exposes jumpInCardIds in view', () => {
    const state = makeCustomState({
      jumpIn: true,
      discardPile: [card('red', 'skip', 'top-skip')],
      activeColor: 'red',
      activePlayerId: 'p1',
    });
    state.players[2].hand = [card('red', 'skip', 'p3-exact'), card('blue', '2', 'p3-b')];

    const p3View = unoPlugin.getView(state, 'p3', 'player');
    expect(p3View.jumpIn).toBe(true);
    expect(p3View.legalActions.jumpInCardIds).toEqual(['red-skip-p3-exact']);
    expect(
      UnoMoveSchema.safeParse({ type: 'jump_in', cardId: 'red-skip-p3-exact' }).success,
    ).toBe(true);

    const jumped = unoPlugin.applyMove(state, 'p3', {
      type: 'jump_in',
      cardId: 'red-skip-p3-exact',
    });
    expect(jumped.activePlayerId).toBe('p2');
    expect(jumped.lastActionUk).toBe('⚡ Гравець 3 перехопив хід поза чергою! (Гравець 3 зіграв Пропуск ходу)');
    expect(jumped.players[2].hand.map((c) => c.id)).toEqual(['blue-2-p3-b']);
  });

  it('resets calledUno on 7-0 swaps between 1-card hands and pluralizes penalty draw counts', () => {
    const swapState = makeCustomState({ sevenZero: true });
    swapState.players[0].hand = [card('red', '7', 's7'), card('blue', '1', 'p1-last')];
    swapState.players[0].calledUno = true;
    swapState.players[2].hand = [card('yellow', '9', 'p3-last')];
    swapState.players[2].calledUno = true;

    const afterSwap = unoPlugin.applyMove(swapState, 'p1', {
      type: 'play',
      cardId: 'red-7-s7',
      swapTargetId: 'p3',
    });
    expect(afterSwap.players[0].calledUno).toBe(false);
    expect(afterSwap.players[2].calledUno).toBe(false);

    const rotateState = makeCustomState({ sevenZero: true, direction: 1 });
    rotateState.players[0].hand = [card('red', '0', 'z0'), card('blue', '1', 'p1-last')];
    rotateState.players[0].calledUno = true;
    rotateState.players[1].hand = [card('green', '2', 'p2-last')];
    rotateState.players[1].calledUno = true;
    rotateState.players[2].hand = [card('yellow', '4', 'p3-last')];
    rotateState.players[2].calledUno = true;

    const afterRotate = unoPlugin.applyMove(rotateState, 'p1', { type: 'play', cardId: 'red-0-z0' });
    expect(afterRotate.players.every((p) => !p.calledUno)).toBe(true);

    const drawPile = Array.from({ length: 10 }, (_, i) => card('blue', '4', `p-${i}`));
    const twoPenalty = makeCustomState({ pendingDrawCount: 2, drawPile });
    const afterTwo = unoPlugin.applyMove(twoPenalty, 'p1', { type: 'draw' });
    expect(afterTwo.lastActionUk).toBe('Гравець 1 взяв 2 штрафні карти');

    const sixPenalty = makeCustomState({ pendingDrawCount: 6, drawPile });
    const afterSix = unoPlugin.applyMove(sixPenalty, 'p1', { type: 'draw' });
    expect(afterSix.lastActionUk).toBe('Гравець 1 взяв 6 штрафних карт');
  });
});
