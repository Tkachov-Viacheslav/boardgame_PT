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
import {
  createDefaultFeatureFlagModes,
  getAvatarFrameById,
  resolveFeatureFlags,
  type AvatarFrameId,
  type FeatureFlagId,
  type ResolvedFeatureFlags,
} from '@boardgame/shared';
import { DEFAULT_PET_ID, isValidPetId, type PetId } from '@/components/pet/petCatalog';
import {
  DEFAULT_PET_PREFERENCES,
  normalizePetPreferences,
  readPetPreferences,
  writePetPreferences,
  type PetPreferences,
} from '@/components/pet/petPreferences';
import { fetchClientFeatures } from '@/lib/adminClient';
import { setCurrentAuthToken } from '@/lib/authToken';
import {
  getStoredNickname,
  getStoredPetId,
  setStoredNickname,
  setStoredPetId,
} from '@/lib/session';
import {
  hasStoredSupabaseSession,
  isSupabaseConfigured,
  loadSupabaseBrowserClient,
} from '@/lib/supabaseLazy';
import {
  useProfileStats,
  type MatchHistoryItem,
  type PlayerGameStat,
  type TournamentTrophy,
} from './useProfileStats';

export type { MatchHistoryItem, PlayerGameStat, TournamentTrophy };

export interface UserProfile {
  id: string;
  handle?: string | null;
  discordUsername: string | null;
  displayName: string;
  avatarUrl: string | null;
  selectedPet: PetId;
  avatarFrame: AvatarFrameId;
  petPreferences: PetPreferences;
}

export interface AuthContextValue {
  isConfigured: boolean;
  isLoading: boolean;
  isAdmin: boolean;
  featureFlags: ResolvedFeatureFlags;
  profile: UserProfile | null;
  guestNickname: string;
  selectedPet: PetId;
  avatarFrame: AvatarFrameId;
  petPreferences: PetPreferences;
  stats: PlayerGameStat[];
  matchHistory: MatchHistoryItem[];
  trophies: TournamentTrophy[];
  statsLoading: boolean;
  authErrorUk: string | null;
  signInWithDiscord: () => Promise<void>;
  signOut: () => Promise<void>;
  updateDisplayName: (rawName: string) => Promise<{ ok: boolean; errorUk?: string }>;
  updateSelectedPet: (petId: PetId) => Promise<{ ok: boolean; errorUk?: string }>;
  updateAvatarFrame: (frameId: AvatarFrameId) => Promise<{ ok: boolean; errorUk?: string }>;
  updatePetPreferences: (next: PetPreferences) => Promise<{ ok: boolean; errorUk?: string }>;
  refreshStats: () => Promise<void>;
  refreshFeatureFlags: () => Promise<void>;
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
    avatarFrame: 'none',
    petPreferences: DEFAULT_PET_PREFERENCES,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured();
  const [isLoading, setIsLoading] = useState<boolean>(configured);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [featureFlags, setFeatureFlags] = useState<ResolvedFeatureFlags>(() =>
    resolveFeatureFlags(createDefaultFeatureFlagModes(), false),
  );
  const [guestNickname, setGuestNickname] = useState<string>('');
  const [localPet, setLocalPet] = useState<PetId>(DEFAULT_PET_ID);
  const [localPetPreferences, setLocalPetPreferences] =
    useState<PetPreferences>(DEFAULT_PET_PREFERENCES);
  const [authErrorUk, setAuthErrorUk] = useState<string | null>(null);

  const {
    stats,
    matchHistory,
    trophies,
    statsLoading,
    loadStatsForUser,
    resetStats,
  } = useProfileStats();

  useEffect(() => {
    setGuestNickname(getStoredNickname());
    const storedPet = getStoredPetId();
    if (storedPet && isValidPetId(storedPet)) {
      setLocalPet(storedPet);
    }
    setLocalPetPreferences(readPetPreferences());
  }, []);

  const syncSession = useCallback(
    async (session: Session | null): Promise<void> => {
      setCurrentAuthToken(session?.access_token ?? null);
      if (!session?.user) {
        setProfile(null);
        resetStats();
        setIsLoading(false);
        return;
      }

      const fallback = fallbackProfileFromUser(session.user);
      const client = await loadSupabaseBrowserClient();
      let resolvedProfile = fallback;

      if (client) {
        const primary = await client
          .from('profiles')
          .select('id, handle, discord_username, display_name, avatar_url, selected_pet, avatar_frame, pet_preferences')
          .eq('id', session.user.id)
          .maybeSingle();

        const data = primary.error
          ? (
              await client
                .from('profiles')
                .select('id, discord_username, display_name, avatar_url, selected_pet')
                .eq('id', session.user.id)
                .maybeSingle()
            ).data
          : primary.data;

        if (data) {
          const rawPrefs =
            'pet_preferences' in data ? data.pet_preferences : readPetPreferences();
          resolvedProfile = {
            id: String(data.id),
            handle:
              'handle' in data && typeof data.handle === 'string'
                ? data.handle
                : null,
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
            avatarFrame:
              'avatar_frame' in data && typeof data.avatar_frame === 'string'
                ? getAvatarFrameById(data.avatar_frame).id
                : 'none',
            petPreferences: normalizePetPreferences(rawPrefs),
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
      setLocalPetPreferences(resolvedProfile.petPreferences);
      writePetPreferences(resolvedProfile.petPreferences);
      setIsLoading(false);
      await loadStatsForUser(session.user.id);
    },
    [loadStatsForUser, resetStats],
  );

  useEffect(() => {
    if (!configured || !hasStoredSupabaseSession()) {
      setIsLoading(false);
      return;
    }

    let active = true;
    let unsubscribe: (() => void) | null = null;

    void loadSupabaseBrowserClient().then((client) => {
      if (!active || !client) {
        if (active) setIsLoading(false);
        return;
      }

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
      unsubscribe = () => subscription.subscription.unsubscribe();
    });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [configured, syncSession]);

  const signInWithDiscord = useCallback(async (): Promise<void> => {
    setAuthErrorUk(null);
    const client = await loadSupabaseBrowserClient();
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
    const client = await loadSupabaseBrowserClient();
    if (!client) return;
    await client.auth.signOut();
    setCurrentAuthToken(null);
    setProfile(null);
    resetStats();
  }, [resetStats]);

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
      const client = await loadSupabaseBrowserClient();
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
      const client = await loadSupabaseBrowserClient();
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

  const updateAvatarFrame = useCallback(
    async (frameId: AvatarFrameId): Promise<{ ok: boolean; errorUk?: string }> => {
      const normalized = getAvatarFrameById(frameId).id;
      if (!profile) {
        return { ok: false, errorUk: 'Потрібна авторизація' };
      }
      const client = await loadSupabaseBrowserClient();
      if (!client) {
        return { ok: false, errorUk: 'Потрібна авторизація' };
      }
      const { error } = await client
        .from('profiles')
        .update({ avatar_frame: normalized, updated_at: new Date().toISOString() })
        .eq('id', profile.id);
      if (error) {
        return { ok: false, errorUk: 'Не вдалося зберегти рамку аватара' };
      }
      setProfile((prev) => (prev ? { ...prev, avatarFrame: normalized } : prev));
      return { ok: true };
    },
    [profile],
  );

  const updatePetPreferences = useCallback(
    async (next: PetPreferences): Promise<{ ok: boolean; errorUk?: string }> => {
      const normalized = normalizePetPreferences(next);
      setLocalPetPreferences(normalized);
      writePetPreferences(normalized);

      if (!profile) {
        return { ok: true };
      }

      const client = await loadSupabaseBrowserClient();
      if (!client) {
        return { ok: false, errorUk: 'Потрібна авторизація' };
      }

      const { error } = await client
        .from('profiles')
        .update({ pet_preferences: normalized, updated_at: new Date().toISOString() })
        .eq('id', profile.id);
      if (error) {
        return { ok: false, errorUk: 'Не вдалося зберегти налаштування улюбленця' };
      }
      setProfile((prev) => (prev ? { ...prev, petPreferences: normalized } : prev));
      return { ok: true };
    },
    [profile],
  );

  const refreshStats = useCallback(async (): Promise<void> => {
    if (!profile) return;
    await loadStatsForUser(profile.id);
  }, [loadStatsForUser, profile]);

  const refreshFeatureFlags = useCallback(async (): Promise<void> => {
    const res = await fetchClientFeatures();
    setIsAdmin(res.isAdmin);
    setFeatureFlags(res.flags);
  }, []);

  useEffect(() => {
    if (isLoading) return;
    let active = true;
    void fetchClientFeatures().then((res) => {
      if (!active) return;
      setIsAdmin(res.isAdmin);
      setFeatureFlags(res.flags);
    });
    return () => {
      active = false;
    };
  }, [isLoading, profile?.id]);

  const selectedPet = profile?.selectedPet ?? localPet;
  const avatarFrame: AvatarFrameId = profile?.avatarFrame ?? 'none';
  const petPreferences = profile?.petPreferences ?? localPetPreferences;

  const value = useMemo<AuthContextValue>(
    () => ({
      isConfigured: configured,
      isLoading,
      isAdmin,
      featureFlags,
      profile,
      guestNickname,
      selectedPet,
      avatarFrame,
      petPreferences,
      stats,
      matchHistory,
      trophies,
      statsLoading,
      authErrorUk,
      signInWithDiscord,
      signOut,
      updateDisplayName,
      updateSelectedPet,
      updateAvatarFrame,
      updatePetPreferences,
      refreshStats,
      refreshFeatureFlags,
    }),
    [
      authErrorUk,
      avatarFrame,
      configured,
      featureFlags,
      guestNickname,
      isAdmin,
      isLoading,
      matchHistory,
      petPreferences,
      profile,
      refreshFeatureFlags,
      refreshStats,
      selectedPet,
      signInWithDiscord,
      signOut,
      stats,
      statsLoading,
      trophies,
      updateAvatarFrame,
      updateDisplayName,
      updatePetPreferences,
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

export function useFeatureFlag(flagId: FeatureFlagId): boolean {
  const { featureFlags } = useAuth();
  return Boolean(featureFlags[flagId]);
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
