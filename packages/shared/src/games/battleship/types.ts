import { z } from 'zod';
import type { GameResult, ParticipantRole, PlayerInfo } from '../../types';

export const BATTLESHIP_BOARD_SIZE = 10;
export const BATTLESHIP_FLEET_SIZES = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1] as const;
export const BATTLESHIP_TOTAL_SHIP_CELLS = 20;

export const BATTLESHIP_ORIENTATIONS = ['horizontal', 'vertical'] as const;
export type BattleshipOrientation = (typeof BATTLESHIP_ORIENTATIONS)[number];

export const BATTLESHIP_PHASES = ['placement', 'playing', 'finished'] as const;
export type BattleshipPhase = (typeof BATTLESHIP_PHASES)[number];

export type BattleshipShotMark = 'none' | 'miss' | 'hit';
export type BattleshipShotOutcome = 'miss' | 'hit' | 'sunk';
export type BattleshipCellView = 'empty' | 'ship' | 'hit' | 'miss' | 'sunk';

export interface BattleshipCoord {
  readonly row: number;
  readonly col: number;
}

export interface BattleshipShipPlacement {
  readonly id?: string;
  readonly row: number;
  readonly col: number;
  readonly size: number;
  readonly orientation: BattleshipOrientation;
}

export interface BattleshipShip {
  readonly id: string;
  readonly row: number;
  readonly col: number;
  readonly size: number;
  readonly orientation: BattleshipOrientation;
  readonly cells: readonly BattleshipCoord[];
  readonly isSunk: boolean;
}

export type BattleshipConfig = Record<string, never>;

export const BattleshipConfigSchema = z
  .object({}, { error: 'Некоректні налаштування гри Морський бій' })
  .passthrough()
  .optional()
  .transform((): BattleshipConfig => ({}));

const coordValueSchema = (label: string) =>
  z
    .number({
      error: (issue) => (issue.input === undefined ? `Вкажіть ${label}` : `${label} має бути числом`),
    })
    .int(`${label} має бути цілим числом`)
    .min(0, `${label} має бути від 0 до ${BATTLESHIP_BOARD_SIZE - 1}`)
    .max(BATTLESHIP_BOARD_SIZE - 1, `${label} має бути від 0 до ${BATTLESHIP_BOARD_SIZE - 1}`);

export const BattleshipShipPlacementSchema = z.object(
  {
    id: z.string().min(1).optional(),
    row: z.number().int('Рядок корабля має бути цілим числом'),
    col: z.number().int('Стовпчик корабля має бути цілим числом'),
    size: z.number().int('Розмір корабля має бути цілим числом'),
    orientation: z.enum(BATTLESHIP_ORIENTATIONS, {
      error: 'Орієнтація корабля має бути horizontal або vertical',
    }),
  },
  {
    error: (issue) =>
      issue.input === undefined ? 'Вкажіть параметри корабля' : 'Корабель має бути обʼєктом',
  },
);

export const BattleshipMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('place_fleet'),
    ships: z.array(BattleshipShipPlacementSchema, {
      error: (issue) =>
        issue.input === undefined
          ? 'Вкажіть список кораблів'
          : 'Список кораблів має бути масивом',
    }),
  }),
  z.object({
    type: z.literal('random_fleet'),
  }),
  z.object({
    type: z.literal('ready'),
  }),
  z.object({
    type: z.literal('shoot'),
    row: coordValueSchema('рядок пострілу'),
    col: coordValueSchema('стовпчик пострілу'),
  }),
]);

export type BattleshipMove = z.infer<typeof BattleshipMoveSchema>;

export interface BattleshipLastShot {
  readonly shooterId: string;
  readonly row: number;
  readonly col: number;
  readonly outcome: BattleshipShotOutcome;
}

export interface BattleshipPlayerBoardState {
  readonly player: PlayerInfo;
  readonly ships: BattleshipShip[];
  readonly shots: BattleshipShotMark[][];
  readonly ready: boolean;
}

export interface BattleshipState {
  readonly phase: BattleshipPhase;
  readonly playerOrder: readonly [string, string];
  readonly boards: Record<string, BattleshipPlayerBoardState>;
  readonly activePlayerId: string | null;
  readonly lastShot: BattleshipLastShot | null;
  readonly result: GameResult | null;
  readonly rngSeed: number;
}

export interface BattleshipShipView {
  readonly id: string;
  readonly row: number;
  readonly col: number;
  readonly size: number;
  readonly orientation: BattleshipOrientation;
}

export interface BattleshipBoardView {
  readonly playerId: string;
  readonly nickname: string;
  readonly avatarSeed: string;
  readonly ready: boolean;
  readonly cells: BattleshipCellView[][];
  readonly shipsRemaining: number;
  readonly sunkShips: BattleshipShipView[];
}

export interface BattleshipView {
  readonly phase: BattleshipPhase;
  readonly viewerRole: ParticipantRole;
  readonly activePlayerId: string | null;
  readonly myBoard: BattleshipBoardView | null;
  readonly enemyBoard: BattleshipBoardView | null;
  readonly myShips: BattleshipShipPlacement[] | null;
  readonly boards: [BattleshipBoardView, BattleshipBoardView];
  readonly lastShot: BattleshipLastShot | null;
  readonly result: GameResult | null;
}
