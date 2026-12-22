import type { GameMeta, GamePlugin, PlayerInfo } from '../../types';
import { chooseTetrisBotMove, getTetrisBotActionablePlayerIds } from './bot';
import {
  applyTetrisMove,
  applyTetrisTimeoutOrSkip,
  createInitialTetrisState,
  getTetrisTimerDurationMs,
  getTetrisTimerTargetPlayerId,
  handleTetrisPlayerRemoved,
  shouldPreserveTetrisTimer,
  validateTetrisMove,
} from './rules';
import {
  TetrisConfigSchema,
  TetrisMoveSchema,
  type TetrisConfig,
  type TetrisMove,
  type TetrisState,
  type TetrisView,
} from './types';
import { getTetrisView } from './view';

export const TETRIS_META: GameMeta = {
  id: 'tetris',
  titleUk: 'Тетріс',
  descriptionUk:
    'Класичний Тетріс із сучасними механіками: Марафон, Спринт 40 ліній або Ультра 2 хв — соло чи змагання до 6 гравців',
  minPlayers: 1,
  maxPlayers: 6,
};

export const tetrisPlugin: GamePlugin<
  TetrisConfig,
  TetrisState,
  TetrisMove,
  TetrisView
> = {
  meta: TETRIS_META,
  configSchema: TetrisConfigSchema,
  moveSchema: TetrisMoveSchema,
  supportsBots: true,
  createInitialState(players: PlayerInfo[], config: TetrisConfig, rng) {
    return createInitialTetrisState(players, config, rng);
  },
  getTimerDurationMs: getTetrisTimerDurationMs,
  shouldPreserveTimer: shouldPreserveTetrisTimer,
  getTimerTargetPlayerId: getTetrisTimerTargetPlayerId,
  getBotActionablePlayerIds: getTetrisBotActionablePlayerIds,
  getBotActionKey(state, botId) {
    const p = state.players[botId];
    return `${state.config.mode}:${p?.pieceIndex ?? -1}:${p?.eliminated ? 1 : 0}`;
  },
  chooseBotMove: chooseTetrisBotMove,
  validateMove: validateTetrisMove,
  applyMove: applyTetrisMove,
  applyTimeoutOrSkip: applyTetrisTimeoutOrSkip,
  handlePlayerRemoved: handleTetrisPlayerRemoved,
  getView: getTetrisView,
  getResult(state) {
    return state.result;
  },
};

export * from './types';
export * from './pieces';
export * from './rules';
export * from './bot';
export * from './view';
