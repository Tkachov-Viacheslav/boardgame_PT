'use client';

import {
  CITIES_LIVES_OPTIONS,
  type CitiesLivesOption,
  type CitiesScope,
} from '@boardgame/shared';
import { readBool } from './configHelpers';
import { OptionChip } from './OptionChip';

export function CitiesModeChips({
  cfg,
  onPatchConfig,
}: {
  cfg: Record<string, unknown>;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}) {
  const scope: CitiesScope = cfg.scope === 'ukraine' ? 'ukraine' : 'world';
  const allowSmall = readBool(cfg, 'allowSmallSettlements', true);
  const lives: CitiesLivesOption =
    cfg.lives === 0 || cfg.lives === 1 || cfg.lives === 2 || cfg.lives === 3 ? cfg.lives : 3;

  const patch = (
    next: Partial<{ scope: CitiesScope; allowSmallSettlements: boolean; lives: CitiesLivesOption }>,
  ) => {
    onPatchConfig({
      scope,
      allowSmallSettlements: allowSmall,
      lives,
      ...next,
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <OptionChip
          active={scope === 'world'}
          tone="terracotta"
          label="Увесь світ"
          onClick={() => patch({ scope: 'world' })}
        />
        <OptionChip
          active={scope === 'ukraine'}
          tone="terracotta"
          label="Тільки Україна"
          onClick={() => patch({ scope: 'ukraine' })}
        />
        <OptionChip
          active={allowSmall}
          tone="terracotta"
          label={allowSmall ? 'Міста і села' : 'Лише великі міста'}
          onClick={() => patch({ allowSmallSettlements: !allowSmall })}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-textMuted">Життя:</span>
        {CITIES_LIVES_OPTIONS.map((opt) => (
          <OptionChip
            key={opt}
            active={lives === opt}
            tone="terracotta"
            label={opt === 0 ? 'Безкінечний' : `${opt}`}
            onClick={() => patch({ lives: opt })}
          />
        ))}
      </div>
    </div>
  );
}
