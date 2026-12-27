import { z } from 'zod';
import type { GameMeta, GameResult } from '../../types';

export const UNO_COLORS = ['red', 'yellow', 'green', 'blue'] as const;
export type UnoColor = (typeof UNO_COLORS)[number];
export type UnoCardColor = UnoColor | 'wild';

export const UNO_NUMBER_VALUES = [
  '0',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
] as const;

export const UNO_ACTION_VALUES = ['skip', 'reverse', 'draw2'] as const;
export const UNO_WILD_VALUES = ['wild', 'wild4'] as const;

export const UNO_VALUES = [
  ...UNO_NUMBER_VALUES,
  ...UNO_ACTION_VALUES,
  ...UNO_WILD_VALUES,
] as const;
export type UnoCardValue = (typeof UNO_VALUES)[number];

export type UnoDirection = 1 | -1;

export const UNO_META: GameMeta = {
  id: 'uno',
  titleUk: 'UNO',
  descriptionUk:
    'Динамічна карткова гра для 2–8 гравців зі зміною напрямку, +2/+4 та вигуком UNO!',
  minPlayers: 2,
  maxPlayers: 8,
};

export interface UnoCard {
  id: string;
  color: UnoCardColor;
  value: UnoCardValue;
}

export interface UnoConfig {
  stacking: boolean;
  sevenZero: boolean;
  drawUntilPlayable: boolean;
  jumpIn: boolean;
}

export const UnoConfigSchema: z.ZodType<UnoConfig> = z
  .object(
    {
      stacking: z
        .boolean({ error: 'Параметр стакінгу має бути булевим' })
        .optional(),
      sevenZero: z
        .boolean({ error: 'Параметр режиму 7–0 має бути булевим' })
        .optional(),
      drawUntilPlayable: z
        .boolean({ error: 'Параметр добору до придатної має бути булевим' })
        .optional(),
      jumpIn: z
        .boolean({ error: 'Параметр Jump-In має бути булевим' })
        .optional(),
    },
    { error: 'Некоректні налаштування гри UNO' },
  )
  .passthrough()
  .optional()
  .transform((val): UnoConfig => ({
    stacking: val?.stacking ?? true,
    sevenZero: val?.sevenZero ?? false,
    drawUntilPlayable: val?.drawUntilPlayable ?? false,
    jumpIn: val?.jumpIn ?? false,
  }));

const UnoColorSchema = z.enum(UNO_COLORS, {
  error: 'Оберіть коректний колір (red, yellow, green або blue)',
});

const NonEmptyIdSchema = z
  .string({
    error: (issue) =>
      issue.input === undefined
        ? 'Ідентифікатор обовʼязковий'
        : 'Ідентифікатор має бути рядком',
  })
  .trim()
  .min(1, 'Ідентифікатор не може бути порожнім');

export type UnoMove =
  | { type: 'play'; cardId: string; chosenColor?: UnoColor; swapTargetId?: string }
  | { type: 'jump_in'; cardId: string; swapTargetId?: string }
  | { type: 'draw' }
  | { type: 'pass' }
  | { type: 'call_uno' }
  | { type: 'catch_uno'; targetPlayerId: string };

export const UnoMoveSchema: z.ZodType<UnoMove> = z.discriminatedUnion(
  'type',
  [
    z.object({
      type: z.literal('play'),
      cardId: NonEmptyIdSchema,
      chosenColor: UnoColorSchema.optional(),
      swapTargetId: NonEmptyIdSchema.optional(),
    }),
    z.object({
      type: z.literal('jump_in'),
      cardId: NonEmptyIdSchema,
      swapTargetId: NonEmptyIdSchema.optional(),
    }),
    z.object({
      type: z.literal('draw'),
    }),
    z.object({
      type: z.literal('pass'),
    }),
    z.object({
      type: z.literal('call_uno'),
    }),
    z.object({
      type: z.literal('catch_uno'),
      targetPlayerId: NonEmptyIdSchema,
    }),
  ],
  { error: 'Некоректний тип ходу в грі UNO' },
);

export interface UnoPlayerState {
  id: string;
  nickname: string;
  avatarSeed: string;
  seatIndex: number;
  hand: UnoCard[];
  calledUno: boolean;
  isRemoved: boolean;
}

export interface UnoState {
  stacking: boolean;
  sevenZero: boolean;
  drawUntilPlayable: boolean;
  jumpIn: boolean;
  players: UnoPlayerState[];
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  activeColor: UnoColor;
  direction: UnoDirection;
  activePlayerId: string;
  pendingDrawCount: number;
  drawnPlayableCardId: string | null;
  lastActionUk: string | null;
  result: GameResult | null;
}

export interface UnoPlayerView {
  id: string;
  nickname: string;
  avatarSeed: string;
  seatIndex: number;
  cardCount: number;
  calledUno: boolean;
  canBeCaught: boolean;
  isActiveTurn: boolean;
  isRemoved: boolean;
}

export interface UnoLegalActions {
  playableCardIds: string[];
  jumpInCardIds: string[];
  canDraw: boolean;
  canPass: boolean;
  canCallUno: boolean;
  catchablePlayerIds: string[];
}

export interface UnoView {
  myHand: UnoCard[];
  players: UnoPlayerView[];
  topCard: UnoCard;
  activeColor: UnoColor;
  direction: UnoDirection;
  drawPileCount: number;
  discardPileCount: number;
  pendingDrawCount: number;
  stacking: boolean;
  sevenZero: boolean;
  drawUntilPlayable: boolean;
  jumpIn: boolean;
  activePlayerId: string;
  drawnPlayableCardId: string | null;
  lastActionUk: string | null;
  legalActions: UnoLegalActions;
  result: GameResult | null;
}
