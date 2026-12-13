'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  getImageQualityPreset,
  IMAGE_QUALITY_PROFILES,
  resolveImageQuality,
  setImageQualityPreset,
  subscribeImageQuality,
  subscribeNetworkChange,
  type ImageQualityPreset,
  type ImageQualityProfile,
  type ResolvedImageQuality,
} from '@/lib/imageQuality';

export interface ImageQualityState {
  preset: ImageQualityPreset;
  resolvedQuality: ResolvedImageQuality;
  profile: ImageQualityProfile;
  setPreset: (preset: ImageQualityPreset) => void;
}

export function useImageQuality(): ImageQualityState {
  const [preset, setPresetState] = useState<ImageQualityPreset>('auto');
  const [resolvedQuality, setResolvedQuality] = useState<ResolvedImageQuality>('high');

  useEffect(() => {
    const syncState = (nextPreset: ImageQualityPreset): void => {
      setPresetState(nextPreset);
      setResolvedQuality(resolveImageQuality(nextPreset));
    };

    syncState(getImageQualityPreset());

    const unsubscribePreset = subscribeImageQuality(syncState);
    const unsubscribeNetwork = subscribeNetworkChange(() => {
      const currentPreset = getImageQualityPreset();
      if (currentPreset === 'auto') {
        setResolvedQuality(resolveImageQuality(currentPreset));
      }
    });

    return () => {
      unsubscribePreset();
      unsubscribeNetwork();
    };
  }, []);

  const setPreset = useCallback((nextPreset: ImageQualityPreset): void => {
    setImageQualityPreset(nextPreset);
  }, []);

  return {
    preset,
    resolvedQuality,
    profile: IMAGE_QUALITY_PROFILES[resolvedQuality],
    setPreset,
  };
}
