import type { GamePlugin, GameResult } from '../../types';
import type { BotDecisionContext } from '../../bot-types';
import {
  applyKregMove,
  applyKregTimeoutOrSkip,
  chooseKregBotMove,
  createInitialKregState,
  getKregTimerTargetPlayerId,
  getKregView,
  handleKregPlayerRemoved,
  shouldPreserveKregTimer,
  validateKregMove,
} from './kreg';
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
  type DiceGameConfig,
  type DiceGameMove,
  type DiceGameState,
  type DiceGameView,
  type KregMove,
  type KregState,
  DiceGameMoveSchema,
  type YahtzeeConfig,
  type YahtzeeMove,
  type YahtzeeState,
  type YahtzeeView,
} from './types';
import { getYahtzeeView } from './view';

export function getYahtzeeResult(state: DiceGameState): GameResult | null {
  return state.result ? { ...state.result } : null;
}

export const yahtzeePlugin: GamePlugin<DiceGameConfig, DiceGameState, DiceGameMove, DiceGameView> = {
  meta: YAHTZEE_META,
  configSchema: YahtzeeConfigSchema,
  moveSchema: DiceGameMoveSchema,
  supportsBots: true,
  createInitialState(players, config, rng) {
    const parsed = YahtzeeConfigSchema.parse(config);
    return parsed.gameMode === 'kreg'
      ? createInitialKregState(players, parsed, rng)
      : createInitialYahtzeeState(players, parsed, rng);
  },
  shouldPreserveTimer(previous, next) {
    return previous.config.gameMode === 'kreg' && next.config.gameMode === 'kreg'
      ? shouldPreserveKregTimer(previous as KregState, next as KregState)
      : previous.config.gameMode === 'yahtzee' && next.config.gameMode === 'yahtzee'
        ? shouldPreserveYahtzeeTimer(previous as YahtzeeState, next as YahtzeeState)
        : false;
  },
  getTimerTargetPlayerId(state) {
    return state.config.gameMode === 'kreg'
      ? getKregTimerTargetPlayerId(state as KregState)
      : getYahtzeeTimerTargetPlayerId(state as YahtzeeState);
  },
  chooseBotMove(context) {
    if (context.state.config.gameMode === 'kreg') {
      const move = chooseKregBotMove(context.state as KregState, context.botId);
      return move ? { move } : null;
    }
    return chooseYahtzeeBotTurn(context as BotDecisionContext<YahtzeeState>);
  },
  evaluateDrawOfferForBot(state, botId, difficulty) {
    if (state.config.gameMode === 'yahtzee') return evaluateYahtzeeDrawOffer(state as YahtzeeState, botId, difficulty);
    const opponents = state.players.filter((player) => !player.isRemoved && player.id !== botId);
    const bot = state.players.find((player) => player.id === botId && !player.isRemoved);
    return Boolean(bot && opponents.length && bot.totalScore >= Math.max(...opponents.map((p) => p.totalScore)));
  },
  validateMove(state, playerId, move) {
    return state.config.gameMode === 'kreg'
      ? move.type.startsWith('kreg')
        ? validateKregMove(state as KregState, playerId, move as KregMove)
        : { valid: false, reasonUk: 'Некоректний хід для Креґу' }
      : move.type.startsWith('kreg')
        ? { valid: false, reasonUk: 'Некоректний хід для Яцзи' }
        : validateYahtzeeMove(state as YahtzeeState, playerId, move as YahtzeeMove);
  },
  applyMove(state, playerId, move) {
    if (state.config.gameMode === 'kreg') {
      if (!move.type.startsWith('kreg')) throw new Error('Некоректний хід для Креґу');
      return applyKregMove(state as KregState, playerId, move as KregMove);
    }
    if (move.type.startsWith('kreg')) throw new Error('Некоректний хід для Яцзи');
    return applyYahtzeeMove(state as YahtzeeState, playerId, move as YahtzeeMove);
  },
  applyTimeoutOrSkip(state, playerId) {
    return state.config.gameMode === 'kreg'
      ? applyKregTimeoutOrSkip(state as KregState, playerId)
      : applyYahtzeeTimeoutOrSkip(state as YahtzeeState, playerId);
  },
  handlePlayerRemoved(state, playerId) {
    return state.config.gameMode === 'kreg'
      ? handleKregPlayerRemoved(state as KregState, playerId)
      : handleYahtzeePlayerRemoved(state as YahtzeeState, playerId);
  },
  getView(state, viewerId, role) {
    return state.config.gameMode === 'kreg'
      ? getKregView(state as KregState, viewerId, role)
      : getYahtzeeView(state as YahtzeeState, viewerId, role);
  },
  getResult: getYahtzeeResult,
};

export * from './types';
export * from './scoring';
export * from './kreg';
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
