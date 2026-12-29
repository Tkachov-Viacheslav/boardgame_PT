import { z } from 'zod';
import type { GameResult, PlayerInfo } from '../../types';

export const CODENAMES_PACK_IDS = ['base', 'it', 'cinema'] as const;
export type CodenamesPackId = (typeof CODENAMES_PACK_IDS)[number];

export const CODENAMES_PACK_LABELS_UK: Record<CodenamesPackId, string> = {
  base: 'Базовий',
  it: 'IT та Гік',
  cinema: 'Кіно',
};

export const CODENAMES_TEAMS = ['red', 'blue'] as const;
export type CodenamesTeam = (typeof CODENAMES_TEAMS)[number];

export const CODENAMES_ROLES = ['spymaster', 'operative'] as const;
export type CodenamesRole = (typeof CODENAMES_ROLES)[number];

export const CARD_ROLES = ['red', 'blue', 'neutral', 'assassin'] as const;
export type CardRole = (typeof CARD_ROLES)[number];

export const CODENAMES_PHASES = ['GIVING_CLUE', 'GUESSING', 'GAME_OVER'] as const;
export type CodenamesPhase = (typeof CODENAMES_PHASES)[number];

export const CodenamesConfigSchema = z.object({
  packs: z.array(z.enum(CODENAMES_PACK_IDS)).min(1).default(['base']),
  usedWords: z.array(z.string()).max(2000).optional(),
});

export type CodenamesConfig = z.infer<typeof CodenamesConfigSchema>;

export const CodenamesClueCountSchema = z.union([
  z.number().int().min(0).max(9),
  z.literal('infinity'),
]);
export type CodenamesClueCount = z.infer<typeof CodenamesClueCountSchema>;

export const CodenamesMoveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('give_clue'),
    word: z.string().trim().min(1).max(30),
    count: CodenamesClueCountSchema,
  }),
  z.object({
    type: z.literal('reveal_card'),
    cardId: z.number().int().min(0).max(24),
  }),
  z.object({
    type: z.literal('toggle_mark'),
    cardId: z.number().int().min(0).max(24),
  }),
  z.object({
    type: z.literal('end_turn'),
  }),
]);

export type CodenamesMove = z.infer<typeof CodenamesMoveSchema>;

export interface ServerCard {
  id: number;
  word: string;
  role: CardRole;
  isRevealed: boolean;
}

export interface ClientCard {
  id: number;
  word: string;
  role: CardRole | 'hidden';
  isRevealed: boolean;
  markedByIds: string[];
}

export interface CodenamesPlayer extends PlayerInfo {
  team: CodenamesTeam;
  role: CodenamesRole;
}

export interface CodenamesClue {
  word: string;
  count: CodenamesClueCount;
  team: CodenamesTeam;
  givenById: string;
}

export interface CodenamesLogEntry {
  team: CodenamesTeam;
  kind: 'clue' | 'reveal' | 'end_turn' | 'win' | 'loss';
  textUk: string;
  cardRole?: CardRole;
}

export interface CodenamesState {
  phase: CodenamesPhase;
  startingTeam: CodenamesTeam;
  activeTeam: CodenamesTeam;
  cards: ServerCard[];
  marks: Record<number, string[]>;
  players: CodenamesPlayer[];
  currentClue: CodenamesClue | null;
  remainingGuesses: number | null;
  guessesMadeThisTurn: number;
  redRemaining: number;
  blueRemaining: number;
  packs: CodenamesPackId[];
  usedWords: string[];
  winnerTeam: CodenamesTeam | null;
  history: CodenamesLogEntry[];
  result: GameResult | null;
}

export interface CodenamesView {
  phase: CodenamesPhase;
  startingTeam: CodenamesTeam;
  activeTeam: CodenamesTeam;
  cards: ClientCard[];
  players: CodenamesPlayer[];
  viewerTeam: CodenamesTeam | null;
  viewerRole: CodenamesRole | null;
  currentClue: CodenamesClue | null;
  remainingGuesses: number | null;
  guessesMadeThisTurn: number;
  redRemaining: number;
  blueRemaining: number;
  packs: CodenamesPackId[];
  winnerTeam: CodenamesTeam | null;
  history: CodenamesLogEntry[];
  result: GameResult | null;
}
