import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  applyKregMove,
  chooseKregBotMove,
  createInitialKregState,
  scoreKregDice,
} from './kreg';
import { yahtzeePlugin } from './index';
import { YahtzeeConfigSchema, type KregState } from './types';

const PLAYERS: PlayerInfo[] = [
  { id: 'p1', nickname: 'Гравець 1', avatarSeed: 'one' },
  { id: 'p2', nickname: 'Гравець 2', avatarSeed: 'two' },
];
const KREG_CONFIG = { gameMode: 'kreg' as const };

describe('Kreg dice mode', () => {
  it('is selectable through the shared dice-game config', () => {
    expect(YahtzeeConfigSchema.parse({ gameMode: 'kreg' })).toEqual(KREG_CONFIG);
    const state = yahtzeePlugin.createInitialState(PLAYERS, KREG_CONFIG);
    expect(state.config.gameMode).toBe('kreg');
  });

  it.each([
    [[1, 6, 6], 'kreg', 25],
    [[1, 2, 3], 'straight', 20],
    [[4, 5, 6], 'straight', 20],
    [[1, 3, 5], 'straight', 20],
    [[2, 4, 6], 'straight', 20],
    [[5, 5, 5], 'threeOfAKind', 25],
    [[2, 2, 6], 'pair', 10],
    [[1, 3, 6], 'none', 0],
  ] as const)('scores %j as %s for %i points', (dice, combination, points) => {
    expect(scoreKregDice(dice)).toEqual({ combination, points });
  });

  it('lets a player hold dice for exactly one reroll', () => {
    let state = createInitialKregState(PLAYERS, KREG_CONFIG, () => 0.25);
    state = applyKregMove(state, 'p1', { type: 'kregRoll' });
    const heldDice = state.dice.slice(0, 2);
    state = applyKregMove(state, 'p1', { type: 'kregSetHeld', held: [true, true, false] });
    state = applyKregMove(state, 'p1', { type: 'kregRoll', held: state.held });
    expect(state.rollsUsed).toBe(2);
    expect(state.dice.slice(0, 2)).toEqual(heldDice);
    expect(yahtzeePlugin.validateMove(state, 'p1', { type: 'kregRoll' }).valid).toBe(false);
  });

  it('routes Kreg moves through the registered dice-game plugin', () => {
    const state = yahtzeePlugin.createInitialState(PLAYERS, KREG_CONFIG, () => 0.5) as KregState;
    const afterRoll = yahtzeePlugin.applyMove(state, 'p1', { type: 'kregRoll' });
    const view = yahtzeePlugin.getView(afterRoll, 'p1', 'player');
    expect('currentCombination' in view && view.canScore).toBe(true);
  });

  it('advances turns and finishes after five scores per player', () => {
    let state: KregState = createInitialKregState(PLAYERS, KREG_CONFIG, () => 0.5);
    for (let index = 0; index < 10; index += 1) {
      const playerId = state.activePlayerId;
      if (!playerId) throw new Error('Очікувався активний гравець');
      state = { ...state, rollsUsed: 1, dice: [1, 6, 6] };
      state = applyKregMove(state, playerId, { type: 'kregScore' });
    }
    expect(state.result?.status).toBe('draw');
    expect(state.players.map((player) => player.roundScores)).toEqual([
      [25, 25, 25, 25, 25],
      [25, 25, 25, 25, 25],
    ]);
  });

  it('lets the built-in bot play Kreg to completion', () => {
    let state = createInitialKregState(PLAYERS.slice(0, 1), KREG_CONFIG, () => 0.75);
    let actions = 0;
    while (!state.result && actions < 30) {
      const move = chooseKregBotMove(state, 'p1');
      if (!move) throw new Error('Очікувався хід бота');
      state = applyKregMove(state, 'p1', move);
      actions += 1;
    }
    expect(state.result?.winnerId).toBe('p1');
    expect(state.players[0]?.roundScores).toHaveLength(5);
  });
});
