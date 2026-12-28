import { z } from 'zod';

export const FEATURE_FLAG_MODES = ['off', 'admin', 'all'] as const;
export type FeatureFlagMode = (typeof FEATURE_FLAG_MODES)[number];

export const FeatureFlagModeSchema = z.enum(FEATURE_FLAG_MODES);

export const FEATURE_FLAG_IDS = ['pet_speech', 'pet_treats', 'pet_custom_name'] as const;
export type FeatureFlagId = (typeof FEATURE_FLAG_IDS)[number];

export const FeatureFlagIdSchema = z.enum(FEATURE_FLAG_IDS);

export interface FeatureFlagMeta {
  id: FeatureFlagId;
  titleUk: string;
  descriptionUk: string;
  defaultMode: FeatureFlagMode;
}

export const FEATURE_FLAG_CATALOG: Readonly<Record<FeatureFlagId, FeatureFlagMeta>> = {
  pet_speech: {
    id: 'pet_speech',
    titleUk: 'Речення від улюбленців',
    descriptionUk: 'Текстові хмаринки з фразами при кліку, перетягуванні та годуванні улюбленця.',
    defaultMode: 'admin',
  },
  pet_treats: {
    id: 'pet_treats',
    titleUk: 'Кидання їжі / іграшки улюбленцю',
    descriptionUk: 'Подвійний клік по сторінці кидає ласощі або іграшку, за якою біжить улюбленець.',
    defaultMode: 'admin',
  },
  pet_custom_name: {
    id: 'pet_custom_name',
    titleUk: 'Власне імʼя улюбленця',
    descriptionUk: 'Дозволяє задати власну кличку для кожного улюбленця у вкладці профілю.',
    defaultMode: 'admin',
  },
};

export type FeatureFlagModesMap = Record<FeatureFlagId, FeatureFlagMode>;
export type ResolvedFeatureFlags = Record<FeatureFlagId, boolean>;

export function createDefaultFeatureFlagModes(): FeatureFlagModesMap {
  const result = {} as FeatureFlagModesMap;
  for (const id of FEATURE_FLAG_IDS) {
    result[id] = FEATURE_FLAG_CATALOG[id].defaultMode;
  }
  return result;
}

export function isFeatureFlagEnabled(mode: FeatureFlagMode, isAdmin: boolean): boolean {
  if (mode === 'all') return true;
  if (mode === 'admin') return isAdmin;
  return false;
}

export function resolveFeatureFlags(
  modes: FeatureFlagModesMap,
  isAdmin: boolean,
): ResolvedFeatureFlags {
  const result = {} as ResolvedFeatureFlags;
  for (const id of FEATURE_FLAG_IDS) {
    result[id] = isFeatureFlagEnabled(modes[id], isAdmin);
  }
  return result;
}
