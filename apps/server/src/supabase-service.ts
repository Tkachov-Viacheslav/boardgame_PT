import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { GameId } from '@boardgame/shared';
import type {
  AdminHourlyStatPoint,
  AdminMatchHistoryResponse,
  AdminUserDetails,
  AdminUserSearchItem,
} from './admin-types';

export interface VerifiedAuthUser {
  userId: string;
  avatarUrl: string | null;
}

export interface MatchStatEntry {
  userId: string;
  gameId: GameId;
  outcome: 'win' | 'loss' | 'draw';
  source?: 'room' | 'tournament';
  roomCode?: string;
  opponents?: string[];
  reasonUk?: string;
  gameConfig?: unknown;
}

export interface TournamentTrophyEntry {
  userId: string;
  gameId: GameId;
  tournamentCode: string;
  playersCount: number;
  bestOf: 1 | 3 | 5;
  gameConfig?: unknown;
}

export interface SupabaseBackendService {
  isEnabled(): boolean;
  verifyAuthToken(authToken?: string): Promise<VerifiedAuthUser | null>;
  recordMatchStats(entries: readonly MatchStatEntry[]): Promise<void>;
  recordTournamentTrophy?(entry: TournamentTrophyEntry): Promise<void>;
  searchAdminUsers?(query: string, limit?: number): Promise<AdminUserSearchItem[]>;
  recordHourlyServerStat?(entry: AdminHourlyStatPoint): Promise<void>;
  getHourlyServerStats?(rangeHours: number | null): Promise<AdminHourlyStatPoint[]>;
  listAdminMatchHistory?(params: {
    page: number;
    pageSize: number;
    gameId?: GameId;
  }): Promise<AdminMatchHistoryResponse>;
  getAdminUserDetails?(userId: string): Promise<AdminUserDetails | null>;
  getRuntimeSetting?<T = unknown>(key: string): Promise<T | null>;
  setRuntimeSetting?(key: string, value: unknown): Promise<void>;
}

function extractAvatarUrl(userMetadata: unknown): string | null {
  if (!userMetadata || typeof userMetadata !== 'object') {
    return null;
  }
  const raw = Reflect.get(userMetadata, 'avatar_url');
  if (typeof raw !== 'string') {
    return null;
  }
  const trimmed = raw.trim();
  return trimmed.startsWith('https://') ? trimmed : null;
}

export function createSupabaseBackendService(env: NodeJS.ProcessEnv = process.env): SupabaseBackendService {
  const url = env.SUPABASE_URL?.trim();
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const anonKey = env.SUPABASE_ANON_KEY?.trim();
  const key = serviceRoleKey || anonKey;

  const client: SupabaseClient | null =
    url && key
      ? createClient(url, key, {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
          },
        })
      : null;

  const canWriteStats = Boolean(client && serviceRoleKey);
  const AUTH_VERIFY_TIMEOUT_MS = 4_000;

  function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Timeout after ${timeoutMs}ms`));
      }, timeoutMs);
      timer.unref?.();

      promise.then(
        (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        (err: unknown) => {
          clearTimeout(timer);
          reject(err);
        },
      );
    });
  }

  return {
    isEnabled(): boolean {
      return client !== null;
    },

    async verifyAuthToken(authToken?: string): Promise<VerifiedAuthUser | null> {
      if (!client || !authToken) {
        return null;
      }
      const trimmed = authToken.trim();
      if (!trimmed) {
        return null;
      }
      try {
        const { data, error } = await withTimeout(
          client.auth.getUser(trimmed),
          AUTH_VERIFY_TIMEOUT_MS,
        );
        if (error || !data.user) {
          return null;
        }
        return {
          userId: data.user.id,
          avatarUrl: extractAvatarUrl(data.user.user_metadata),
        };
      } catch (err: unknown) {
        console.warn(
          JSON.stringify({
            severity: 'WARNING',
            message: 'Supabase auth token verification failed',
            errorMessage: err instanceof Error ? err.message.slice(0, 200) : 'Unknown error',
          }),
        );
        return null;
      }
    },

    async recordMatchStats(entries: readonly MatchStatEntry[]): Promise<void> {
      if (!canWriteStats || !client || entries.length === 0) {
        return;
      }
      await Promise.all(
        entries.map(async (entry) => {
          try {
            const basePayload = {
              p_user_id: entry.userId,
              p_game_id: entry.gameId,
              p_outcome: entry.outcome,
              p_source: entry.source ?? 'room',
              p_room_code: entry.roomCode ?? null,
              p_opponents: entry.opponents ?? [],
              p_reason_uk: entry.reasonUk ?? null,
            };
            const hasGameConfig = entry.gameConfig !== undefined && entry.gameConfig !== null;
            let { error } = await withTimeout(
              Promise.resolve(
                client.rpc(
                  'record_player_match_result',
                  hasGameConfig
                    ? { ...basePayload, p_game_config: entry.gameConfig }
                    : basePayload,
                ),
              ),
              AUTH_VERIFY_TIMEOUT_MS,
            );
            if (error && hasGameConfig) {
              const missingExtendedRpc =
                error.code === '42883' ||
                error.code === 'PGRST202' ||
                error.message.includes('record_player_match_result');
              if (missingExtendedRpc) {
                const legacyRes = await withTimeout(
                  Promise.resolve(client.rpc('record_player_match_result', basePayload)),
                  AUTH_VERIFY_TIMEOUT_MS,
                );
                error = legacyRes.error;
              }
            }
            if (error) {
              const missingRpc =
                error.code === '42883' ||
                error.code === 'PGRST202' ||
                error.message.includes('record_player_match_result');
              if (missingRpc) {
                const fallback = await withTimeout(
                  Promise.resolve(
                    client.rpc('increment_player_game_stat', {
                      p_user_id: entry.userId,
                      p_game_id: entry.gameId,
                      p_outcome: entry.outcome,
                    }),
                  ),
                  AUTH_VERIFY_TIMEOUT_MS,
                );
                if (!fallback.error) {
                  return;
                }
              }
              console.warn(
                JSON.stringify({
                  severity: 'WARNING',
                  message: 'Failed to record player game stat',
                  gameId: entry.gameId,
                  errorMessage: error.message.slice(0, 200),
                }),
              );
            }
          } catch (err: unknown) {
            console.warn(
              JSON.stringify({
                severity: 'WARNING',
                message: 'Unexpected error recording player game stat',
                gameId: entry.gameId,
                errorMessage: err instanceof Error ? err.message.slice(0, 200) : 'Unknown error',
              }),
            );
          }
        }),
      );
    },

    async recordTournamentTrophy(entry: TournamentTrophyEntry): Promise<void> {
      if (!canWriteStats || !client) {
        return;
      }
      try {
        const basePayload = {
          p_user_id: entry.userId,
          p_game_id: entry.gameId,
          p_tournament_code: entry.tournamentCode,
          p_players_count: entry.playersCount,
          p_best_of: entry.bestOf,
        };
        const hasGameConfig = entry.gameConfig !== undefined && entry.gameConfig !== null;
        let { error } = await withTimeout(
          Promise.resolve(
            client.rpc(
              'record_tournament_trophy',
              hasGameConfig ? { ...basePayload, p_game_config: entry.gameConfig } : basePayload,
            ),
          ),
          AUTH_VERIFY_TIMEOUT_MS,
        );
        if (error && hasGameConfig) {
          const missingExtendedRpc =
            error.code === '42883' ||
            error.code === 'PGRST202' ||
            error.message.includes('record_tournament_trophy');
          if (missingExtendedRpc) {
            const legacyRes = await withTimeout(
              Promise.resolve(client.rpc('record_tournament_trophy', basePayload)),
              AUTH_VERIFY_TIMEOUT_MS,
            );
            error = legacyRes.error;
          }
        }
        if (error) {
          console.warn(
            JSON.stringify({
              severity: 'WARNING',
              message: 'Failed to record tournament trophy',
              gameId: entry.gameId,
              errorMessage: error.message.slice(0, 200),
            }),
          );
        }
      } catch (err: unknown) {
        console.warn(
          JSON.stringify({
            severity: 'WARNING',
            message: 'Unexpected error recording tournament trophy',
            gameId: entry.gameId,
            errorMessage: err instanceof Error ? err.message.slice(0, 200) : 'Unknown error',
          }),
        );
      }
    },

    async searchAdminUsers(query: string, limit = 100): Promise<AdminUserSearchItem[]> {
      if (!client) {
        return [];
      }
      const trimmed = query.trim().replace(/[%_,()]/g, '');
      let profilesQuery = client
        .from('profiles')
        .select('id, display_name, discord_username, avatar_url, created_at')
        .order('created_at', { ascending: false });

      if (trimmed.length > 0) {
        profilesQuery = profilesQuery.or(
          `display_name.ilike.%${trimmed}%,discord_username.ilike.%${trimmed}%`,
        );
      }

      if (typeof limit === 'number' && limit > 0) {
        profilesQuery = profilesQuery.limit(limit);
      }

      const { data: profiles, error: profilesError } = await profilesQuery;
      if (profilesError || !profiles || profiles.length === 0) {
        return [];
      }

      const userIds = profiles.map((p) => String(p.id));
      const [statsRes, trophiesRes] = await Promise.all([
        client
          .from('player_game_stats')
          .select('user_id, games_played, wins, losses, draws')
          .in('user_id', userIds),
        client
          .from('player_tournament_trophies')
          .select('user_id')
          .in('user_id', userIds),
      ]);

      const statsMap = new Map<
        string,
        { gamesPlayed: number; wins: number; losses: number; draws: number }
      >();
      for (const row of statsRes.data ?? []) {
        const uid = String(row.user_id);
        const prev = statsMap.get(uid) ?? { gamesPlayed: 0, wins: 0, losses: 0, draws: 0 };
        statsMap.set(uid, {
          gamesPlayed: prev.gamesPlayed + Number(row.games_played ?? 0),
          wins: prev.wins + Number(row.wins ?? 0),
          losses: prev.losses + Number(row.losses ?? 0),
          draws: prev.draws + Number(row.draws ?? 0),
        });
      }

      const trophyCounts = new Map<string, number>();
      for (const row of trophiesRes.data ?? []) {
        const uid = String(row.user_id);
        trophyCounts.set(uid, (trophyCounts.get(uid) ?? 0) + 1);
      }

      return profiles.map((p) => {
        const uid = String(p.id);
        const st = statsMap.get(uid) ?? { gamesPlayed: 0, wins: 0, losses: 0, draws: 0 };
        return {
          id: uid,
          displayName: String(p.display_name ?? 'Гравець'),
          discordUsername: typeof p.discord_username === 'string' ? p.discord_username : null,
          avatarUrl: typeof p.avatar_url === 'string' ? p.avatar_url : null,
          createdAt: String(p.created_at ?? ''),
          gamesPlayed: st.gamesPlayed,
          wins: st.wins,
          losses: st.losses,
          draws: st.draws,
          trophiesCount: trophyCounts.get(uid) ?? 0,
        };
      });
    },

    async recordHourlyServerStat(entry: AdminHourlyStatPoint): Promise<void> {
      if (!canWriteStats || !client) {
        return;
      }
      try {
        const { error } = await withTimeout(
          Promise.resolve(
            client.rpc('upsert_server_hourly_stat', {
              p_hour_bucket: entry.hourBucket,
              p_peak_sockets: entry.peakSockets,
              p_peak_rooms: entry.peakRooms,
              p_rooms_created: entry.roomsCreated,
              p_tournaments_created: entry.tournamentsCreated,
            }),
          ),
          AUTH_VERIFY_TIMEOUT_MS,
        );
        if (error) {
          console.warn(
            JSON.stringify({
              severity: 'WARNING',
              message: 'Failed to record hourly server stat',
              errorMessage: error.message.slice(0, 200),
            }),
          );
        }
      } catch {
        // Ігноруємо збій запису метрик, щоб не впливати на гру
      }
    },

    async getHourlyServerStats(rangeHours: number | null): Promise<AdminHourlyStatPoint[]> {
      if (!client) {
        return [];
      }
      let query = client
        .from('server_hourly_stats')
        .select('hour_bucket, peak_sockets, peak_rooms, rooms_created, tournaments_created')
        .order('hour_bucket', { ascending: true });

      if (rangeHours !== null && rangeHours > 0) {
        const since = new Date(Date.now() - rangeHours * 3600_000).toISOString();
        query = query.gte('hour_bucket', since);
      }

      const { data, error } = await query.limit(2000);
      if (error || !data) {
        return [];
      }
      return data.map((row) => ({
        hourBucket: String(row.hour_bucket),
        peakSockets: Number(row.peak_sockets ?? 0),
        peakRooms: Number(row.peak_rooms ?? 0),
        roomsCreated: Number(row.rooms_created ?? 0),
        tournamentsCreated: Number(row.tournaments_created ?? 0),
      }));
    },

    async listAdminMatchHistory(params: {
      page: number;
      pageSize: number;
      gameId?: GameId;
    }): Promise<AdminMatchHistoryResponse> {
      const page = Math.max(1, params.page);
      const pageSize = Math.min(Math.max(10, params.pageSize), 100);
      if (!client) {
        return { items: [], page, pageSize, total: 0, totalPages: 0 };
      }

      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      let query = client
        .from('player_match_history')
        .select(
          'id, user_id, game_id, outcome, source, room_code, opponents, reason_uk, played_at',
          { count: 'exact' },
        )
        .order('played_at', { ascending: false })
        .range(from, to);

      if (params.gameId) {
        query = query.eq('game_id', params.gameId);
      }

      const { data, count, error } = await query;
      if (error || !data) {
        return { items: [], page, pageSize, total: 0, totalPages: 0 };
      }

      const userIds = Array.from(new Set(data.map((row) => String(row.user_id))));
      const namesMap = new Map<string, string>();
      if (userIds.length > 0) {
        const { data: profiles } = await client
          .from('profiles')
          .select('id, display_name')
          .in('id', userIds);
        for (const p of profiles ?? []) {
          namesMap.set(String(p.id), String(p.display_name ?? 'Гравець'));
        }
      }

      const total = count ?? data.length;
      return {
        items: data.map((row) => {
          const uid = String(row.user_id);
          return {
            id: Number(row.id),
            userId: uid,
            playerName: namesMap.get(uid) ?? 'Гравець',
            gameId: row.game_id as GameId,
            outcome: row.outcome as 'win' | 'loss' | 'draw',
            source: (row.source === 'tournament' ? 'tournament' : 'room') as 'room' | 'tournament',
            roomCode: typeof row.room_code === 'string' ? row.room_code : null,
            opponents: Array.isArray(row.opponents) ? row.opponents.map(String) : [],
            reasonUk: typeof row.reason_uk === 'string' ? row.reason_uk : null,
            playedAt: String(row.played_at),
          };
        }),
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      };
    },

    async getAdminUserDetails(userId: string): Promise<AdminUserDetails | null> {
      if (!client || !userId.trim()) {
        return null;
      }
      const [statsRes, trophiesRes, matchesRes] = await Promise.all([
        client
          .from('player_game_stats')
          .select('game_id, games_played, wins, losses, draws, current_streak, best_streak')
          .eq('user_id', userId)
          .order('games_played', { ascending: false }),
        client
          .from('player_tournament_trophies')
          .select('id, game_id, tournament_code, players_count, best_of, won_at')
          .eq('user_id', userId)
          .order('won_at', { ascending: false })
          .limit(20),
        client
          .from('player_match_history')
          .select('id, game_id, outcome, source, room_code, opponents, played_at')
          .eq('user_id', userId)
          .order('played_at', { ascending: false })
          .limit(15),
      ]);

      return {
        userId,
        perGameStats: (statsRes.data ?? []).map((row) => ({
          gameId: row.game_id as GameId,
          gamesPlayed: Number(row.games_played ?? 0),
          wins: Number(row.wins ?? 0),
          losses: Number(row.losses ?? 0),
          draws: Number(row.draws ?? 0),
          currentStreak: Number(row.current_streak ?? 0),
          bestStreak: Number(row.best_streak ?? 0),
        })),
        trophies: (trophiesRes.data ?? []).map((row) => ({
          id: Number(row.id),
          gameId: row.game_id as GameId,
          tournamentCode: String(row.tournament_code ?? ''),
          playersCount: Number(row.players_count ?? 0),
          bestOf: (Number(row.best_of) === 3 ? 3 : Number(row.best_of) === 5 ? 5 : 1) as 1 | 3 | 5,
          wonAt: String(row.won_at ?? ''),
        })),
        recentMatches: (matchesRes.data ?? []).map((row) => ({
          id: Number(row.id),
          gameId: row.game_id as GameId,
          outcome: row.outcome as 'win' | 'loss' | 'draw',
          source: (row.source === 'tournament' ? 'tournament' : 'room') as 'room' | 'tournament',
          roomCode: typeof row.room_code === 'string' ? row.room_code : null,
          opponents: Array.isArray(row.opponents) ? row.opponents.map(String) : [],
          playedAt: String(row.played_at ?? ''),
        })),
      };
    },

    async getRuntimeSetting<T = unknown>(key: string): Promise<T | null> {
      if (!client || !canWriteStats) {
        return null;
      }
      try {
        const { data, error } = await withTimeout(
          Promise.resolve(
            client
              .from('app_runtime_settings')
              .select('value')
              .eq('key', key)
              .maybeSingle(),
          ),
          AUTH_VERIFY_TIMEOUT_MS,
        );
        if (error || !data) {
          return null;
        }
        return (data.value as T) ?? null;
      } catch {
        return null;
      }
    },

    async setRuntimeSetting(key: string, value: unknown): Promise<void> {
      if (!client || !canWriteStats) {
        return;
      }
      try {
        await withTimeout(
          Promise.resolve(
            client
              .from('app_runtime_settings')
              .upsert(
                { key, value, updated_at: new Date().toISOString() },
                { onConflict: 'key' },
              ),
          ),
          AUTH_VERIFY_TIMEOUT_MS,
        );
      } catch {
        // Збій запису в БД не має блокувати роботу RAM-сервера
      }
    },
  };
}
