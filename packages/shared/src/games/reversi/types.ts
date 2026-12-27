import { z } from 'zod';
import type { GameResult, PlayerInfo } from '../../types';

export const REVERSI_BOARD_SIZE = 8;

export type ReversiColor = 'black' | 'white';
export type ReversiCell = ReversiColor | null;

export interface ReversiCoord {
  row: number;
  col: number;
}

export const ReversiConfigSchema = z
  .object({
    anti: z.boolean().default(false),
  })
  .default({ anti: false });

export type ReversiConfig = z.infer<typeof ReversiConfigSchema>;

export const ReversiMoveSchema = z.object({
  type: z.literal('place'),
  row: z.number().int().min(0).max(REVERSI_BOARD_SIZE - 1),
  col: z.number().int().min(0).max(REVERSI_BOARD_SIZE - 1),
});

export type ReversiMove = z.infer<typeof ReversiMoveSchema>;

export interface ReversiPlayerInfo extends PlayerInfo {
  color: ReversiColor;
}

export interface ReversiPlayerSummary extends ReversiPlayerInfo {
  discCount: number;
}

export interface ReversiLastMove {
  row: number;
  col: number;
  color: ReversiColor;
  flipped: ReversiCoord[];
}

export interface ReversiLegalMove {
  row: number;
  col: number;
  flipped: ReversiCoord[];
}

export interface ReversiCounts {
  black: number;
  white: number;
}

export interface ReversiState {
  config: ReversiConfig;
  anti: boolean;
  board: ReversiCell[][];
  players: Record<ReversiColor, ReversiPlayerInfo>;
  turnColor: ReversiColor;
  moveCount: number;
  lastMove: ReversiLastMove | null;
  lastSkippedColor: ReversiColor | null;
  result: GameResult | null;
}

export interface ReversiView {
  anti: boolean;
  board: ReversiCell[][];
  players: Record<ReversiColor, ReversiPlayerSummary>;
  turnColor: ReversiColor;
  activePlayerId: string;
  myColor: ReversiColor | null;
  moveCount: number;
  lastMove: ReversiLastMove | null;
  lastSkippedColor: ReversiColor | null;
  legalMoves: ReversiLegalMove[];
  result: GameResult | null;
}
