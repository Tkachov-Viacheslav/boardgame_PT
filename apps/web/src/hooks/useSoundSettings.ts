'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  getIsMuted,
  playReactionPop,
  setIsMuted,
  subscribeMuted,
  toggleMuted,
} from '@/lib/sound';

export interface SoundSettingsState {
  isMuted: boolean;
  setMuted: (muted: boolean) => void;
  toggleMute: () => void;
}

export function useSoundSettings(): SoundSettingsState {
  const [isMuted, setIsMutedState] = useState<boolean>(false);

  useEffect(() => {
    setIsMutedState(getIsMuted());
    return subscribeMuted((nextMuted) => {
      setIsMutedState(nextMuted);
    });
  }, []);

  const setMuted = useCallback((muted: boolean): void => {
    setIsMuted(muted);
  }, []);

  const toggleMute = useCallback((): void => {
    const nextMuted = toggleMuted();
    if (!nextMuted) {
      playReactionPop();
    }
  }, []);

  return { isMuted, setMuted, toggleMute };
}
