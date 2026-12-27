export type RulesVisualId =
  | 'durak-hierarchy'
  | 'battleship-fleet'
  | 'chess-owl-pieces'
  | 'uno-specials'
  | 'roulette-payouts';

export interface RuleStep {
  leadUk: string;
  textUk: string;
}

export interface GameModeRule {
  id?: string;
  titleUk: string;
  descriptionUk: string;
  badgeUk?: string;
  dicePreview?: readonly number[];
}

export interface GameRuleVariant {
  id: string;
  labelUk: string;
  badgeUk?: string;
  goalUk: string;
  basicsUk: readonly RuleStep[];
  combinationsUk?: readonly GameModeRule[];
  modesUk: readonly GameModeRule[];
  tipUk?: string;
  visualId?: RulesVisualId;
}

export interface GameRulesEntry {
  categoryUk: string;
  durationUk: string;
  goalUk: string;
  basicsUk: readonly RuleStep[];
  combinationsUk?: readonly GameModeRule[];
  modesUk: readonly GameModeRule[];
  tipUk?: string;
  visualId?: RulesVisualId;
  variants?: readonly GameRuleVariant[];
}
