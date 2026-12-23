'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { GameId } from '@boardgame/shared';
import { DEFAULT_PET_ID, isValidPetId, type PetId } from '@/components/pet/petCatalog';
import {
  getStoredNickname,
  getStoredPetId,
  setStoredNickname,
  setStoredPetId,
} from '@/lib/session';
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
  setCurrentAuthToken,
} from '@/lib/supabaseClient';

export interface UserProfile {
  id: string;
  discordUsername: string | null;
  displayName: string;
  avatarUrl: string | null;
  selectedPet: PetId;
}

export interface PlayerGameStat {
  gameId: GameId;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  currentStreak: number;
  bestStreak: number;
}

export interface MatchHistoryItem {
  id: number;
  gameId: GameId;
  outcome: 'win' | 'loss' | 'draw';
  source: 'room' | 'tournament';
  roomCode: string | null;
  opponents: string[];
  reasonUk: string | null;
  playedAt: string;
}

export interface TournamentTrophy {
  id: number;
  gameId: GameId;
  tournamentCode: string;
  playersCount: number;
  bestOf: 1 | 3 | 5;
  wonAt: string;
}

export interface AuthContextValue {
  isConfigured: boolean;
  isLoading: boolean;
  profile: UserProfile | null;
  guestNickname: string;
  selectedPet: PetId;
  stats: PlayerGameStat[];
  matchHistory: MatchHistoryItem[];
  trophies: TournamentTrophy[];
  statsLoading: boolean;
  authErrorUk: string | null;
  signInWithDiscord: () => Promise<void>;
  signOut: () => Promise<void>;
  updateDisplayName: (rawName: string) => Promise<{ ok: boolean; errorUk?: string }>;
  updateSelectedPet: (petId: PetId) => Promise<{ ok: boolean; errorUk?: string }>;
  refreshStats: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const AUTH_RETURN_PATH_KEY = 'boardgame_auth_return_path';

function fallbackProfileFromUser(user: User): UserProfile {
  const meta = user.user_metadata ?? {};
  const customClaims =
    typeof meta.custom_claims === 'object' && meta.custom_claims !== null
      ? (meta.custom_claims as Record<string, unknown>)
      : {};
  const rawDiscordName =
    (typeof customClaims.global_name === 'string' && customClaims.global_name) ||
    (typeof meta.preferred_username === 'string' && meta.preferred_username) ||
    (typeof meta.user_name === 'string' && meta.user_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    null;
  const rawDisplay =
    rawDiscordName ||
    (typeof meta.full_name === 'string' && meta.full_name) ||
    'Гравець';
  const rawAvatar = typeof meta.avatar_url === 'string' ? meta.avatar_url.trim() : null;

  return {
    id: user.id,
    discordUsername: rawDiscordName,
    displayName: rawDisplay.trim().slice(0, 24) || 'Гравець',
    avatarUrl: rawAvatar && rawAvatar.startsWith('https://') ? rawAvatar : null,
    selectedPet: DEFAULT_PET_ID,
  };
}

export function AuthProvider({ children }: { children: ReactNode }): JSX.Element {
  const configured = isSupabaseConfigured();
  const [isLoading, setIsLoading] = useState<boolean>(configured);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [guestNickname, setGuestNickname] = useState<string>('');
  const [localPet, setLocalPet] = useState<PetId>(DEFAULT_PET_ID);
  const [stats, setStats] = useState<PlayerGameStat[]>([]);

  useEffect(() => {
    setGuestNickname(getStoredNickname());
    const storedPet = getStoredPetId();
    if (storedPet && isValidPetId(storedPet)) {
      setLocalPet(storedPet);
    }
  }, []);
  const [matchHistory, setMatchHistory] = useState<MatchHistoryItem[]>([]);
  const [trophies, setTrophies] = useState<TournamentTrophy[]>([]);
  const [statsLoading, setStatsLoading] = useState<boolean>(false);
  const [authErrorUk, setAuthErrorUk] = useState<string | null>(null);

  const loadStatsForUser = useCallback(async (userId: string): Promise<void> => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    setStatsLoading(true);
    try {
      const [statsRes, historyRes, trophiesRes] = await Promise.all([
        client
          .from('player_game_stats')
          .select('game_id, games_played, wins, losses, draws, current_streak, best_streak')
          .eq('user_id', userId)
          .order('games_played', { ascending: false }),
        client
          .from('player_match_history')
          .select('id, game_id, outcome, source, room_code, opponents, reason_uk, played_at')
          .eq('user_id', userId)
          .order('played_at', { ascending: false })
          .limit(25),
        client
          .from('player_tournament_trophies')
          .select('id, game_id, tournament_code, players_count, best_of, won_at')
          .eq('user_id', userId)
          .order('won_at', { ascending: false })
          .limit(50),
      ]);

      if (!statsRes.error && Array.isArray(statsRes.data)) {
        setStats(
          statsRes.data.map((row) => ({
            gameId: row.game_id as GameId,
            gamesPlayed: Number(row.games_played ?? 0),
            wins: Number(row.wins ?? 0),
            losses: Number(row.losses ?? 0),
            draws: Number(row.draws ?? 0),
            currentStreak: Number(row.current_streak ?? 0),
            bestStreak: Number(row.best_streak ?? 0),
          })),
        );
      } else if (statsRes.error) {
        const legacy = await client
          .from('player_game_stats')
          .select('game_id, games_played, wins, losses, draws')
          .eq('user_id', userId)
          .order('games_played', { ascending: false });
        if (!legacy.error && Array.isArray(legacy.data)) {
          setStats(
            legacy.data.map((row) => ({
              gameId: row.game_id as GameId,
              gamesPlayed: Number(row.games_played ?? 0),
              wins: Number(row.wins ?? 0),
              losses: Number(row.losses ?? 0),
              draws: Number(row.draws ?? 0),
              currentStreak: 0,
              bestStreak: 0,
            })),
          );
        }
      }

      if (!historyRes.error && Array.isArray(historyRes.data)) {
        setMatchHistory(
          historyRes.data.map((row) => ({
            id: Number(row.id),
            gameId: row.game_id as GameId,
            outcome: (row.outcome === 'win' || row.outcome === 'loss' || row.outcome === 'draw'
              ? row.outcome
              : 'loss'),
            source: row.source === 'tournament' ? 'tournament' : 'room',
            roomCode: typeof row.room_code === 'string' ? row.room_code : null,
            opponents: Array.isArray(row.opponents)
              ? row.opponents.filter((v): v is string => typeof v === 'string')
              : [],
            reasonUk: typeof row.reason_uk === 'string' ? row.reason_uk : null,
            playedAt: String(row.played_at ?? ''),
          })),
        );
      }

      if (!trophiesRes.error && Array.isArray(trophiesRes.data)) {
        setTrophies(
          trophiesRes.data.map((row) => ({
            id: Number(row.id),
            gameId: row.game_id as GameId,
            tournamentCode: String(row.tournament_code ?? ''),
            playersCount: Number(row.players_count ?? 2),
            bestOf: row.best_of === 3 || row.best_of === 5 ? row.best_of : 1,
            wonAt: String(row.won_at ?? ''),
          })),
        );
      }
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const syncSession = useCallback(
    async (session: Session | null): Promise<void> => {
      setCurrentAuthToken(session?.access_token ?? null);
      if (!session?.user) {
        setProfile(null);
        setStats([]);
        setMatchHistory([]);
        setTrophies([]);
        setIsLoading(false);
        return;
      }

      const fallback = fallbackProfileFromUser(session.user);
      const client = getSupabaseBrowserClient();
      let resolvedProfile = fallback;

      if (client) {
        const { data } = await client
          .from('profiles')
          .select('id, discord_username, display_name, avatar_url, selected_pet')
          .eq('id', session.user.id)
          .maybeSingle();

        if (data) {
          resolvedProfile = {
            id: String(data.id),
            discordUsername:
              typeof data.discord_username === 'string'
                ? data.discord_username
                : fallback.discordUsername,
            displayName:
              typeof data.display_name === 'string' && data.display_name.trim().length > 0
                ? data.display_name.trim()
                : fallback.displayName,
            avatarUrl:
              typeof data.avatar_url === 'string' && data.avatar_url.trim().startsWith('https://')
                ? data.avatar_url.trim()
                : fallback.avatarUrl,
            selectedPet: isValidPetId(data.selected_pet)
              ? data.selected_pet
              : DEFAULT_PET_ID,
          };
        } else {
          await client.from('profiles').upsert({
            id: fallback.id,
            discord_username: fallback.discordUsername,
            display_name: fallback.displayName,
            avatar_url: fallback.avatarUrl,
            selected_pet: DEFAULT_PET_ID,
          });
        }
      }

      setProfile(resolvedProfile);
      setStoredNickname(resolvedProfile.displayName);
      setGuestNickname(resolvedProfile.displayName);
      setLocalPet(resolvedProfile.selectedPet);
      setStoredPetId(resolvedProfile.selectedPet);
      setIsLoading(false);
      await loadStatsForUser(session.user.id);
    },
    [loadStatsForUser],
  );

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      setIsLoading(false);
      return;
    }

    let active = true;
    void client.auth.getSession().then(({ data }) => {
      if (active) {
        void syncSession(data.session);
      }
    });

    const { data: subscription } = client.auth.onAuthStateChange((_event, session) => {
      if (active) {
        void syncSession(session);
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [syncSession]);

  const signInWithDiscord = useCallback(async (): Promise<void> => {
    setAuthErrorUk(null);
    const client = getSupabaseBrowserClient();
    if (!client) {
      setAuthErrorUk(
        'Вхід через Discord не налаштовано: додайте NEXT_PUBLIC_SUPABASE_URL та NEXT_PUBLIC_SUPABASE_ANON_KEY.',
      );
      return;
    }
    try {
      const currentPath = `${window.location.pathname}${window.location.search}`;
      window.sessionStorage.setItem(AUTH_RETURN_PATH_KEY, currentPath || '/');
    } catch {
      // Ігноруємо обмеження sessionStorage
    }
    const redirectTo = `${window.location.origin}/auth/callback`;
    const { error } = await client.auth.signInWithOAuth({
      provider: 'discord',
      options: { redirectTo },
    });
    if (error) {
      setAuthErrorUk('Не вдалося запустити вхід через Discord. Спробуйте ще раз.');
    }
  }, []);

  const signOut = useCallback(async (): Promise<void> => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    await client.auth.signOut();
    setCurrentAuthToken(null);
    setProfile(null);
    setStats([]);
    setMatchHistory([]);
    setTrophies([]);
  }, []);

  const updateDisplayName = useCallback(
    async (rawName: string): Promise<{ ok: boolean; errorUk?: string }> => {
      const trimmed = rawName.trim();
      if (trimmed.length === 0) {
        return { ok: false, errorUk: 'Введіть відображуване імʼя' };
      }
      if (trimmed.length > 24) {
        return { ok: false, errorUk: 'Імʼя може містити щонайбільше 24 символи' };
      }
      if (!profile) {
        setStoredNickname(trimmed);
        setGuestNickname(trimmed);
        return { ok: true };
      }
      const client = getSupabaseBrowserClient();
      if (!client) {
        return { ok: false, errorUk: 'Потрібна авторизація' };
      }
      const { error } = await client
        .from('profiles')
        .update({ display_name: trimmed, updated_at: new Date().toISOString() })
        .eq('id', profile.id);
      if (error) {
        return { ok: false, errorUk: 'Не вдалося оновити імʼя профілю' };
      }
      setProfile((prev) => (prev ? { ...prev, displayName: trimmed } : prev));
      setStoredNickname(trimmed);
      setGuestNickname(trimmed);
      return { ok: true };
    },
    [profile],
  );

  const updateSelectedPet = useCallback(
    async (petId: PetId): Promise<{ ok: boolean; errorUk?: string }> => {
      if (!isValidPetId(petId)) {
        return { ok: false, errorUk: 'Невідомий улюбленець' };
      }
      if (!profile) {
        setLocalPet(petId);
        setStoredPetId(petId);
        return { ok: true };
      }
      const client = getSupabaseBrowserClient();
      if (!client) {
        return { ok: false, errorUk: 'Потрібна авторизація' };
      }
      const { error } = await client
        .from('profiles')
        .update({ selected_pet: petId, updated_at: new Date().toISOString() })
        .eq('id', profile.id);
      if (error) {
        return { ok: false, errorUk: 'Не вдалося зберегти вибір улюбленця' };
      }
      setProfile((prev) => (prev ? { ...prev, selectedPet: petId } : prev));
      setLocalPet(petId);
      setStoredPetId(petId);
      return { ok: true };
    },
    [profile],
  );

  const refreshStats = useCallback(async (): Promise<void> => {
    if (!profile) return;
    await loadStatsForUser(profile.id);
  }, [loadStatsForUser, profile]);

  const selectedPet = profile?.selectedPet ?? localPet;

  const value = useMemo<AuthContextValue>(
    () => ({
      isConfigured: configured,
      isLoading,
      profile,
      guestNickname,
      selectedPet,
      stats,
      matchHistory,
      trophies,
      statsLoading,
      authErrorUk,
      signInWithDiscord,
      signOut,
      updateDisplayName,
      updateSelectedPet,
      refreshStats,
    }),
    [
      authErrorUk,
      configured,
      guestNickname,
      isLoading,
      matchHistory,
      profile,
      refreshStats,
      selectedPet,
      signInWithDiscord,
      signOut,
      stats,
      statsLoading,
      trophies,
      updateDisplayName,
      updateSelectedPet,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

export function consumeAuthReturnPath(): string {
  if (typeof window === 'undefined') return '/';
  try {
    const raw = window.sessionStorage.getItem(AUTH_RETURN_PATH_KEY);
    window.sessionStorage.removeItem(AUTH_RETURN_PATH_KEY);
    return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';
  } catch {
    return '/';
  }
}
