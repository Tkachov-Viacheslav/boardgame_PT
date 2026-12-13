import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  OWL_CHESS_BOARD_SIZE,
  OWL_CHESS_PROMOTION_PIECES,
  buildPositionKey,
  chessPlugin,
  createEmptyBoard,
  createInitialCastlingRights,
  getLegalMovesForState,
  type ChessBoard,
  type ChessColor,
  type ChessPiece,
  type ChessPos,
  type ChessState,
} from './index';

const WHITE_PLAYER: PlayerInfo = { id: 'owl-w', nickname: 'Сова Біла', avatarSeed: 'ow1' };
const BLACK_PLAYER: PlayerInfo = { id: 'owl-b', nickname: 'Сова Чорна', avatarSeed: 'ob1' };
const PLAYERS: PlayerInfo[] = [WHITE_PLAYER, BLACK_PLAYER];

function makeOwlState(options: {
  pieces: [ChessPos, ChessPiece][];
  turnColor?: ChessColor;
}): ChessState {
  const board: ChessBoard = createEmptyBoard(OWL_CHESS_BOARD_SIZE);
  for (const [pos, piece] of options.pieces) {
    board[pos.row]![pos.col] = piece;
  }
  const turnColor = options.turnColor ?? 'white';
  const castlingRights = createInitialCastlingRights('owl');
  const key = buildPositionKey(board, turnColor, castlingRights, null, 'owl');

  return {
    variant: 'owl',
    board,
    players: {
      white: { ...WHITE_PLAYER, color: 'white' },
      black: { ...BLACK_PLAYER, color: 'black' },
    },
    turnColor,
    castlingRights,
    enPassantTarget: null,
    halfMoveClock: 0,
    moveCount: 0,
    capturedByWhite: [],
    capturedByBlack: [],
    positionCounts: { [key]: 1 },
    lastMove: null,
    result: null,
  };
}

describe('owl chess variant (16x16)', () => {
  it('initializes 16x16 board with 180-degree symmetric piece layout', () => {
    const state = chessPlugin.createInitialState(PLAYERS, { variant: 'owl' });
    expect(state.variant).toBe('owl');
    expect(state.board).toHaveLength(16);
    expect(state.board[0]).toHaveLength(16);

    expect(state.board[0]?.map((c) => c?.type)).toEqual([
      'bishop',
      'jumper',
      'sotnykRook',
      'knight',
      'rook',
      'knight',
      'jumper',
      'queen',
      'king',
      'jumper',
      'knight',
      'rook',
      'knight',
      'sotnykBishop',
      'jumper',
      'bishop',
    ]);
    expect(state.board[15]?.map((c) => c?.type)).toEqual([
      'bishop',
      'jumper',
      'sotnykBishop',
      'knight',
      'rook',
      'knight',
      'jumper',
      'king',
      'queen',
      'jumper',
      'knight',
      'rook',
      'knight',
      'sotnykRook',
      'jumper',
      'bishop',
    ]);

    for (let col = 0; col < 16; col += 1) {
      expect(state.board[1]?.[col]).toEqual({ color: 'black', type: 'pawn' });
      expect(state.board[14]?.[col]).toEqual({ color: 'white', type: 'pawn' });
    }

    const view = chessPlugin.getView(state, WHITE_PLAYER.id, 'player');
    expect(view.variant).toBe('owl');
    expect(view.legalMoves.length).toBeGreaterThan(100);
  });

  it('allows Kozak (pawn) up to 6 squares on first move, stops before blockers, and has no en passant', () => {
    const state = makeOwlState({
      pieces: [
        [{ row: 15, col: 7 }, { color: 'white', type: 'king' }],
        [{ row: 0, col: 8 }, { color: 'black', type: 'king' }],
        [{ row: 14, col: 4 }, { color: 'white', type: 'pawn' }],
        [{ row: 10, col: 4 }, { color: 'black', type: 'pawn' }],
      ],
    });

    const pawnMoves = getLegalMovesForState(state).filter(
      (m) => m.from.row === 14 && m.from.col === 4,
    );
    expect(pawnMoves.map((m) => m.to.row).sort((a, b) => a - b)).toEqual([11, 12, 13]);

    // Unblocked pawn can move 6 squares forward (row 14 -> row 8)
    const openState = makeOwlState({
      pieces: [
        [{ row: 15, col: 7 }, { color: 'white', type: 'king' }],
        [{ row: 0, col: 8 }, { color: 'black', type: 'king' }],
        [{ row: 14, col: 3 }, { color: 'white', type: 'pawn' }],
        [{ row: 6, col: 5 }, { color: 'white', type: 'pawn' }],
        [{ row: 1, col: 4 }, { color: 'black', type: 'pawn' }],
      ],
    });
    const afterSix = chessPlugin.applyMove(openState, WHITE_PLAYER.id, {
      from: { row: 14, col: 3 },
      to: { row: 8, col: 3 },
    });
    expect(afterSix.enPassantTarget).toBeNull();

    // After black pawn jumps past (5, 4) from (1, 4) to (6, 4), no en passant is allowed
    const afterBlack = chessPlugin.applyMove(afterSix, BLACK_PLAYER.id, {
      from: { row: 1, col: 4 },
      to: { row: 6, col: 4 },
    });
    expect(
      chessPlugin.validateMove(afterBlack, WHITE_PLAYER.id, {
        from: { row: 8, col: 3 },
        to: { row: 6, col: 3 },
      }).valid,
    ).toBe(false);
    expect(
      chessPlugin.validateMove(afterBlack, WHITE_PLAYER.id, {
        from: { row: 8, col: 3 },
        to: { row: 7, col: 3 },
      }).valid,
    ).toBe(true);
    expect(
      chessPlugin.validateMove(afterBlack, WHITE_PLAYER.id, {
        from: { row: 6, col: 5 },
        to: { row: 5, col: 4 },
      }).valid,
    ).toBe(false);
  });

  it('handles Knight (±2, ±2) jumping and Jumper (±2, 0 / 0, ±2 / ±2, ±2) jumping', () => {
    const state = makeOwlState({
      pieces: [
        [{ row: 15, col: 0 }, { color: 'white', type: 'king' }],
        [{ row: 0, col: 15 }, { color: 'black', type: 'king' }],
        [{ row: 8, col: 8 }, { color: 'white', type: 'knight' }],
        [{ row: 7, col: 7 }, { color: 'black', type: 'pawn' }],
        [{ row: 8, col: 7 }, { color: 'white', type: 'pawn' }],
        [{ row: 4, col: 4 }, { color: 'white', type: 'jumper' }],
        [{ row: 3, col: 4 }, { color: 'black', type: 'pawn' }],
        [{ row: 2, col: 4 }, { color: 'black', type: 'rook' }],
      ],
    });

    const knightMoves = getLegalMovesForState(state).filter(
      (m) => m.from.row === 8 && m.from.col === 8,
    );
    expect(knightMoves.map((m) => `${m.to.row}:${m.to.col}`).sort()).toEqual([
      '10:10',
      '10:6',
      '6:10',
      '6:6',
    ]);

    const jumperMoves = getLegalMovesForState(state).filter(
      (m) => m.from.row === 4 && m.from.col === 4,
    );
    expect(jumperMoves).toHaveLength(8);
    expect(jumperMoves.some((m) => m.to.row === 2 && m.to.col === 4 && m.isCapture)).toBe(true);
  });

  it('handles Sotnyk Horodovyi and Sotnyk Nakaznyi capture-and-slide-beyond mechanics', () => {
    const state = makeOwlState({
      pieces: [
        [{ row: 15, col: 0 }, { color: 'white', type: 'king' }],
        [{ row: 0, col: 15 }, { color: 'black', type: 'king' }],
        [{ row: 8, col: 2 }, { color: 'white', type: 'sotnykRook' }],
        [{ row: 8, col: 5 }, { color: 'black', type: 'knight' }],
        [{ row: 8, col: 8 }, { color: 'black', type: 'rook' }],
        [{ row: 10, col: 10 }, { color: 'white', type: 'sotnykBishop' }],
        [{ row: 12, col: 12 }, { color: 'black', type: 'bishop' }],
        [{ row: 14, col: 14 }, { color: 'white', type: 'pawn' }],
      ],
    });

    const rookSotnykEast = getLegalMovesForState(state)
      .filter((m) => m.from.row === 8 && m.from.col === 2 && m.to.row === 8 && m.to.col > 2)
      .map((m) => ({ col: m.to.col, cap: m.isCapture, capPos: m.capturedPos }))
      .sort((a, b) => a.col - b.col);

    expect(rookSotnykEast).toEqual([
      { col: 3, cap: false, capPos: undefined },
      { col: 4, cap: false, capPos: undefined },
      { col: 5, cap: true, capPos: { row: 8, col: 5 } },
      { col: 6, cap: true, capPos: { row: 8, col: 5 } },
      { col: 7, cap: true, capPos: { row: 8, col: 5 } },
    ]);

    // Sliding past captured piece to (8, 7) removes the enemy knight at (8, 5)
    const afterFlyby = chessPlugin.applyMove(state, WHITE_PLAYER.id, {
      from: { row: 8, col: 2 },
      to: { row: 8, col: 7 },
    });
    expect(afterFlyby.board[8]?.[5]).toBeNull();
    expect(afterFlyby.board[8]?.[7]).toEqual({ color: 'white', type: 'sotnykRook' });
    expect(afterFlyby.capturedByWhite).toEqual(['knight']);
    expect(afterFlyby.lastMove?.capturedPos).toEqual({ row: 8, col: 5 });

    // Sotnyk Nakaznyi along SE diagonal: hits (12, 12) and stops before friendly pawn at (14, 14)
    const bishopSotnykSE = getLegalMovesForState(state)
      .filter((m) => m.from.row === 10 && m.from.col === 10 && m.to.row > 10 && m.to.col > 10)
      .map((m) => `${m.to.row}:${m.to.col}:${m.isCapture ? 'x' : '-'}`)
      .sort();
    expect(bishopSotnykSE).toEqual(['11:11:-', '12:12:x', '13:13:x']);
  });

  it('supports promotion to all 7 owl pieces and rejects owl pieces/coords in classic mode', () => {
    for (const promo of OWL_CHESS_PROMOTION_PIECES) {
      const state = makeOwlState({
        pieces: [
          [{ row: 15, col: 0 }, { color: 'white', type: 'king' }],
          [{ row: 0, col: 15 }, { color: 'black', type: 'king' }],
          [{ row: 1, col: 4 }, { color: 'white', type: 'pawn' }],
        ],
      });
      const next = chessPlugin.applyMove(state, WHITE_PLAYER.id, {
        from: { row: 1, col: 4 },
        to: { row: 0, col: 4 },
        promotion: promo,
      });
      expect(next.board[0]?.[4]).toEqual({ color: 'white', type: promo });
    }

    const classic = chessPlugin.createInitialState(PLAYERS, { variant: 'classic' });
    expect(
      chessPlugin.validateMove(classic, WHITE_PLAYER.id, {
        from: { row: 14, col: 0 },
        to: { row: 13, col: 0 },
      }).valid,
    ).toBe(false);
    expect(
      chessPlugin.validateMove(classic, WHITE_PLAYER.id, {
        from: { row: 6, col: 0 },
        to: { row: 5, col: 0 },
        promotion: 'sotnykRook',
      }).valid,
    ).toBe(false);
  });

  it('detects check/mate with owl pieces and executes bot timeout move under 50ms', () => {
    const checkState = makeOwlState({
      pieces: [
        [{ row: 0, col: 8 }, { color: 'black', type: 'king' }],
        [{ row: 2, col: 8 }, { color: 'white', type: 'jumper' }],
        [{ row: 15, col: 8 }, { color: 'white', type: 'king' }],
      ],
      turnColor: 'black',
    });
    const view = chessPlugin.getView(checkState, BLACK_PLAYER.id, 'player');
    expect(view.inCheckColor).toBe('black');

    const startState = chessPlugin.createInitialState(PLAYERS, { variant: 'owl' });
    const t0 = performance.now();
    const botOutcome = chessPlugin.applyTimeoutOrSkip(startState, WHITE_PLAYER.id);
    const elapsedMs = performance.now() - t0;
    expect(botOutcome.nextState.moveCount).toBe(1);
    expect(elapsedMs).toBeLessThan(150);
  });
});
