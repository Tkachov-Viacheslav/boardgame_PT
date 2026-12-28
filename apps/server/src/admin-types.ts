import type {
  FeatureFlagModesMap,
  GameId,
  NoticeSeverity,
  ParticipantRole,
  RoomStatus,
  TournamentBestOf,
  TournamentGameId,
  TournamentStatus,
} from '@boardgame/shared';

export type AdminActivityCategory = 'room' | 'tournament' | 'admin';

export type AdminServerErrorSource = 'http' | 'socket' | 'timer' | 'process' | 'game';

export interface AdminServerErrorEntry {
  id: number;
  timestampMs: number;
  source: AdminServerErrorSource;
  message: string;
  stack: string | null;
  context: string | null;
  count: number;
}

export interface AdminActivityEvent {
  id: number;
  timestampMs: number;
  category: AdminActivityCategory;
  messageUk: string;
}

export interface AdminParticipantSummary {
  id: string;
  nickname: string;
  role: ParticipantRole;
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
  userId: string | null;
}

export interface AdminRoomSummary {
  code: string;
  gameId: GameId;
  status: RoomStatus;
  isPublic: boolean;
  hostNickname: string;
  playersCount: number;
  spectatorsCount: number;
  connectedCount: number;
  botsCount: number;
  createdAtMs: number;
  participants: AdminParticipantSummary[];
}

export interface AdminTournamentSummary {
  code: string;
  gameId: TournamentGameId;
  status: TournamentStatus;
  bestOf: TournamentBestOf;
  hostNickname: string;
  participantsCount: number;
  connectedCount: number;
  activeMatchesCount: number;
  createdAtMs: number;
}

export interface AdminUserSearchItem {
  id: string;
  displayName: string;
  discordUsername: string | null;
  avatarUrl: string | null;
  createdAt: string;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  trophiesCount: number;
  isAdmin?: boolean;
}

export interface AdminOverviewResponse {
  server: {
    revision: string;
    uptimeSec: number;
    memoryRssMb: number;
    memoryHeapUsedMb: number;
    connectedSockets: number;
    maintenanceMode: boolean;
    disabledGames: GameId[];
    featureFlags: FeatureFlagModesMap;
    timestamp: string;
  };
  counts: {
    roomsTotal: number;
    roomsLobby: number;
    roomsPlaying: number;
    roomsFinished: number;
    roomsPublic: number;
    roomsPrivate: number;
    tournamentsTotal: number;
  };
  rooms: AdminRoomSummary[];
  tournaments: AdminTournamentSummary[];
  recentEvents: AdminActivityEvent[];
}

export interface AdminBroadcastBody {
  messageUk: string;
  severity?: NoticeSeverity;
}

export interface AdminMaintenanceBody {
  enabled: boolean;
}

export interface AdminHourlyStatPoint {
  hourBucket: string;
  peakSockets: number;
  peakRooms: number;
  roomsCreated: number;
  tournamentsCreated: number;
}

export interface AdminMatchHistoryRow {
  id: number;
  userId: string;
  playerName: string;
  gameId: GameId;
  outcome: 'win' | 'loss' | 'draw';
  source: 'room' | 'tournament';
  roomCode: string | null;
  opponents: string[];
  reasonUk: string | null;
  playedAt: string;
}

export interface AdminMatchHistoryResponse {
  items: AdminMatchHistoryRow[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface AdminUserPerGameStat {
  gameId: GameId;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  currentStreak: number;
  bestStreak: number;
}

export interface AdminUserTrophy {
  id: number;
  gameId: GameId;
  tournamentCode: string;
  playersCount: number;
  bestOf: 1 | 3 | 5;
  wonAt: string;
}

export interface AdminUserRecentMatch {
  id: number;
  gameId: GameId;
  outcome: 'win' | 'loss' | 'draw';
  source: 'room' | 'tournament';
  roomCode: string | null;
  opponents: string[];
  playedAt: string;
}

export interface AdminUserDetails {
  userId: string;
  perGameStats: AdminUserPerGameStat[];
  trophies: AdminUserTrophy[];
  recentMatches: AdminUserRecentMatch[];
}
