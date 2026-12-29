import type { GameMeta, GamePlugin, PlayerInfo } from '../../types';
import {
  applyCodenamesMove,
  applyCodenamesTimeoutOrSkip,
  createInitialCodenamesState,
  getCodenamesTimerTargetPlayerId,
  handleCodenamesPlayerAdded,
  handleCodenamesPlayerRemoved,
  validateCodenamesMove,
} from './rules';
import {
  CodenamesConfigSchema,
  CodenamesMoveSchema,
  type CodenamesConfig,
  type CodenamesMove,
  type CodenamesState,
  type CodenamesView,
} from './types';
import {
  getCodenamesView,
  sanitizeCodenamesConfig,
  updateCodenamesConfigOnMatchEnd,
} from './view';

export const CODENAMES_META: GameMeta = {
  id: 'codenames',
  titleUk: 'Кодові імена',
  descriptionUk:
    'Командна шпигунська гра на асоціації: капітани дають підказки одним словом, а оперативники шукають своїх агентів серед 25 карток',
  minPlayers: 4,
  maxPlayers: 12,
};

export const codenamesPlugin: GamePlugin<
  CodenamesConfig,
  CodenamesState,
  CodenamesMove,
  CodenamesView
> = {
  meta: CODENAMES_META,
  configSchema: CodenamesConfigSchema,
  moveSchema: CodenamesMoveSchema,
  supportsBots: false,
  sanitizeConfigForClient: sanitizeCodenamesConfig,
  onMatchEndedConfig: updateCodenamesConfigOnMatchEnd,
  createInitialState(players: PlayerInfo[], config: CodenamesConfig, rng) {
    return createInitialCodenamesState(players, config, rng);
  },
  validateMove: validateCodenamesMove,
  applyMove: applyCodenamesMove,
  getTimerTargetPlayerId: getCodenamesTimerTargetPlayerId,
  applyTimeoutOrSkip: applyCodenamesTimeoutOrSkip,
  handlePlayerRemoved: handleCodenamesPlayerRemoved,
  handlePlayerAdded: handleCodenamesPlayerAdded,
  getView: getCodenamesView,
  getResult(state) {
    return state.result;
  },
};

export * from './types';
export * from './dictionary';
export * from './clue-validation';
export * from './rules';
export * from './view';
