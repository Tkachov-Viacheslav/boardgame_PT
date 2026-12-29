import type { GameId, RngFn } from './types';

export const BOT_DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export type BotDifficulty = (typeof BOT_DIFFICULTIES)[number];

export const BOT_DIFFICULTY_LABELS_UK: Record<BotDifficulty, string> = {
  easy: 'Легкий',
  medium: 'Середній',
  hard: 'Складний',
};

export const BOT_SUPPORTED_GAME_IDS = [
  'checkers',
  'durak',
  'battleship',
  'chess',
  'uno',
  'domino',
  'memory',
  'backgammon',
  'roulette',
  'tictactoe',
  'mathblitz',
  'yahtzee',
  'reversi',
  'corners',
  'tetris',
  'cities',
] as const;

export type BotSupportedGameId = (typeof BOT_SUPPORTED_GAME_IDS)[number];

const BOT_SUPPORTED_GAME_SET = new Set<string>(BOT_SUPPORTED_GAME_IDS);

export function isBotSupportedGame(gameId: GameId): boolean {
  return BOT_SUPPORTED_GAME_SET.has(gameId);
}

export interface MemorySeenEntry {
  readonly owlId: number;
  readonly seenAtSeq: number;
}

export interface BotMatchMemory {
  readonly memorySeen: Map<number, MemorySeenEntry>;
  readonly dominoMissing: Map<string, Set<number>>;
  readonly custom: Record<string, unknown>;
}

export function createBotMatchMemory(): BotMatchMemory {
  return {
    memorySeen: new Map<number, MemorySeenEntry>(),
    dominoMissing: new Map<string, Set<number>>(),
    custom: {},
  };
}

export interface BotDecisionContext<TState = unknown> {
  readonly state: TState;
  readonly botId: string;
  readonly difficulty: BotDifficulty;
  readonly rng: RngFn;
  readonly memory?: BotMatchMemory;
}

export interface BotTurnAction<TMove = unknown> {
  readonly move: TMove;
  readonly delayMs?: number;
}

export function safeRngUnit(rng: RngFn): number {
  const raw = rng();
  if (!Number.isFinite(raw)) {
    return 0;
  }
  return Math.max(0, Math.min(0.999999999, raw));
}

export function pickRandomBotItem<T>(items: readonly T[], rng: RngFn): T | undefined {
  if (items.length === 0) {
    return undefined;
  }
  return items[Math.floor(safeRngUnit(rng) * items.length)];
}

export function botNoise(amplitude: number, rng: RngFn): number {
  if (amplitude <= 0) {
    return 0;
  }
  return (safeRngUnit(rng) * 2 - 1) * amplitude;
}
