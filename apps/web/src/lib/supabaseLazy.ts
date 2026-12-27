'use client';

import type { SupabaseClient } from '@supabase/supabase-js';

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
  );
}

export function hasStoredSupabaseSession(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const search = window.location.search;
  const hash = window.location.hash;
  if (
    search.includes('code=') ||
    hash.includes('access_token=') ||
    hash.includes('refresh_token=')
  ) {
    return true;
  }
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

export async function loadSupabaseBrowserClient(): Promise<SupabaseClient | null> {
  if (!isSupabaseConfigured() || typeof window === 'undefined') {
    return null;
  }
  const mod = await import('./supabaseClient');
  return mod.getSupabaseBrowserClient();
}
