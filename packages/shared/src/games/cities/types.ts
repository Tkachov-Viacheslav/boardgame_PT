import { z } from 'zod';
import type { GameResult } from '../../types';

export const CITIES_SCOPES = ['world', 'ukraine'] as const;
export type CitiesScope = (typeof CITIES_SCOPES)[number];

export const CITIES_LIVES_OPTIONS = [1, 2, 3, 0] as const;
export type CitiesLivesOption = (typeof CITIES_LIVES_OPTIONS)[number];

export const SMALL_SETTLEMENT_POPULATION_THRESHOLD = 25_000;

export const CitiesConfigSchema = z
  .object({
    scope: z.enum(CITIES_SCOPES).optional().default('world'),
    allowSmallSettlements: z.boolean().optional().default(true),
    lives: z
      .union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)])
      .optional()
      .default(3),
  })
  .default({
    scope: 'world',
    allowSmallSettlements: true,
    lives: 3,
  });

export type CitiesConfig = z.infer<typeof CitiesConfigSchema>;

export const CitiesMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('submit_city'),
    name: z.string().trim().min(1, 'Введіть назву міста').max(80, 'Назва занадто довга'),
  }),
  z.object({
    type: z.literal('pass'),
  }),
]);

export type CitiesMove = z.infer<typeof CitiesMoveSchema>;

export interface CityEntry {
  readonly id: string;
  readonly nameUk: string;
  readonly countryCode: string;
  readonly population: number;
  readonly aliases?: readonly string[];
}

export interface CityHistoryEntry {
  readonly id: string;
  readonly nameUk: string;
  readonly countryCode: string;
  readonly population: number;
  readonly playerId: string;
  readonly playerNickname: string;
  readonly letterUsed: string;
  readonly nextLetter: string;
  readonly turnNumber: number;
}

export interface CitiesPlayerState {
  readonly id: string;
  readonly nickname: string;
  readonly score: number;
  readonly livesLeft: number;
  readonly eliminated: boolean;
}

export interface CitiesState {
  readonly config: CitiesConfig;
  readonly players: readonly CitiesPlayerState[];
  readonly activePlayerIndex: number;
  readonly requiredLetter: string | null;
  readonly usedCityIds: readonly string[];
  readonly history: readonly CityHistoryEntry[];
  readonly turnNumber: number;
  readonly result: GameResult | null;
}

export interface CitiesView {
  readonly config: CitiesConfig;
  readonly players: readonly CitiesPlayerState[];
  readonly activePlayerId: string | null;
  readonly requiredLetter: string | null;
  readonly history: readonly CityHistoryEntry[];
  readonly totalCitiesNamed: number;
  readonly isMyTurn: boolean;
  readonly myPlayerId: string | null;
  readonly myLivesLeft: number | null;
  readonly dictionarySize: number;
  readonly result: GameResult | null;
}
