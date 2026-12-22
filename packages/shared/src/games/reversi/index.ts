import type { GameMeta, GamePlugin, PlayerInfo } from '../../types';
import {
  applyReversiTimeoutOrSkip,
  chooseReversiBotTurn,
  evaluateReversiDrawOfferForBot,
  getReversiTimerTargetPlayerId,
} from './bot';
import {
  applyReversiMove,
  createInitialReversiState,
  handleReversiPlayerRemoved,
  validateReversiMove,
} from './rules';
import {
  ReversiConfigSchema,
  ReversiMoveSchema,
  type ReversiConfig,
  type ReversiMove,
  type ReversiState,
  type ReversiView,
} from './types';
import { getReversiView } from './view';

export const REVERSI_META: GameMeta = {
  id: 'reversi',
  titleUk: 'Реверсі',
  descriptionUk: 'Класичне Отелло або Антиреверсі на дошці 8×8 із перевертанням фішок суперника',
  minPlayers: 2,
  maxPlayers: 2,
};

export const reversiPlugin: GamePlugin<
  ReversiConfig,
  ReversiState,
  ReversiMove,
  ReversiView
> = {
  meta: REVERSI_META,
  configSchema: ReversiConfigSchema,
  moveSchema: ReversiMoveSchema,
  supportsBots: true,
  createInitialState(players: PlayerInfo[], config: ReversiConfig) {
    return createInitialReversiState(players, config);
  },
  getTimerTargetPlayerId: getReversiTimerTargetPlayerId,
  chooseBotMove: chooseReversiBotTurn,
  evaluateDrawOfferForBot: evaluateReversiDrawOfferForBot,
  validateMove: validateReversiMove,
  applyMove: applyReversiMove,
  applyTimeoutOrSkip: applyReversiTimeoutOrSkip,
  handlePlayerRemoved: handleReversiPlayerRemoved,
  getView: getReversiView,
  getResult(state) {
    return state.result;
  },
};

export * from './types';
export * from './rules';
export * from './bot';
export * from './view';
