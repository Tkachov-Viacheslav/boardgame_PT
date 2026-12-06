import { z } from 'zod';
import type { GameResult } from '../../types';

export const DOMINO_MIN_PLAYERS = 2;
export const DOMINO_MAX_PLAYERS = 4;
export const DOMINO_MAX_PIP = 6;
export const DOMINO_HAND_SIZE = 7;

export const DOMINO_SIDES = ['left', 'right'] as const;
export type DominoSide = (typeof DOMINO_SIDES)[number];

export type DominoConfig = Record<string, never>;

export const DominoConfigSchema = z
  .object({}, { invalid_type_error: 'Некоректні налаштування гри Доміно' })
  .passthrough()
  .optional()
  .transform((): DominoConfig => ({}));

export const DominoMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('play'),
    tileId: z
      .string({
        required_error: 'Вкажіть кістяшку для ходу',
        invalid_type_error: 'Ідентифікатор кістяшки має бути рядком',
      })
      .min(1, 'Вкажіть кістяшку для ходу'),
    side: z.enum(DOMINO_SIDES, {
      errorMap: () => ({ message: 'Сторона викладання має бути left або right' }),
    }),
  }),
  z.object({
    type: z.literal('draw'),
  }),
  z.object({
    type: z.literal('pass'),
  }),
]);

export type DominoMove = z.infer<typeof DominoMoveSchema>;

export interface DominoTile {
  readonly id: string;
  readonly a: number;
  readonly b: number;
}

export interface DominoPlacedTile {
  readonly id: string;
  readonly left: number;
  readonly right: number;
  readonly isDouble: boolean;
}

export interface DominoPlayerState {
  readonly id: string;
  readonly nickname: string;
  readonly avatarSeed: string;
  readonly seatIndex: number;
  readonly hand: readonly DominoTile[];
  readonly isRemoved: boolean;
}

export interface DominoState {
  readonly players: readonly DominoPlayerState[];
  readonly boneyard: readonly DominoTile[];
  readonly chain: readonly DominoPlacedTile[];
  readonly leftEnd: number | null;
  readonly rightEnd: number | null;
  readonly activePlayerId: string;
  readonly consecutivePasses: number;
  readonly lastActionUk: string | null;
  readonly result: GameResult | null;
  readonly rngSeed: number;
}

export interface DominoPlayableMove {
  readonly tileId: string;
  readonly sides: readonly DominoSide[];
}

export interface DominoLegalActions {
  readonly playableMoves: readonly DominoPlayableMove[];
  readonly canDraw: boolean;
  readonly canPass: boolean;
}

export interface DominoPlayerView {
  readonly id: string;
  readonly nickname: string;
  readonly avatarSeed: string;
  readonly seatIndex: number;
  readonly tileCount: number;
  readonly isActiveTurn: boolean;
  readonly isRemoved: boolean;
  readonly finalPipSum: number | null;
}

export interface DominoView {
  readonly myHand: readonly DominoTile[];
  readonly players: readonly DominoPlayerView[];
  readonly chain: readonly DominoPlacedTile[];
  readonly leftEnd: number | null;
  readonly rightEnd: number | null;
  readonly boneyardCount: number;
  readonly activePlayerId: string;
  readonly lastActionUk: string | null;
  readonly legalActions: DominoLegalActions;
  readonly result: GameResult | null;
}
