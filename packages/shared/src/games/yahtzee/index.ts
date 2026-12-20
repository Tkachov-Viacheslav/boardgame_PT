import type { GamePlugin, GameResult } from '../../types';
import {
  applyYahtzeeTimeoutOrSkip,
  chooseYahtzeeBotTurn,
  evaluateYahtzeeDrawOffer,
  pickBestYahtzeeCategory,
} from './bot';
import {
  applyYahtzeeMove,
  buildFinishedYahtzeeResult,
  createInitialYahtzeeState,
  getYahtzeeTimerTargetPlayerId,
  handleYahtzeePlayerRemoved,
  shouldPreserveYahtzeeTimer,
  validateYahtzeeMove,
} from './rules';
import {
  YAHTZEE_META,
  YahtzeeConfigSchema,
  YahtzeeMoveSchema,
  type YahtzeeConfig,
  type YahtzeeMove,
  type YahtzeeState,
  type YahtzeeView,
} from './types';
import { getYahtzeeView } from './view';

export function getYahtzeeResult(state: YahtzeeState): GameResult | null {
  return state.result ? { ...state.result } : null;
}

export const yahtzeePlugin: GamePlugin<
  YahtzeeConfig,
  YahtzeeState,
  YahtzeeMove,
  YahtzeeView
> = {
  meta: YAHTZEE_META,
  configSchema: YahtzeeConfigSchema,
  moveSchema: YahtzeeMoveSchema,
  supportsBots: true,
  createInitialState: createInitialYahtzeeState,
  shouldPreserveTimer: shouldPreserveYahtzeeTimer,
  getTimerTargetPlayerId: getYahtzeeTimerTargetPlayerId,
  chooseBotMove: chooseYahtzeeBotTurn,
  evaluateDrawOfferForBot: evaluateYahtzeeDrawOffer,
  validateMove: validateYahtzeeMove,
  applyMove: applyYahtzeeMove,
  applyTimeoutOrSkip: applyYahtzeeTimeoutOrSkip,
  handlePlayerRemoved: handleYahtzeePlayerRemoved,
  getView: getYahtzeeView,
  getResult: getYahtzeeResult,
};

export * from './types';
export * from './scoring';
export {
  applyYahtzeeMove,
  applyYahtzeeTimeoutOrSkip,
  buildFinishedYahtzeeResult,
  chooseYahtzeeBotTurn,
  createInitialYahtzeeState,
  evaluateYahtzeeDrawOffer,
  getYahtzeeTimerTargetPlayerId,
  getYahtzeeView,
  handleYahtzeePlayerRemoved,
  pickBestYahtzeeCategory,
  shouldPreserveYahtzeeTimer,
  validateYahtzeeMove,
};
