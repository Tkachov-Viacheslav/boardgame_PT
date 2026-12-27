import { z } from 'zod';
import type { GameResult, PlayerInfo } from '../../types';

export const CORNERS_BOARD_SIZE = 8;
export const CORNERS_HOME_SIZE = 3;
export const CORNERS_PIECES_PER_PLAYER = CORNERS_HOME_SIZE * CORNERS_HOME_SIZE;
export const CORNERS_MAX_HALF_MOVES = 240;

export type CornersColor = 'white' | 'black';
export type CornersCell = CornersColor | null;

export interface CornersCoord {
  row: number;
  col: number;
}

export const CornersConfigSchema = z
  .object({
    diagonal: z.boolean().default(false),
  })
  .default({ diagonal: false });

export type CornersConfig = z.infer<typeof CornersConfigSchema>;

const CornersCoordSchema = z.object({
  row: z.number().int().min(0).max(CORNERS_BOARD_SIZE - 1),
  col: z.number().int().min(0).max(CORNERS_BOARD_SIZE - 1),
});

export const CornersMoveSchema = z.object({
  type: z.literal('move'),
  from: CornersCoordSchema,
  to: CornersCoordSchema,
});

export type CornersMove = z.infer<typeof CornersMoveSchema>;

export interface CornersPlayerInfo extends PlayerInfo {
  color: CornersColor;
}

export interface CornersPlayerSummary extends CornersPlayerInfo {
  inTargetCount: number;
  totalPieces: number;
}

export interface CornersLegalMove {
  from: CornersCoord;
  to: CornersCoord;
  path: CornersCoord[];
  isJump: boolean;
}

export interface CornersLastMove {
  from: CornersCoord;
  to: CornersCoord;
  path: CornersCoord[];
  color: CornersColor;
  isJump: boolean;
}

export interface CornersState {
  config: CornersConfig;
  diagonal: boolean;
  board: CornersCell[][];
  players: Record<CornersColor, CornersPlayerInfo>;
  turnColor: CornersColor;
  moveCount: number;
  whiteFinishedAtMove: number | null;
  lastMove: CornersLastMove | null;
  result: GameResult | null;
}

export interface CornersView {
  diagonal: boolean;
  board: CornersCell[][];
  players: Record<CornersColor, CornersPlayerSummary>;
  turnColor: CornersColor;
  activePlayerId: string;
  myColor: CornersColor | null;
  moveCount: number;
  whitePendingEqualizer: boolean;
  lastMove: CornersLastMove | null;
  legalMoves: CornersLegalMove[];
  result: GameResult | null;
}
