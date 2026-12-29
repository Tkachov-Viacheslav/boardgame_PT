import type { GameMeta, GamePlugin, PlayerInfo } from '../../types';
import {
  applyCitiesTimeoutOrSkip,
  chooseCitiesBotMove,
  getCitiesBotActionablePlayerIds,
  getCitiesTimerTargetPlayerId,
} from './bot';
import {
  applyCitiesMove,
  createInitialCitiesState,
  handleCitiesPlayerRemoved,
  validateCitiesMove,
} from './rules';
import {
  CitiesConfigSchema,
  CitiesMoveSchema,
  type CitiesConfig,
  type CitiesMove,
  type CitiesState,
  type CitiesView,
} from './types';
import { getCitiesView } from './view';

export const CITIES_META: GameMeta = {
  id: 'cities',
  titleUk: 'Міста',
  descriptionUk:
    'Словесна географічна дуель: називайте міста на останню літеру попереднього — по всьому світу або тільки в Україні',
  minPlayers: 1,
  maxPlayers: 10,
};

export const citiesPlugin: GamePlugin<
  CitiesConfig,
  CitiesState,
  CitiesMove,
  CitiesView
> = {
  meta: CITIES_META,
  configSchema: CitiesConfigSchema,
  moveSchema: CitiesMoveSchema,
  supportsBots: true,
  createInitialState(players: PlayerInfo[], config: CitiesConfig, rng) {
    return createInitialCitiesState(players, config, rng);
  },
  validateMove: validateCitiesMove,
  applyMove: applyCitiesMove,
  getTimerTargetPlayerId: getCitiesTimerTargetPlayerId,
  applyTimeoutOrSkip: applyCitiesTimeoutOrSkip,
  getBotActionablePlayerIds: getCitiesBotActionablePlayerIds,
  chooseBotMove: chooseCitiesBotMove,
  handlePlayerRemoved: handleCitiesPlayerRemoved,
  getView: getCitiesView,
  getResult(state) {
    return state.result;
  },
};

export * from './types';
export * from './default-cities';
export * from './dictionary';
export * from './rules';
export * from './bot';
export * from './view';
