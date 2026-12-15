import { z } from 'zod';
import type { GameResult } from '../../types';

export const MEMORY_BOARD_SIZES = ['4x4', '4x5', '6x6'] as const;
export type MemoryBoardSize = (typeof MEMORY_BOARD_SIZES)[number];

export interface MemoryBoardLayout {
  readonly cols: number;
  readonly rows: number;
  readonly cardCount: number;
  readonly totalPairs: number;
}

export const MEMORY_BOARD_LAYOUTS: Record<MemoryBoardSize, MemoryBoardLayout> = {
  '4x4': { cols: 4, rows: 4, cardCount: 16, totalPairs: 8 },
  '4x5': { cols: 5, rows: 4, cardCount: 20, totalPairs: 10 },
  '6x6': { cols: 6, rows: 6, cardCount: 36, totalPairs: 18 },
};

export const MEMORY_CARD_COUNT = 16;
export const MEMORY_TOTAL_PAIRS = 8;
export const MEMORY_MAX_CARD_COUNT = 36;
export const MEMORY_MAX_COMBO_POINTS = 3;

export const MEMORY_OWL_NAMES_UK = [
  'Сова-чарівник',
  'Сова з кавою',
  'Сова-кухар',
  'Сова-детектив',
  'Сова-геймер',
  'Сова-космонавт',
  'Сова-король',
  'Зимова сова',
  'Сова-пірат',
  'Сова-художник',
  'Сова-музикант',
  'Сова-ніндзя',
  'Сова-науковець',
  'Сова-садівник',
  'Сова-лицар',
  'Сова-серфер',
  'Сова-пожежник',
  'Сова-лікар',
  'Кришталева сова',
  'Лавандова сова',
] as const;

export type MemoryOwlNameUk = (typeof MEMORY_OWL_NAMES_UK)[number];

export interface MemoryConfig {
  readonly boardSize: MemoryBoardSize;
  readonly comboBonus: boolean;
}

export const DEFAULT_MEMORY_CONFIG: MemoryConfig = {
  boardSize: '4x4',
  comboBonus: true,
};

export const MemoryConfigSchema = z
  .object(
    {
      boardSize: z.enum(MEMORY_BOARD_SIZES).optional(),
      comboBonus: z.boolean().optional(),
    },
    { invalid_type_error: 'Некоректні налаштування гри Меморі із совами' },
  )
  .passthrough()
  .optional()
  .transform(
    (raw): MemoryConfig => ({
      boardSize: raw?.boardSize ?? DEFAULT_MEMORY_CONFIG.boardSize,
      comboBonus: raw?.comboBonus ?? DEFAULT_MEMORY_CONFIG.comboBonus,
    }),
  );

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
      .min(0, `Індекс картки має бути від 0 до ${MEMORY_MAX_CARD_COUNT - 1}`)
      .max(MEMORY_MAX_CARD_COUNT - 1, `Індекс картки має бути від 0 до ${MEMORY_MAX_CARD_COUNT - 1}`),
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
  readonly pairsFound: number;
  readonly streak: number;
  readonly bestStreak: number;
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
  readonly pointsEarned: number;
  readonly streak: number;
}

export interface MemoryState {
  readonly config: MemoryConfig;
  readonly totalPairs: number;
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
  readonly pairsFound: number;
  readonly streak: number;
  readonly bestStreak: number;
  readonly isActiveTurn: boolean;
  readonly isRemoved: boolean;
}

export interface MemoryView {
  readonly boardSize: MemoryBoardSize;
  readonly comboBonus: boolean;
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
