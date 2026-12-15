import type { GameMeta, GamePlugin, PlayerInfo } from '../../types';
import { applyRouletteTimeoutOrSkip, chooseRouletteBotTurn } from './bot';
import {
  applyRouletteMove,
  createInitialRouletteState,
  handleRoulettePlayerRemoved,
  validateRouletteMove,
} from './rules';
import {
  RouletteConfigSchema,
  RouletteMoveSchema,
  ROULETTE_SPIN_DURATION_MS,
  type RouletteConfig,
  type RouletteMove,
  type RouletteState,
  type RouletteView,
} from './types';
import { getRouletteView } from './view';

export const ROULETTE_META: GameMeta = {
  id: 'roulette',
  titleUk: 'Рулетка',
  descriptionUk: 'Європейська рулетка з віртуальними фішками — без реальних ставок',
  minPlayers: 1,
  maxPlayers: 8,
};

export const roulettePlugin: GamePlugin<RouletteConfig, RouletteState, RouletteMove, RouletteView> = {
  meta: ROULETTE_META,
  configSchema: RouletteConfigSchema,
  moveSchema: RouletteMoveSchema,
  supportsBots: true,
  createInitialState(players: PlayerInfo[], config: RouletteConfig) {
    return createInitialRouletteState(players, config);
  },
  chooseBotMove: chooseRouletteBotTurn,
  getTransitionDelayMs(previousState, nextState) {
    const previousRound = previousState.history[previousState.history.length - 1]?.round ?? 0;
    const nextRound = nextState.history[nextState.history.length - 1]?.round ?? 0;
    return nextRound !== previousRound ? ROULETTE_SPIN_DURATION_MS : 0;
  },
  getTimerTargetPlayerId(state) {
    return state.result ? null : state.activePlayerId;
  },
  validateMove: validateRouletteMove,
  applyMove: applyRouletteMove,
  applyTimeoutOrSkip: applyRouletteTimeoutOrSkip,
  handlePlayerRemoved(state, playerId) {
    const nextState = handleRoulettePlayerRemoved(state, playerId);
    return {
      nextState,
      noticeUk: nextState.result ? 'Партію завершено після виходу гравця' : 'Гравець залишив рулетку',
    };
  },
  getView: getRouletteView,
  getResult(state) {
    return state.result;
  },
};

export * from './types';
export * from './rules';
export * from './bot';
export * from './view';
