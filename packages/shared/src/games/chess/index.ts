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
import { isKingInCheck } from './attacks';
import {
  buildPlayerSummary,
  cloneBoard,
  createInitialBoard,
  createInitialCastlingRights,
} from './board';
import {
  applyChessTimeoutOrSkip,
  chooseChessBotTurn,
  evaluateChessDrawOffer,
} from './bot';
import { getLegalMovesForState, toLegalMoveViews } from './moves';
import { applyChessMove, buildPositionKey, validateChessMove } from './rules';
import {
  ChessConfigSchema,
  ChessMoveSchema,
  type ChessColor,
  type ChessConfig,
  type ChessMove,
  type ChessState,
  type ChessView,
} from './types';

export const CHESS_META: GameMeta = {
  id: 'chess',
  titleUk: 'Шахи',
  descriptionUk: 'Класичні шахи 8×8 та Совині шахи 16×16 з унікальними фігурами',
  minPlayers: 2,
  maxPlayers: 2,
};

export function createInitialChessState(
  players: PlayerInfo[],
  config: Partial<ChessConfig> = {},
  _rng?: RngFn,
): ChessState {
  if (players.length !== 2) {
    throw new Error('Для гри в шахи потрібні рівно 2 гравці');
  }
  const variant = config.variant === 'owl' ? 'owl' : 'classic';
  const [whitePlayer, blackPlayer] = players as [PlayerInfo, PlayerInfo];
  const board = createInitialBoard(variant);
  const castlingRights = createInitialCastlingRights(variant);
  const initialKey = buildPositionKey(board, 'white', castlingRights, null, variant);

  return {
    variant,
    board,
    players: {
      white: { ...whitePlayer, color: 'white' },
      black: { ...blackPlayer, color: 'black' },
    },
    turnColor: 'white',
    castlingRights,
    enPassantTarget: null,
    halfMoveClock: 0,
    moveCount: 0,
    capturedByWhite: [],
    capturedByBlack: [],
    positionCounts: { [initialKey]: 1 },
    lastMove: null,
    result: null,
  };
}

export function getChessTimerTargetPlayerId(state: ChessState): string | null {
  if (state.result !== null) {
    return null;
  }
  return state.players[state.turnColor].id;
}

export function handleChessPlayerRemoved(
  state: ChessState,
  playerId: string,
): PlayerRemovedOutcome<ChessState> {
  if (state.result !== null) {
    return { nextState: state };
  }
  const isWhite = state.players.white.id === playerId;
  const isBlack = state.players.black.id === playerId;
  if (!isWhite && !isBlack) {
    return { nextState: state };
  }

  const opponent = isWhite ? state.players.black : state.players.white;
  const reasonUk = 'Технічна перемога: суперник залишив партію';
  const result: GameResult = {
    status: 'win',
    winnerId: opponent.id,
    loserId: playerId,
    reasonUk,
  };

  return {
    nextState: {
      ...state,
      result,
    },
    noticeUk: reasonUk,
  };
}

export function getChessView(
  state: ChessState,
  viewerId: string,
  role: ParticipantRole,
): ChessView {
  const variant = state.variant ?? 'classic';
  const activePlayerId = getChessTimerTargetPlayerId(state);
  const canAct = role === 'player' && activePlayerId !== null && viewerId === activePlayerId;
  const legalMoves = canAct ? toLegalMoveViews(getLegalMovesForState(state)) : [];

  let inCheckColor: ChessColor | null = null;
  if (isKingInCheck(state.board, 'white', variant)) {
    inCheckColor = 'white';
  } else if (isKingInCheck(state.board, 'black', variant)) {
    inCheckColor = 'black';
  }

  return {
    variant,
    board: cloneBoard(state.board),
    players: {
      white: buildPlayerSummary(state.players.white, state.capturedByWhite, state.board),
      black: buildPlayerSummary(state.players.black, state.capturedByBlack, state.board),
    },
    turnColor: state.turnColor,
    activePlayerId,
    inCheckColor,
    lastMove: state.lastMove
      ? {
          ...state.lastMove,
          from: { ...state.lastMove.from },
          to: { ...state.lastMove.to },
          ...(state.lastMove.capturedPos ? { capturedPos: { ...state.lastMove.capturedPos } } : {}),
        }
      : null,
    legalMoves,
    moveCount: state.moveCount,
    result: state.result ? { ...state.result } : null,
  };
}

function validateMoveWithSchema(
  state: ChessState,
  playerId: string,
  move: ChessMove,
): MoveValidation {
  const parsed = ChessMoveSchema.safeParse(move);
  if (!parsed.success) {
    const reasonUk = parsed.error.issues[0]?.message ?? 'Некоректний формат ходу';
    return { valid: false, reasonUk };
  }
  return validateChessMove(state, playerId, parsed.data);
}

export const chessPlugin: GamePlugin<ChessConfig, ChessState, ChessMove, ChessView> = {
  meta: CHESS_META,
  configSchema: ChessConfigSchema,
  moveSchema: ChessMoveSchema,
  supportsBots: true,
  createInitialState: createInitialChessState,
  getTimerTargetPlayerId: getChessTimerTargetPlayerId,
  chooseBotMove: chooseChessBotTurn,
  evaluateDrawOfferForBot: evaluateChessDrawOffer,
  validateMove: validateMoveWithSchema,
  applyMove(state, playerId, move) {
    const validMove = ChessMoveSchema.parse(move);
    return applyChessMove(state, playerId, validMove);
  },
  applyTimeoutOrSkip: applyChessTimeoutOrSkip,
  handlePlayerRemoved: handleChessPlayerRemoved,
  getView: getChessView,
  getResult(state) {
    return state.result;
  },
};

export * from './types';
export * from './board';
export * from './attacks';
export * from './moves';
export * from './rules';
export * from './bot';
