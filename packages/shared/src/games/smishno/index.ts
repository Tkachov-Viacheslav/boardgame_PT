import type { GameMeta, GamePlugin, PlayerInfo } from '../../types';
import { applySmishnoTimeoutOrSkip, getSmishnoTimerTargetPlayerId } from './bot';
import {
  applySmishnoMove,
  createInitialSmishnoState,
  getSmishnoMinPlayers,
  handleSmishnoPlayerAdded,
  handleSmishnoPlayerRemoved,
  validateSmishnoMove,
} from './rules';
import {
  SmishnoConfigSchema,
  SmishnoMoveSchema,
  type SmishnoConfig,
  type SmishnoMove,
  type SmishnoState,
  type SmishnoView,
} from './types';
import { getSmishnoView } from './view';

export const SMISHNO_META: GameMeta = {
  id: 'smishno',
  titleUk: 'Смішно-грішно',
  descriptionUk: 'Карткова гра для компанії з чорними питаннями, білими відповідями та голосуванням',
  minPlayers: 3,
  maxPlayers: 10,
};

export const smishnoPlugin: GamePlugin<SmishnoConfig, SmishnoState, SmishnoMove, SmishnoView> = {
  meta: SMISHNO_META,
  configSchema: SmishnoConfigSchema,
  moveSchema: SmishnoMoveSchema,
  getMinPlayers: getSmishnoMinPlayers,
  createInitialState(players: PlayerInfo[], config: SmishnoConfig, rng) {
    return createInitialSmishnoState(players, config, rng);
  },
  getTimerTargetPlayerId: getSmishnoTimerTargetPlayerId,
  validateMove: validateSmishnoMove,
  applyMove: applySmishnoMove,
  applyTimeoutOrSkip: applySmishnoTimeoutOrSkip,
  handlePlayerRemoved: handleSmishnoPlayerRemoved,
  handlePlayerAdded: handleSmishnoPlayerAdded,
  getView: getSmishnoView,
  getResult(state) {
    return state.result;
  },
};

export * from './types';
export * from './deck';
export * from './format';
export * from './rules';
export * from './bot';
export * from './view';
