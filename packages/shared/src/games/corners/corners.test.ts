import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  applyCornersMove,
  applyCornersTimeoutOrSkip,
  chooseCornersBotMove,
  cornersPlugin,
  countPiecesInTarget,
  createInitialCornersState,
  getCornersView,
  getLegalMovesForPiece,
  validateCornersMove,
} from './index';

const PLAYERS: PlayerInfo[] = [
  { id: 'p1', nickname: 'Олег', avatarSeed: 'a' },
  { id: 'p2', nickname: 'Марія', avatarSeed: 'b' },
];

describe('corners game plugin', () => {
  it('initializes 9 white pieces in bottom-left and 9 black pieces in top-right', () => {
    const state = createInitialCornersState(PLAYERS, { diagonal: false });
    expect(state.turnColor).toBe('white');
    expect(countPiecesInTarget(state.board, 'white')).toBe(0);
    expect(countPiecesInTarget(state.board, 'black')).toBe(0);

    let whiteCount = 0;
    let blackCount = 0;
    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        if (state.board[r]![c] === 'white') whiteCount += 1;
        if (state.board[r]![c] === 'black') blackCount += 1;
      }
    }
    expect(whiteCount).toBe(9);
    expect(blackCount).toBe(9);
    expect(state.board[7]![0]).toBe('white');
    expect(state.board[0]![7]).toBe('black');
  });

  it('allows orthogonal steps and chain jumps in classic mode, and diagonal moves when enabled', () => {
    const state = createInitialCornersState(PLAYERS, { diagonal: false });
    // Фішка на (5, 0) може ступити на (4, 0)
    const classicMoves = getLegalMovesForPiece(state.board, { row: 5, col: 0 }, false);
    expect(classicMoves.some((m) => m.to.row === 4 && m.to.col === 0 && !m.isJump)).toBe(true);
    // Фішка на (7, 0) може перестрибнути через (6, 0) на (5, 0)? Ні, (5, 0) зайнята.
    // Але фішка на (6, 0) може перестрибнути через (5, 0) на (4, 0)
    const jumpMoves = getLegalMovesForPiece(state.board, { row: 6, col: 0 }, false);
    expect(jumpMoves.some((m) => m.to.row === 4 && m.to.col === 0 && m.isJump)).toBe(true);
    // У класичному режимі немає діагонального кроку з (5, 2) на (4, 3)
    const cornerPieceClassic = getLegalMovesForPiece(state.board, { row: 5, col: 2 }, false);
    expect(cornerPieceClassic.some((m) => m.to.row === 4 && m.to.col === 3)).toBe(false);

    // У діагональному режимі крок (5, 2) -> (4, 3) доступний
    const cornerPieceDiag = getLegalMovesForPiece(state.board, { row: 5, col: 2 }, true);
    expect(cornerPieceDiag.some((m) => m.to.row === 4 && m.to.col === 3 && !m.isJump)).toBe(true);
  });

  it('supports multi-hop chain jumps in a single move', () => {
    const state = createInitialCornersState(PLAYERS, { diagonal: false });
    const emptyBoard = Array.from({ length: 8 }, () => Array(8).fill(null));
    emptyBoard[6]![1] = 'white';
    emptyBoard[5]![1] = 'black';
    emptyBoard[4]![2] = 'white';
    const moves = getLegalMovesForPiece(emptyBoard, { row: 6, col: 1 }, false);
    const chain = moves.find((m) => m.to.row === 4 && m.to.col === 3);
    expect(chain).toBeDefined();
    expect(chain?.isJump).toBe(true);
    expect(chain?.path).toEqual([
      { row: 6, col: 1 },
      { row: 4, col: 1 },
      { row: 4, col: 3 },
    ]);
  });

  it('gives black an equalizing move when white finishes, resulting in win or draw', () => {
    const state = createInitialCornersState(PLAYERS, { diagonal: false });
    // Заповнюємо 8 з 9 білих у цільовому куті (0..2, 5..7) і 1 білу поруч на (2, 4)
    const board = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (let r = 0; r < 3; r += 1) {
      for (let c = 5; c < 8; c += 1) {
        board[r]![c] = 'white';
      }
    }
    board[2]![5] = null;
    board[2]![4] = 'white';

    // Чорні мають 8 з 9 у куті білих (5..7, 0..2) і 1 чорну на (5, 3)
    for (let r = 5; r < 8; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        board[r]![c] = 'black';
      }
    }
    board[5]![2] = null;
    board[5]![3] = 'black';

    const nearEnd = { ...state, board };
    // Білі заводять 9-ту фішку -> гра ще не завершена, чекаємо відповідного ходу чорних
    const afterWhite = applyCornersMove(nearEnd, 'p1', {
      type: 'move',
      from: { row: 2, col: 4 },
      to: { row: 2, col: 5 },
    });
    expect(afterWhite.result).toBeNull();
    expect(afterWhite.whiteFinishedAtMove).toBe(1);
    expect(getCornersView(afterWhite, 'p2').whitePendingEqualizer).toBe(true);

    // Якщо чорні заводять 9-ту фішку -> нічия
    const drawState = applyCornersMove(afterWhite, 'p2', {
      type: 'move',
      from: { row: 5, col: 3 },
      to: { row: 5, col: 2 },
    });
    expect(drawState.result?.status).toBe('draw');

    // Якщо чорні роблять інший хід -> перемагають білі
    const whiteWinState = applyCornersMove(afterWhite, 'p2', {
      type: 'move',
      from: { row: 5, col: 3 },
      to: { row: 4, col: 3 },
    });
    expect(whiteWinState.result?.status).toBe('win');
    expect(whiteWinState.result?.winnerId).toBe('p1');
  });

  it('validates turns, bot moves, and timeout skip', () => {
    const state = createInitialCornersState(PLAYERS, { diagonal: false });
    expect(
      validateCornersMove(state, 'p2', {
        type: 'move',
        from: { row: 0, col: 5 },
        to: { row: 0, col: 4 },
      }).valid,
    ).toBe(false);

    const botMove = chooseCornersBotMove(state, 'hard', () => 0.5);
    expect(botMove).not.toBeNull();
    expect(validateCornersMove(state, 'p1', botMove!).valid).toBe(true);

    const timedOut = applyCornersTimeoutOrSkip(state, 'p1');
    expect(timedOut.nextState.moveCount).toBe(1);
    expect(timedOut.nextState.turnColor).toBe('black');
    expect(cornersPlugin.meta.id).toBe('corners');
  });
});
