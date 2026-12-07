import { z } from 'zod';
import type { GameMeta, GameResult, PlayerInfo } from '../../types';

export const BACKGAMMON_VARIANTS = ['short', 'long'] as const;
export type BackgammonVariant = (typeof BACKGAMMON_VARIANTS)[number];

export const BACKGAMMON_COLORS = ['white', 'black'] as const;
export type BackgammonColor = (typeof BACKGAMMON_COLORS)[number];

export const BACKGAMMON_PHASES = ['roll', 'move'] as const;
export type BackgammonPhase = (typeof BACKGAMMON_PHASES)[number];

export const CHECKERS_PER_PLAYER = 15;
export const POINT_COUNT = 24;

export interface BackgammonConfig {
  readonly variant: BackgammonVariant;
}

export const BackgammonConfigSchema = z
  .object(
    {
      variant: z.enum(BACKGAMMON_VARIANTS).optional(),
    },
    { invalid_type_error: 'Некоректні налаштування гри Нарди' },
  )
  .passthrough()
  .optional()
  .transform((val): BackgammonConfig => ({
    variant: val?.variant ?? 'short',
  }));

const PointOrBarSchema = z.union([
  z.literal('bar'),
  z.number().int().min(0).max(POINT_COUNT - 1),
]);

const PointOrOffSchema = z.union([
  z.literal('off'),
  z.number().int().min(0).max(POINT_COUNT - 1),
]);

export const BackgammonMoveSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('roll') }),
  z.object({
    type: z.literal('move'),
    from: PointOrBarSchema,
    to: PointOrOffSchema,
    die: z.number().int().min(1).max(6),
  }),
]);

export type BackgammonMove = z.infer<typeof BackgammonMoveSchema>;

export interface BackgammonPoint {
  readonly owner: BackgammonColor | null;
  readonly count: number;
}

export interface BackgammonLegalMove {
  readonly from: number | 'bar';
  readonly to: number | 'off';
  readonly die: number;
}

export interface BackgammonPlayerState extends PlayerInfo {
  readonly color: BackgammonColor;
}

export interface BackgammonState {
  readonly variant: BackgammonVariant;
  readonly points: readonly BackgammonPoint[];
  readonly bar: Readonly<Record<BackgammonColor, number>>;
  readonly borneOff: Readonly<Record<BackgammonColor, number>>;
  readonly players: Readonly<Record<BackgammonColor, BackgammonPlayerState>>;
  readonly turnColor: BackgammonColor;
  readonly phase: BackgammonPhase;
  readonly dice: readonly [number, number] | null;
  readonly remainingDice: readonly number[];
  readonly turnCount: Readonly<Record<BackgammonColor, number>>;
  readonly headMovesThisTurn: number;
  readonly rngSeed: number;
  readonly lastActionUk: string | null;
  readonly result: GameResult | null;
}

export interface BackgammonView {
  readonly variant: BackgammonVariant;
  readonly points: readonly BackgammonPoint[];
  readonly bar: Readonly<Record<BackgammonColor, number>>;
  readonly borneOff: Readonly<Record<BackgammonColor, number>>;
  readonly players: Readonly<Record<BackgammonColor, BackgammonPlayerState>>;
  readonly myColor: BackgammonColor | null;
  readonly turnColor: BackgammonColor;
  readonly phase: BackgammonPhase;
  readonly dice: readonly [number, number] | null;
  readonly remainingDice: readonly number[];
  readonly canRoll: boolean;
  readonly legalMoves: readonly BackgammonLegalMove[];
  readonly lastActionUk: string | null;
  readonly result: GameResult | null;
}

export const BACKGAMMON_META: GameMeta = {
  id: 'backgammon',
  titleUk: 'Нарди',
  descriptionUk: 'Короткі або довгі нарди на дерев’яній дошці з кубиками та виведенням фішок',
  minPlayers: 2,
  maxPlayers: 2,
};
