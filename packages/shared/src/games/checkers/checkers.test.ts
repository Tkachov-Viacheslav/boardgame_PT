import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  BOT_TIMEOUT_NOTICE_UK,
  CheckersMoveSchema,
  checkersPlugin,
  createEmptyBoard,
  createInitialCheckersState,
  setCell,
  type CheckersColor,
  type CheckersPiece,
  type CheckersPos,
  type CheckersState,
} from './index';

const PLAYERS: PlayerInfo[] = [
  { id: 'p-white', nickname: 'Оксана', avatarSeed: 'seed-1' },
  { id: 'p-black', nickname: 'Тарас', avatarSeed: 'seed-2' },
];

function makeCustomState(
  pieces: Array<{ pos: CheckersPos; color: CheckersColor; isKing?: boolean }>,
  turnColor: CheckersColor = 'white',
  overrides: Partial<CheckersState> = {},
): CheckersState {
  const base = createInitialCheckersState(PLAYERS);
  const board = createEmptyBoard();
  for (const item of pieces) {
    const piece: CheckersPiece = { color: item.color, isKing: Boolean(item.isKing) };
    setCell(board, item.pos, piece);
  }
  return {
    ...base,
    board,
    turnColor,
    ...overrides,
  };
}

describe('checkersPlugin — метадані, схеми та початкова розстановка', () => {
  it('має коректні метадані та валідує схему ходу', () => {
    expect(checkersPlugin.meta).toEqual({
      id: 'checkers',
      titleUk: 'Шашки',
      descriptionUk: 'Класичні шашки 8×8 з обовʼязковим биттям і дамками',
      minPlayers: 2,
      maxPlayers: 2,
    });
    expect(checkersPlugin.configSchema.safeParse(undefined)).toEqual({
      success: true,
      data: { giveaway: false },
    });
    expect(checkersPlugin.configSchema.safeParse({})).toEqual({
      success: true,
      data: { giveaway: false },
    });
    expect(checkersPlugin.configSchema.safeParse({ giveaway: true })).toEqual({
      success: true,
      data: { giveaway: true },
    });
    expect(CheckersMoveSchema.safeParse({ from: { row: 5, col: 0 }, to: { row: 4, col: 1 } }).success).toBe(true);
    expect(CheckersMoveSchema.safeParse({ from: { row: -1, col: 0 }, to: { row: 4, col: 1 } }).success).toBe(false);
  });

  it('створює початкову дошку 8×8 із 12 білими та 12 чорними шашками на темних полях', () => {
    expect(() => checkersPlugin.createInitialState([PLAYERS[0]], { giveaway: false })).toThrow();
    const state = checkersPlugin.createInitialState(PLAYERS, { giveaway: false });
    expect(state.giveaway).toBe(false);
    expect(state.turnColor).toBe('white');
    expect(checkersPlugin.getTimerTargetPlayerId(state)).toBe('p-white');

    const view = checkersPlugin.getView(state, 'p-white', 'player');
    expect(view.giveaway).toBe(false);
    expect(view.players.white.pieceCount).toBe(12);
    expect(view.players.black.pieceCount).toBe(12);
    expect(view.players.white.capturedCount).toBe(0);
    expect(view.legalMoves).toHaveLength(7);
    expect(view.legalMoves.every((m) => !m.isCapture)).toBe(true);
  });
});

describe('checkersPlugin — тихі ходи, обовʼязкове биття та бій назад', () => {
  it('виконує тихий діагональний хід уперед і забороняє хід назад простою шашкою', () => {
    const state = checkersPlugin.createInitialState(PLAYERS, { giveaway: false });
    const next = checkersPlugin.applyMove(state, 'p-white', {
      from: { row: 5, col: 0 },
      to: { row: 4, col: 1 },
    });
    expect(next.turnColor).toBe('black');
    expect(next.board[4][1]).toEqual({ color: 'white', isKing: false });
    expect(next.board[5][0]).toBeNull();

    const next2 = checkersPlugin.applyMove(next, 'p-black', {
      from: { row: 2, col: 3 },
      to: { row: 3, col: 2 },
    });
    const backAttempt = checkersPlugin.validateMove(next2, 'p-white', {
      from: { row: 4, col: 1 },
      to: { row: 5, col: 0 },
    });
    expect(backAttempt.valid).toBe(false);
  });

  it('дозволяє простій шашці бити назад та блокує тихі ходи при можливості бою', () => {
    const state = makeCustomState([
      { pos: { row: 3, col: 2 }, color: 'white' },
      { pos: { row: 4, col: 3 }, color: 'black' },
      { pos: { row: 5, col: 0 }, color: 'white' },
    ]);

    const quietCheck = checkersPlugin.validateMove(state, 'p-white', {
      from: { row: 5, col: 0 },
      to: { row: 4, col: 1 },
    });
    expect(quietCheck).toEqual({ valid: false, reasonUk: 'Биття є обовʼязковим' });

    const afterCapture = checkersPlugin.applyMove(state, 'p-white', {
      from: { row: 3, col: 2 },
      to: { row: 5, col: 4 },
    });
    expect(afterCapture.board[4][3]).toBeNull();
    expect(afterCapture.board[5][4]).toEqual({ color: 'white', isKing: false });
    expect(afterCapture.result?.status).toBe('win');
    expect(afterCapture.result?.winnerId).toBe('p-white');
  });
});

describe('checkersPlugin — серія взяття, турецький удар і проміжна коронація', () => {
  it('веде серію взяття покроково та знімає побиті шашки лише після завершення серії', () => {
    const state = makeCustomState([
      { pos: { row: 5, col: 0 }, color: 'white' },
      { pos: { row: 4, col: 1 }, color: 'black' },
      { pos: { row: 2, col: 3 }, color: 'black' },
      { pos: { row: 0, col: 7 }, color: 'black' },
      { pos: { row: 7, col: 6 }, color: 'white' },
    ]);

    const mid = checkersPlugin.applyMove(state, 'p-white', {
      from: { row: 5, col: 0 },
      to: { row: 3, col: 2 },
    });
    expect(mid.turnColor).toBe('white');
    expect(mid.mustContinueFrom).toEqual({ row: 3, col: 2 });
    expect(mid.pendingCaptured).toEqual([{ row: 4, col: 1 }]);
    expect(mid.board[4][1]).toEqual({ color: 'black', isKing: false });

    const wrongPiece = checkersPlugin.validateMove(mid, 'p-white', {
      from: { row: 7, col: 6 },
      to: { row: 6, col: 5 },
    });
    expect(wrongPiece.valid).toBe(false);

    const done = checkersPlugin.applyMove(mid, 'p-white', {
      from: { row: 3, col: 2 },
      to: { row: 1, col: 4 },
    });
    expect(done.turnColor).toBe('black');
    expect(done.mustContinueFrom).toBeNull();
    expect(done.pendingCaptured).toEqual([]);
    expect(done.board[4][1]).toBeNull();
    expect(done.board[2][3]).toBeNull();
    expect(done.lastMove?.captured).toEqual([
      { row: 4, col: 1 },
      { row: 2, col: 3 },
    ]);
  });

  it('дотримується правила турецького удару — забороняє повторний стрибок через pendingCaptured', () => {
    const state = makeCustomState([
      { pos: { row: 4, col: 1 }, color: 'white', isKing: true },
      { pos: { row: 3, col: 2 }, color: 'black' },
      { pos: { row: 3, col: 4 }, color: 'black' },
      { pos: { row: 5, col: 4 }, color: 'black' },
      { pos: { row: 5, col: 2 }, color: 'black' },
      { pos: { row: 0, col: 7 }, color: 'black' },
    ]);

    const s1 = checkersPlugin.applyMove(state, 'p-white', {
      from: { row: 4, col: 1 },
      to: { row: 2, col: 3 },
    });
    const s2 = checkersPlugin.applyMove(s1, 'p-white', {
      from: { row: 2, col: 3 },
      to: { row: 4, col: 5 },
    });
    const s3 = checkersPlugin.applyMove(s2, 'p-white', {
      from: { row: 4, col: 5 },
      to: { row: 6, col: 3 },
    });
    const s4 = checkersPlugin.applyMove(s3, 'p-white', {
      from: { row: 6, col: 3 },
      to: { row: 4, col: 1 },
    });

    expect(s4.mustContinueFrom).toBeNull();
    expect(s4.turnColor).toBe('black');
    expect(s4.board[3][2]).toBeNull();
    expect(s4.lastMove?.captured).toHaveLength(4);

    const illegalRejump = checkersPlugin.validateMove(s3, 'p-white', {
      from: { row: 6, col: 3 },
      to: { row: 2, col: 3 },
    });
    expect(illegalRejump.valid).toBe(false);
    const illegalCrossPending = checkersPlugin.validateMove(
      makeCustomState(
        [
          { pos: { row: 4, col: 1 }, color: 'white', isKing: true },
          { pos: { row: 3, col: 2 }, color: 'black' },
        ],
        'white',
        { mustContinueFrom: { row: 4, col: 1 }, pendingCaptured: [{ row: 3, col: 2 }] },
      ),
      'p-white',
      { from: { row: 4, col: 1 }, to: { row: 2, col: 3 } },
    );
    expect(illegalCrossPending).toEqual({
      valid: false,
      reasonUk: 'Неможливо двічі перестрибнути вже побиту шашку за один хід',
    });
  });

  it('коронує шашку посеред серії взяття і продовжує бій уже як дамка', () => {
    const state = makeCustomState([
      { pos: { row: 2, col: 1 }, color: 'white' },
      { pos: { row: 1, col: 2 }, color: 'black' },
      { pos: { row: 2, col: 5 }, color: 'black' },
      { pos: { row: 0, col: 7 }, color: 'black' },
    ]);

    const mid = checkersPlugin.applyMove(state, 'p-white', {
      from: { row: 2, col: 1 },
      to: { row: 0, col: 3 },
    });
    expect(mid.board[0][3]).toEqual({ color: 'white', isKing: true });
    expect(mid.mustContinueFrom).toEqual({ row: 0, col: 3 });
    expect(mid.turnColor).toBe('white');

    const finalState = checkersPlugin.applyMove(mid, 'p-white', {
      from: { row: 0, col: 3 },
      to: { row: 4, col: 7 },
    });
    expect(finalState.turnColor).toBe('black');
    expect(finalState.board[1][2]).toBeNull();
    expect(finalState.board[2][5]).toBeNull();
    expect(finalState.board[4][7]).toEqual({ color: 'white', isKing: true });
  });
});

describe('checkersPlugin — далекобійна дамка та завершення партії', () => {
  it('дозволяє дамці ходити на будь-яку відстань та ставати на будь-яке вільне поле за побитою шашкою без продовження', () => {
    const quietKing = makeCustomState([
      { pos: { row: 7, col: 0 }, color: 'white', isKing: true },
      { pos: { row: 0, col: 7 }, color: 'black' },
    ]);
    const moved = checkersPlugin.applyMove(quietKing, 'p-white', {
      from: { row: 7, col: 0 },
      to: { row: 2, col: 5 },
    });
    expect(moved.board[2][5]).toEqual({ color: 'white', isKing: true });
    expect(moved.quietKingMovesCount).toBe(1);

    const freeLandings = makeCustomState([
      { pos: { row: 7, col: 0 }, color: 'white', isKing: true },
      { pos: { row: 5, col: 2 }, color: 'black' },
      { pos: { row: 0, col: 1 }, color: 'black' },
    ]);
    const view = checkersPlugin.getView(freeLandings, 'p-white', 'player');
    expect(view.legalMoves.map((m) => m.to)).toEqual([
      { row: 4, col: 3 },
      { row: 3, col: 4 },
      { row: 2, col: 5 },
      { row: 1, col: 6 },
      { row: 0, col: 7 },
    ]);
  });

  it('обмежує приземлення дамки лише полями з продовженням бою, якщо воно існує', () => {
    const state = makeCustomState([
      { pos: { row: 7, col: 0 }, color: 'white', isKing: true },
      { pos: { row: 5, col: 2 }, color: 'black' },
      { pos: { row: 2, col: 3 }, color: 'black' },
      { pos: { row: 0, col: 7 }, color: 'black' },
    ]);

    const view = checkersPlugin.getView(state, 'p-white', 'player');
    expect(view.legalMoves).toEqual([
      { from: { row: 7, col: 0 }, to: { row: 3, col: 4 }, isCapture: true },
    ]);

    const badStop = checkersPlugin.validateMove(state, 'p-white', {
      from: { row: 7, col: 0 },
      to: { row: 4, col: 3 },
    });
    expect(badStop.valid).toBe(false);
  });

  it('фіксує перемогу при блокуванні ходів суперника та нічию за правилом 15 ходів дамок', () => {
    const blockedState = makeCustomState([
      { pos: { row: 0, col: 7 }, color: 'black' },
      { pos: { row: 2, col: 5 }, color: 'white' },
      { pos: { row: 2, col: 7 }, color: 'white' },
    ]);
    const winByBlock = checkersPlugin.applyMove(blockedState, 'p-white', {
      from: { row: 2, col: 7 },
      to: { row: 1, col: 6 },
    });
    expect(winByBlock.result).toEqual({
      status: 'win',
      winnerId: 'p-white',
      loserId: 'p-black',
      reasonUk: 'Перемога! Суперник не має доступних ходів',
    });

    const nearDraw = makeCustomState(
      [
        { pos: { row: 7, col: 0 }, color: 'white', isKing: true },
        { pos: { row: 0, col: 7 }, color: 'black', isKing: true },
      ],
      'white',
      { quietKingMovesCount: 29 },
    );
    const drawn = checkersPlugin.applyMove(nearDraw, 'p-white', {
      from: { row: 7, col: 0 },
      to: { row: 4, col: 3 },
    });
    expect(drawn.result).toEqual({
      status: 'draw',
      reasonUk: 'Нічия за правилом 15 ходів дамок без бою',
    });
  });
});

describe('checkersPlugin — бот applyTimeoutOrSkip, вихід гравця та getView', () => {
  it('бот обирає максимальне взяття (повний ланцюжок), коронацію та безпечний хід', () => {
    const chainChoice = makeCustomState([
      { pos: { row: 5, col: 0 }, color: 'white' },
      { pos: { row: 4, col: 1 }, color: 'black' },
      { pos: { row: 2, col: 3 }, color: 'black' },
      { pos: { row: 5, col: 6 }, color: 'white' },
      { pos: { row: 4, col: 5 }, color: 'black' },
      { pos: { row: 0, col: 7 }, color: 'black' },
    ]);
    const res1 = checkersPlugin.applyTimeoutOrSkip(chainChoice, 'p-white');
    expect(res1.noticeUk).toBe(BOT_TIMEOUT_NOTICE_UK);
    expect(res1.nextState.turnColor).toBe('black');
    expect(res1.nextState.mustContinueFrom).toBeNull();
    expect(res1.nextState.lastMove?.captured).toHaveLength(2);

    const promoChoice = makeCustomState([
      { pos: { row: 1, col: 2 }, color: 'white' },
      { pos: { row: 5, col: 4 }, color: 'white' },
      { pos: { row: 0, col: 7 }, color: 'black' },
    ]);
    const res2 = checkersPlugin.applyTimeoutOrSkip(promoChoice, 'p-white');
    const hasWhiteKing = res2.nextState.board[0].some((c) => c?.color === 'white' && c.isKing);
    expect(hasWhiteKing).toBe(true);

    const safetyChoice = makeCustomState([
      { pos: { row: 5, col: 2 }, color: 'white' },
      { pos: { row: 3, col: 4 }, color: 'black' },
    ]);
    const res3 = checkersPlugin.applyTimeoutOrSkip(safetyChoice, 'p-white');
    expect(res3.nextState.board[4][1]).toEqual({ color: 'white', isKing: false });

    const midChainStep = checkersPlugin.applyMove(chainChoice, 'p-white', {
      from: { row: 5, col: 0 },
      to: { row: 3, col: 2 },
    });
    expect(midChainStep.mustContinueFrom).toEqual({ row: 3, col: 2 });
    const resMid = checkersPlugin.applyTimeoutOrSkip(midChainStep, 'p-white');
    expect(resMid.nextState.turnColor).toBe('black');
    expect(resMid.nextState.mustContinueFrom).toBeNull();
    expect(resMid.nextState.lastMove?.captured).toHaveLength(2);
  });

  it('обробляє технічну перемогу при виході гравця та обмежує legalMoves у getView', () => {
    const state = checkersPlugin.createInitialState(PLAYERS, { giveaway: false });
    const specLeave = checkersPlugin.handlePlayerRemoved(state, 'spectator-1');
    expect(specLeave.nextState.result).toBeNull();

    const techWin = checkersPlugin.handlePlayerRemoved(state, 'p-black');
    expect(techWin.nextState.result).toEqual({
      status: 'win',
      winnerId: 'p-white',
      loserId: 'p-black',
      reasonUk: 'Технічна перемога: суперник залишив гру',
    });

    const activeView = checkersPlugin.getView(state, 'p-white', 'player');
    const inactiveView = checkersPlugin.getView(state, 'p-black', 'player');
    const spectatorView = checkersPlugin.getView(state, 'p-white', 'spectator');
    expect(activeView.legalMoves.length).toBeGreaterThan(0);
    expect(inactiveView.legalMoves).toEqual([]);
    expect(spectatorView.legalMoves).toEqual([]);
  });
});

describe('checkersPlugin — режим «Піддавки» (giveaway)', () => {
  it('віддає перемогу гравцю, який втратив останню шашку, та експонує giveaway у view', () => {
    const initGiveaway = checkersPlugin.createInitialState(PLAYERS, { giveaway: true });
    expect(initGiveaway.giveaway).toBe(true);
    expect(checkersPlugin.getView(initGiveaway, 'p-white', 'player').giveaway).toBe(true);

    const state = makeCustomState(
      [
        { pos: { row: 3, col: 2 }, color: 'white' },
        { pos: { row: 4, col: 3 }, color: 'black' },
      ],
      'white',
      { giveaway: true },
    );

    const afterCapture = checkersPlugin.applyMove(state, 'p-white', {
      from: { row: 3, col: 2 },
      to: { row: 5, col: 4 },
    });
    expect(afterCapture.result).toEqual({
      status: 'win',
      winnerId: 'p-black',
      loserId: 'p-white',
      reasonUk: 'Перемога у піддавках!',
    });
  });

  it('віддає перемогу заблокованому гравцю з 0 доступних ходів та інвертує пріоритет бота', () => {
    const blockedGiveaway = makeCustomState(
      [
        { pos: { row: 0, col: 7 }, color: 'black' },
        { pos: { row: 2, col: 5 }, color: 'white' },
        { pos: { row: 2, col: 7 }, color: 'white' },
      ],
      'white',
      { giveaway: true },
    );
    const blockedResult = checkersPlugin.applyMove(blockedGiveaway, 'p-white', {
      from: { row: 2, col: 7 },
      to: { row: 1, col: 6 },
    });
    expect(blockedResult.result).toEqual({
      status: 'win',
      winnerId: 'p-black',
      loserId: 'p-white',
      reasonUk: 'Перемога у піддавках!',
    });

    const botExpose = makeCustomState(
      [
        { pos: { row: 5, col: 2 }, color: 'white' },
        { pos: { row: 3, col: 4 }, color: 'black' },
      ],
      'white',
      { giveaway: true },
    );
    const botRes = checkersPlugin.applyTimeoutOrSkip(botExpose, 'p-white');
    expect(botRes.nextState.board[4][3]).toEqual({ color: 'white', isKing: false });
  });
});
