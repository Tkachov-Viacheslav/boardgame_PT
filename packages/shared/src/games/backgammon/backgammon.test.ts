import { describe, expect, it } from 'vitest';
import {
  BACKGAMMON_META,
  applyBackgammonMove,
  applyBackgammonTimeoutOrSkip,
  backgammonPlugin,
  createInitialBackgammonState,
  getBackgammonView,
  getLegalBackgammonMoves,
  handleBackgammonPlayerRemoved,
  validateBackgammonMove,
  type BackgammonPoint,
  type BackgammonState,
} from './index';

const PLAYERS = [
  { id: 'p1', nickname: 'Олена', avatarSeed: 's1' },
  { id: 'p2', nickname: 'Тарас', avatarSeed: 's2' },
];

function createEmptyBoard(): BackgammonPoint[] {
  return Array.from({ length: 24 }, () => ({ owner: null, count: 0 }));
}

describe('backgammon plugin', () => {
  it('initializes short and long backgammon setups with 15 checkers each', () => {
    const shortState = createInitialBackgammonState(PLAYERS, { variant: 'short' }, () => 0.4);
    expect(BACKGAMMON_META.id).toBe('backgammon');
    expect(shortState.variant).toBe('short');
    expect(shortState.phase).toBe('roll');

    const shortWhite = shortState.points.reduce(
      (sum, pt) => sum + (pt.owner === 'white' ? pt.count : 0),
      0,
    );
    const shortBlack = shortState.points.reduce(
      (sum, pt) => sum + (pt.owner === 'black' ? pt.count : 0),
      0,
    );
    expect(shortWhite).toBe(15);
    expect(shortBlack).toBe(15);

    const longState = createInitialBackgammonState(PLAYERS, { variant: 'long' }, () => 0.4);
    expect(longState.points[0]).toEqual({ owner: 'white', count: 15 });
    expect(longState.points[12]).toEqual({ owner: 'black', count: 15 });
  });

  it('grants 4 moves on doubles and validates roll before move', () => {
    let state = createInitialBackgammonState(PLAYERS, { variant: 'short' }, () => 0.4);
    expect(validateBackgammonMove(state, 'p1', { type: 'move', from: 23, to: 22, die: 1 }).valid).toBe(
      false,
    );

    // Force a seed whose next two dice produce a double
    let doubleSeed = 1;
    for (let s = 1; s < 500; s += 1) {
      const testState: BackgammonState = { ...state, rngSeed: s };
      const rolled = applyBackgammonMove(testState, 'p1', { type: 'roll' });
      if (rolled.dice && rolled.dice[0] === rolled.dice[1]) {
        doubleSeed = s;
        break;
      }
    }
    state = applyBackgammonMove({ ...state, rngSeed: doubleSeed }, 'p1', { type: 'roll' });
    expect(state.dice![0]).toBe(state.dice![1]);
    expect(state.remainingDice.length).toBe(4);
  });

  it('requires bar re-entry first and hits blots in short backgammon', () => {
    const points = createEmptyBoard();
    points[21] = { owner: 'black', count: 1 };
    points[10] = { owner: 'white', count: 14 };
    points[0] = { owner: 'black', count: 14 };

    const state: BackgammonState = {
      ...createInitialBackgammonState(PLAYERS, { variant: 'short' }, () => 0.2),
      points,
      bar: { white: 1, black: 0 },
      phase: 'move',
      dice: [3, 5],
      remainingDice: [3, 5],
    };

    const legal = getLegalBackgammonMoves(state);
    expect(legal.every((move) => move.from === 'bar')).toBe(true);
    const hitMove = legal.find((move) => move.to === 21 && move.die === 3);
    expect(hitMove).toBeDefined();

    const after = applyBackgammonMove(state, 'p1', { type: 'move', from: 'bar', to: 21, die: 3 });
    expect(after.bar.white).toBe(0);
    expect(after.bar.black).toBe(1);
    expect(after.points[21]).toEqual({ owner: 'white', count: 1 });
  });

  it('enforces head rule and blocks opponent blots in long backgammon', () => {
    const state: BackgammonState = {
      ...createInitialBackgammonState(PLAYERS, { variant: 'long' }, () => 0.2),
      phase: 'move',
      dice: [2, 5],
      remainingDice: [2, 5],
    };

    // First move from head is allowed
    const afterFirst = applyBackgammonMove(state, 'p1', { type: 'move', from: 0, to: 2, die: 2 });
    expect(afterFirst.headMovesThisTurn).toBe(1);

    // Second move from head with remaining die 5 is forbidden by head rule; must move from 2 -> 7
    const followUps = getLegalBackgammonMoves(afterFirst);
    expect(followUps.every((m) => m.from === 2 && m.to === 7 && m.die === 5)).toBe(true);
  });

  it('allows bearing off and declares winner when 15th checker bears off', () => {
    const points = createEmptyBoard();
    points[2] = { owner: 'white', count: 1 };
    points[22] = { owner: 'black', count: 2 };

    const state: BackgammonState = {
      ...createInitialBackgammonState(PLAYERS, { variant: 'short' }, () => 0.2),
      points,
      borneOff: { white: 14, black: 13 },
      phase: 'move',
      dice: [5, 1],
      remainingDice: [5, 1],
    };

    // Furthest white checker is on point 2; die 5 bears it off directly
    const legal = getLegalBackgammonMoves(state);
    const bearOff = legal.find((m) => m.from === 2 && m.to === 'off');
    expect(bearOff).toBeDefined();

    const finished = applyBackgammonMove(state, 'p1', {
      type: 'move',
      from: bearOff!.from,
      to: 'off',
      die: bearOff!.die,
    });
    expect(finished.result?.status).toBe('win');
    expect(finished.result?.winnerId).toBe('p1');
    expect(finished.borneOff.white).toBe(15);
  });

  it('completes turn automatically on timeout and handles player removal', () => {
    const initial = createInitialBackgammonState(PLAYERS, { variant: 'short' }, () => 0.3);
    const timedOut = applyBackgammonTimeoutOrSkip(initial, 'p1');
    expect(timedOut.nextState.turnColor).toBe('black');
    expect(timedOut.nextState.phase).toBe('roll');

    const view = getBackgammonView(timedOut.nextState, 'p2', 'player');
    expect(view.canRoll).toBe(true);
    expect(view.myColor).toBe('black');

    const removed = handleBackgammonPlayerRemoved(initial, 'p1');
    expect(removed.nextState.result?.winnerId).toBe('p2');
    expect(backgammonPlugin.getResult(removed.nextState)?.winnerId).toBe('p2');
  });

  it('handles bot scoring for bearing off, bar re-entry, blot hitting, wrong player timeout, and spectator view', () => {
    const points = createEmptyBoard();
    points[21] = { owner: 'black', count: 1 };
    points[18] = { owner: 'white', count: 1 };
    points[10] = { owner: 'white', count: 13 };
    points[0] = { owner: 'black', count: 14 };

    const state: BackgammonState = {
      ...createInitialBackgammonState(PLAYERS, { variant: 'short' }, () => 0.2),
      points,
      bar: { white: 1, black: 0 },
      phase: 'move',
      dice: [3, 6],
      remainingDice: [3, 6],
    };

    // Wrong player timeout is a no-op
    expect(applyBackgammonTimeoutOrSkip(state, 'p2').nextState).toBe(state);

    // Spectator view has null myColor and cannot roll
    const specView = getBackgammonView(state, 'spec', 'spectator');
    expect(specView.myColor).toBeNull();
    expect(specView.canRoll).toBe(false);

    // Bot prefers bar re-entry + hitting opponent blot
    const botOutcome = applyBackgammonTimeoutOrSkip(state, 'p1');
    expect(botOutcome.nextState.bar.white).toBe(0);
    expect(botOutcome.nextState.bar.black).toBe(1);

    // Finished state timeout is a no-op
    const ended = handleBackgammonPlayerRemoved(state, 'p1').nextState;
    expect(applyBackgammonTimeoutOrSkip(ended, 'p2').nextState).toBe(ended);
  });

  it('auto-skips turn in short backgammon when all bar entry points are blocked', () => {
    const points = createEmptyBoard();
    for (let p = 18; p <= 23; p += 1) {
      points[p] = { owner: 'black', count: 2 };
    }
    points[0] = { owner: 'black', count: 3 };
    points[10] = { owner: 'white', count: 14 };

    const state: BackgammonState = {
      ...createInitialBackgammonState(PLAYERS, { variant: 'short' }, () => 0.2),
      points,
      bar: { white: 1, black: 0 },
      phase: 'roll',
    };

    const rolled = applyBackgammonMove(state, 'p1', { type: 'roll' });
    expect(rolled.turnColor).toBe('black');
    expect(rolled.phase).toBe('roll');
  });

  it('hard bot prefers winning bear-off plan when last checker can bear off', () => {
    const points = createEmptyBoard();
    points[1] = { owner: 'white', count: 1 };
    points[20] = { owner: 'black', count: 3 };

    const state: BackgammonState = {
      ...createInitialBackgammonState(PLAYERS, { variant: 'short' }, () => 0.2),
      points,
      borneOff: { white: 14, black: 12 },
      phase: 'move',
      dice: [2, 1],
      remainingDice: [2, 1],
    };

    const action = backgammonPlugin.chooseBotMove!({
      state,
      botId: 'p1',
      difficulty: 'hard',
      rng: () => 0.5,
    });
    expect(action?.move).toEqual({ type: 'move', from: 1, to: 'off', die: 2 });
  });
});
