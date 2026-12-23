import { z } from 'zod';
import type { GameMeta, GameResult, PlayerInfo } from '../../types';

export const YAHTZEE_VARIANTS = ['classic', 'ordered'] as const;
export type YahtzeeVariant = (typeof YAHTZEE_VARIANTS)[number];
export const DICE_GAME_MODES = ['yahtzee', 'kreg'] as const;
export type DiceGameMode = (typeof DICE_GAME_MODES)[number];

export const YAHTZEE_UPPER_CATEGORIES = [
  'ones',
  'twos',
  'threes',
  'fours',
  'fives',
  'sixes',
] as const;
export type YahtzeeUpperCategory = (typeof YAHTZEE_UPPER_CATEGORIES)[number];

export const YAHTZEE_LOWER_CATEGORIES = [
  'threeOfAKind',
  'fourOfAKind',
  'fullHouse',
  'smallStraight',
  'largeStraight',
  'yahtzee',
  'chance',
] as const;
export type YahtzeeLowerCategory = (typeof YAHTZEE_LOWER_CATEGORIES)[number];

export const YAHTZEE_CATEGORIES = [
  ...YAHTZEE_UPPER_CATEGORIES,
  ...YAHTZEE_LOWER_CATEGORIES,
] as const;
export type YahtzeeCategory = (typeof YAHTZEE_CATEGORIES)[number];

export const YAHTZEE_DICE_COUNT = 5;
export const YAHTZEE_MAX_ROLLS = 3;
export const YAHTZEE_TOTAL_ROUNDS = YAHTZEE_CATEGORIES.length;
export const YAHTZEE_UPPER_BONUS_THRESHOLD = 63;
export const YAHTZEE_UPPER_BONUS_SCORE = 35;
export const YAHTZEE_FULL_HOUSE_SCORE = 25;
export const YAHTZEE_SMALL_STRAIGHT_SCORE = 30;
export const YAHTZEE_LARGE_STRAIGHT_SCORE = 40;
export const YAHTZEE_FIVE_OF_A_KIND_SCORE = 50;
export const YAHTZEE_EXTRA_BONUS_SCORE = 100;

export const YAHTZEE_CATEGORY_LABELS_UK: Readonly<Record<YahtzeeCategory, string>> = {
  ones: 'Одиниці',
  twos: 'Двійки',
  threes: 'Трійки',
  fours: 'Четвірки',
  fives: 'П’ятірки',
  sixes: 'Шістки',
  threeOfAKind: 'Сет (3 однакові)',
  fourOfAKind: 'Каре (4 однакові)',
  fullHouse: 'Фул-хаус',
  smallStraight: 'Малий стріт',
  largeStraight: 'Великий стріт',
  yahtzee: 'Яцзи (5 однакових)',
  chance: 'Шанс',
};

export const YAHTZEE_CATEGORY_HINTS_UK: Readonly<Record<YahtzeeCategory, string>> = {
  ones: 'Сума одиниць',
  twos: 'Сума двійок',
  threes: 'Сума трійок',
  fours: 'Сума четвірок',
  fives: 'Сума п’ятірок',
  sixes: 'Сума шісток',
  threeOfAKind: '3 однакові → сума всіх',
  fourOfAKind: '4 однакові → сума всіх',
  fullHouse: '3 + 2 однакові → 25',
  smallStraight: '4 поспіль → 30',
  largeStraight: '5 поспіль → 40',
  yahtzee: '5 однакових → 50',
  chance: 'Будь-які → сума всіх',
};

export interface YahtzeeConfig {
  readonly variant: YahtzeeVariant;
  readonly yahtzeeBonus: boolean;
}

export type YahtzeeModeConfig = YahtzeeConfig & { readonly gameMode: 'yahtzee' };

export interface KregConfig {
  readonly gameMode: 'kreg';
  readonly rounds: number;
}

export type DiceGameConfig = YahtzeeModeConfig | KregConfig;

export const YahtzeeConfigSchema = z
  .object(
    {
      gameMode: z.enum(DICE_GAME_MODES).optional(),
      variant: z.enum(YAHTZEE_VARIANTS).optional(),
      yahtzeeBonus: z.boolean().optional(),
      rounds: z.number().int().min(2).max(50).optional(),
    },
    { invalid_type_error: 'Некоректні налаштування гри «Гральні кістки»' },
  )
  .passthrough()
  .optional()
  .transform(
    (val): DiceGameConfig => val?.gameMode === 'kreg'
      ? { gameMode: 'kreg', rounds: val?.rounds ?? 5 }
      : {
          gameMode: 'yahtzee',
          variant: val?.variant ?? 'classic',
          yahtzeeBonus: val?.yahtzeeBonus ?? true,
        },
  );

const HeldTupleSchema = z
  .tuple([z.boolean(), z.boolean(), z.boolean(), z.boolean(), z.boolean()])
  .readonly();

export const YahtzeeMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('roll'),
    held: HeldTupleSchema.optional(),
  }),
  z.object({
    type: z.literal('toggleHold'),
    index: z.number().int().min(0).max(4),
  }),
  z.object({
    type: z.literal('setHeld'),
    held: HeldTupleSchema,
  }),
  z.object({
    type: z.literal('score'),
    category: z.enum(YAHTZEE_CATEGORIES),
  }),
]);

export type YahtzeeMove = z.infer<typeof YahtzeeMoveSchema>;

export type YahtzeeDiceTuple = readonly [number, number, number, number, number];
export type YahtzeeHeldTuple = readonly [boolean, boolean, boolean, boolean, boolean];
export type YahtzeeScoreSheet = Readonly<Record<YahtzeeCategory, number | null>>;

export interface YahtzeePlayerState extends PlayerInfo {
  readonly scores: YahtzeeScoreSheet;
  readonly yahtzeeBonusCount: number;
  readonly upperSubtotal: number;
  readonly upperBonus: number;
  readonly lowerSubtotal: number;
  readonly yahtzeeBonusPoints: number;
  readonly totalScore: number;
  readonly filledCount: number;
  readonly isRemoved: boolean;
}

export interface YahtzeeLastScoredAction {
  readonly playerId: string;
  readonly nickname: string;
  readonly category: YahtzeeCategory;
  readonly points: number;
  readonly bonusAwarded: boolean;
}

export interface YahtzeeState {
  readonly config: YahtzeeModeConfig;
  readonly players: readonly YahtzeePlayerState[];
  readonly activePlayerId: string | null;
  readonly round: number;
  readonly turnNumber: number;
  readonly rollsUsed: number;
  readonly rollSeq: number;
  readonly rolledMask: YahtzeeHeldTuple;
  readonly dice: YahtzeeDiceTuple;
  readonly held: YahtzeeHeldTuple;
  readonly lastActionUk: string | null;
  readonly lastScored: YahtzeeLastScoredAction | null;
  readonly rngSeed: number;
  readonly result: GameResult | null;
}

export type KregDiceTuple = readonly [number, number, number];
export type KregHeldTuple = readonly [boolean, boolean, boolean];
export type KregCombination = 'kreg' | 'thirteen' | 'straight' | 'threeOfAKind' | 'pair' | 'none';

export interface KregPlayerState extends PlayerInfo {
  readonly roundScores: readonly number[];
  readonly totalScore: number;
  readonly isRemoved: boolean;
}

export interface KregLastScored {
  readonly playerId: string;
  readonly nickname: string;
  readonly combination: KregCombination;
  readonly points: number;
}

export interface KregState {
  readonly config: KregConfig;
  readonly players: readonly KregPlayerState[];
  readonly activePlayerId: string | null;
  readonly round: number;
  readonly turnNumber: number;
  readonly rollsUsed: number;
  readonly rollSeq: number;
  readonly rolledMask: KregHeldTuple;
  readonly dice: KregDiceTuple;
  readonly held: KregHeldTuple;
  readonly rngSeed: number;
  readonly lastActionUk: string | null;
  readonly lastScored: KregLastScored | null;
  readonly result: GameResult | null;
}

export interface KregView extends KregState {
  readonly totalRounds: number;
  readonly rollsLeft: number;
  readonly canRoll: boolean;
  readonly canToggleHold: boolean;
  readonly canScore: boolean;
  readonly currentCombination: KregCombination | null;
  readonly currentPoints: number;
}

export type KregMove =
  | { readonly type: 'kregRoll'; readonly held?: KregHeldTuple }
  | { readonly type: 'kregSetHeld'; readonly held: KregHeldTuple }
  | { readonly type: 'kregScore' };

const KregHeldTupleSchema = z.tuple([z.boolean(), z.boolean(), z.boolean()]);
export const KregMoveSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('kregRoll'), held: KregHeldTupleSchema.optional() }),
  z.object({ type: z.literal('kregSetHeld'), held: KregHeldTupleSchema }),
  z.object({ type: z.literal('kregScore') }),
]);
export const DiceGameMoveSchema = z.union([YahtzeeMoveSchema, KregMoveSchema]);
export type DiceGameMove = YahtzeeMove | KregMove;

export type DiceGameState = YahtzeeState | KregState;
export type DiceGameView = YahtzeeView | KregView;

export interface YahtzeeView {
  readonly config: YahtzeeModeConfig;
  readonly players: readonly YahtzeePlayerState[];
  readonly activePlayerId: string | null;
  readonly round: number;
  readonly totalRounds: number;
  readonly turnNumber: number;
  readonly rollsUsed: number;
  readonly rollsLeft: number;
  readonly rollSeq: number;
  readonly rolledMask: YahtzeeHeldTuple;
  readonly dice: YahtzeeDiceTuple;
  readonly held: YahtzeeHeldTuple;
  readonly canRoll: boolean;
  readonly canToggleHold: boolean;
  readonly canScore: boolean;
  readonly availableCategories: readonly YahtzeeCategory[];
  readonly potentialScores: Readonly<Partial<Record<YahtzeeCategory, number>>>;
  readonly potentialYahtzeeBonus: boolean;
  readonly comboBadgeUk: string | null;
  readonly lastActionUk: string | null;
  readonly lastScored: YahtzeeLastScoredAction | null;
  readonly result: GameResult | null;
}

export const YAHTZEE_META: GameMeta = {
  id: 'yahtzee',
  titleUk: 'Гральні кістки',
  descriptionUk:
    'Яцзи та Креґ для 1–6 гравців: кидайте кубики, фіксуйте потрібні та змагайтеся за очки',
  minPlayers: 1,
  maxPlayers: 6,
};
