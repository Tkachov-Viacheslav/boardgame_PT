import type {
  AckError,
  AckResponse,
  BotDifficulty,
  GameId,
  ParticipantRole,
  RoomSessionAckData,
  ServerToClientEvents,
  TurnTimerOption,
} from '@boardgame/shared';
import type { MatchStatEntry } from './supabase-service';

export const DEFAULT_HOST_TRANSFER_DELAY_MS = 90_000;
export const DEFAULT_REACTION_COOLDOWN_MS = 2_000;
export const DEFAULT_EMPTY_ROOM_TTL_MS = 15 * 60 * 1000;

export interface ParticipantSocket {
  readonly id: string;
  emit<K extends keyof ServerToClientEvents>(
    event: K,
    ...args: Parameters<ServerToClientEvents[K]>
  ): boolean | void;
}

export interface ParticipantRecord {
  readonly id: string;
  readonly sessionToken: string;
  userId: string | null;
  nickname: string;
  readonly avatarSeed: string;
  avatarUrl: string | null;
  role: ParticipantRole;
  isBot: boolean;
  botDifficulty: BotDifficulty | null;
  seatIndex: number | null;
  teamIndex: 0 | 1 | null;
  wantsNextGame: boolean;
  wins: number;
  readonly sockets: Set<ParticipantSocket>;
  lastReactionAtMs: number | null;
}

export interface RoomSessionOptions {
  code: string;
  gameId: GameId;
  turnTimerSec: TurnTimerOption;
  hostNickname: string;
  hostSocket: ParticipantSocket;
  hostSessionToken?: string;
  hostUserId?: string | null;
  hostAvatarUrl?: string | null;
  gameConfig?: unknown;
  isPublic?: boolean;
  hostTransferDelayMs?: number;
  reactionCooldownMs?: number;
  botMoveDelayMs?: number;
  onPersistMatchStats?: (entries: MatchStatEntry[]) => void;
}

export interface RoomJoinParams {
  socket: ParticipantSocket;
  nickname?: string;
  sessionToken?: string;
  userId?: string | null;
  avatarUrl?: string | null;
  preferredRole?: ParticipantRole;
}

export class RoomDomainError extends Error {
  public readonly code: string;
  public readonly errorUk: string;

  public constructor(code: string, errorUk: string) {
    super(errorUk);
    this.name = 'RoomDomainError';
    this.code = code;
    this.errorUk = errorUk;
  }
}

export type RoomActionResult = AckResponse;
export type RoomJoinResult = AckResponse<RoomSessionAckData>;

export function okResult(): AckResponse {
  return { ok: true };
}

export function errorResult(code: string, errorUk: string): AckError {
  return { ok: false, code, errorUk };
}
