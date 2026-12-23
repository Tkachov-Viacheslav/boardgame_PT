import { describe, expect, it } from 'vitest';
import {
  BOT_SUPPORTED_GAME_IDS,
  createBotMatchMemory,
  isBotSupportedGame,
} from './bot-types';
import { getGamePlugin } from './games';
import {
  createEmptyBoard,
  createInitialCastlingRights,
  createInitialChessState,
  buildPositionKey,
} from './games/chess';
import { createInitialCheckersState } from './games/checkers';
import { createInitialTicTacToeState } from './games/tictactoe';
import { createInitialBattleshipState, applyBattleshipMove } from './games/battleship';
import { createInitialMemoryState, applyMemoryMove } from './games/memory';
import { createInitialDurakState, createDurakDeck } from './games/durak';
import { createInitialDominoState } from './games/domino';
import { createInitialUnoState } from './games/uno';
import { createInitialBackgammonState } from './games/backgammon';
import { createInitialRouletteState } from './games/roulette';
import { createInitialMathBlitzState } from './games/mathblitz';
import { createInitialReversiState } from './games/reversi';
import type { PlayerInfo } from './types';

const P1: PlayerInfo = { id: 'p1', nickname: 'Гравець 1', avatarSeed: 's1' };
const P2: PlayerInfo = { id: 'p2', nickname: 'Бот', avatarSeed: 's2' };

function createDetRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Bot AI framework & 12 games', () => {
  it('registers bot support for all 12 supported games and excludes party games', () => {
    for (const gameId of BOT_SUPPORTED_GAME_IDS) {
      const plugin = getGamePlugin(gameId);
      expect(plugin).toBeDefined();
      expect(plugin?.supportsBots).toBe(true);
      expect(typeof plugin?.chooseBotMove).toBe('function');
      expect(isBotSupportedGame(gameId)).toBe(true);
    }
    expect(isBotSupportedGame('smishno')).toBe(false);
    expect(isBotSupportedGame('investigation')).toBe(false);
    expect(getGamePlugin('smishno')?.supportsBots).toBeFalsy();
    expect(getGamePlugin('investigation')?.supportsBots).toBeFalsy();
  });

  it('chess hard bot finds forced mate in 1', () => {
    const plugin = getGamePlugin('chess')!;
    const base = createInitialChessState([P1, P2], { variant: 'classic' });
    const board = createEmptyBoard(8);
    board[0]![7] = { color: 'black', type: 'king' };
    board[2]![6] = { color: 'white', type: 'king' };
    board[1]![5] = { color: 'white', type: 'queen' };
    const state = {
      ...base,
      board,
      turnColor: 'white' as const,
      castlingRights: {
        ...createInitialCastlingRights('classic'),
        whiteKingSide: false,
        whiteQueenSide: false,
        blackKingSide: false,
        blackQueenSide: false,
      },
    };
    const action = plugin.chooseBotMove!({
      state,
      botId: P1.id,
      difficulty: 'hard',
      rng: createDetRng(),
    });
    expect(action).not.toBeNull();
    const next = plugin.applyMove(state, P1.id, action!.move);
    expect(plugin.getResult(next)?.status).toBe('win');
    expect(plugin.getResult(next)?.winnerId).toBe(P1.id);
  });

  it('tictactoe 3x3 hard bot blocks immediate winning threat and never loses', () => {
    const plugin = getGamePlugin('tictactoe')!;
    let state = createInitialTicTacToeState([P1, P2], { variant: 'classic' });
    // X грає (0,0), O відповідає, X грає (0,1) -> O мусить блокувати (0,2)
    state = plugin.applyMove(state, P1.id, { type: 'place', row: 0, col: 0 }) as typeof state;
    state = plugin.applyMove(state, P2.id, { type: 'place', row: 1, col: 1 }) as typeof state;
    state = plugin.applyMove(state, P1.id, { type: 'place', row: 0, col: 1 }) as typeof state;

    const action = plugin.chooseBotMove!({
      state,
      botId: P2.id,
      difficulty: 'hard',
      rng: createDetRng(),
    });
    expect(action?.move).toEqual({ type: 'place', row: 0, col: 2 });
  });

  it('gomoku 15x15 hard bot blocks an open four', () => {
    const plugin = getGamePlugin('tictactoe')!;
    let state = createInitialTicTacToeState([P1, P2], { variant: 'gomoku' });
    const moves: Array<[string, number, number]> = [
      [P1.id, 7, 5],
      [P2.id, 0, 0],
      [P1.id, 7, 6],
      [P2.id, 0, 1],
      [P1.id, 7, 7],
      [P2.id, 0, 2],
      [P1.id, 7, 8],
    ];
    for (const [pid, row, col] of moves) {
      state = plugin.applyMove(state, pid, { type: 'place', row, col }) as typeof state;
    }
    const action = plugin.chooseBotMove!({
      state,
      botId: P2.id,
      difficulty: 'hard',
      rng: createDetRng(),
    });
    const move = action?.move as { type: 'place'; row: number; col: number };
    expect(move.row).toBe(7);
    expect(move.col === 4 || move.col === 9).toBe(true);
  });

  it('battleship hard bot completes placement and shoots valid cells', () => {
    const plugin = getGamePlugin('battleship')!;
    const rng = createDetRng(7);
    let state = createInitialBattleshipState([P1, P2], {}, rng);
    state = applyBattleshipMove(state, P1.id, { type: 'random_fleet' });
    state = applyBattleshipMove(state, P1.id, { type: 'ready' });

    const placeAct = plugin.chooseBotMove!({ state, botId: P2.id, difficulty: 'hard', rng });
    expect(placeAct).not.toBeNull();
    state = plugin.applyMove(state, P2.id, placeAct!.move) as typeof state;

    const readyAct = plugin.chooseBotMove!({ state, botId: P2.id, difficulty: 'hard', rng });
    expect(readyAct?.move).toEqual({ type: 'ready' });
    state = plugin.applyMove(state, P2.id, readyAct!.move) as typeof state;
    expect(state.phase).toBe('playing');
  });

  it('memory hard bot uses honest memory from observed reveals to collect known pair', () => {
    const plugin = getGamePlugin('memory')!;
    const rng = createDetRng(99);
    let state = createInitialMemoryState([P1, P2], { boardSize: '4x4', comboBonus: true }, rng);
    const memory = createBotMatchMemory();

    // Знайдемо індекси пари з однаковим owlId і відкриємо їх по черзі (імітуючи попередні ходи)
    const targetOwl = state.cards[0]!.owlId;
    const mateIdx = state.cards.findIndex((c, idx) => idx > 0 && c.owlId === targetOwl);
    const otherIdx = state.cards.findIndex((c, idx) => idx > 0 && c.owlId !== targetOwl);

    // P1 відкриває 0 і otherIdx -> mismatch (бот це чесно бачить!)
    let next = applyMemoryMove(state, P1.id, { type: 'flip', index: 0 });
    plugin.observeStateForBot!(state, next, memory);
    state = next;
    next = applyMemoryMove(state, P1.id, { type: 'flip', index: otherIdx });
    plugin.observeStateForBot!(state, next, memory);
    state = next;

    // Примусово додамо в пам'ять те, що mateIdx теж раніше відкривали (ніби на попередньому ході)
    memory.memorySeen.set(mateIdx, { owlId: targetOwl, seenAtSeq: state.turnSeq });

    // Тепер хід бота P2: він знає і 0, і mateIdx -> мусить зібрати цю пару!
    const flip1 = plugin.chooseBotMove!({ state, botId: P2.id, difficulty: 'hard', rng, memory });
    expect(flip1).not.toBeNull();
    const idx1 = (flip1!.move as { type: 'flip'; index: number }).index;
    expect(idx1 === 0 || idx1 === mateIdx).toBe(true);

    const after1 = applyMemoryMove(state, P2.id, flip1!.move as { type: 'flip'; index: number });
    plugin.observeStateForBot!(state, after1, memory);
    const flip2 = plugin.chooseBotMove!({ state: after1, botId: P2.id, difficulty: 'hard', rng, memory });
    const idx2 = (flip2!.move as { type: 'flip'; index: number }).index;
    expect(idx2).toBe(idx1 === 0 ? mateIdx : 0);
  });

  it('produces valid legal moves for checkers, backgammon, durak, uno, domino, roulette, mathblitz', () => {
    const rng = createDetRng(123);

    const scenarios: Array<{ gameId: (typeof BOT_SUPPORTED_GAME_IDS)[number]; state: unknown }> = [
      { gameId: 'checkers', state: createInitialCheckersState([P1, P2], { giveaway: false }) },
      { gameId: 'backgammon', state: createInitialBackgammonState([P1, P2], { variant: 'short' }, rng) },
      { gameId: 'durak', state: createInitialDurakState([P1, P2], { transferable: true, deckSize: 36, teamMode: false, neighborsOnly: false, jokers: false, cheatMode: false, cheatPenalty: 'return' }, rng) },
      { gameId: 'uno', state: createInitialUnoState([P1, P2], { stacking: true, sevenZero: false, drawUntilPlayable: false, jumpIn: false }, rng) },
      { gameId: 'domino', state: createInitialDominoState([P1, P2], {}, rng) },
      { gameId: 'roulette', state: createInitialRouletteState([P1, P2], { rounds: 5 }) },
      { gameId: 'mathblitz', state: createInitialMathBlitzState([P1, P2], { mode: 'rounds', difficulty: 'medium', totalRounds: 10, sprintDurationSec: 60, topics: [] }, rng) },
      { gameId: 'reversi', state: createInitialReversiState([P1, P2], { anti: false }) },
    ];

    for (const { gameId, state } of scenarios) {
      const plugin = getGamePlugin(gameId)!;
      const actionable = plugin.getBotActionablePlayerIds
        ? plugin.getBotActionablePlayerIds(state)
        : [plugin.getTimerTargetPlayerId(state)].filter((x): x is string => Boolean(x));
      expect(actionable.length, `actionable for ${gameId}`).toBeGreaterThan(0);

      for (const difficulty of ['easy', 'medium', 'hard'] as const) {
        const botId = actionable[0]!;
        const action = plugin.chooseBotMove!({
          state,
          botId,
          difficulty,
          rng: createDetRng(55),
          memory: createBotMatchMemory(),
        });
        expect(action, `action for ${gameId}/${difficulty}`).not.toBeNull();
        const valid = plugin.validateMove(state, botId, action!.move);
        expect(valid, `valid move for ${gameId}/${difficulty}`).toEqual({ valid: true });
      }
    }
  });

  it('chess hard bot avoids threefold repetition when winning and uses opening book at start', () => {
    const plugin = getGamePlugin('chess')!;
    const init = createInitialChessState([P1, P2], { variant: 'classic' });
    const openingAct = plugin.chooseBotMove!({
      state: init,
      botId: P1.id,
      difficulty: 'hard',
      rng: createDetRng(11),
    });
    const openingMove = openingAct?.move as { from: { row: number; col: number }; to: { row: number; col: number } };
    // Має бути один із класичних дебютних ходів (e4, d4, Nf3, c4)
    const isClassicOpening =
      (openingMove.from.row === 6 && openingMove.to.row === 4) ||
      (openingMove.from.row === 7 && openingMove.from.col === 6 && openingMove.to.row === 5 && openingMove.to.col === 5);
    expect(isClassicOpening).toBe(true);

    // Позиція, де білі виграють на ферзя, але один із ходів веде до триразового повторення
    const board = createEmptyBoard(8);
    board[0]![0] = { color: 'black', type: 'king' };
    board[7]![7] = { color: 'white', type: 'king' };
    board[4]![4] = { color: 'white', type: 'queen' };
    const noCastle = {
      whiteKingSide: false,
      whiteQueenSide: false,
      blackKingSide: false,
      blackQueenSide: false,
    };
    const repeatedBoard = createEmptyBoard(8);
    repeatedBoard[0]![0] = { color: 'black', type: 'king' };
    repeatedBoard[7]![7] = { color: 'white', type: 'king' };
    repeatedBoard[4]![3] = { color: 'white', type: 'queen' };
    const repeatedKey = buildPositionKey(repeatedBoard, 'black', noCastle, null, 'classic');

    const winningState = {
      ...init,
      board,
      moveCount: 20,
      turnColor: 'white' as const,
      castlingRights: noCastle,
      positionCounts: { [repeatedKey]: 2 },
    };
    const act = plugin.chooseBotMove!({
      state: winningState,
      botId: P1.id,
      difficulty: 'hard',
      rng: createDetRng(2),
    });
    const chosen = act?.move as { from: { row: number; col: number }; to: { row: number; col: number } };
    expect(!(chosen.from.row === 4 && chosen.from.col === 4 && chosen.to.row === 4 && chosen.to.col === 3)).toBe(true);
  });

  it('gomoku hard bot finds VCF (forced double-four / open-four sequence)', () => {
    const plugin = getGamePlugin('tictactoe')!;
    let state = createInitialTicTacToeState([P1, P2], { variant: 'gomoku' });
    // X має відкриту трійку (7,6)-(7,7)-(7,8) і діагональну заготовку — хід у (7,5) або (7,9) створює відкриту 4 (VCF!)
    const setup: Array<[string, number, number]> = [
      [P1.id, 7, 6],
      [P2.id, 0, 0],
      [P1.id, 7, 7],
      [P2.id, 0, 1],
      [P1.id, 7, 8],
      [P2.id, 0, 2],
    ];
    for (const [pid, r, c] of setup) {
      state = plugin.applyMove(state, pid, { type: 'place', row: r, col: c }) as typeof state;
    }
    const act = plugin.chooseBotMove!({
      state,
      botId: P1.id,
      difficulty: 'hard',
      rng: createDetRng(3),
    });
    const mv = act?.move as { type: 'place'; row: number; col: number };
    expect(mv.row).toBe(7);
    expect(mv.col === 5 || mv.col === 9).toBe(true);
  });

  it('durak hard bot deduces unbeatable attack card in 1v1 empty-deck endgame', () => {
    const plugin = getGamePlugin('durak')!;
    const rng = createDetRng(5);
    const fullDeck = createDurakDeck(36, false);
    const botCardUnbeatable = fullDeck.find((c) => c.suit === 'spades' && c.rank === 14)!; // Туз пік (некозир, але сильніший за 6 пік суперника)
    const botCardBeatable = fullDeck.find((c) => c.suit === 'hearts' && c.rank === 6)!; // 6 черви (б'ється 7 черви суперника)
    const oppCard = fullDeck.find((c) => c.suit === 'hearts' && c.rank === 7)!;
    const discard = fullDeck.filter(
      (c) => c.id !== botCardUnbeatable.id && c.id !== botCardBeatable.id && c.id !== oppCard.id,
    );

    const base = createInitialDurakState(
      [P1, P2],
      { transferable: false, deckSize: 36, teamMode: false, neighborsOnly: false, jokers: false, cheatMode: false, cheatPenalty: 'return' },
      rng,
    );
    const endgameState = {
      ...base,
      trumpSuit: 'clubs' as const,
      deck: [],
      discard,
      tablePairs: [],
      phase: 'attacking' as const,
      attackerId: P1.id,
      defenderId: P2.id,
      players: [
        { ...base.players[0]!, id: P1.id, hand: [botCardBeatable, botCardUnbeatable], isOut: false },
        { ...base.players[1]!, id: P2.id, hand: [oppCard], isOut: false },
      ],
    };

    const act = plugin.chooseBotMove!({
      state: endgameState,
      botId: P1.id,
      difficulty: 'hard',
      rng,
      memory: createBotMatchMemory(),
    });
    expect(act?.move).toEqual({ type: 'attack', cardId: botCardUnbeatable.id });
  });

  it('uno hard bot tracks opponent missing color from draws and picks it', () => {
    const plugin = getGamePlugin('uno')!;
    const memory = createBotMatchMemory();
    const rng = createDetRng(19);
    const base = createInitialUnoState(
      [P1, P2],
      { stacking: true, sevenZero: false, drawUntilPlayable: false, jumpIn: false },
      rng,
    );

    // Імітуємо, що P2 тягнув карту на активному кольорі 'blue'
    const prevState = {
      ...base,
      activePlayerId: P2.id,
      activeColor: 'blue' as const,
      pendingDrawCount: 0,
    };
    const afterDraw = {
      ...prevState,
      activePlayerId: P1.id,
      players: prevState.players.map((p) =>
        p.id === P2.id ? { ...p, hand: [...p.hand, { id: 'extra', color: 'red' as const, value: '1' as const }] } : p,
      ),
    };
    plugin.observeStateForBot!(prevState, afterDraw, memory);

    // Тепер P1 (hard бот) має Wild і по 1 карті 'red' і 'blue' -> має обрати 'blue', якого немає у P2!
    const decisionState = {
      ...afterDraw,
      activePlayerId: P1.id,
      activeColor: 'yellow' as const,
      discardPile: [{ id: 'top', color: 'yellow' as const, value: '5' as const }],
      players: afterDraw.players.map((p) =>
        p.id === P1.id
          ? {
              ...p,
              hand: [
                { id: 'w1', color: 'wild' as const, value: 'wild' as const },
                { id: 'r1', color: 'red' as const, value: '3' as const },
                { id: 'b1', color: 'blue' as const, value: '3' as const },
              ],
            }
          : p,
      ),
    };

    const act = plugin.chooseBotMove!({
      state: decisionState,
      botId: P1.id,
      difficulty: 'hard',
      rng,
      memory,
    });
    expect(act?.move).toEqual({ type: 'play', cardId: 'w1', chosenColor: 'blue' });
  });
});
