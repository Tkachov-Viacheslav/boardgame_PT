import {
  FEATURE_FLAG_IDS,
  FeatureFlagModeSchema,
  createDefaultFeatureFlagModes,
  isFeatureFlagEnabled,
  resolveFeatureFlags,
  type FeatureFlagId,
  type FeatureFlagMode,
  type FeatureFlagModesMap,
  type ResolvedFeatureFlags,
} from '@boardgame/shared';

export class FeatureFlagStore {
  private readonly modes: FeatureFlagModesMap;

  constructor(initial?: Partial<FeatureFlagModesMap>) {
    this.modes = createDefaultFeatureFlagModes();
    if (initial) {
      this.hydrate(initial);
    }
  }

  public getModes(): FeatureFlagModesMap {
    return { ...this.modes };
  }

  public getMode(flagId: FeatureFlagId): FeatureFlagMode {
    return this.modes[flagId];
  }

  public setMode(flagId: FeatureFlagId, mode: FeatureFlagMode): void {
    this.modes[flagId] = mode;
  }

  public hydrate(raw: unknown): void {
    if (!raw || typeof raw !== 'object') {
      return;
    }
    const record = raw as Record<string, unknown>;
    for (const id of FEATURE_FLAG_IDS) {
      const parsed = FeatureFlagModeSchema.safeParse(record[id]);
      if (parsed.success) {
        this.modes[id] = parsed.data;
      }
    }
  }

  public isEnabled(flagId: FeatureFlagId, isAdmin: boolean): boolean {
    return isFeatureFlagEnabled(this.modes[flagId], isAdmin);
  }

  public resolveForUser(isAdmin: boolean): ResolvedFeatureFlags {
    return resolveFeatureFlags(this.modes, isAdmin);
  }
}
