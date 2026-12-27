import { z } from 'zod';
import type { GameResult, PlayerInfo } from '../../types';

export const TICTACTOE_VARIANTS = ['classic', 'gomoku'] as const;
export type TicTacToeVariant = (typeof TICTACTOE_VARIANTS)[number];

export type TicTacToeMark = 'X' | 'O';
export type TicTacToeCell = TicTacToeMark | null;

export interface TicTacToeVariantSpec {
  readonly boardSize: number;
  readonly winLength: number;
}

export const TICTACTOE_VARIANT_SPECS: Record<TicTacToeVariant, TicTacToeVariantSpec> = {
  classic: { boardSize: 3, winLength: 3 },
  gomoku: { boardSize: 15, winLength: 5 },
};

export interface TicTacToeCoord {
  row: number;
  col: number;
}

export const TicTacToeConfigSchema = z
  .object({
    variant: z.enum(TICTACTOE_VARIANTS).default('classic'),
  })
  .default({ variant: 'classic' });

export type TicTacToeConfig = z.infer<typeof TicTacToeConfigSchema>;

export const TicTacToeMoveSchema = z.object({
  type: z.literal('place'),
  row: z.number().int().min(0).max(14),
  col: z.number().int().min(0).max(14),
});

export type TicTacToeMove = z.infer<typeof TicTacToeMoveSchema>;

export interface TicTacToePlayerInfo extends PlayerInfo {
  mark: TicTacToeMark;
}

export interface TicTacToeState {
  config: TicTacToeConfig;
  variant: TicTacToeVariant;
  boardSize: number;
  winLength: number;
  board: TicTacToeCell[][];
  players: Record<TicTacToeMark, TicTacToePlayerInfo>;
  turnMark: TicTacToeMark;
  moveCount: number;
  lastMove: TicTacToeCoord | null;
  winningLine: TicTacToeCoord[];
  result: GameResult | null;
}

export interface TicTacToeView {
  variant: TicTacToeVariant;
  boardSize: number;
  winLength: number;
  board: TicTacToeCell[][];
  players: Record<TicTacToeMark, TicTacToePlayerInfo>;
  turnMark: TicTacToeMark;
  turnPlayerId: string;
  myMark: TicTacToeMark | null;
  moveCount: number;
  lastMove: TicTacToeCoord | null;
  winningLine: TicTacToeCoord[];
  result: GameResult | null;
}
