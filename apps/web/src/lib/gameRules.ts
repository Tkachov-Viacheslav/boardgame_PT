import type { GameId } from '@boardgame/shared';
import { BOARD_GAME_RULES } from './game-rules/boardGames';
import { CARD_AND_PARTY_GAME_RULES } from './game-rules/cardAndPartyGames';
import { DICE_AND_ARCADE_GAME_RULES } from './game-rules/diceAndArcadeGames';
import type { GameRulesEntry } from './game-rules/types';

export type {
  GameModeRule,
  GameRulesEntry,
  GameRuleVariant,
  RuleStep,
  RulesVisualId,
} from './game-rules/types';

export const GAME_RULES: Record<GameId, GameRulesEntry> = {
  ...BOARD_GAME_RULES,
  ...CARD_AND_PARTY_GAME_RULES,
  ...DICE_AND_ARCADE_GAME_RULES,
};
