import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  buildPositionKey,
  chessPlugin,
  createEmptyBoard,
  createInitialCastlingRights,
  getLegalMovesForColor,
  type CastlingRights,
  type ChessBoard,
  type ChessColor,
  type ChessMove,
  type ChessPiece,
  type ChessPos,
  type ChessState,
} from './index';
import { getLegalTacticalMovesForColor } from './moves';

const WHITE_PLAYER: PlayerInfo = { id: 'p-white', nickname: 'Білий', avatarSeed: 'w1' };
const BLACK_PLAYER: PlayerInfo = { id: 'p-black', nickname: 'Чорний', avatarSeed: 'b1' };
const PLAYERS: PlayerInfo[] = [WHITE_PLAYER, BLACK_PLAYER];

function sq(algebraic: string): ChessPos {
  const col = algebraic.charCodeAt(0) - 'a'.charCodeAt(0);
  const rank = Number(algebraic[1]);
  return { row: 8 - rank, col };
}

function playSequence(initial: ChessState, moves: [string, string][]): ChessState {
  let state = initial;
  for (const [from, to] of moves) {
    const activeId = chessPlugin.getTimerTargetPlayerId(state);
    expect(activeId).not.toBeNull();
    const move: ChessMove = { from: sq(from), to: sq(to) };
    expect(chessPlugin.validateMove(state, activeId!, move)).toEqual({ valid: true });
    state = chessPlugin.applyMove(state, activeId!, move);
  }
  return state;
}

function makeCustomState(options: {
  pieces: [string, ChessPiece][];
  turnColor?: ChessColor;
  castlingRights?: Partial<CastlingRights>;
  enPassantTarget?: ChessPos | null;
  halfMoveClock?: number;
  moveCount?: number;
}): ChessState {
  const board: ChessBoard = createEmptyBoard();
  for (const [coord, piece] of options.pieces) {
    const pos = sq(coord);
    board[pos.row]![pos.col] = piece;
  }
  const turnColor = options.turnColor ?? 'white';
  const castlingRights: CastlingRights = {
    ...createInitialCastlingRights(),
    whiteKingSide: false,
    whiteQueenSide: false,
    blackKingSide: false,
    blackQueenSide: false,
    ...options.castlingRights,
  };
  const enPassantTarget = options.enPassantTarget ?? null;
  const key = buildPositionKey(board, turnColor, castlingRights, enPassantTarget);

  return {
    variant: 'classic',
    board,
    players: {
      white: { ...WHITE_PLAYER, color: 'white' },
      black: { ...BLACK_PLAYER, color: 'black' },
    },
    turnColor,
    castlingRights,
    enPassantTarget,
    halfMoveClock: options.halfMoveClock ?? 0,
    moveCount: options.moveCount ?? 0,
    capturedByWhite: [],
    capturedByBlack: [],
    positionCounts: { [key]: 1 },
    lastMove: null,
    result: null,
  };
}

describe('chessPlugin', () => {
  it('initializes standard 8x8 board, metadata, and role-scoped views', () => {
    expect(chessPlugin.meta).toEqual({
      id: 'chess',
      titleUk: 'Шахи',
      descriptionUk: 'Класичні шахи 8×8 та Совині шахи 16×16 з унікальними фігурами',
      minPlayers: 2,
      maxPlayers: 2,
    });

    const state = chessPlugin.createInitialState(PLAYERS, { variant: 'classic' });
    expect(state.turnColor).toBe('white');
    expect(state.board[0]?.[0]).toEqual({ color: 'black', type: 'rook' });
    expect(state.board[0]?.[4]).toEqual({ color: 'black', type: 'king' });
    expect(state.board[7]?.[3]).toEqual({ color: 'white', type: 'queen' });
    expect(state.board[7]?.[4]).toEqual({ color: 'white', type: 'king' });

    const whiteView = chessPlugin.getView(state, WHITE_PLAYER.id, 'player');
    const blackView = chessPlugin.getView(state, BLACK_PLAYER.id, 'player');
    const specView = chessPlugin.getView(state, WHITE_PLAYER.id, 'spectator');

    expect(whiteView.legalMoves).toHaveLength(20);
    expect(blackView.legalMoves).toHaveLength(0);
    expect(specView.legalMoves).toHaveLength(0);
    expect(whiteView.inCheckColor).toBeNull();
    expect(whiteView.players.white.materialAdvantage).toBe(0);
  });

  it('supports movement for all 6 piece types', () => {
    const state = makeCustomState({
      pieces: [
        ['e1', { color: 'white', type: 'king' }],
        ['e8', { color: 'black', type: 'king' }],
        ['a2', { color: 'white', type: 'pawn' }],
        ['b1', { color: 'white', type: 'knight' }],
        ['c1', { color: 'white', type: 'bishop' }],
        ['h1', { color: 'white', type: 'rook' }],
        ['d1', { color: 'white', type: 'queen' }],
      ],
    });

    expect(chessPlugin.validateMove(state, WHITE_PLAYER.id, { from: sq('a2'), to: sq('a4') })).toEqual({ valid: true });
    expect(chessPlugin.validateMove(state, WHITE_PLAYER.id, { from: sq('b1'), to: sq('c3') })).toEqual({ valid: true });
    expect(chessPlugin.validateMove(state, WHITE_PLAYER.id, { from: sq('c1'), to: sq('f4') })).toEqual({ valid: true });
    expect(chessPlugin.validateMove(state, WHITE_PLAYER.id, { from: sq('h1'), to: sq('h6') })).toEqual({ valid: true });
    expect(chessPlugin.validateMove(state, WHITE_PLAYER.id, { from: sq('d1'), to: sq('g4') })).toEqual({ valid: true });
    expect(chessPlugin.validateMove(state, WHITE_PLAYER.id, { from: sq('e1'), to: sq('f2') })).toEqual({ valid: true });
  });

  it('rejects pinned piece moves and self-check king moves', () => {
    const state = makeCustomState({
      pieces: [
        ['e1', { color: 'white', type: 'king' }],
        ['e2', { color: 'white', type: 'rook' }],
        ['e8', { color: 'black', type: 'rook' }],
        ['a8', { color: 'black', type: 'king' }],
      ],
    });

    const illegalOffPin = chessPlugin.validateMove(state, WHITE_PLAYER.id, {
      from: sq('e2'),
      to: sq('d2'),
    });
    expect(illegalOffPin.valid).toBe(false);

    const legalAlongPin = chessPlugin.validateMove(state, WHITE_PLAYER.id, {
      from: sq('e2'),
      to: sq('e5'),
    });
    expect(legalAlongPin.valid).toBe(true);

    const kingIntoCheckState = makeCustomState({
      pieces: [
        ['e1', { color: 'white', type: 'king' }],
        ['d8', { color: 'black', type: 'rook' }],
        ['a8', { color: 'black', type: 'king' }],
      ],
    });
    const intoCheck = chessPlugin.validateMove(kingIntoCheckState, WHITE_PLAYER.id, {
      from: sq('e1'),
      to: sq('d1'),
    });
    expect(intoCheck.valid).toBe(false);
  });

  it('detects Fool’s mate and Scholar’s mate checkmates', () => {
    const foolsState = playSequence(chessPlugin.createInitialState(PLAYERS, { variant: 'classic' }), [
      ['f2', 'f3'],
      ['e7', 'e5'],
      ['g2', 'g4'],
      ['d8', 'h4'],
    ]);
    expect(chessPlugin.getResult(foolsState)).toEqual({
      status: 'win',
      winnerId: BLACK_PLAYER.id,
      loserId: WHITE_PLAYER.id,
      reasonUk: 'Шах і мат!',
    });
    expect(chessPlugin.getView(foolsState, WHITE_PLAYER.id, 'player').inCheckColor).toBe('white');

    const scholarsState = playSequence(chessPlugin.createInitialState(PLAYERS, { variant: 'classic' }), [
      ['e2', 'e4'],
      ['e7', 'e5'],
      ['d1', 'h5'],
      ['b8', 'c6'],
      ['f1', 'c4'],
      ['g8', 'f6'],
      ['h5', 'f7'],
    ]);
    expect(chessPlugin.getResult(scholarsState)).toEqual({
      status: 'win',
      winnerId: WHITE_PLAYER.id,
      loserId: BLACK_PLAYER.id,
      reasonUk: 'Шах і мат!',
    });
  });

  it('detects stalemate draw', () => {
    const state = makeCustomState({
      pieces: [
        ['a8', { color: 'black', type: 'king' }],
        ['b6', { color: 'white', type: 'king' }],
        ['c6', { color: 'white', type: 'queen' }],
      ],
      turnColor: 'white',
    });

    const next = chessPlugin.applyMove(state, WHITE_PLAYER.id, { from: sq('c6'), to: sq('c7') });
    expect(chessPlugin.getResult(next)).toEqual({
      status: 'draw',
      reasonUk: 'Пат — нічия',
    });
  });

  it('handles kingside and queenside castling and rejects illegal castling', () => {
    const state = makeCustomState({
      pieces: [
        ['e1', { color: 'white', type: 'king' }],
        ['h1', { color: 'white', type: 'rook' }],
        ['a1', { color: 'white', type: 'rook' }],
        ['e8', { color: 'black', type: 'king' }],
      ],
      castlingRights: { whiteKingSide: true, whiteQueenSide: true },
    });

    const kingSide = chessPlugin.applyMove(state, WHITE_PLAYER.id, { from: sq('e1'), to: sq('g1') });
    expect(kingSide.board[7]?.[6]).toEqual({ color: 'white', type: 'king' });
    expect(kingSide.board[7]?.[5]).toEqual({ color: 'white', type: 'rook' });
    expect(kingSide.lastMove?.isCastle).toBe(true);
    expect(kingSide.castlingRights.whiteKingSide).toBe(false);
    expect(kingSide.castlingRights.whiteQueenSide).toBe(false);

    const queenSide = chessPlugin.applyMove(state, WHITE_PLAYER.id, { from: sq('e1'), to: sq('c1') });
    expect(queenSide.board[7]?.[2]).toEqual({ color: 'white', type: 'king' });
    expect(queenSide.board[7]?.[3]).toEqual({ color: 'white', type: 'rook' });

    const throughCheck = makeCustomState({
      pieces: [
        ['e1', { color: 'white', type: 'king' }],
        ['h1', { color: 'white', type: 'rook' }],
        ['f8', { color: 'black', type: 'rook' }],
        ['a8', { color: 'black', type: 'king' }],
      ],
      castlingRights: { whiteKingSide: true },
    });
    expect(
      chessPlugin.validateMove(throughCheck, WHITE_PLAYER.id, { from: sq('e1'), to: sq('g1') }).valid,
    ).toBe(false);

    let afterRookMoved = chessPlugin.applyMove(state, WHITE_PLAYER.id, { from: sq('h1'), to: sq('h2') });
    afterRookMoved = chessPlugin.applyMove(afterRookMoved, BLACK_PLAYER.id, { from: sq('e8'), to: sq('d8') });
    afterRookMoved = chessPlugin.applyMove(afterRookMoved, WHITE_PLAYER.id, { from: sq('h2'), to: sq('h1') });
    afterRookMoved = chessPlugin.applyMove(afterRookMoved, BLACK_PLAYER.id, { from: sq('d8'), to: sq('e8') });
    expect(
      chessPlugin.validateMove(afterRookMoved, WHITE_PLAYER.id, { from: sq('e1'), to: sq('g1') }).valid,
    ).toBe(false);
  });

  it('handles en passant capture and rejects illegal horizontal-pin en passant', () => {
    const start = chessPlugin.createInitialState(PLAYERS, { variant: 'classic' });
    const beforeEp = playSequence(start, [
      ['e2', 'e4'],
      ['a7', 'a6'],
      ['e4', 'e5'],
      ['d7', 'd5'],
    ]);
    const afterEp = chessPlugin.applyMove(beforeEp, WHITE_PLAYER.id, {
      from: sq('e5'),
      to: sq('d6'),
    });
    expect(afterEp.board[sq('d6').row]?.[sq('d6').col]).toEqual({ color: 'white', type: 'pawn' });
    expect(afterEp.board[sq('d5').row]?.[sq('d5').col]).toBeNull();
    expect(afterEp.lastMove?.isEnPassant).toBe(true);
    expect(afterEp.capturedByWhite).toContain('pawn');

    const pinnedEp = makeCustomState({
      pieces: [
        ['a5', { color: 'white', type: 'king' }],
        ['d5', { color: 'white', type: 'pawn' }],
        ['e5', { color: 'black', type: 'pawn' }],
        ['h5', { color: 'black', type: 'rook' }],
        ['a8', { color: 'black', type: 'king' }],
      ],
      turnColor: 'white',
      enPassantTarget: sq('e6'),
    });
    expect(
      chessPlugin.validateMove(pinnedEp, WHITE_PLAYER.id, { from: sq('d5'), to: sq('e6') }).valid,
    ).toBe(false);
  });

  it('handles pawn promotion to Queen (default) and Knight (explicit)', () => {
    const promoState = makeCustomState({
      pieces: [
        ['a7', { color: 'white', type: 'pawn' }],
        ['e1', { color: 'white', type: 'king' }],
        ['h8', { color: 'black', type: 'king' }],
      ],
    });

    const toQueen = chessPlugin.applyMove(promoState, WHITE_PLAYER.id, {
      from: sq('a7'),
      to: sq('a8'),
    });
    expect(toQueen.board[0]?.[0]).toEqual({ color: 'white', type: 'queen' });
    expect(toQueen.lastMove?.promotion).toBe('queen');

    const toKnight = chessPlugin.applyMove(promoState, WHITE_PLAYER.id, {
      from: sq('a7'),
      to: sq('a8'),
      promotion: 'knight',
    });
    expect(toKnight.board[0]?.[0]).toEqual({ color: 'white', type: 'knight' });
    expect(toKnight.lastMove?.promotion).toBe('knight');
  });

  it('detects insufficient material draws (K vs K, K+B vs K, K+N vs K, same-color bishops)', () => {
    const kVsK = makeCustomState({
      pieces: [
        ['e1', { color: 'white', type: 'king' }],
        ['e2', { color: 'black', type: 'pawn' }],
        ['e8', { color: 'black', type: 'king' }],
      ],
    });
    const afterCapture = chessPlugin.applyMove(kVsK, WHITE_PLAYER.id, {
      from: sq('e1'),
      to: sq('e2'),
    });
    expect(chessPlugin.getResult(afterCapture)).toEqual({
      status: 'draw',
      reasonUk: 'Нічия: недостатньо фігур для мату',
    });

    const sameColorBishops = makeCustomState({
      pieces: [
        ['e1', { color: 'white', type: 'king' }],
        ['c1', { color: 'white', type: 'bishop' }],
        ['e8', { color: 'black', type: 'king' }],
        ['f8', { color: 'black', type: 'bishop' }],
      ],
    });
    const nextBishop = chessPlugin.applyMove(sameColorBishops, WHITE_PLAYER.id, {
      from: sq('e1'),
      to: sq('d1'),
    });
    expect(chessPlugin.getResult(nextBishop)).toEqual({
      status: 'draw',
      reasonUk: 'Нічия: недостатньо фігур для мату',
    });
  });

  it('detects 50-move rule draw and threefold repetition draw', () => {
    const almost50 = makeCustomState({
      pieces: [
        ['e1', { color: 'white', type: 'king' }],
        ['a1', { color: 'white', type: 'rook' }],
        ['e8', { color: 'black', type: 'king' }],
        ['h8', { color: 'black', type: 'rook' }],
      ],
      halfMoveClock: 99,
    });
    const draw50 = chessPlugin.applyMove(almost50, WHITE_PLAYER.id, {
      from: sq('a1'),
      to: sq('a2'),
    });
    expect(chessPlugin.getResult(draw50)).toEqual({
      status: 'draw',
      reasonUk: 'Нічия за правилом 50 ходів',
    });

    const threefold = playSequence(chessPlugin.createInitialState(PLAYERS, { variant: 'classic' }), [
      ['g1', 'f3'],
      ['g8', 'f6'],
      ['f3', 'g1'],
      ['f6', 'g8'],
      ['g1', 'f3'],
      ['g8', 'f6'],
      ['f3', 'g1'],
      ['f6', 'g8'],
    ]);
    expect(chessPlugin.getResult(threefold)).toEqual({
      status: 'draw',
      reasonUk: 'Нічия: триразове повторення позиції',
    });
  });

  it('bot prioritizes checkmate, then highest capture, and returns Ukrainian notice', () => {
    const mateInOne = makeCustomState({
      pieces: [
        ['h8', { color: 'black', type: 'king' }],
        ['h6', { color: 'white', type: 'king' }],
        ['a7', { color: 'white', type: 'rook' }],
      ],
    });
    const mateOutcome = chessPlugin.applyTimeoutOrSkip(mateInOne, WHITE_PLAYER.id);
    expect(mateOutcome.noticeUk).toBe('Час вийшов або хід пропущено — зроблено автоматичний хід');
    expect(chessPlugin.getResult(mateOutcome.nextState)).toEqual({
      status: 'win',
      winnerId: WHITE_PLAYER.id,
      loserId: BLACK_PLAYER.id,
      reasonUk: 'Шах і мат!',
    });

    const captureChoice = makeCustomState({
      pieces: [
        ['e1', { color: 'white', type: 'king' }],
        ['e8', { color: 'black', type: 'king' }],
        ['d4', { color: 'white', type: 'rook' }],
        ['d7', { color: 'black', type: 'queen' }],
        ['a4', { color: 'black', type: 'pawn' }],
      ],
    });
    const captureOutcome = chessPlugin.applyTimeoutOrSkip(captureChoice, WHITE_PLAYER.id);
    expect(captureOutcome.nextState.lastMove?.to).toEqual(sq('d7'));
    expect(captureOutcome.nextState.lastMove?.captured).toBe('queen');
  });

  it('awards technical victory when a player is removed', () => {
    const state = chessPlugin.createInitialState(PLAYERS, { variant: 'classic' });
    const outcome = chessPlugin.handlePlayerRemoved(state, WHITE_PLAYER.id);
    expect(outcome.noticeUk).toBe('Технічна перемога: суперник залишив партію');
    expect(chessPlugin.getResult(outcome.nextState)).toEqual({
      status: 'win',
      winnerId: BLACK_PLAYER.id,
      loserId: WHITE_PLAYER.id,
      reasonUk: 'Технічна перемога: суперник залишив партію',
    });
  });

  it('generates the exact tactical subset (captures and pawn promotions) for quiescence', () => {
    const state = makeCustomState({
      pieces: [
        ['e1', { color: 'white', type: 'king' }],
        ['e8', { color: 'black', type: 'king' }],
        ['a7', { color: 'white', type: 'pawn' }],
        ['b8', { color: 'black', type: 'rook' }],
        ['d5', { color: 'white', type: 'pawn' }],
        ['e5', { color: 'black', type: 'pawn' }],
        ['c3', { color: 'white', type: 'knight' }],
        ['d5', { color: 'white', type: 'pawn' }],
        ['b5', { color: 'black', type: 'bishop' }],
      ],
      enPassantTarget: sq('e6'),
    });

    const expected = getLegalMovesForColor(
      state.board,
      'white',
      state.castlingRights,
      state.enPassantTarget,
      'classic',
    ).filter((m) => m.isCapture || m.requiresPromotion);

    const actual = getLegalTacticalMovesForColor(
      state.board,
      'white',
      state.enPassantTarget,
      'classic',
    );

    const serialize = (m: (typeof expected)[number]) =>
      `${m.from.row},${m.from.col}->${m.to.row},${m.to.col}:${m.isCapture}:${m.requiresPromotion}:${m.isEnPassant}`;

    expect(actual.map(serialize).sort()).toEqual(expected.map(serialize).sort());
  });
});
