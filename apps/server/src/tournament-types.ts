import type {
  ParticipantRole,
  TournamentBestOf,
  TournamentGameId,
  TournamentSessionAckData,
  TurnTimerOption,
} from '@boardgame/shared';
import type { ParticipantSocket } from './room-types';
import type { MatchStatEntry, TournamentTrophyEntry } from './supabase-service';

export interface TournamentSessionOptions {
  code: string;
  gameId: TournamentGameId;
  bestOf: TournamentBestOf;
  turnTimerSec: TurnTimerOption;
  hostRole: ParticipantRole;
  hostNickname: string;
  hostSocket: ParticipantSocket;
  hostSessionToken?: string;
  hostUserId?: string | null;
  hostAvatarUrl?: string | null;
  gameConfig?: unknown;
  hostTransferDelayMs?: number;
  disconnectForfeitMs?: number;
  nextGameDelayMs?: number;
  seriesCompleteDelayMs?: number;
  onPersistMatchStats?: (entries: MatchStatEntry[]) => void;
  onPersistTournamentTrophy?: (entry: TournamentTrophyEntry) => void;
}

export interface TournamentJoinParams {
  socket: ParticipantSocket;
  nickname?: string;
  sessionToken?: string;
  userId?: string | null;
  avatarUrl?: string | null;
  preferredRole?: ParticipantRole;
}

export type TournamentJoinResult =
  | ({ ok: true } & TournamentSessionAckData)
  | { ok: false; code?: string; errorUk: string };
