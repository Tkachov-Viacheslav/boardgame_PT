import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  applyTicTacToeMove,
  applyTicTacToeTimeoutOrSkip,
  chooseTicTacToeBotMove,
  createInitialTicTacToeState,
  getTicTacToeView,
  handleTicTacToePlayerRemoved,
  tictactoePlugin,
  validateTicTacToeMove,
} from './index';

const PLAYERS: PlayerInfo[] = [
  { id: 'p1', nickname: 'Олена', avatarSeed: 'seed-1' },
  { id: 'p2', nickname: 'Тарас', avatarSeed: 'seed-2' },
];

describe('tictactoe plugin', () => {
  it('detects 3-in-a-row diagonal win in classic 3x3 mode', () => {
    let state = createInitialTicTacToeState(PLAYERS, { variant: 'classic' });
    expect(state.boardSize).toBe(3);
    expect(state.winLength).toBe(3);

    state = applyTicTacToeMove(state, 'p1', { type: 'place', row: 0, col: 0 });
    state = applyTicTacToeMove(state, 'p2', { type: 'place', row: 0, col: 1 });
    state = applyTicTacToeMove(state, 'p1', { type: 'place', row: 1, col: 1 });
    state = applyTicTacToeMove(state, 'p2', { type: 'place', row: 0, col: 2 });
    state = applyTicTacToeMove(state, 'p1', { type: 'place', row: 2, col: 2 });

    expect(state.result).not.toBeNull();
    expect(state.result?.status).toBe('win');
    expect(state.result?.winnerId).toBe('p1');
    expect(state.winningLine).toHaveLength(3);
  });

  it('detects draw when 3x3 board is full without a winner', () => {
    let state = createInitialTicTacToeState(PLAYERS, { variant: 'classic' });
    const sequence: Array<[string, number, number]> = [
      ['p1', 0, 0],
      ['p2', 0, 1],
      ['p1', 0, 2],
      ['p2', 1, 1],
      ['p1', 1, 0],
      ['p2', 1, 2],
      ['p1', 2, 1],
      ['p2', 2, 0],
      ['p1', 2, 2],
    ];
    for (const [playerId, row, col] of sequence) {
      state = applyTicTacToeMove(state, playerId, { type: 'place', row, col });
    }

    expect(state.result?.status).toBe('draw');
    expect(state.result?.winnerId).toBeUndefined();
  });

  it('detects 5-in-a-row win in gomoku 15x15 mode', () => {
    let state = createInitialTicTacToeState(PLAYERS, { variant: 'gomoku' });
    expect(state.boardSize).toBe(15);
    expect(state.winLength).toBe(5);

    for (let i = 0; i < 4; i += 1) {
      state = applyTicTacToeMove(state, 'p1', { type: 'place', row: 7, col: 3 + i });
      state = applyTicTacToeMove(state, 'p2', { type: 'place', row: 8, col: 3 + i });
    }
    expect(state.result).toBeNull();

    state = applyTicTacToeMove(state, 'p1', { type: 'place', row: 7, col: 7 });
    expect(state.result?.winnerId).toBe('p1');
    expect(state.winningLine).toHaveLength(5);
  });

  it('rejects out-of-turn, out-of-bounds, and occupied cell moves', () => {
    let state = createInitialTicTacToeState(PLAYERS, { variant: 'classic' });
    expect(validateTicTacToeMove(state, 'p2', { type: 'place', row: 0, col: 0 }).valid).toBe(false);
    expect(validateTicTacToeMove(state, 'p1', { type: 'place', row: 5, col: 0 }).valid).toBe(false);

    state = applyTicTacToeMove(state, 'p1', { type: 'place', row: 1, col: 1 });
    expect(validateTicTacToeMove(state, 'p2', { type: 'place', row: 1, col: 1 }).valid).toBe(false);
  });

  it('bot takes immediate win or blocks opponent threat and supports timeout skip', () => {
    let state = createInitialTicTacToeState(PLAYERS, { variant: 'classic' });
    state = applyTicTacToeMove(state, 'p1', { type: 'place', row: 0, col: 0 });
    state = applyTicTacToeMove(state, 'p2', { type: 'place', row: 2, col: 0 });
    state = applyTicTacToeMove(state, 'p1', { type: 'place', row: 0, col: 1 });

    // p2 should block (0, 2)
    const blockMove = chooseTicTacToeBotMove(state);
    expect(blockMove).toEqual({ type: 'place', row: 0, col: 2 });

    const afterSkip = applyTicTacToeTimeoutOrSkip(state, 'p2');
    expect(afterSkip.nextState.board[0]?.[2]).toBe('O');
    expect(afterSkip.nextState.turnMark).toBe('X');
  });

  it('personalizes view for players and spectators and awards win on player removal', () => {
    const state = createInitialTicTacToeState(PLAYERS, { variant: 'classic' });
    expect(getTicTacToeView(state, 'p1').myMark).toBe('X');
    expect(getTicTacToeView(state, 'p2').myMark).toBe('O');
    expect(getTicTacToeView(state, 'spec').myMark).toBeNull();

    const ended = handleTicTacToePlayerRemoved(state, 'p1');
    expect(ended.nextState.result?.winnerId).toBe('p2');
    expect(tictactoePlugin.getResult(ended.nextState)?.winnerId).toBe('p2');
  });

  it('covers bot center, neighbor, immediate win, timeout edge cases, and timer target', () => {
    let state = createInitialTicTacToeState(PLAYERS, { variant: 'classic' });
    expect(tictactoePlugin.getTimerTargetPlayerId(state)).toBe('p1');

    // Empty board -> center
    expect(chooseTicTacToeBotMove(state)).toEqual({ type: 'place', row: 1, col: 1 });

    // Center occupied -> neighbor cell
    state = applyTicTacToeMove(state, 'p1', { type: 'place', row: 1, col: 1 });
    const neighborMove = chooseTicTacToeBotMove(state);
    expect(neighborMove).not.toBeNull();
    expect(neighborMove).not.toEqual({ type: 'place', row: 1, col: 1 });

    // Wrong player timeout is a no-op
    const wrongSkip = applyTicTacToeTimeoutOrSkip(state, 'p1');
    expect(wrongSkip.nextState).toBe(state);

    // Setup immediate win for X
    state = applyTicTacToeMove(state, 'p2', { type: 'place', row: 0, col: 1 });
    state = applyTicTacToeMove(state, 'p1', { type: 'place', row: 0, col: 0 });
    state = applyTicTacToeMove(state, 'p2', { type: 'place', row: 0, col: 2 });
    expect(chooseTicTacToeBotMove(state)).toEqual({ type: 'place', row: 2, col: 2 });

    // Win the game -> bot returns null and timer target is null
    state = applyTicTacToeMove(state, 'p1', { type: 'place', row: 2, col: 2 });
    expect(chooseTicTacToeBotMove(state)).toBeNull();
    expect(tictactoePlugin.getTimerTargetPlayerId(state)).toBeNull();
    expect(applyTicTacToeTimeoutOrSkip(state, 'p2').nextState).toBe(state);
  });
});
