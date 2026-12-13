import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  ROULETTE_ROUNDS,
  ROULETTE_STARTING_CHIPS,
  roulettePlugin,
  type RouletteState,
} from './index';

function players(count = 2): PlayerInfo[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `p${index + 1}`,
    nickname: `Гравець ${index + 1}`,
    avatarSeed: `seed-${index + 1}`,
  }));
}

afterEach(() => vi.restoreAllMocks());

describe('roulettePlugin', () => {
  it('starts players with virtual chips and enforces the supported table size', () => {
    const state = roulettePlugin.createInitialState(players(), {});
    expect(state.players.map((player) => player.chips)).toEqual([
      ROULETTE_STARTING_CHIPS,
      ROULETTE_STARTING_CHIPS,
    ]);
    expect(roulettePlugin.createInitialState(players(1), {}).players).toHaveLength(1);
    expect(() => roulettePlugin.createInitialState([], {})).toThrow();
    expect(() => roulettePlugin.createInitialState(players(9), {})).toThrow();
  });

  it('validates bet limits, choices, and active player', () => {
    const state = roulettePlugin.createInitialState(players(), {});
    expect(roulettePlugin.validateMove(state, 'p1', { type: 'bet', kind: 'number', choice: 37, stake: 10 }).valid).toBe(false);
    expect(roulettePlugin.validateMove(state, 'p1', { type: 'bet', kind: 'color', choice: 'green', stake: 10 }).valid).toBe(false);
    expect(roulettePlugin.validateMove(state, 'p1', { type: 'bet', kind: 'number', choice: 4, stake: 1001 }).valid).toBe(false);
    expect(roulettePlugin.validateMove(state, 'p2', { type: 'skip' }).valid).toBe(false);
  });

  it('collects one action from each player and pays a winning straight-up bet', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const initial = roulettePlugin.createInitialState(players(), {});
    let state = initial;
    state = roulettePlugin.applyMove(state, 'p1', { type: 'bet', kind: 'number', choice: 0, stake: 10 });
    expect(state.activePlayerId).toBe('p2');
    expect(state.players[0]?.chips).toBe(990);
    expect(initial.players[0]?.chips).toBe(ROULETTE_STARTING_CHIPS);
    state = roulettePlugin.applyMove(state, 'p2', { type: 'skip' });

    expect(state.round).toBe(2);
    expect(state.activePlayerId).toBe('p1');
    expect(state.players[0]?.chips).toBe(1350);
    expect(state.history[0]).toMatchObject({ number: 0, color: 'green' });
    expect(state.history[0]?.bets[0]).toMatchObject({ won: true, payout: 360 });
  });

  it('treats zero as a loss for even-money bets and advances on timeout', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    let state = roulettePlugin.createInitialState(players(), {});
    state = roulettePlugin.applyTimeoutOrSkip(state, 'p1').nextState;
    expect(state.activePlayerId).toBe('p2');
    state = roulettePlugin.applyMove(state, 'p2', { type: 'bet', kind: 'color', choice: 'red', stake: 25 });
    expect(state.round).toBe(2);
    expect(state.players[1]?.chips).toBe(975);
    expect(state.history[0]?.bets[0]).toMatchObject({ won: false, payout: 0 });
  });

  it('settles low and high outside bets correctly', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(17.1 / 37);
    let lowState = roulettePlugin.createInitialState(players(), {});
    lowState = roulettePlugin.applyMove(lowState, 'p1', { type: 'bet', kind: 'parity', choice: 'low', stake: 10 });
    lowState = roulettePlugin.applyMove(lowState, 'p2', { type: 'skip' });
    expect(lowState.history[0]).toMatchObject({ number: 17, bets: [{ won: true, payout: 20 }] });

    random.mockReturnValue(19.1 / 37);
    let highState = roulettePlugin.createInitialState(players(), {});
    highState = roulettePlugin.applyMove(highState, 'p1', { type: 'bet', kind: 'parity', choice: 'high', stake: 10 });
    highState = roulettePlugin.applyMove(highState, 'p2', { type: 'skip' });
    expect(highState.history[0]).toMatchObject({ number: 19, bets: [{ won: true, payout: 20 }] });
  });

  it('finishes after ten rounds and resolves a tie in chip totals', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    let state: RouletteState = roulettePlugin.createInitialState(players());
    while (!state.result) {
      const playerId = state.activePlayerId;
      if (!playerId) throw new Error('Очікувався активний гравець');
      state = roulettePlugin.applyMove(state, playerId, { type: 'skip' });
    }
    expect(state.history).toHaveLength(ROULETTE_ROUNDS);
    expect(state.result.status).toBe('draw');
    expect(roulettePlugin.getTimerTargetPlayerId(state)).toBeNull();
  });

  it('allows a solo player to play all ten rounds', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    let state: RouletteState = roulettePlugin.createInitialState(players(1));
    for (let round = 0; round < ROULETTE_ROUNDS; round += 1) {
      const playerId = state.activePlayerId;
      if (!playerId) throw new Error('Очікувався активний гравець');
      state = roulettePlugin.applyMove(state, playerId, { type: 'skip' });
      if (round < ROULETTE_ROUNDS - 1) expect(state.result).toBeNull();
    }
    expect(state.history).toHaveLength(ROULETTE_ROUNDS);
    expect(state.result?.winnerId).toBe('p1');
  });

  it('keeps hidden player controls out of the spectator view', () => {
    const state = roulettePlugin.createInitialState(players(), {});
    expect(roulettePlugin.getView(state, 'p1', 'player').canBet).toBe(true);
    expect(roulettePlugin.getView(state, 'spectator', 'spectator').canBet).toBe(false);
  });
});
