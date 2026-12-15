import type {
  GameMeta,
  GamePlugin,
  GameResult,
  MoveValidation,
  ParticipantRole,
  PlayerInfo,
  PlayerRemovedOutcome,
  RngFn,
} from '../../types';
import {
  CheckersConfigSchema,
  CheckersMoveSchema,
  type CheckersConfig,
  type CheckersMove,
  type CheckersState,
  type CheckersView,
} from './types';
import { buildPlayerSummary, cloneBoard, createInitialBoard } from './board';
import { getLegalResolvedMoves, toLegalMoves } from './moves';
import { applyCheckersMove, validateCheckersMove } from './turn';
import {
  applyCheckersTimeoutOrSkip,
  chooseCheckersBotTurn,
  evaluateCheckersDrawOffer,
} from './bot';

export const CHECKERS_META: GameMeta = {
  id: 'checkers',
  titleUk: 'Шашки',
  descriptionUk: 'Класичні шашки 8×8 з обовʼязковим биттям і дамками',
  minPlayers: 2,
  maxPlayers: 2,
};

export function createInitialCheckersState(
  players: PlayerInfo[],
  config: Partial<CheckersConfig> = {},
  _rng?: RngFn,
): CheckersState {
  if (players.length !== 2) {
    throw new Error('Для гри в шашки потрібні рівно 2 гравці');
  }
  const [whitePlayer, blackPlayer] = players;
  const parsedConfig = CheckersConfigSchema.parse(config);
  return {
    board: createInitialBoard(),
    players: {
      white: { ...whitePlayer, color: 'white' },
      black: { ...blackPlayer, color: 'black' },
    },
    turnColor: 'white',
    giveaway: parsedConfig.giveaway,
    mustContinueFrom: null,
    pendingCaptured: [],
    turnCaptured: [],
    quietKingMovesCount: 0,
    lastMove: null,
    result: null,
  };
}

export function getCheckersTimerTargetPlayerId(state: CheckersState): string | null {
  if (state.result !== null) {
    return null;
  }
  return state.players[state.turnColor].id;
}

export function handleCheckersPlayerRemoved(
  state: CheckersState,
  playerId: string,
): PlayerRemovedOutcome<CheckersState> {
  if (state.result !== null) {
    return { nextState: state };
  }
  const isWhite = state.players.white.id === playerId;
  const isBlack = state.players.black.id === playerId;
  if (!isWhite && !isBlack) {
    return { nextState: state };
  }

  const opponent = isWhite ? state.players.black : state.players.white;
  const reasonUk = 'Технічна перемога: суперник залишив гру';
  const result: GameResult = {
    status: 'win',
    winnerId: opponent.id,
    loserId: playerId,
    reasonUk,
  };

  return {
    nextState: {
      ...state,
      mustContinueFrom: null,
      result,
    },
    noticeUk: reasonUk,
  };
}

export function getCheckersView(
  state: CheckersState,
  viewerId: string,
  role: ParticipantRole,
): CheckersView {
  const activePlayerId = getCheckersTimerTargetPlayerId(state);
  const canAct = role === 'player' && activePlayerId !== null && viewerId === activePlayerId;
  const legalMoves = canAct ? toLegalMoves(getLegalResolvedMoves(state).moves) : [];

  return {
    board: cloneBoard(state.board),
    players: {
      white: buildPlayerSummary(state.players.white, state.board, state.pendingCaptured),
      black: buildPlayerSummary(state.players.black, state.board, state.pendingCaptured),
    },
    turnColor: state.turnColor,
    giveaway: state.giveaway,
    activePlayerId,
    mustContinueFrom: state.mustContinueFrom ? { ...state.mustContinueFrom } : null,
    pendingCaptured: state.pendingCaptured.map((pos) => ({ ...pos })),
    quietKingMovesCount: state.quietKingMovesCount,
    lastMove: state.lastMove
      ? {
          from: { ...state.lastMove.from },
          to: { ...state.lastMove.to },
          captured: state.lastMove.captured.map((pos) => ({ ...pos })),
        }
      : null,
    legalMoves,
    result: state.result ? { ...state.result } : null,
  };
}

function validateMoveWithSchema(
  state: CheckersState,
  playerId: string,
  move: CheckersMove,
): MoveValidation {
  const parsed = CheckersMoveSchema.safeParse(move);
  if (!parsed.success) {
    const reasonUk = parsed.error.issues[0]?.message ?? 'Некоректний формат ходу';
    return { valid: false, reasonUk };
  }
  return validateCheckersMove(state, playerId, parsed.data);
}

export const checkersPlugin: GamePlugin<
  CheckersConfig,
  CheckersState,
  CheckersMove,
  CheckersView
> = {
  meta: CHECKERS_META,
  configSchema: CheckersConfigSchema,
  moveSchema: CheckersMoveSchema,
  supportsBots: true,
  createInitialState: createInitialCheckersState,
  getTimerTargetPlayerId: getCheckersTimerTargetPlayerId,
  chooseBotMove: chooseCheckersBotTurn,
  evaluateDrawOfferForBot: evaluateCheckersDrawOffer,
  validateMove: validateMoveWithSchema,
  applyMove(state, playerId, move) {
    const validMove = CheckersMoveSchema.parse(move);
    return applyCheckersMove(state, playerId, validMove);
  },
  applyTimeoutOrSkip: applyCheckersTimeoutOrSkip,
  handlePlayerRemoved: handleCheckersPlayerRemoved,
  getView: getCheckersView,
  getResult(state) {
    return state.result;
  },
};

export * from './types';
export * from './board';
export * from './moves';
export * from './turn';
export * from './bot';
