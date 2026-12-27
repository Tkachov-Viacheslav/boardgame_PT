import { z } from 'zod';
import type { GameResult, PlayerInfo } from '../../types';

export const BOARD_SIZE = 8;
export const INITIAL_PIECES_PER_SIDE = 12;
export const MAX_QUIET_KING_MOVES = 30;

export const CHECKERS_COLORS = ['white', 'black'] as const;
export type CheckersColor = (typeof CHECKERS_COLORS)[number];

export interface CheckersPiece {
  readonly color: CheckersColor;
  readonly isKing: boolean;
}

export type CheckersCell = CheckersPiece | null;
export type CheckersBoard = CheckersCell[][];

export interface CheckersPos {
  readonly row: number;
  readonly col: number;
}

export interface CheckersMove {
  readonly from: CheckersPos;
  readonly to: CheckersPos;
}

export interface CheckersConfig {
  readonly giveaway: boolean;
}

export const CheckersConfigSchema = z
  .object(
    {
      giveaway: z
        .boolean({ error: 'Прапорець режиму «Піддавки» має бути булевим' })
        .optional(),
    },
    { error: 'Некоректні налаштування гри Шашки' },
  )
  .passthrough()
  .optional()
  .transform((val): CheckersConfig => ({
    giveaway: val?.giveaway ?? false,
  }));

export const CheckersPosSchema = z.object(
  {
    row: z
      .number({
        error: (issue) =>
          issue.input === undefined ? 'Вкажіть рядок клітинки' : 'Рядок клітинки має бути числом',
      })
      .int('Рядок клітинки має бути цілим числом')
      .min(0, 'Рядок клітинки має бути від 0 до 7')
      .max(BOARD_SIZE - 1, 'Рядок клітинки має бути від 0 до 7'),
    col: z
      .number({
        error: (issue) =>
          issue.input === undefined
            ? 'Вкажіть стовпчик клітинки'
            : 'Стовпчик клітинки має бути числом',
      })
      .int('Стовпчик клітинки має бути цілим числом')
      .min(0, 'Стовпчик клітинки має бути від 0 до 7')
      .max(BOARD_SIZE - 1, 'Стовпчик клітинки має бути від 0 до 7'),
  },
  {
    error: (issue) =>
      issue.input === undefined
        ? 'Вкажіть координати клітинки'
        : 'Координати клітинки мають бути обʼєктом',
  },
);

export const CheckersMoveSchema = z.object(
  {
    from: CheckersPosSchema,
    to: CheckersPosSchema,
  },
  {
    error: (issue) =>
      issue.input === undefined
        ? 'Вкажіть параметри ходу'
        : 'Хід має бути обʼєктом із координатами from і to',
  },
);

export interface CheckersLastMove {
  readonly from: CheckersPos;
  readonly to: CheckersPos;
  readonly captured: CheckersPos[];
}

export interface CheckersLegalMove {
  readonly from: CheckersPos;
  readonly to: CheckersPos;
  readonly isCapture: boolean;
}

export interface CheckersPlayerState extends PlayerInfo {
  readonly color: CheckersColor;
}

export interface CheckersPlayerSummary extends CheckersPlayerState {
  readonly pieceCount: number;
  readonly kingCount: number;
  readonly capturedCount: number;
}

export interface CheckersPlayersState {
  readonly white: CheckersPlayerState;
  readonly black: CheckersPlayerState;
}

export interface CheckersPlayersView {
  readonly white: CheckersPlayerSummary;
  readonly black: CheckersPlayerSummary;
}

export interface CheckersState {
  readonly board: CheckersBoard;
  readonly players: CheckersPlayersState;
  readonly turnColor: CheckersColor;
  readonly giveaway: boolean;
  readonly mustContinueFrom: CheckersPos | null;
  readonly pendingCaptured: CheckersPos[];
  readonly turnCaptured: CheckersPos[];
  readonly quietKingMovesCount: number;
  readonly lastMove: CheckersLastMove | null;
  readonly result: GameResult | null;
}

export interface CheckersView {
  readonly board: CheckersBoard;
  readonly players: CheckersPlayersView;
  readonly turnColor: CheckersColor;
  readonly giveaway: boolean;
  readonly activePlayerId: string | null;
  readonly mustContinueFrom: CheckersPos | null;
  readonly pendingCaptured: CheckersPos[];
  readonly quietKingMovesCount: number;
  readonly lastMove: CheckersLastMove | null;
  readonly legalMoves: CheckersLegalMove[];
  readonly result: GameResult | null;
}
