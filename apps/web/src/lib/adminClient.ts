'use client';

import {
  createDefaultFeatureFlagModes,
  resolveFeatureFlags,
  type FeatureFlagId,
  type FeatureFlagMode,
  type FeatureFlagModesMap,
  type GameId,
  type NoticeSeverity,
  type ParticipantRole,
  type ResolvedFeatureFlags,
  type RoomStatus,
  type TournamentBestOf,
  type TournamentGameId,
  type TournamentStatus,
} from '@boardgame/shared';
import { resolveActiveServerUrl } from '@/lib/serverUrl';
import { getCurrentAuthToken } from '@/lib/authToken';

export interface AdminActivityEvent {
  id: number;
  timestampMs: number;
  category: 'room' | 'tournament' | 'admin';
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
  isAdmin: boolean;
}

export interface AdminOverviewData {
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

export class AdminApiError extends Error {
  public readonly status: number;

  public constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getCurrentAuthToken();
  if (!token) {
    throw new AdminApiError(401, 'Увійдіть через Discord для доступу до адмін-панелі');
  }
  const baseUrl = (await resolveActiveServerUrl()).replace(/\/+$/, '');
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
  const data = (await response.json().catch(() => ({}))) as { errorUk?: string };
  if (!response.ok) {
    throw new AdminApiError(
      response.status,
      data.errorUk ?? `Помилка запиту (${response.status})`,
    );
  }
  return data as T;
}

export function fetchAdminOverview(): Promise<AdminOverviewData> {
  return adminFetch<AdminOverviewData>('/admin/overview');
}

export async function checkAdminAccess(): Promise<boolean> {
  try {
    await adminFetch<{ ok: true }>('/admin/me');
    return true;
  } catch {
    return false;
  }
}

export function closeAdminRoom(code: string): Promise<{ ok: true; code: string }> {
  return adminFetch<{ ok: true; code: string }>(`/admin/rooms/${encodeURIComponent(code)}`, {
    method: 'DELETE',
  });
}

export function closeAdminTournament(code: string): Promise<{ ok: true; code: string }> {
  return adminFetch<{ ok: true; code: string }>(
    `/admin/tournaments/${encodeURIComponent(code)}`,
    { method: 'DELETE' },
  );
}

export function sendAdminBroadcast(
  messageUk: string,
  severity: NoticeSeverity = 'warning',
): Promise<{ ok: true; roomsNotified: number; tournamentsNotified: number }> {
  return adminFetch('/admin/broadcast', {
    method: 'POST',
    body: JSON.stringify({ messageUk, severity }),
  });
}

export function setAdminMaintenance(
  enabled: boolean,
): Promise<{ ok: true; maintenanceMode: boolean }> {
  return adminFetch('/admin/maintenance', {
    method: 'POST',
    body: JSON.stringify({ enabled }),
  });
}

export function kickAdminRoomParticipant(code: string, playerId: string): Promise<{ ok: true }> {
  return adminFetch(`/admin/rooms/${encodeURIComponent(code)}/kick`, {
    method: 'POST',
    body: JSON.stringify({ playerId }),
  });
}

export function transferAdminRoomHost(code: string, playerId: string): Promise<{ ok: true }> {
  return adminFetch(`/admin/rooms/${encodeURIComponent(code)}/transfer-host`, {
    method: 'POST',
    body: JSON.stringify({ playerId }),
  });
}

export function toggleAdminGame(
  gameId: GameId,
  enabled: boolean,
): Promise<{ ok: true; gameId: GameId; disabled: boolean; disabledGames: GameId[] }> {
  return adminFetch(`/admin/games/${encodeURIComponent(gameId)}/toggle`, {
    method: 'POST',
    body: JSON.stringify({ enabled }),
  });
}

export function searchAdminUsers(
  query: string,
): Promise<{ ok: true; users: AdminUserSearchItem[] }> {
  const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
  return adminFetch(`/admin/users${qs}`);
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

export function fetchAdminUserDetails(
  userId: string,
): Promise<{ ok: true; details: AdminUserDetails }> {
  return adminFetch(`/admin/users/${encodeURIComponent(userId)}`);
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

export interface AdminMatchHistoryData {
  items: AdminMatchHistoryRow[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export function fetchAdminMatchHistory(params: {
  page: number;
  pageSize?: number;
  gameId?: GameId | '';
}): Promise<{ ok: true } & AdminMatchHistoryData> {
  const search = new URLSearchParams();
  search.set('page', String(params.page));
  search.set('pageSize', String(params.pageSize ?? 50));
  if (params.gameId) {
    search.set('gameId', params.gameId);
  }
  return adminFetch(`/admin/history?${search.toString()}`);
}

export type AdminStatsRange = '24h' | '7d' | '30d' | 'all';

export function fetchAdminStats(
  range: AdminStatsRange,
): Promise<{ ok: true; range: AdminStatsRange; points: AdminHourlyStatPoint[] }> {
  return adminFetch(`/admin/stats?range=${encodeURIComponent(range)}`);
}

export interface AdminTrafficBucket {
  label: string;
  count: number;
}

export type AdminErrorStatus = 'active' | 'resolved' | 'suppressed';
export type AdminErrorStatusFilter = 'active' | 'resolved' | 'all';
export type AdminErrorEnvironment = 'local' | 'prod' | 'mixed' | 'unknown';

export interface AdminErrorItem {
  id: string | null;
  type: string | null;
  message: string;
  status: AdminErrorStatus;
  count: number;
  users: number;
  lastSeen: string;
  firstSeen: string | null;
  pathname: string | null;
  hosts: string[];
  environment: AdminErrorEnvironment;
  posthogUrl: string | null;
}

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

export interface AdminTrafficData {
  configured: boolean;
  range: '24h' | '7d' | '30d';
  pageviews: number;
  uniqueVisitors: number;
  returningVisitors: number;
  referrers: AdminTrafficBucket[];
  utmSources: AdminTrafficBucket[];
  topPages: AdminTrafficBucket[];
  countries: AdminTrafficBucket[];
  devices: AdminTrafficBucket[];
  browsers: AdminTrafficBucket[];
  osList: AdminTrafficBucket[];
  recentErrors: AdminErrorItem[];
  errorUk?: string;
}

export function fetchAdminTraffic(
  range: '24h' | '7d' | '30d',
  errorStatus: AdminErrorStatusFilter = 'active',
): Promise<{ ok: true } & AdminTrafficData> {
  const qs = new URLSearchParams({ range, errorStatus });
  return adminFetch(`/admin/traffic?${qs.toString()}`);
}

export function updateAdminPostHogErrorStatus(
  issueId: string,
  status: AdminErrorStatus,
): Promise<{ ok: true; issueId: string; status: AdminErrorStatus }> {
  return adminFetch(`/admin/errors/posthog/${encodeURIComponent(issueId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function fetchAdminServerErrors(): Promise<{ ok: true; errors: AdminServerErrorEntry[] }> {
  return adminFetch('/admin/errors/server');
}

export function clearAdminServerErrors(): Promise<{ ok: true }> {
  return adminFetch('/admin/errors/server', { method: 'DELETE' });
}

export interface AdminMissingCityItem {
  normalized: string;
  rawExamples: string[];
  count: number;
  lastScope: 'world' | 'ukraine';
  lastRequiredLetter: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface AdminApproveCityPayload {
  nameUk: string;
  countryCode?: string;
  population?: number;
  aliases?: string[];
}

export function fetchAdminMissingCities(): Promise<{ ok: true; items: AdminMissingCityItem[] }> {
  return adminFetch('/admin/cities/missing');
}

export function approveAdminCity(
  payload: AdminApproveCityPayload,
): Promise<{ ok: true; city: { id: string; nameUk: string; countryCode: string; population: number } }> {
  return adminFetch('/admin/cities/approve', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function dismissAdminMissingCity(
  normalized: string,
): Promise<{ ok: true; removed: boolean }> {
  return adminFetch('/admin/cities/missing', {
    method: 'DELETE',
    body: JSON.stringify({ normalized }),
  });
}

export interface AdminCityLookupResult {
  nameUk: string;
  countryCode: string;
  population: number;
  descriptionUk: string | null;
  aliases: string[];
  wikidataId: string;
}

export function lookupAdminCity(
  query: string,
): Promise<{ ok: true; result: AdminCityLookupResult | null }> {
  return adminFetch(`/admin/cities/lookup?q=${encodeURIComponent(query)}`);
}

export function updateAdminFeatureFlag(
  flagId: FeatureFlagId,
  mode: FeatureFlagMode,
): Promise<{
  ok: true;
  flagId: FeatureFlagId;
  mode: FeatureFlagMode;
  featureFlags: FeatureFlagModesMap;
}> {
  return adminFetch(`/admin/features/${encodeURIComponent(flagId)}`, {
    method: 'POST',
    body: JSON.stringify({ mode }),
  });
}

export interface ClientFeaturesResponse {
  isAdmin: boolean;
  flags: ResolvedFeatureFlags;
}

export async function fetchClientFeatures(): Promise<ClientFeaturesResponse> {
  const fallback: ClientFeaturesResponse = {
    isAdmin: false,
    flags: resolveFeatureFlags(createDefaultFeatureFlagModes(), false),
  };
  try {
    const baseUrl = await resolveActiveServerUrl();
    const token = getCurrentAuthToken();
    const headers: Record<string, string> = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    const response = await fetch(`${baseUrl}/features`, {
      headers,
      cache: 'no-store',
    });
    if (!response.ok) {
      return fallback;
    }
    const data = (await response.json()) as Partial<ClientFeaturesResponse>;
    return {
      isAdmin: Boolean(data.isAdmin),
      flags: data.flags ?? fallback.flags,
    };
  } catch {
    return fallback;
  }
}
