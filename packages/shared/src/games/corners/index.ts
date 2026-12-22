import type { GameMeta, GamePlugin, PlayerInfo } from '../../types';
import {
  applyCornersTimeoutOrSkip,
  chooseCornersBotTurn,
  evaluateCornersDrawOfferForBot,
  getCornersTimerTargetPlayerId,
} from './bot';
import {
  applyCornersMove,
  createInitialCornersState,
  handleCornersPlayerRemoved,
  validateCornersMove,
} from './rules';
import {
  CornersConfigSchema,
  CornersMoveSchema,
  type CornersConfig,
  type CornersMove,
  type CornersState,
  type CornersView,
} from './types';
import { getCornersView } from './view';

export const CORNERS_META: GameMeta = {
  id: 'corners',
  titleUk: 'Куточки',
  descriptionUk: 'Класична гра 8×8: першим переведіть усі 9 фішок у кут суперника стрибками й кроками',
  minPlayers: 2,
  maxPlayers: 2,
};

export const cornersPlugin: GamePlugin<
  CornersConfig,
  CornersState,
  CornersMove,
  CornersView
> = {
  meta: CORNERS_META,
  configSchema: CornersConfigSchema,
  moveSchema: CornersMoveSchema,
  supportsBots: true,
  createInitialState(players: PlayerInfo[], config: CornersConfig) {
    return createInitialCornersState(players, config);
  },
  getTimerTargetPlayerId: getCornersTimerTargetPlayerId,
  chooseBotMove: chooseCornersBotTurn,
  evaluateDrawOfferForBot: evaluateCornersDrawOfferForBot,
  validateMove: validateCornersMove,
  applyMove: applyCornersMove,
  applyTimeoutOrSkip: applyCornersTimeoutOrSkip,
  handlePlayerRemoved: handleCornersPlayerRemoved,
  getView: getCornersView,
  getResult(state) {
    return state.result;
  },
};

export * from './types';
export * from './rules';
export * from './bot';
export * from './view';
