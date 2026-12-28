'use client';

import { useCallback, useEffect, useState } from 'react';
import type { PetId } from './petCatalog';

const STORAGE_KEY = 'boardgame_pet_preferences';
const CHANGE_EVENT = 'boardgame:pet-preferences-changed';
export const MAX_PET_CUSTOM_NAME_LENGTH = 24;

export interface PetPreferences {
  showOnHome: boolean;
  limitMischief: boolean;
  customNames: Partial<Record<PetId, string>>;
}

export const DEFAULT_PET_PREFERENCES: PetPreferences = {
  showOnHome: true,
  limitMischief: false,
  customNames: {},
};

function sanitizeCustomNames(raw: unknown): Partial<Record<PetId, string>> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Partial<Record<PetId, string>> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value !== 'string') continue;
    const trimmed = value.trim().slice(0, MAX_PET_CUSTOM_NAME_LENGTH);
    if (trimmed) {
      result[key as PetId] = trimmed;
    }
  }
  return result;
}

export function normalizePetPreferences(raw: unknown): PetPreferences {
  if (!raw || typeof raw !== 'object') return DEFAULT_PET_PREFERENCES;
  const parsed = raw as Partial<PetPreferences>;
  return {
    showOnHome: typeof parsed.showOnHome === 'boolean' ? parsed.showOnHome : true,
    limitMischief: typeof parsed.limitMischief === 'boolean' ? parsed.limitMischief : false,
    customNames: sanitizeCustomNames(parsed.customNames),
  };
}

export function readPetPreferences(): PetPreferences {
  if (typeof window === 'undefined') return DEFAULT_PET_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PET_PREFERENCES;
    return normalizePetPreferences(JSON.parse(raw));
  } catch {
    return DEFAULT_PET_PREFERENCES;
  }
}

export function writePetPreferences(next: PetPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function usePetPreferences() {
  const [preferences, setPreferences] = useState<PetPreferences>(DEFAULT_PET_PREFERENCES);

  useEffect(() => {
    setPreferences(readPetPreferences());

    const sync = (): void => {
      setPreferences(readPetPreferences());
    };
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const updatePreferences = useCallback((updater: (prev: PetPreferences) => PetPreferences) => {
    setPreferences((prev) => {
      const next = updater(prev);
      writePetPreferences(next);
      return next;
    });
  }, []);

  const setShowOnHome = useCallback(
    (showOnHome: boolean) => {
      updatePreferences((prev) => ({ ...prev, showOnHome }));
    },
    [updatePreferences],
  );

  const setLimitMischief = useCallback(
    (limitMischief: boolean) => {
      updatePreferences((prev) => ({ ...prev, limitMischief }));
    },
    [updatePreferences],
  );

  const setCustomName = useCallback(
    (petId: PetId, name: string) => {
      const trimmed = name.trim().slice(0, MAX_PET_CUSTOM_NAME_LENGTH);
      updatePreferences((prev) => {
        const nextNames = { ...prev.customNames };
        if (trimmed) {
          nextNames[petId] = trimmed;
        } else {
          delete nextNames[petId];
        }
        return { ...prev, customNames: nextNames };
      });
    },
    [updatePreferences],
  );

  return {
    preferences,
    setShowOnHome,
    setLimitMischief,
    setCustomName,
  };
}
