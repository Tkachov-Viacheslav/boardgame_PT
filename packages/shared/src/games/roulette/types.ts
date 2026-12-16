import { z } from 'zod';
import type { GameResult } from '../../types';

export const ROULETTE_STARTING_CHIPS = 1000;
export const ROULETTE_ROUNDS = 10;
export const ROULETTE_MIN_ROUNDS = 2;
export const ROULETTE_MAX_ROUNDS = 50;
export const ROULETTE_SPIN_DURATION_MS = 3000;

export const RouletteConfigSchema = z
  .object({
    rounds: z.number().int().min(ROULETTE_MIN_ROUNDS, 'Мінімум 2 раунди').max(ROULETTE_MAX_ROUNDS, 'Максимум 50 раундів').default(ROULETTE_ROUNDS),
  }, { invalid_type_error: 'Некоректні налаштування рулетки' })
  .passthrough()
  .optional()
  .transform((config) => ({ rounds: config?.rounds ?? ROULETTE_ROUNDS }));
export type RouletteConfig = z.infer<typeof RouletteConfigSchema>;

export const RouletteMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('bet'),
    kind: z.enum(['number', 'color', 'parity', 'dozen', 'column']),
    choice: z.union([z.string(), z.number()]),
    stake: z.number().int().min(10).max(Number.MAX_SAFE_INTEGER),
  }),
  z.object({ type: z.literal('skip') }),
]);
export type RouletteMove = z.infer<typeof RouletteMoveSchema>;
export type RouletteBetKind = 'number' | 'color' | 'parity' | 'dozen' | 'column';

export interface RouletteBet {
  playerId: string;
  kind: RouletteBetKind;
  choice: string | number;
  stake: number;
  won: boolean | null;
  payout: number;
}

export interface RoulettePlayer {
  id: string;
  nickname: string;
  avatarSeed: string;
  chips: number;
  isRemoved: boolean;
}

export interface RouletteSpin {
  round: number;
  number: number;
  color: 'red' | 'black' | 'green';
  bets: RouletteBet[];
}

export interface RouletteState {
  players: RoulettePlayer[];
  round: number;
  totalRounds: number;
  activePlayerId: string | null;
  bets: RouletteBet[];
  actedPlayerIds: string[];
  history: RouletteSpin[];
  result: GameResult | null;
}

export interface RoulettePlayerView extends RoulettePlayer {
  isActiveTurn: boolean;
  hasActed: boolean;
}

export interface RouletteView {
  players: RoulettePlayerView[];
  round: number;
  totalRounds: number;
  activePlayerId: string | null;
  bets: RouletteBet[];
  actedPlayerIds: string[];
  history: RouletteSpin[];
  canBet: boolean;
  result: GameResult | null;
}
