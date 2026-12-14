'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  applyThemeToDocument,
  getThemePreference,
  resolveTheme,
  setThemePreference,
  subscribeSystemThemeChange,
  subscribeTheme,
  type ResolvedTheme,
  type ThemePreference,
} from '@/lib/theme';

export interface ThemeState {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  mounted: boolean;
  setPreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
}

export function useTheme(): ThemeState {
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('light');
  const [mounted, setMounted] = useState<boolean>(false);

  useEffect(() => {
    const syncState = (nextPref: ThemePreference): void => {
      const nextResolved = resolveTheme(nextPref);
      setPreferenceState(nextPref);
      setResolvedTheme(nextResolved);
      applyThemeToDocument(nextResolved);
    };

    syncState(getThemePreference());
    setMounted(true);

    const unsubscribeTheme = subscribeTheme(syncState);
    const unsubscribeSystem = subscribeSystemThemeChange(() => {
      const currentPref = getThemePreference();
      if (currentPref === 'system') {
        syncState(currentPref);
      }
    });

    return () => {
      unsubscribeTheme();
      unsubscribeSystem();
    };
  }, []);

  const setPreference = useCallback((nextPref: ThemePreference): void => {
    setThemePreference(nextPref);
  }, []);

  const toggleTheme = useCallback((): void => {
    const currentResolved = resolveTheme(getThemePreference());
    setThemePreference(currentResolved === 'dark' ? 'light' : 'dark');
  }, []);

  return {
    preference,
    resolvedTheme,
    mounted,
    setPreference,
    toggleTheme,
  };
}
