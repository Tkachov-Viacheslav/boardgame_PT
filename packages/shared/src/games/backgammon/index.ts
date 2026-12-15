import type { GamePlugin, GameResult } from '../../types';
import {
  clonePoints,
  createInitialPoints,
  fromLongStep,
  getHeadPointIndex,
  getOpponentColor,
  isAllInHome,
  nextDiceRoll,
  toLongStep,
} from './board';
import {
  applyBackgammonTimeoutOrSkip,
  chooseBackgammonBotTurn,
  evaluateBackgammonDrawOffer,
} from './bot';
import { applySingleCheckerMove, getLegalBackgammonMoves } from './moves';
import {
  applyBackgammonMove,
  createInitialBackgammonState,
  getBackgammonTimerTargetPlayerId,
  handleBackgammonPlayerRemoved,
  validateBackgammonMove,
} from './rules';
import {
  BACKGAMMON_COLORS,
  BACKGAMMON_META,
  BACKGAMMON_PHASES,
  BACKGAMMON_VARIANTS,
  BackgammonConfigSchema,
  BackgammonMoveSchema,
  CHECKERS_PER_PLAYER,
  POINT_COUNT,
  type BackgammonColor,
  type BackgammonConfig,
  type BackgammonLegalMove,
  type BackgammonMove,
  type BackgammonPhase,
  type BackgammonPlayerState,
  type BackgammonPoint,
  type BackgammonState,
  type BackgammonVariant,
  type BackgammonView,
} from './types';
import { getBackgammonView } from './view';

export function getBackgammonResult(state: BackgammonState): GameResult | null {
  return state.result ? { ...state.result } : null;
}

export const backgammonPlugin: GamePlugin<
  BackgammonConfig,
  BackgammonState,
  BackgammonMove,
  BackgammonView
> = {
  meta: BACKGAMMON_META,
  configSchema: BackgammonConfigSchema,
  moveSchema: BackgammonMoveSchema,
  supportsBots: true,
  createInitialState: createInitialBackgammonState,
  getTimerTargetPlayerId: getBackgammonTimerTargetPlayerId,
  chooseBotMove: chooseBackgammonBotTurn,
  evaluateDrawOfferForBot: evaluateBackgammonDrawOffer,
  validateMove: validateBackgammonMove,
  applyMove: applyBackgammonMove,
  applyTimeoutOrSkip: applyBackgammonTimeoutOrSkip,
  handlePlayerRemoved: handleBackgammonPlayerRemoved,
  getView: getBackgammonView,
  getResult: getBackgammonResult,
};

export {
  BACKGAMMON_COLORS,
  BACKGAMMON_META,
  BACKGAMMON_PHASES,
  BACKGAMMON_VARIANTS,
  BackgammonConfigSchema,
  BackgammonMoveSchema,
  CHECKERS_PER_PLAYER,
  POINT_COUNT,
  applyBackgammonMove,
  applyBackgammonTimeoutOrSkip,
  applySingleCheckerMove,
  clonePoints,
  createInitialBackgammonState,
  createInitialPoints,
  fromLongStep,
  getBackgammonTimerTargetPlayerId,
  getBackgammonView,
  getHeadPointIndex,
  getLegalBackgammonMoves,
  getOpponentColor,
  handleBackgammonPlayerRemoved,
  isAllInHome,
  nextDiceRoll,
  toLongStep,
  validateBackgammonMove,
  type BackgammonColor,
  type BackgammonConfig,
  type BackgammonLegalMove,
  type BackgammonMove,
  type BackgammonPhase,
  type BackgammonPlayerState,
  type BackgammonPoint,
  type BackgammonState,
  type BackgammonVariant,
  type BackgammonView,
};
