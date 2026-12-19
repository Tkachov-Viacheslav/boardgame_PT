import type { GameMeta, GamePlugin, PlayerInfo } from '../../types';
import {
  applyMathBlitzTimeoutOrSkip,
  chooseMathBlitzBotTurn,
  getMathBlitzBotActionablePlayerIds,
  getMathBlitzTimerTargetPlayerId,
} from './bot';
import {
  applyMathBlitzMove,
  createInitialMathBlitzState,
  getMathBlitzTimerDurationMs,
  handleMathBlitzPlayerRemoved,
  shouldPreserveMathBlitzTimer,
  validateMathBlitzMove,
} from './rules';
import {
  MathBlitzConfigSchema,
  MathBlitzMoveSchema,
  type MathBlitzConfig,
  type MathBlitzMove,
  type MathBlitzState,
  type MathBlitzView,
} from './types';
import { getMathBlitzView } from './view';

export const MATHBLITZ_META: GameMeta = {
  id: 'mathblitz',
  titleUk: 'Рахівниця',
  descriptionUk:
    'Арифметичні дуелі та спринт на швидкість: розв’язуйте приклади першим або наберіть найбільше очок за час',
  minPlayers: 1,
  maxPlayers: 8,
};

export const mathBlitzPlugin: GamePlugin<
  MathBlitzConfig,
  MathBlitzState,
  MathBlitzMove,
  MathBlitzView
> = {
  meta: MATHBLITZ_META,
  configSchema: MathBlitzConfigSchema,
  moveSchema: MathBlitzMoveSchema,
  supportsBots: true,
  createInitialState(players: PlayerInfo[], config: MathBlitzConfig, rng) {
    return createInitialMathBlitzState(players, config, rng);
  },
  getTimerDurationMs: getMathBlitzTimerDurationMs,
  shouldPreserveTimer: shouldPreserveMathBlitzTimer,
  getTimerTargetPlayerId: getMathBlitzTimerTargetPlayerId,
  getBotActionablePlayerIds: getMathBlitzBotActionablePlayerIds,
  getBotActionKey(state, botId) {
    const p = state.players[botId];
    return `${state.config.mode}:${state.currentRoundIndex}:${p?.problemIndex ?? -1}:${p?.lockedUntilMs ?? 0}`;
  },
  chooseBotMove: chooseMathBlitzBotTurn,
  validateMove: validateMathBlitzMove,
  applyMove: applyMathBlitzMove,
  applyTimeoutOrSkip: applyMathBlitzTimeoutOrSkip,
  handlePlayerRemoved: handleMathBlitzPlayerRemoved,
  getView: getMathBlitzView,
  getResult(state) {
    return state.result;
  },
};

export * from './types';
export * from './topics';
export * from './generator';
export * from './rules';
export * from './bot';
export * from './view';
