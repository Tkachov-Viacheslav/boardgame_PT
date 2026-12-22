import { describe, expect, it } from 'vitest';
import {
  applyReversiMove,
  applyReversiTimeoutOrSkip,
  chooseReversiBotMove,
  countReversiDiscs,
  createInitialReversiState,
  evaluateReversiDrawOfferForBot,
  getLegalReversiMoves,
  getReversiView,
  handleReversiPlayerRemoved,
  REVERSI_BOARD_SIZE,
  reversiPlugin,
  validateReversiMove,
  type ReversiCell,
} from './index';
import type { PlayerInfo } from '../../types';

const P1: PlayerInfo = { id: 'p1', nickname: 'Чорний', avatarSeed: 'b1' };
const P2: PlayerInfo = { id: 'p2', nickname: 'Білий', avatarSeed: 'w1' };

function emptyBoard(): ReversiCell[][] {
  return Array.from({ length: REVERSI_BOARD_SIZE }, () =>
    Array<ReversiCell>(REVERSI_BOARD_SIZE).fill(null),
  );
}

function createDetRng(seed = 7): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('reversi rules', () => {
  it('initializes standard 8x8 center 2x2 position with black to move and 4 legal moves', () => {
    const state = createInitialReversiState([P1, P2], { anti: false });
    expect(countReversiDiscs(state.board)).toEqual({ black: 2, white: 2 });
    expect(state.board[3]?.[3]).toBe('white');
    expect(state.board[3]?.[4]).toBe('black');
    expect(state.board[4]?.[3]).toBe('black');
    expect(state.board[4]?.[4]).toBe('white');
    expect(state.turnColor).toBe('black');

    const legal = getLegalReversiMoves(state.board, 'black');
    expect(legal).toHaveLength(4);
    expect(legal.map((m) => [m.row, m.col])).toEqual([
      [2, 3],
      [3, 2],
      [4, 5],
      [5, 4],
    ]);
  });

  it('rejects out-of-turn, occupied, and non-flanking moves', () => {
    const state = createInitialReversiState([P1, P2], { anti: false });

    expect(validateReversiMove(state, P2.id, { type: 'place', row: 2, col: 3 }).valid).toBe(false);
    expect(validateReversiMove(state, P1.id, { type: 'place', row: 3, col: 3 }).valid).toBe(false);
    expect(validateReversiMove(state, P1.id, { type: 'place', row: 0, col: 0 }).valid).toBe(false);
    expect(validateReversiMove(state, P1.id, { type: 'place', row: 2, col: 3 }).valid).toBe(true);
  });

  it('flips opponent discs along multiple directions in a single move', () => {
    const base = createInitialReversiState([P1, P2], { anti: false });
    const board = emptyBoard();
    // Ставимо чорну на (2,2): переверне горизонталь (2,3) і вертикаль (3,2) і діагональ (3,3)
    board[2]![3] = 'white';
    board[2]![4] = 'black';
    board[3]![2] = 'white';
    board[4]![2] = 'black';
    board[3]![3] = 'white';
    board[4]![4] = 'black';
    // Додаємо легальний хід білим, щоб не було автопропуску
    board[4]![5] = 'white';

    const state = { ...base, board, turnColor: 'black' as const };
    const next = applyReversiMove(state, P1.id, { type: 'place', row: 2, col: 2 });

    expect(next.board[2]?.[2]).toBe('black');
    expect(next.board[2]?.[3]).toBe('black');
    expect(next.board[3]?.[2]).toBe('black');
    expect(next.board[3]?.[3]).toBe('black');
    expect(next.lastMove?.flipped).toHaveLength(3);
    expect(next.moveCount).toBe(1);
  });

  it('automatically skips opponent turn when opponent has no legal moves', () => {
    const base = createInitialReversiState([P1, P2], { anti: false });
    const board = emptyBoard();
    // Після ходу чорних (0,2) перевернуться (0,1) і (1,1), а (1,2) залишиться єдиною білою без ходів;
    // натомість чорні матимуть легальний хід (1,3).
    board[0]![0] = 'black';
    board[0]![1] = 'white';
    board[1]![0] = 'black';
    board[1]![1] = 'white';
    board[1]![2] = 'white';
    board[2]![0] = 'black';

    const state = { ...base, board, turnColor: 'black' as const };
    const next = applyReversiMove(state, P1.id, { type: 'place', row: 0, col: 2 });

    expect(next.result).toBeNull();
    expect(next.turnColor).toBe('black');
    expect(next.lastSkippedColor).toBe('white');
  });

  it('finishes game and picks winner by majority in classic mode and minority in anti mode', () => {
    const board = emptyBoard();
    // Після ходу чорних (0,0): зверху 3 чорні, внизу 2 ізольовані білі -> ходів більше немає
    board[0]![1] = 'white';
    board[0]![2] = 'black';
    board[7]![0] = 'white';
    board[7]![1] = 'white';
    const classicState = {
      ...createInitialReversiState([P1, P2], { anti: false }),
      board,
      turnColor: 'black' as const,
    };
    const classicEnd = applyReversiMove(classicState, P1.id, { type: 'place', row: 0, col: 0 });
    expect(classicEnd.result?.status).toBe('win');
    expect(classicEnd.result?.winnerId).toBe(P1.id);

    const antiState = {
      ...createInitialReversiState([P1, P2], { anti: true }),
      board: board.map((r) => [...r]),
      turnColor: 'black' as const,
    };
    const antiEnd = applyReversiMove(antiState, P1.id, { type: 'place', row: 0, col: 0 });
    expect(antiEnd.result?.status).toBe('win');
    expect(antiEnd.result?.winnerId).toBe(P2.id);
    expect(antiEnd.result?.reasonUk).toContain('Антиреверсі');
  });

  it('detects a draw when both players finish with equal disc counts', () => {
    const board = emptyBoard();
    board[0]![1] = 'white';
    board[0]![2] = 'black';
    board[7]![0] = 'white';
    board[7]![1] = 'white';
    board[7]![2] = 'white';
    // Після ходу чорних (0,0): чорних 3 (0,0; 0,1; 0,2), білих 3 (7,0; 7,1; 7,2) -> нічия 3:3
    const state = {
      ...createInitialReversiState([P1, P2], { anti: false }),
      board,
      turnColor: 'black' as const,
    };
    const ended = applyReversiMove(state, P1.id, { type: 'place', row: 0, col: 0 });
    expect(ended.result?.status).toBe('draw');
    expect(ended.result?.reasonUk).toContain('3:3');
  });

  it('builds personalized views and handles player removal and timeout skip', () => {
    const state = createInitialReversiState([P1, P2], { anti: false });
    const blackView = getReversiView(state, P1.id);
    const whiteView = getReversiView(state, P2.id);
    const specView = getReversiView(state, 'spectator');

    expect(blackView.myColor).toBe('black');
    expect(blackView.legalMoves).toHaveLength(4);
    expect(whiteView.myColor).toBe('white');
    expect(whiteView.legalMoves).toHaveLength(0);
    expect(specView.myColor).toBeNull();
    expect(specView.legalMoves).toHaveLength(0);

    const skipped = applyReversiTimeoutOrSkip(state, P1.id);
    expect(skipped.nextState.moveCount).toBe(1);
    expect(skipped.noticeUk).toContain('Автохід');

    const removed = handleReversiPlayerRemoved(state, P1.id);
    expect(removed.nextState.result?.winnerId).toBe(P2.id);
  });

  it('hard bot takes available corner in classic mode and plays valid moves on all difficulties', () => {
    const board = emptyBoard();
    board[0]![1] = 'white';
    board[0]![2] = 'black';
    board[3]![3] = 'white';
    board[3]![4] = 'black';
    board[4]![3] = 'black';
    board[4]![4] = 'white';
    const state = {
      ...createInitialReversiState([P1, P2], { anti: false }),
      board,
      turnColor: 'black' as const,
    };

    const hardMove = chooseReversiBotMove(state, 'hard', createDetRng(1));
    expect(hardMove).toEqual({ type: 'place', row: 0, col: 0 });

    const initial = createInitialReversiState([P1, P2], { anti: false });
    for (const diff of ['easy', 'medium', 'hard'] as const) {
      const move = chooseReversiBotMove(initial, diff, createDetRng(12));
      expect(move).not.toBeNull();
      expect(validateReversiMove(initial, P1.id, move!).valid).toBe(true);
    }

    expect(reversiPlugin.meta.id).toBe('reversi');
    expect(typeof evaluateReversiDrawOfferForBot(initial, P1.id, 'hard')).toBe('boolean');
  });
});
