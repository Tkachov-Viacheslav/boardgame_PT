import type { GameMeta, GamePlugin, PlayerInfo } from '../../types';
import { applyInvestigationTimeoutOrSkip, getInvestigationTimerTargetPlayerId } from './bot';
import {
  applyInvestigationMove,
  createInitialInvestigationState,
  getInvestigationTimerDurationMs,
  handleInvestigationPlayerRemoved,
  shouldPreserveInvestigationTimer,
  validateInvestigationMove,
} from './rules';
import {
  InvestigationConfigSchema,
  InvestigationMoveSchema,
  type InvestigationConfig,
  type InvestigationMove,
  type InvestigationState,
  type InvestigationView,
} from './types';
import { getInvestigationView } from './view';

export const INVESTIGATION_META: GameMeta = {
  id: 'investigation',
  titleUk: 'Кримінальне розслідування',
  descriptionUk:
    'Детективні загадки для компанії: ставте питання ведучому, збирайте «Так» по 0.5 бала та розкрийте справу першим',
  minPlayers: 2,
  maxPlayers: 15,
};

export const investigationPlugin: GamePlugin<
  InvestigationConfig,
  InvestigationState,
  InvestigationMove,
  InvestigationView
> = {
  meta: INVESTIGATION_META,
  configSchema: InvestigationConfigSchema,
  moveSchema: InvestigationMoveSchema,
  sanitizeConfigForClient(config: InvestigationConfig) {
    const customCardsCount = config.customCards?.length ?? 0;
    return {
      targetScore: config.targetScore,
      caseTimerSec: config.caseTimerSec,
      deckMode: customCardsCount > 0 ? config.deckMode : 'default',
      customCardsCount,
    };
  },
  onMatchEndedConfig(config: InvestigationConfig): InvestigationConfig {
    return {
      targetScore: config.targetScore,
      caseTimerSec: config.caseTimerSec,
      deckMode: 'default',
    };
  },
  createInitialState(players: PlayerInfo[], config: InvestigationConfig, rng) {
    return createInitialInvestigationState(players, config, rng);
  },
  getTimerDurationMs: getInvestigationTimerDurationMs,
  shouldPreserveTimer: shouldPreserveInvestigationTimer,
  getTimerTargetPlayerId: getInvestigationTimerTargetPlayerId,
  validateMove: validateInvestigationMove,
  applyMove: applyInvestigationMove,
  applyTimeoutOrSkip: applyInvestigationTimeoutOrSkip,
  handlePlayerRemoved: handleInvestigationPlayerRemoved,
  getView: getInvestigationView,
  getResult(state) {
    return state.result;
  },
};

export * from './types';
export * from './deck';
export * from './rules';
export * from './bot';
export * from './view';
