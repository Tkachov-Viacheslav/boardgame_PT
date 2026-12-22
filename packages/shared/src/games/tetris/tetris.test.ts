import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  applyTetrisMove,
  applyTetrisTimeoutOrSkip,
  chooseTetrisBotMove,
  createEmptyTetrisBoard,
  createInitialTetrisState,
  findTetrisDropRow,
  generateTetrisSevenBag,
  getTetrisTimerDurationMs,
  getTetrisView,
  handleTetrisPlayerRemoved,
  TETRIS_HEIGHT,
  TETRIS_PIECES,
  TETRIS_SPRINT_TARGET_LINES,
  TETRIS_ULTRA_DURATION_SEC,
  TETRIS_WIDTH,
  tetrisPlugin,
  tryRotateTetrisSRS,
  validateTetrisMove,
  type TetrisConfig,
} from './index';

const P1: PlayerInfo = { id: 'p1', nickname: 'Гравець 1', avatarSeed: 'a1' };
const P2: PlayerInfo = { id: 'p2', nickname: 'Гравець 2', avatarSeed: 'a2' };

function createDetRng(seed = 12345): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const DEFAULT_CFG: TetrisConfig = { mode: 'marathon', startLevel: 1 };

describe('Tetris plugin', () => {
  it('generates valid 7-bag permutations containing every tetromino once', () => {
    const { bag } = generateTetrisSevenBag(999);
    expect(bag).toHaveLength(7);
    expect([...bag].sort()).toEqual([...TETRIS_PIECES].sort());
  });

  it('validates piece placement and rejects floating pieces or stale pieceIndex', () => {
    const state = createInitialTetrisState([P1], DEFAULT_CFG, createDetRng());
    const piece = state.pieceQueue[0]!;
    const dropRow = findTetrisDropRow(state.players[P1.id]!.board, piece, 0, 3)!;

    // Висить у повітрі — невалідно
    expect(
      validateTetrisMove(state, P1.id, {
        type: 'place',
        pieceIndex: 0,
        useHold: false,
        rotation: 0,
        row: dropRow - 2,
        col: 3,
        dropBonus: 0,
      }).valid,
    ).toBe(false);

    // Стоїть на дні — валідно
    expect(
      validateTetrisMove(state, P1.id, {
        type: 'place',
        pieceIndex: 0,
        useHold: false,
        rotation: 0,
        row: dropRow,
        col: 3,
        dropBonus: 10,
      }).valid,
    ).toBe(true);

    // Застарілий pieceIndex — невалідно
    expect(
      validateTetrisMove(state, P1.id, {
        type: 'place',
        pieceIndex: 1,
        useHold: false,
        rotation: 0,
        row: dropRow,
        col: 3,
        dropBonus: 0,
      }).valid,
    ).toBe(false);
  });

  it('rejects hold moves since Hold is disabled', () => {
    const state = createInitialTetrisState([P1], DEFAULT_CFG, createDetRng(7));
    const p1 = state.pieceQueue[1]!;
    const row1 = findTetrisDropRow(state.players[P1.id]!.board, p1, 0, 3)!;
    const validation = validateTetrisMove(state, P1.id, {
      type: 'place',
      pieceIndex: 0,
      useHold: true,
      rotation: 0,
      row: row1,
      col: 3,
      dropBonus: 0,
    });
    expect(validation.valid).toBe(false);
  });

  it('clears completed lines, awards Guideline points, and updates level', () => {
    let state = createInitialTetrisState([P1], { mode: 'marathon', startLevel: 1 }, createDetRng());
    const board = createEmptyTetrisBoard();
    // Заповнюємо нижній рядок крім 4 клітинок праворуч (6..9) для I-фігури
    for (let c = 0; c < 6; c += 1) {
      board[TETRIS_HEIGHT - 1]![c] = 'T';
    }
    state = {
      ...state,
      pieceQueue: ['I', ...state.pieceQueue.slice(1)],
      players: {
        ...state.players,
        [P1.id]: { ...state.players[P1.id]!, board },
      },
    };
    const dropRow = findTetrisDropRow(board, 'I', 0, 6)!;
    const next = applyTetrisMove(state, P1.id, {
      type: 'place',
      pieceIndex: 0,
      useHold: false,
      rotation: 0,
      row: dropRow,
      col: 6,
      dropBonus: 12,
    });
    const updated = next.players[P1.id]!;
    expect(updated.lines).toBe(1);
    expect(updated.lastClearLines).toBe(1);
    expect(updated.score).toBe(100 + 12);
    expect(updated.board[TETRIS_HEIGHT - 1]!.every((c) => c === null)).toBe(true);
  });

  it('performs SRS wall-kick rotation near right wall', () => {
    const board = createEmptyTetrisBoard();
    // I-фігура вертикально біля правого краю (col = 7, rotation = 1 -> клітинки у col 9)
    const rotated = tryRotateTetrisSRS(board, 'I', 1, 10, 7, 1);
    expect(rotated).not.toBeNull();
    expect(rotated!.rotation).toBe(2);
    expect(rotated!.col).toBeLessThanOrEqual(TETRIS_WIDTH - 4);
  });

  it('finishes Sprint immediately when a player reaches 40 lines', () => {
    let state = createInitialTetrisState([P1, P2], { mode: 'sprint', startLevel: 1 }, createDetRng());
    const board = createEmptyTetrisBoard();
    for (let c = 0; c < 6; c += 1) {
      board[TETRIS_HEIGHT - 1]![c] = 'J';
    }
    state = {
      ...state,
      pieceQueue: ['I', ...state.pieceQueue.slice(1)],
      players: {
        ...state.players,
        [P1.id]: { ...state.players[P1.id]!, board, lines: TETRIS_SPRINT_TARGET_LINES - 1 },
      },
    };
    const dropRow = findTetrisDropRow(board, 'I', 0, 6)!;
    const next = applyTetrisMove(state, P1.id, {
      type: 'place',
      pieceIndex: 0,
      useHold: false,
      rotation: 0,
      row: dropRow,
      col: 6,
      dropBonus: 0,
    });
    expect(next.result?.status).toBe('win');
    expect(next.result?.winnerId).toBe(P1.id);
    expect(next.players[P1.id]!.finishedSprint).toBe(true);
  });

  it('resolves Ultra timer expiration by highest score', () => {
    let state = createInitialTetrisState([P1, P2], { mode: 'ultra', startLevel: 1 }, createDetRng());
    expect(getTetrisTimerDurationMs(state.config, state, 0)).toBe(TETRIS_ULTRA_DURATION_SEC * 1000);
    state = {
      ...state,
      players: {
        ...state.players,
        [P1.id]: { ...state.players[P1.id]!, score: 2400, lines: 8 },
        [P2.id]: { ...state.players[P2.id]!, score: 3100, lines: 10 },
      },
    };
    const outcome = applyTetrisTimeoutOrSkip(state, P1.id);
    expect(outcome.nextState.result?.status).toBe('win');
    expect(outcome.nextState.result?.winnerId).toBe(P2.id);
  });

  it('declares early Marathon win when sole survivor exceeds eliminated score', () => {
    let state = createInitialTetrisState([P1, P2], DEFAULT_CFG, createDetRng());
    state = {
      ...state,
      players: {
        ...state.players,
        [P1.id]: { ...state.players[P1.id]!, score: 500 },
        [P2.id]: { ...state.players[P2.id]!, score: 1200 },
      },
    };
    const next = applyTetrisMove(state, P1.id, { type: 'topOut', pieceIndex: 0 });
    expect(next.result?.status).toBe('win');
    expect(next.result?.winnerId).toBe(P2.id);
  });

  it('handles player removal and exposes next 3 pieces in view', () => {
    let state = createInitialTetrisState([P1, P2], DEFAULT_CFG, createDetRng());
    const view = getTetrisView(state, P1.id, 'player');
    expect(view.meId).toBe(P1.id);
    expect(view.players[0]!.nextPieces).toHaveLength(3);

    state = {
      ...state,
      players: {
        ...state.players,
        [P2.id]: { ...state.players[P2.id]!, score: 300 },
      },
    };
    const removed = handleTetrisPlayerRemoved(state, P1.id);
    expect(removed.nextState.players[P1.id]!.eliminated).toBe(true);
    expect(removed.nextState.result?.winnerId).toBe(P2.id);
  });

  it('bot chooses a valid placement move and plays cleanly', () => {
    const rng = createDetRng(42);
    let state = createInitialTetrisState([P1, P2], DEFAULT_CFG, rng);
    for (let step = 0; step < 8; step += 1) {
      const action = chooseTetrisBotMove({
        state,
        botId: P2.id,
        difficulty: 'hard',
        rng,
      });
      expect(action).not.toBeNull();
      const validation = tetrisPlugin.validateMove(state, P2.id, action!.move);
      expect(validation.valid).toBe(true);
      state = tetrisPlugin.applyMove(state, P2.id, action!.move);
    }
    expect(state.players[P2.id]!.piecesPlaced).toBe(8);
  });
});
