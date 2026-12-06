import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  createFullDominoDeck,
  dominoPlugin,
  findStartingPlayerId,
  type DominoPlayerState,
  type DominoState,
  type DominoTile,
} from './index';

function makePlayers(count: number): PlayerInfo[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    nickname: `Гравець ${idx + 1}`,
    avatarSeed: `seed-${idx + 1}`,
  }));
}

function tile(a: number, b: number): DominoTile {
  const low = Math.min(a, b);
  const high = Math.max(a, b);
  return { id: `${low}-${high}`, a: low, b: high };
}

function makeCustomState(overrides: Partial<DominoState> & { players: DominoPlayerState[] }): DominoState {
  return {
    boneyard: [],
    chain: [],
    leftEnd: null,
    rightEnd: null,
    activePlayerId: overrides.players[0].id,
    consecutivePasses: 0,
    lastActionUk: null,
    result: null,
    rngSeed: 42,
    ...overrides,
  };
}

function makePlayerState(
  id: string,
  seatIndex: number,
  hand: DominoTile[],
  isRemoved = false,
): DominoPlayerState {
  return {
    id,
    nickname: `Гравець ${seatIndex + 1}`,
    avatarSeed: `seed-${seatIndex + 1}`,
    seatIndex,
    hand,
    isRemoved,
  };
}

describe('dominoPlugin — deck, dealing & starting player', () => {
  it('builds a complete 28-tile double-six deck with unique ids', () => {
    const deck = createFullDominoDeck();
    expect(deck).toHaveLength(28);
    expect(new Set(deck.map((t) => t.id)).size).toBe(28);
    expect(deck[0]).toEqual({ id: '0-0', a: 0, b: 0 });
    expect(deck[27]).toEqual({ id: '6-6', a: 6, b: 6 });
  });

  it('deals 7 tiles per player and leaves 14, 7, or 0 in boneyard for 2..4 players', () => {
    for (const [count, expectedBoneyard] of [
      [2, 14],
      [3, 7],
      [4, 0],
    ] as const) {
      const state = dominoPlugin.createInitialState(makePlayers(count), {}, () => 0.37);
      expect(state.players).toHaveLength(count);
      for (const player of state.players) {
        expect(player.hand).toHaveLength(7);
      }
      expect(state.boneyard).toHaveLength(expectedBoneyard);
      const allIds = [
        ...state.players.flatMap((p) => p.hand.map((t) => t.id)),
        ...state.boneyard.map((t) => t.id),
      ];
      expect(new Set(allIds).size).toBe(28);
    }
  });

  it('rejects player counts outside 2..4', () => {
    expect(() => dominoPlugin.createInitialState(makePlayers(1), {})).toThrow();
    expect(() => dominoPlugin.createInitialState(makePlayers(5), {})).toThrow();
  });

  it('starts with highest double, or highest pip-sum tile if no doubles exist', () => {
    const withDoubles = [
      makePlayerState('p1', 0, [tile(2, 2), tile(6, 5)]),
      makePlayerState('p2', 1, [tile(4, 4), tile(0, 1)]),
    ];
    expect(findStartingPlayerId(withDoubles)).toBe('p2');

    const withoutDoubles = [
      makePlayerState('p1', 0, [tile(3, 5), tile(1, 2)]),
      makePlayerState('p2', 1, [tile(5, 6), tile(0, 1)]),
    ];
    expect(findStartingPlayerId(withoutDoubles)).toBe('p2');
  });
});

describe('dominoPlugin — chain orientation, draw, pass & win conditions', () => {
  it('places tiles on empty chain and orients left/right matches accurately', () => {
    let state = makeCustomState({
      players: [
        makePlayerState('p1', 0, [tile(3, 5), tile(1, 5), tile(2, 6)]),
        makePlayerState('p2', 1, [tile(3, 6), tile(0, 4)]),
      ],
    });

    state = dominoPlugin.applyMove(state, 'p1', { type: 'play', tileId: '3-5', side: 'left' });
    expect(state.leftEnd).toBe(3);
    expect(state.rightEnd).toBe(5);
    expect(state.chain).toEqual([{ id: '3-5', left: 3, right: 5, isDouble: false }]);

    // p2 plays 3-6 on left -> flipped to 6|3 so right touches leftEnd=3
    state = dominoPlugin.applyMove(state, 'p2', { type: 'play', tileId: '3-6', side: 'left' });
    expect(state.leftEnd).toBe(6);
    expect(state.rightEnd).toBe(5);
    expect(state.chain[0]).toEqual({ id: '3-6', left: 6, right: 3, isDouble: false });

    // p1 plays 1-5 on right -> flipped to 5|1 so left touches rightEnd=5
    state = dominoPlugin.applyMove(state, 'p1', { type: 'play', tileId: '1-5', side: 'right' });
    expect(state.leftEnd).toBe(6);
    expect(state.rightEnd).toBe(1);
    expect(state.chain[state.chain.length - 1]).toEqual({
      id: '1-5',
      left: 5,
      right: 1,
      isDouble: false,
    });

    // Invalid placement rejected
    const bad = dominoPlugin.validateMove(state, 'p2', {
      type: 'play',
      tileId: '0-4',
      side: 'right',
    });
    expect(bad.valid).toBe(false);
  });

  it('enforces draw rules and keeps turn on drawing player', () => {
    let state = makeCustomState({
      players: [
        makePlayerState('p1', 0, [tile(0, 1)]),
        makePlayerState('p2', 1, [tile(2, 3)]),
      ],
      boneyard: [tile(4, 6)],
      chain: [{ id: '5-5', left: 5, right: 5, isDouble: true }],
      leftEnd: 5,
      rightEnd: 5,
    });

    expect(dominoPlugin.validateMove(state, 'p1', { type: 'pass' }).valid).toBe(false);
    state = dominoPlugin.applyMove(state, 'p1', { type: 'draw' });
    expect(state.activePlayerId).toBe('p1');
    expect(state.boneyard).toHaveLength(0);
    expect(state.players[0].hand).toHaveLength(2);
    expect(dominoPlugin.validateMove(state, 'p1', { type: 'draw' }).valid).toBe(false);
  });

  it('declares immediate win when a player plays their last tile', () => {
    const state = makeCustomState({
      players: [
        makePlayerState('p1', 0, [tile(2, 5)]),
        makePlayerState('p2', 1, [tile(0, 1), tile(3, 4)]),
      ],
      chain: [{ id: '5-6', left: 5, right: 6, isDouble: false }],
      leftEnd: 5,
      rightEnd: 6,
    });

    const next = dominoPlugin.applyMove(state, 'p1', { type: 'play', tileId: '2-5', side: 'left' });
    expect(next.result).toEqual({
      status: 'win',
      winnerId: 'p1',
      reasonUk: 'Усі кістяшки викладено — перемога!',
    });
    expect(dominoPlugin.getTimerTargetPlayerId(next)).toBeNull();
  });

  it('resolves blocked game («Риба») by lowest pip sum or draw on tie', () => {
    let winState = makeCustomState({
      players: [
        makePlayerState('p1', 0, [tile(0, 1)]), // 1 pip
        makePlayerState('p2', 1, [tile(4, 5)]), // 9 pips
      ],
      chain: [{ id: '6-6', left: 6, right: 6, isDouble: true }],
      leftEnd: 6,
      rightEnd: 6,
    });

    winState = dominoPlugin.applyMove(winState, 'p1', { type: 'pass' });
    expect(winState.result).toBeNull();
    winState = dominoPlugin.applyMove(winState, 'p2', { type: 'pass' });
    expect(winState.result).toEqual({
      status: 'win',
      winnerId: 'p1',
      reasonUk: 'Риба! Перемога за найменшою сумою очок',
    });

    let tieState = makeCustomState({
      players: [
        makePlayerState('p1', 0, [tile(1, 4)]), // 5 pips
        makePlayerState('p2', 1, [tile(2, 3)]), // 5 pips
      ],
      chain: [{ id: '6-6', left: 6, right: 6, isDouble: true }],
      leftEnd: 6,
      rightEnd: 6,
    });
    tieState = dominoPlugin.applyMove(tieState, 'p1', { type: 'pass' });
    tieState = dominoPlugin.applyMove(tieState, 'p2', { type: 'pass' });
    expect(tieState.result?.status).toBe('draw');
    expect(tieState.result?.winnerId).toBeUndefined();
  });
});

describe('dominoPlugin — bot timeout, removal & view privacy', () => {
  it('bot plays highest-pip tile preferring doubles, or draws until playable/pass', () => {
    const preferDoubleState = makeCustomState({
      players: [
        makePlayerState('p1', 0, [tile(4, 6), tile(5, 5), tile(0, 5)]),
        makePlayerState('p2', 1, [tile(1, 2)]),
      ],
      chain: [{ id: '4-5', left: 4, right: 5, isDouble: false }],
      leftEnd: 4,
      rightEnd: 5,
    });
    const played = dominoPlugin.applyTimeoutOrSkip(preferDoubleState, 'p1');
    expect(played.nextState.chain[played.nextState.chain.length - 1].id).toBe('5-5');
    expect(played.nextState.activePlayerId).toBe('p2');

    const drawThenPlayState = makeCustomState({
      players: [
        makePlayerState('p1', 0, [tile(0, 1)]),
        makePlayerState('p2', 1, [tile(2, 3)]),
      ],
      boneyard: [tile(0, 2), tile(4, 6)],
      chain: [{ id: '6-6', left: 6, right: 6, isDouble: true }],
      leftEnd: 6,
      rightEnd: 6,
    });
    const drawnAndPlayed = dominoPlugin.applyTimeoutOrSkip(drawThenPlayState, 'p1');
    expect(drawnAndPlayed.nextState.boneyard).toHaveLength(0);
    expect(drawnAndPlayed.nextState.activePlayerId).toBe('p2');
    expect(drawnAndPlayed.nextState.chain.some((t) => t.id === '4-6')).toBe(true);
  });

  it('handles player removal: returns tiles to boneyard or awards technical win', () => {
    const threePlayer = makeCustomState({
      players: [
        makePlayerState('p1', 0, [tile(1, 2), tile(3, 4)]),
        makePlayerState('p2', 1, [tile(5, 6)]),
        makePlayerState('p3', 2, [tile(0, 0)]),
      ],
      boneyard: [tile(1, 1)],
    });
    const removed = dominoPlugin.handlePlayerRemoved(threePlayer, 'p1');
    expect(removed.nextState.result).toBeNull();
    expect(removed.nextState.players[0].isRemoved).toBe(true);
    expect(removed.nextState.players[0].hand).toHaveLength(0);
    expect(removed.nextState.boneyard).toHaveLength(3);
    expect(removed.nextState.activePlayerId).toBe('p2');

    const techWin = dominoPlugin.handlePlayerRemoved(removed.nextState, 'p2');
    expect(techWin.nextState.result?.status).toBe('win');
    expect(techWin.nextState.result?.winnerId).toBe('p3');
  });

  it('enforces strict getView privacy for players and spectators', () => {
    const state = makeCustomState({
      players: [
        makePlayerState('p1', 0, [tile(0, 1)]),
        makePlayerState('p2', 1, [tile(5, 6), tile(3, 4)]),
      ],
      boneyard: [tile(2, 2), tile(4, 4)],
      chain: [{ id: '5-5', left: 5, right: 5, isDouble: true }],
      leftEnd: 5,
      rightEnd: 5,
    });

    const p1View = dominoPlugin.getView(state, 'p1', 'player');
    expect(p1View.myHand).toEqual([tile(0, 1)]);
    expect(p1View.boneyardCount).toBe(2);
    expect(p1View.legalActions).toEqual({ playableMoves: [], canDraw: true, canPass: false });
    expect(p1View.players.every((p) => p.finalPipSum === null)).toBe(true);

    const p2View = dominoPlugin.getView(state, 'p2', 'player');
    expect(p2View.myHand).toEqual([tile(5, 6), tile(3, 4)]);
    expect(p2View.legalActions).toEqual({ playableMoves: [], canDraw: false, canPass: false });

    const spectatorView = dominoPlugin.getView(state, 'spec-1', 'spectator');
    expect(spectatorView.myHand).toEqual([]);
    expect(spectatorView.legalActions).toEqual({
      playableMoves: [],
      canDraw: false,
      canPass: false,
    });

    // Finished state populates finalPipSum
    const finished = dominoPlugin.applyMove(
      { ...state, activePlayerId: 'p2', boneyard: [] },
      'p2',
      { type: 'play', tileId: '5-6', side: 'right' },
    );
    const finishedWithResult: DominoState = {
      ...finished,
      result: { status: 'win', winnerId: 'p2', reasonUk: 'Тест' },
    };
    const endView = dominoPlugin.getView(finishedWithResult, 'spec-1', 'spectator');
    expect(endView.players.map((p) => p.finalPipSum)).toEqual([1, 7]);
  });

  it('validates schemas cleanly via dominoPlugin', () => {
    expect(dominoPlugin.configSchema.safeParse({}).success).toBe(true);
    expect(dominoPlugin.moveSchema.safeParse({ type: 'play', tileId: '3-5', side: 'left' }).success).toBe(true);
    expect(dominoPlugin.moveSchema.safeParse({ type: 'play', tileId: '', side: 'left' }).success).toBe(false);
    expect(dominoPlugin.moveSchema.safeParse({ type: 'draw' }).success).toBe(true);
    expect(dominoPlugin.moveSchema.safeParse({ type: 'pass' }).success).toBe(true);
  });
});
