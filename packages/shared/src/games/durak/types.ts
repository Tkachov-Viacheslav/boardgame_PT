import { z } from 'zod';
import type { GameMeta, GameResult } from '../../types';

export const DURAK_SUITS = ['hearts', 'diamonds', 'clubs', 'spades'] as const;
export type DurakSuit = (typeof DURAK_SUITS)[number];

export const DURAK_DECK_SIZES = [36, 52] as const;
export type DurakDeckSize = (typeof DURAK_DECK_SIZES)[number];

export const DURAK_36_RANKS = [6, 7, 8, 9, 10, 11, 12, 13, 14] as const;
export const DURAK_52_RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] as const;
export const DURAK_RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] as const;
export type DurakRank = (typeof DURAK_RANKS)[number];

export const DURAK_PHASES = [
  'attacking',
  'defending',
  'throwing',
  'taking',
  'finished',
] as const;
export type DurakPhase = (typeof DURAK_PHASES)[number];

export const DURAK_META: GameMeta = {
  id: 'durak',
  titleUk: 'Дурень',
  descriptionUk: 'Підкидний або перевідний дурень (36/52 карти, джокери, 2 на 2, сусіди) для 2–6 гравців',
  minPlayers: 2,
  maxPlayers: 6,
};

export interface DurakCard {
  id: string;
  suit: DurakSuit;
  rank: DurakRank;
  isJoker?: boolean;
}

export interface DurakTablePair {
  attack: DurakCard;
  defense: DurakCard | null;
}

export type DurakBoutOutcome = 'bito' | 'take';

export interface DurakLastBout {
  id: number;
  outcome: DurakBoutOutcome;
  pairs: DurakTablePair[];
  defenderId: string;
  defenderNickname: string;
}

export interface DurakPlayerState {
  id: string;
  nickname: string;
  avatarSeed: string;
  seatIndex: number;
  teamIndex: 0 | 1 | null;
  hand: DurakCard[];
  isOut: boolean;
  outOrder: number | null;
  isRemoved: boolean;
}

export interface DurakConfig {
  transferable: boolean;
  deckSize: DurakDeckSize;
  teamMode: boolean;
  neighborsOnly: boolean;
  jokers: boolean;
}

const DurakDeckSizeSchema = z.union([z.literal(36), z.literal(52)], {
  errorMap: () => ({ message: 'Розмір колоди має бути 36 або 52 карти' }),
});

export const DurakConfigSchema: z.ZodType<DurakConfig, z.ZodTypeDef, unknown> = z
  .object(
    {
      transferable: z
        .boolean({ invalid_type_error: 'Параметр перевідного дурня має бути булевим' })
        .optional(),
      deckSize: DurakDeckSizeSchema.optional(),
      teamMode: z
        .boolean({ invalid_type_error: 'Параметр командного режиму має бути булевим' })
        .optional(),
      neighborsOnly: z
        .boolean({ invalid_type_error: 'Параметр «тільки сусіди» має бути булевим' })
        .optional(),
      jokers: z
        .boolean({ invalid_type_error: 'Параметр джокерів має бути булевим' })
        .optional(),
    },
    { invalid_type_error: 'Некоректні налаштування гри' },
  )
  .passthrough()
  .optional()
  .transform((val): DurakConfig => {
    const deckSize = val?.deckSize ?? 36;
    return {
      transferable: val?.transferable ?? false,
      deckSize,
      teamMode: val?.teamMode ?? false,
      neighborsOnly: val?.neighborsOnly ?? false,
      jokers: deckSize === 52 && Boolean(val?.jokers),
    };
  });

export type DurakMove =
  | { type: 'attack'; cardId: string }
  | { type: 'defend'; cardId: string; pairIndex?: number }
  | { type: 'transfer'; cardId: string }
  | { type: 'take' }
  | { type: 'pass' };

const CardIdFieldSchema = z
  .string({
    required_error: 'Не вказано карту',
    invalid_type_error: 'Ідентифікатор карти має бути рядком',
  })
  .trim()
  .min(1, 'Не вказано карту');

export const DurakMoveSchema: z.ZodType<DurakMove, z.ZodTypeDef, unknown> = z.discriminatedUnion(
  'type',
  [
    z.object({
      type: z.literal('attack'),
      cardId: CardIdFieldSchema,
    }),
    z.object({
      type: z.literal('defend'),
      cardId: CardIdFieldSchema,
      pairIndex: z
        .number({ invalid_type_error: 'Індекс пари має бути числом' })
        .int('Індекс пари має бути цілим числом')
        .min(0, 'Індекс пари не може бути відʼємним')
        .optional(),
    }),
    z.object({
      type: z.literal('transfer'),
      cardId: CardIdFieldSchema,
    }),
    z.object({
      type: z.literal('take'),
    }),
    z.object({
      type: z.literal('pass'),
    }),
  ],
  { errorMap: () => ({ message: 'Некоректний тип ходу в грі «Дурень»' }) },
);

export interface DurakState {
  transferable: boolean;
  deckSize: DurakDeckSize;
  teamMode: boolean;
  neighborsOnly: boolean;
  jokers: boolean;
  players: DurakPlayerState[];
  deck: DurakCard[];
  discard: DurakCard[];
  trumpSuit: DurakSuit;
  trumpCard: DurakCard;
  tablePairs: DurakTablePair[];
  phase: DurakPhase;
  attackerId: string;
  defenderId: string;
  currentThrowerId: string | null;
  passedPlayerIds: string[];
  hasFirstDiscard: boolean;
  defenderCardsAtBoutStart: number;
  nextOutOrder: number;
  lastBout: DurakLastBout | null;
  result: GameResult | null;
}

export interface DurakPlayerView {
  id: string;
  nickname: string;
  seatIndex: number;
  teamIndex: 0 | 1 | null;
  cardCount: number;
  isAttacker: boolean;
  isDefender: boolean;
  isActiveTurn: boolean;
  isOut: boolean;
  outOrder: number | null;
  isRemoved: boolean;
}

export interface DurakLegalActions {
  playableCardIds: string[];
  defendablePairsByCardId: Record<string, number[]>;
  transferableCardIds: string[];
  canTake: boolean;
  canPass: boolean;
  passLabelUk: 'Бито' | 'Пас' | null;
}

export interface DurakView {
  transferable: boolean;
  deckSize: DurakDeckSize;
  teamMode: boolean;
  neighborsOnly: boolean;
  jokers: boolean;
  myHand: DurakCard[];
  players: DurakPlayerView[];
  deckCount: number;
  discardCount: number;
  trumpSuit: DurakSuit;
  trumpCard: DurakCard | null;
  tablePairs: DurakTablePair[];
  phase: DurakPhase;
  boutLimit: number;
  activePlayerId: string | null;
  attackerId: string;
  defenderId: string;
  legalActions: DurakLegalActions;
  lastBout: DurakLastBout | null;
  result: GameResult | null;
}
