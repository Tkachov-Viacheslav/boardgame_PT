'use client';

import {
  FEATURE_FLAG_CATALOG,
  FEATURE_FLAG_IDS,
  FEATURE_FLAG_MODES,
  type FeatureFlagId,
  type FeatureFlagMode,
  type FeatureFlagModesMap,
} from '@boardgame/shared';

interface AdminFeatureFlagsPanelProps {
  featureFlags: FeatureFlagModesMap;
  busy: boolean;
  onChangeFlag: (flagId: FeatureFlagId, mode: FeatureFlagMode) => Promise<void>;
}

const MODE_LABELS: Record<FeatureFlagMode, string> = {
  off: 'Вимкнено',
  admin: 'Адміни',
  all: 'Усі',
};

const MODE_ACTIVE_CLASS: Record<FeatureFlagMode, string> = {
  off: 'bg-terracotta text-white border-terracotta',
  admin: 'bg-amber-600 text-white border-amber-600',
  all: 'bg-olive text-white border-olive',
};

export function AdminFeatureFlagsPanel({
  featureFlags,
  busy,
  onChangeFlag,
}: AdminFeatureFlagsPanelProps) {
  return (
    <section className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-xs">
      <h2 className="font-serif text-lg font-bold text-textPrimary">
        Експериментальні функції
      </h2>
      <p className="mt-1 text-xs text-textMuted">
        Керування доступом до нових функцій без перезавантаження: «Адміни» — для тесту перед
        публікацією, «Усі» — відкрито для всіх гравців. Зберігається в БД.
      </p>
      <div className="mt-4 space-y-2.5">
        {FEATURE_FLAG_IDS.map((flagId) => {
          const meta = FEATURE_FLAG_CATALOG[flagId];
          const currentMode = featureFlags?.[flagId] ?? meta.defaultMode;
          return (
            <div
              key={flagId}
              className="flex flex-col gap-2.5 rounded-xl border border-borderWarm bg-canvas px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-textPrimary">{meta.titleUk}</span>
                  <code className="rounded bg-table px-1.5 py-0.5 text-[11px] text-textMuted">
                    {flagId}
                  </code>
                </div>
                <p className="mt-0.5 text-xs text-textMuted">{meta.descriptionUk}</p>
              </div>
              <div
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-borderWarm bg-surface p-1"
                role="group"
                aria-label={`Режим функції ${meta.titleUk}`}
              >
                {FEATURE_FLAG_MODES.map((mode) => {
                  const active = currentMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      disabled={busy || active}
                      onClick={() => void onChangeFlag(flagId, mode)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition disabled:cursor-default ${
                        active
                          ? MODE_ACTIVE_CLASS[mode]
                          : 'border-transparent text-textMuted hover:bg-table hover:text-textPrimary disabled:opacity-50'
                      }`}
                    >
                      {MODE_LABELS[mode]}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
