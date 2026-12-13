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
import { getStoredNickname, setStoredNickname } from '@/lib/session';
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
}

export interface PlayerGameStat {
  gameId: GameId;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface AuthContextValue {
  isConfigured: boolean;
  isLoading: boolean;
  profile: UserProfile | null;
  stats: PlayerGameStat[];
  statsLoading: boolean;
  authErrorUk: string | null;
  signInWithDiscord: () => Promise<void>;
  signOut: () => Promise<void>;
  updateDisplayName: (rawName: string) => Promise<{ ok: boolean; errorUk?: string }>;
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
  };
}

export function AuthProvider({ children }: { children: ReactNode }): JSX.Element {
  const configured = isSupabaseConfigured();
  const [isLoading, setIsLoading] = useState<boolean>(configured);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<PlayerGameStat[]>([]);
  const [statsLoading, setStatsLoading] = useState<boolean>(false);
  const [authErrorUk, setAuthErrorUk] = useState<string | null>(null);

  const loadStatsForUser = useCallback(async (userId: string): Promise<void> => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    setStatsLoading(true);
    try {
      const { data, error } = await client
        .from('player_game_stats')
        .select('game_id, games_played, wins, losses, draws')
        .eq('user_id', userId)
        .order('games_played', { ascending: false });
      if (!error && Array.isArray(data)) {
        setStats(
          data.map((row) => ({
            gameId: row.game_id as GameId,
            gamesPlayed: Number(row.games_played ?? 0),
            wins: Number(row.wins ?? 0),
            losses: Number(row.losses ?? 0),
            draws: Number(row.draws ?? 0),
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
        setIsLoading(false);
        return;
      }

      const fallback = fallbackProfileFromUser(session.user);
      const client = getSupabaseBrowserClient();
      let resolvedProfile = fallback;

      if (client) {
        const { data } = await client
          .from('profiles')
          .select('id, discord_username, display_name, avatar_url')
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
              typeof data.avatar_url === 'string' ? data.avatar_url : fallback.avatarUrl,
          };
        } else {
          await client.from('profiles').upsert({
            id: fallback.id,
            discord_username: fallback.discordUsername,
            display_name: fallback.displayName,
            avatar_url: fallback.avatarUrl,
          });
        }
      }

      setProfile(resolvedProfile);
      if (!getStoredNickname()) {
        setStoredNickname(resolvedProfile.displayName);
      }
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
      const client = getSupabaseBrowserClient();
      if (!client || !profile) {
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
      return { ok: true };
    },
    [profile],
  );

  const refreshStats = useCallback(async (): Promise<void> => {
    if (!profile) return;
    await loadStatsForUser(profile.id);
  }, [loadStatsForUser, profile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      isConfigured: configured,
      isLoading,
      profile,
      stats,
      statsLoading,
      authErrorUk,
      signInWithDiscord,
      signOut,
      updateDisplayName,
      refreshStats,
    }),
    [
      authErrorUk,
      configured,
      isLoading,
      profile,
      refreshStats,
      signInWithDiscord,
      signOut,
      stats,
      statsLoading,
      updateDisplayName,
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
