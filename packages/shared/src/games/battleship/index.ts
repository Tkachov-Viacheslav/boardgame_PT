import type {
  GameMeta,
  GamePlugin,
  GameResult,
  MoveValidation,
  PlayerInfo,
  PlayerRemovedOutcome,
  RngFn,
} from '../../types';
import {
  BattleshipConfigSchema,
  BattleshipMoveSchema,
  type BattleshipConfig,
  type BattleshipMove,
  type BattleshipPlayerBoardState,
  type BattleshipState,
  type BattleshipView,
} from './types';
import {
  applyBattleshipMove,
  createEmptyShotsGrid,
  getOpponentId,
  validateBattleshipMove,
} from './rules';
import {
  applyBattleshipTimeoutOrSkip,
  chooseBattleshipBotTurn,
  getBattleshipBotActionablePlayerIds,
} from './bot';
import { getBattleshipView } from './view';

export const BATTLESHIP_META: GameMeta = {
  id: 'battleship',
  titleUk: 'Морський бій',
  descriptionUk: 'Класичний морський бій 10×10 із розстановкою флоту та прихованим полем',
  minPlayers: 2,
  maxPlayers: 2,
};

function createEmptyPlayerBoard(player: PlayerInfo): BattleshipPlayerBoardState {
  return {
    player: { ...player },
    ships: [],
    shots: createEmptyShotsGrid(),
    ready: false,
  };
}

export function createInitialBattleshipState(
  players: PlayerInfo[],
  _config: BattleshipConfig = {},
  rng: RngFn = Math.random,
): BattleshipState {
  if (players.length !== 2) {
    throw new Error('Для гри в Морський бій потрібні рівно 2 гравці');
  }
  const [firstPlayer, secondPlayer] = players;
  const rawSeed = rng();
  const normalized = Number.isFinite(rawSeed) ? Math.abs(rawSeed) : 0.123456;
  const rngSeed = Math.floor(normalized * 0x7fffffff) >>> 0;

  return {
    phase: 'placement',
    playerOrder: [firstPlayer.id, secondPlayer.id],
    boards: {
      [firstPlayer.id]: createEmptyPlayerBoard(firstPlayer),
      [secondPlayer.id]: createEmptyPlayerBoard(secondPlayer),
    },
    activePlayerId: null,
    lastShot: null,
    result: null,
    rngSeed,
  };
}

export function getBattleshipTimerTargetPlayerId(state: BattleshipState): string | null {
  if (state.phase === 'finished' || state.result !== null) {
    return null;
  }
  if (state.phase === 'placement') {
    for (const playerId of state.playerOrder) {
      if (!state.boards[playerId].ready) {
        return playerId;
      }
    }
    return null;
  }
  return state.activePlayerId;
}

export function handleBattleshipPlayerRemoved(
  state: BattleshipState,
  playerId: string,
): PlayerRemovedOutcome<BattleshipState> {
  if (state.phase === 'finished' || state.result !== null) {
    return { nextState: state };
  }
  if (!state.boards[playerId]) {
    return { nextState: state };
  }

  const opponentId = getOpponentId(state, playerId);
  const reasonUk = 'Технічна перемога: суперник залишив бій';
  const result: GameResult = {
    status: 'win',
    winnerId: opponentId,
    loserId: playerId,
    reasonUk,
  };

  return {
    nextState: {
      ...state,
      phase: 'finished',
      activePlayerId: null,
      result,
    },
    noticeUk: reasonUk,
  };
}

function validateMoveWithSchema(
  state: BattleshipState,
  playerId: string,
  move: BattleshipMove,
): MoveValidation {
  const parsed = BattleshipMoveSchema.safeParse(move);
  if (!parsed.success) {
    const reasonUk = parsed.error.issues[0]?.message ?? 'Некоректний формат ходу';
    return { valid: false, reasonUk };
  }
  return validateBattleshipMove(state, playerId, parsed.data);
}

export const battleshipPlugin: GamePlugin<
  BattleshipConfig,
  BattleshipState,
  BattleshipMove,
  BattleshipView
> = {
  meta: BATTLESHIP_META,
  configSchema: BattleshipConfigSchema,
  moveSchema: BattleshipMoveSchema,
  supportsBots: true,
  createInitialState: createInitialBattleshipState,
  getTimerTargetPlayerId: getBattleshipTimerTargetPlayerId,
  getBotActionablePlayerIds: getBattleshipBotActionablePlayerIds,
  getBotActionKey(state, botId) {
    if (state.phase === 'placement') {
      const b = state.boards[botId];
      return `placement:${b?.ships.length ?? 0}:${b?.ready ? 1 : 0}`;
    }
    return `play:${state.activePlayerId ?? ''}:${state.lastShot?.row ?? -1}:${state.lastShot?.col ?? -1}`;
  },
  chooseBotMove: chooseBattleshipBotTurn,
  validateMove: validateMoveWithSchema,
  applyMove(state, playerId, move) {
    const validMove = BattleshipMoveSchema.parse(move);
    return applyBattleshipMove(state, playerId, validMove);
  },
  applyTimeoutOrSkip: applyBattleshipTimeoutOrSkip,
  handlePlayerRemoved: handleBattleshipPlayerRemoved,
  getView: getBattleshipView,
  getResult(state) {
    return state.result;
  },
};

export * from './types';
export * from './fleet';
export * from './rules';
export * from './bot';
export * from './view';
