import { z } from 'zod';
import type { GameResult } from '../../types';

export const MATHBLITZ_MODES = ['rounds', 'sprint', 'endless'] as const;
export type MathBlitzMode = (typeof MATHBLITZ_MODES)[number];

export const MATHBLITZ_DIFFICULTIES = ['easy', 'medium', 'hard', 'progressive'] as const;
export type MathBlitzDifficulty = (typeof MATHBLITZ_DIFFICULTIES)[number];

export const MATHBLITZ_ROUND_OPTIONS = [10, 15, 20] as const;
export type MathBlitzRoundOption = (typeof MATHBLITZ_ROUND_OPTIONS)[number];

export const MATHBLITZ_SPRINT_OPTIONS = [45, 60, 90] as const;
export type MathBlitzSprintOption = (typeof MATHBLITZ_SPRINT_OPTIONS)[number];

export const MATHBLITZ_DEFAULT_ROUND_TIMER_MS = 25_000;
export const MATHBLITZ_WRONG_LOCKOUT_MS = 1_500;
export const MATHBLITZ_SPRINT_BASE_POINTS = 10;
export const MATHBLITZ_SPRINT_STREAK_STEP = 2;
export const MATHBLITZ_SPRINT_MAX_STREAK_BONUS = 10;

export const MathBlitzConfigSchema = z
  .object({
    mode: z.enum(MATHBLITZ_MODES).default('rounds'),
    difficulty: z.enum(MATHBLITZ_DIFFICULTIES).default('medium'),
    totalRounds: z
      .number()
      .int()
      .refine((v) => v === 10 || v === 15 || v === 20, {
        message: 'Кількість раундів має бути 10, 15 або 20',
      })
      .default(10),
    sprintDurationSec: z
      .number()
      .int()
      .refine((v) => v === 45 || v === 60 || v === 90, {
        message: 'Тривалість спринту має бути 45, 60 або 90 секунд',
      })
      .default(60),
  })
  .default({
    mode: 'rounds',
    difficulty: 'medium',
    totalRounds: 10,
    sprintDurationSec: 60,
  });

export type MathBlitzConfig = z.infer<typeof MathBlitzConfigSchema>;

export const MathBlitzMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('answer'),
    problemIndex: z.number().int().min(0),
    value: z.number().int().min(-1_000_000).max(1_000_000),
  }),
  z.object({
    type: z.literal('skip'),
    problemIndex: z.number().int().min(0),
  }),
]);

export type MathBlitzMove = z.infer<typeof MathBlitzMoveSchema>;

export type MathBlitzTier = 'easy' | 'medium' | 'hard';

export interface MathBlitzProblem {
  index: number;
  expression: string;
  answer: number;
  tier: MathBlitzTier;
}

export interface MathBlitzPlayerState {
  id: string;
  nickname: string;
  avatarSeed: string;
  score: number;
  solvedCount: number;
  wrongCount: number;
  skippedCount: number;
  streak: number;
  bestStreak: number;
  problemIndex: number;
  lockedUntilMs: number;
  lastFeedback: MathBlitzFeedback | null;
}

export interface MathBlitzFeedback {
  kind: 'correct' | 'wrong' | 'skipped' | 'timeout';
  expression: string;
  correctAnswer?: number;
  pointsDelta: number;
  timestampMs: number;
}

export interface MathBlitzRoundSummary {
  roundNumber: number;
  expression: string;
  correctAnswer: number;
  winnerId: string | null;
  winnerNickname: string | null;
  reason: 'solved' | 'timeout' | 'skipped';
}

export interface MathBlitzState {
  config: MathBlitzConfig;
  rngSeed: number;
  playerOrder: string[];
  activePlayerIds: string[];
  players: Record<string, MathBlitzPlayerState>;
  problems: MathBlitzProblem[];
  currentRoundIndex: number;
  lastRoundSummary: MathBlitzRoundSummary | null;
  startedAtMs: number;
  result: GameResult | null;
}

export interface MathBlitzPlayerView {
  id: string;
  nickname: string;
  avatarSeed: string;
  score: number;
  solvedCount: number;
  wrongCount: number;
  skippedCount: number;
  streak: number;
  bestStreak: number;
  problemIndex: number;
  isActive: boolean;
}

export interface MathBlitzCurrentProblemView {
  index: number;
  expression: string;
  tier: MathBlitzTier;
}

export interface MathBlitzView {
  mode: MathBlitzMode;
  difficulty: MathBlitzDifficulty;
  totalRounds: number;
  sprintDurationSec: number;
  currentRoundNumber: number;
  isSolo: boolean;
  players: MathBlitzPlayerView[];
  myProblem: MathBlitzCurrentProblemView | null;
  myLockedUntilMs: number;
  myLastFeedback: MathBlitzFeedback | null;
  lastRoundSummary: MathBlitzRoundSummary | null;
  canSkip: boolean;
  serverNowMs: number;
  result: GameResult | null;
}
