import { z } from 'zod';
import type { GameResult } from '../../types';

export const MEMORY_CARD_COUNT = 16;
export const MEMORY_TOTAL_PAIRS = 8;

export const MEMORY_OWL_NAMES_UK = [
  'Сова-чарівник',
  'Сова з кавою',
  'Сова-кухар',
  'Сова-детектив',
  'Сова-геймер',
  'Сова-космонавт',
  'Сова-король',
  'Зимова сова',
] as const;

export type MemoryOwlNameUk = (typeof MEMORY_OWL_NAMES_UK)[number];

export type MemoryConfig = Record<string, never>;

export const MemoryConfigSchema = z
  .object({}, { invalid_type_error: 'Некоректні налаштування гри Меморі із совами' })
  .passthrough()
  .optional()
  .transform((): MemoryConfig => ({}));

export const MemoryMoveSchema = z.object(
  {
    type: z.literal('flip', {
      errorMap: () => ({ message: 'Невідомий тип ходу для Меморі із совами' }),
    }),
    index: z
      .number({
        required_error: 'Вкажіть індекс картки',
        invalid_type_error: 'Індекс картки має бути числом',
      })
      .int('Індекс картки має бути цілим числом')
      .min(0, `Індекс картки має бути від 0 до ${MEMORY_CARD_COUNT - 1}`)
      .max(MEMORY_CARD_COUNT - 1, `Індекс картки має бути від 0 до ${MEMORY_CARD_COUNT - 1}`),
  },
  {
    required_error: 'Вкажіть параметри ходу',
    invalid_type_error: 'Хід має бути обʼєктом',
  },
);

export type MemoryMove = z.infer<typeof MemoryMoveSchema>;

export interface MemoryCard {
  readonly index: number;
  readonly owlId: number;
  readonly matchedBy: string | null;
}

export interface MemoryPlayerState {
  readonly id: string;
  readonly nickname: string;
  readonly avatarSeed: string;
  readonly seatIndex: number;
  readonly score: number;
  readonly isRemoved: boolean;
}

export interface MemoryRevealedCard {
  readonly index: number;
  readonly owlId: number;
}

export interface MemoryLastMismatch {
  readonly playerId: string;
  readonly cards: readonly [MemoryRevealedCard, MemoryRevealedCard];
  readonly turnSeq: number;
}

export interface MemoryLastMatch {
  readonly playerId: string;
  readonly owlId: number;
  readonly indices: readonly [number, number];
}

export interface MemoryState {
  readonly cards: readonly MemoryCard[];
  readonly players: readonly MemoryPlayerState[];
  readonly activePlayerId: string | null;
  readonly currentFlips: readonly number[];
  readonly matchedPairs: number;
  readonly turnSeq: number;
  readonly lastMismatch: MemoryLastMismatch | null;
  readonly lastMatch: MemoryLastMatch | null;
  readonly result: GameResult | null;
}

export interface MemoryCardView {
  readonly index: number;
  readonly isRevealed: boolean;
  readonly isMatched: boolean;
  readonly matchedBy: string | null;
  readonly owlId: number | null;
}

export interface MemoryPlayerView {
  readonly id: string;
  readonly nickname: string;
  readonly avatarSeed: string;
  readonly seatIndex: number;
  readonly score: number;
  readonly isActiveTurn: boolean;
  readonly isRemoved: boolean;
}

export interface MemoryView {
  readonly cards: MemoryCardView[];
  readonly players: MemoryPlayerView[];
  readonly activePlayerId: string | null;
  readonly matchedPairs: number;
  readonly totalPairs: number;
  readonly lastMismatch: MemoryLastMismatch | null;
  readonly lastMatch: MemoryLastMatch | null;
  readonly canFlipIndices: number[];
  readonly result: GameResult | null;
}
