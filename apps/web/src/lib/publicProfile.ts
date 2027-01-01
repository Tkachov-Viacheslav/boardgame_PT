import type { GameId } from '@boardgame/shared';
import type {
  MatchHistoryItem,
  PlayerGameStat,
  TournamentTrophy,
} from '@/components/auth/useProfileStats';
import { loadSupabaseBrowserClient } from './supabaseLazy';

export interface PublicProfileHeader {
  id: string;
  handle: string | null;
  discordUsername: string | null;
  displayName: string;
  avatarUrl: string | null;
  selectedPet: string | null;
  createdAt: string;
}

export interface PublicProfileData {
  profile: PublicProfileHeader;
  stats: PlayerGameStat[];
  matchHistory: MatchHistoryItem[];
  trophies: TournamentTrophy[];
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value.trim());
}

export function buildPublicProfilePath(handleOrId: string): string {
  return `/u/${encodeURIComponent(handleOrId.trim())}`;
}

function mapStatsRows(rows: readonly Record<string, unknown>[]): PlayerGameStat[] {
  return rows.map((row) => ({
    gameId: row.game_id as GameId,
    gamesPlayed: Number(row.games_played ?? 0),
    wins: Number(row.wins ?? 0),
    losses: Number(row.losses ?? 0),
    draws: Number(row.draws ?? 0),
    currentStreak: Number(row.current_streak ?? 0),
    bestStreak: Number(row.best_streak ?? 0),
  }));
}

function normalizeGameConfig(value: unknown): Record<string, unknown> | null {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function mapHistoryRows(rows: readonly Record<string, unknown>[]): MatchHistoryItem[] {
  return rows.map((row) => ({
    id: Number(row.id),
    gameId: row.game_id as GameId,
    outcome:
      row.outcome === 'win' || row.outcome === 'loss' || row.outcome === 'draw'
        ? row.outcome
        : 'loss',
    source: row.source === 'tournament' ? 'tournament' : 'room',
    roomCode: typeof row.room_code === 'string' ? row.room_code : null,
    opponents: Array.isArray(row.opponents)
      ? row.opponents.filter((v): v is string => typeof v === 'string')
      : [],
    reasonUk: typeof row.reason_uk === 'string' ? row.reason_uk : null,
    gameConfig: normalizeGameConfig(row.game_config),
    playedAt: String(row.played_at ?? ''),
  }));
}

function mapTrophyRows(rows: readonly Record<string, unknown>[]): TournamentTrophy[] {
  return rows.map((row) => ({
    id: Number(row.id),
    gameId: row.game_id as GameId,
    tournamentCode: String(row.tournament_code ?? ''),
    playersCount: Number(row.players_count ?? 2),
    bestOf: row.best_of === 3 || row.best_of === 5 ? row.best_of : 1,
    gameConfig: normalizeGameConfig(row.game_config),
    wonAt: String(row.won_at ?? ''),
  }));
}

function mapProfileRow(row: Record<string, unknown>): PublicProfileHeader {
  return {
    id: String(row.id),
    handle: typeof row.handle === 'string' ? row.handle : null,
    discordUsername: typeof row.discord_username === 'string' ? row.discord_username : null,
    displayName: typeof row.display_name === 'string' ? row.display_name : 'Гравець',
    avatarUrl: typeof row.avatar_url === 'string' ? row.avatar_url : null,
    selectedPet: typeof row.selected_pet === 'string' ? row.selected_pet : null,
    createdAt: String(row.created_at ?? ''),
  };
}

export async function fetchPublicProfileClient(
  handleOrId: string,
): Promise<PublicProfileData | null> {
  const trimmed = handleOrId.trim();
  if (!trimmed) return null;

  const client = await loadSupabaseBrowserClient();
  if (!client) return null;

  const selectCols = 'id, handle, discord_username, display_name, avatar_url, selected_pet, created_at';

  let profileRes = isUuid(trimmed)
    ? await client.from('profiles').select(selectCols).eq('id', trimmed).maybeSingle()
    : await client.from('profiles').select(selectCols).ilike('handle', trimmed).limit(1).maybeSingle();

  if (!isUuid(trimmed) && (profileRes.error || !profileRes.data)) {
    profileRes = await client
      .from('profiles')
      .select(selectCols)
      .ilike('discord_username', trimmed)
      .limit(1)
      .maybeSingle();
  }

  if (profileRes.error || !profileRes.data) return null;
  const profile = mapProfileRow(profileRes.data as Record<string, unknown>);

  const [statsRes, historyResInitial, trophiesResInitial] = await Promise.all([
    client
      .from('player_game_stats')
      .select('game_id, games_played, wins, losses, draws, current_streak, best_streak')
      .eq('user_id', profile.id)
      .order('games_played', { ascending: false }),
    client
      .from('player_match_history')
      .select('id, game_id, outcome, source, room_code, opponents, reason_uk, game_config, played_at')
      .eq('user_id', profile.id)
      .order('played_at', { ascending: false })
      .limit(25),
    client
      .from('player_tournament_trophies')
      .select('id, game_id, tournament_code, players_count, best_of, game_config, won_at')
      .eq('user_id', profile.id)
      .order('won_at', { ascending: false })
      .limit(50),
  ]);

  const historyRes = historyResInitial.error
    ? await client
        .from('player_match_history')
        .select('id, game_id, outcome, source, room_code, opponents, reason_uk, played_at')
        .eq('user_id', profile.id)
        .order('played_at', { ascending: false })
        .limit(25)
    : historyResInitial;

  const trophiesRes = trophiesResInitial.error
    ? await client
        .from('player_tournament_trophies')
        .select('id, game_id, tournament_code, players_count, best_of, won_at')
        .eq('user_id', profile.id)
        .order('won_at', { ascending: false })
        .limit(50)
    : trophiesResInitial;

  return {
    profile,
    stats:
      !statsRes.error && Array.isArray(statsRes.data)
        ? mapStatsRows(statsRes.data as Record<string, unknown>[])
        : [],
    matchHistory:
      !historyRes.error && Array.isArray(historyRes.data)
        ? mapHistoryRows(historyRes.data as Record<string, unknown>[])
        : [],
    trophies:
      !trophiesRes.error && Array.isArray(trophiesRes.data)
        ? mapTrophyRows(trophiesRes.data as Record<string, unknown>[])
        : [],
  };
}

async function fetchSupabaseRest<T>(path: string): Promise<T | null> {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!baseUrl || !anonKey) return null;

  try {
    const res = await fetch(`${baseUrl}/rest/v1/${path}`, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
        Accept: 'application/json',
      },
      next: { revalidate: 30 },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchPublicProfileServer(
  handleOrId: string,
): Promise<PublicProfileData | null> {
  const trimmed = decodeURIComponent(handleOrId).trim();
  if (!trimmed) return null;

  const selectCols = 'id,handle,discord_username,display_name,avatar_url,selected_pet,created_at';
  let profileRows = isUuid(trimmed)
    ? await fetchSupabaseRest<Record<string, unknown>[]>(
        `profiles?select=${selectCols}&id=eq.${encodeURIComponent(trimmed)}&limit=1`,
      )
    : await fetchSupabaseRest<Record<string, unknown>[]>(
        `profiles?select=${selectCols}&handle=ilike.${encodeURIComponent(trimmed)}&limit=1`,
      );

  if (!isUuid(trimmed) && (!profileRows || profileRows.length === 0)) {
    profileRows = await fetchSupabaseRest<Record<string, unknown>[]>(
      `profiles?select=${selectCols}&discord_username=ilike.${encodeURIComponent(trimmed)}&limit=1`,
    );
  }
  const first = profileRows?.[0];
  if (!first) return null;

  const profile = mapProfileRow(first);
  const uid = encodeURIComponent(profile.id);

  const [statsRows, historyRowsInitial, trophiesRowsInitial] = await Promise.all([
    fetchSupabaseRest<Record<string, unknown>[]>(
      `player_game_stats?select=game_id,games_played,wins,losses,draws,current_streak,best_streak&user_id=eq.${uid}&order=games_played.desc`,
    ),
    fetchSupabaseRest<Record<string, unknown>[]>(
      `player_match_history?select=id,game_id,outcome,source,room_code,opponents,reason_uk,game_config,played_at&user_id=eq.${uid}&order=played_at.desc&limit=25`,
    ),
    fetchSupabaseRest<Record<string, unknown>[]>(
      `player_tournament_trophies?select=id,game_id,tournament_code,players_count,best_of,game_config,won_at&user_id=eq.${uid}&order=won_at.desc&limit=50`,
    ),
  ]);

  const historyRows =
    historyRowsInitial ??
    (await fetchSupabaseRest<Record<string, unknown>[]>(
      `player_match_history?select=id,game_id,outcome,source,room_code,opponents,reason_uk,played_at&user_id=eq.${uid}&order=played_at.desc&limit=25`,
    ));

  const trophiesRows =
    trophiesRowsInitial ??
    (await fetchSupabaseRest<Record<string, unknown>[]>(
      `player_tournament_trophies?select=id,game_id,tournament_code,players_count,best_of,won_at&user_id=eq.${uid}&order=won_at.desc&limit=50`,
    ));

  return {
    profile,
    stats: Array.isArray(statsRows) ? mapStatsRows(statsRows) : [],
    matchHistory: Array.isArray(historyRows) ? mapHistoryRows(historyRows) : [],
    trophies: Array.isArray(trophiesRows) ? mapTrophyRows(trophiesRows) : [],
  };
}
