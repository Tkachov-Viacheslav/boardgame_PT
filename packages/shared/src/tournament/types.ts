import type {
  GameId,
  ParticipantRole,
  RoomStateView,
  TurnTimerOption,
} from '../types';

export const TOURNAMENT_GAME_IDS = [
  'checkers',
  'chess',
  'battleship',
  'backgammon',
  'tictactoe',
  'durak',
  'uno',
  'domino',
  'memory',
  'mathblitz',
  'yahtzee',
  'reversi',
  'corners',
  'tetris',
  'cities',
] as const;

export type TournamentGameId = (typeof TOURNAMENT_GAME_IDS)[number];

export const TOURNAMENT_BEST_OF_OPTIONS = [1, 3, 5] as const;
export type TournamentBestOf = (typeof TOURNAMENT_BEST_OF_OPTIONS)[number];

export const TOURNAMENT_STATUSES = ['lobby', 'running', 'finished'] as const;
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];

export const TOURNAMENT_MATCH_STATUSES = [
  'pending',
  'playing',
  'finished',
  'bye',
  'cancelled',
] as const;
export type TournamentMatchStatus = (typeof TOURNAMENT_MATCH_STATUSES)[number];

export const TOURNAMENT_MIN_PLAYERS = 2;
export const TOURNAMENT_MAX_PLAYERS = 32;

export function isTournamentGameId(gameId: GameId): gameId is TournamentGameId {
  return (TOURNAMENT_GAME_IDS as readonly string[]).includes(gameId);
}

export interface TournamentParticipantView {
  id: string;
  nickname: string;
  avatarSeed: string;
  avatarUrl?: string | null;
  userId?: string | null;
  role: ParticipantRole;
  isHost: boolean;
  isConnected: boolean;
  eliminated: boolean;
  seed: number | null;
}

export interface TournamentMatchView {
  id: string;
  roundIndex: number;
  matchIndex: number;
  playerAId: string | null;
  playerBId: string | null;
  scoreA: number;
  scoreB: number;
  gameNumber: number;
  status: TournamentMatchStatus;
  winnerId: string | null;
  winReasonUk: string | null;
  isBye: boolean;
  isForfeit: boolean;
  disconnectDeadlineMs: number | null;
  disconnectedPlayerId: string | null;
  spectatorCount: number;
}

export interface TournamentRoundView {
  roundIndex: number;
  titleUk: string;
  matches: TournamentMatchView[];
}

export interface TournamentSelfView {
  id: string;
  role: ParticipantRole;
  isHost: boolean;
  activeMatchId: string | null;
  watchingMatchId: string | null;
}

export interface TournamentStateView {
  code: string;
  gameId: TournamentGameId;
  status: TournamentStatus;
  bestOf: TournamentBestOf;
  turnTimerSec: TurnTimerOption;
  gameConfig: unknown;
  hostId: string;
  championId: string | null;
  me: TournamentSelfView;
  participants: TournamentParticipantView[];
  rounds: TournamentRoundView[];
  activeMatchRoom: RoomStateView | null;
  activeMatchId: string | null;
  serverNowMs: number;
}

export interface TournamentStatusSummary {
  exists: boolean;
  code?: string;
  gameId?: TournamentGameId;
  status?: TournamentStatus;
  participantCount?: number;
}
