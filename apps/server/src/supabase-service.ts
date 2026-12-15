import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { GameId } from '@boardgame/shared';

export interface VerifiedAuthUser {
  userId: string;
  avatarUrl: string | null;
}

export interface MatchStatEntry {
  userId: string;
  gameId: GameId;
  outcome: 'win' | 'loss' | 'draw';
}

export interface SupabaseBackendService {
  isEnabled(): boolean;
  verifyAuthToken(authToken?: string): Promise<VerifiedAuthUser | null>;
  recordMatchStats(entries: readonly MatchStatEntry[]): Promise<void>;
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
            const { error } = await client.rpc('increment_player_game_stat', {
              p_user_id: entry.userId,
              p_game_id: entry.gameId,
              p_outcome: entry.outcome,
            });
            if (error) {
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
  };
}
