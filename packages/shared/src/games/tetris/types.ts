import { z } from 'zod';
import type { GameResult } from '../../types';

export const TETRIS_WIDTH = 10;
export const TETRIS_HEIGHT = 20;
export const TETRIS_SPRINT_TARGET_LINES = 40;
export const TETRIS_ULTRA_DURATION_SEC = 120;
export const TETRIS_NEXT_PREVIEW_COUNT = 3;
export const TETRIS_MAX_DROP_BONUS = 40;

export const TETRIS_PIECES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'] as const;
export type TetrisPieceType = (typeof TETRIS_PIECES)[number];
export type TetrisCell = TetrisPieceType | null;
export type TetrisRotation = 0 | 1 | 2 | 3;

export const TETRIS_MODES = ['marathon', 'sprint', 'ultra'] as const;
export type TetrisMode = (typeof TETRIS_MODES)[number];

export const TETRIS_START_LEVELS = [1, 5, 10] as const;
export type TetrisStartLevel = (typeof TETRIS_START_LEVELS)[number];

export const TetrisConfigSchema = z
  .object({
    mode: z.enum(TETRIS_MODES).default('marathon'),
    startLevel: z
      .number()
      .int()
      .refine((v): v is TetrisStartLevel => v === 1 || v === 5 || v === 10, {
        message: 'Початковий рівень має бути 1, 5 або 10',
      })
      .default(1),
  })
  .default({
    mode: 'marathon',
    startLevel: 1,
  });

export type TetrisConfig = z.infer<typeof TetrisConfigSchema>;

export const TetrisMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('place'),
    pieceIndex: z.number().int().min(0),
    useHold: z.boolean().default(false),
    rotation: z.number().int().min(0).max(3) as z.ZodType<TetrisRotation>,
    row: z.number().int().min(-4).max(TETRIS_HEIGHT - 1),
    col: z.number().int().min(-3).max(TETRIS_WIDTH + 2),
    dropBonus: z.number().int().min(0).max(TETRIS_MAX_DROP_BONUS).default(0),
  }),
  z.object({
    type: z.literal('topOut'),
    pieceIndex: z.number().int().min(0),
  }),
]);

export type TetrisMove = z.infer<typeof TetrisMoveSchema>;

export interface TetrisPlayerState {
  id: string;
  nickname: string;
  avatarSeed: string;
  board: TetrisCell[][];
  pieceIndex: number;
  holdPiece: TetrisPieceType | null;
  score: number;
  lines: number;
  level: number;
  combo: number;
  backToBack: boolean;
  piecesPlaced: number;
  eliminated: boolean;
  finishedSprint: boolean;
  finishedAtMs: number | null;
  lastClearLines: number;
}

export interface TetrisState {
  config: TetrisConfig;
  players: Record<string, TetrisPlayerState>;
  playerOrder: string[];
  pieceQueue: TetrisPieceType[];
  rngSeed: number;
  startedAtMs: number;
  result: GameResult | null;
}

export interface TetrisPlayerView {
  id: string;
  nickname: string;
  avatarSeed: string;
  board: TetrisCell[][];
  pieceIndex: number;
  currentPiece: TetrisPieceType;
  nextPieces: TetrisPieceType[];
  holdPiece: TetrisPieceType | null;
  score: number;
  lines: number;
  level: number;
  combo: number;
  backToBack: boolean;
  piecesPlaced: number;
  eliminated: boolean;
  finishedSprint: boolean;
  lastClearLines: number;
}

export interface TetrisView {
  config: TetrisConfig;
  startedAtMs: number;
  meId: string | null;
  players: TetrisPlayerView[];
  result: GameResult | null;
}
