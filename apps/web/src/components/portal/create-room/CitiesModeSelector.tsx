'use client';

import { CITIES_LIVES_OPTIONS } from '@boardgame/shared';
import { ModeChip } from './ModeChip';
import type { ModeOptionsState } from './modeOptions';

export function CitiesModeSelector({
  opts,
  onPatch,
}: {
  opts: ModeOptionsState;
  onPatch: (patch: Partial<ModeOptionsState>) => void;
}) {
  return (
    <div className="space-y-3">
      <div>
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-textMuted">
          Географія
        </span>
        <div className="grid grid-cols-2 gap-2">
          <ModeChip
            active={opts.citiesScope === 'world'}
            label="Увесь світ"
            onClick={() => onPatch({ citiesScope: 'world' })}
          />
          <ModeChip
            active={opts.citiesScope === 'ukraine'}
            label="Тільки Україна"
            onClick={() => onPatch({ citiesScope: 'ukraine' })}
          />
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-textMuted">
          Населені пункти
        </span>
        <div className="grid grid-cols-2 gap-2">
          <ModeChip
            active={opts.citiesAllowSmall}
            label="Міста і села"
            onClick={() => onPatch({ citiesAllowSmall: true })}
          />
          <ModeChip
            active={!opts.citiesAllowSmall}
            label="Лише великі міста"
            onClick={() => onPatch({ citiesAllowSmall: false })}
          />
        </div>
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-textMuted">
          Життя (пропуски ходу)
        </span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {CITIES_LIVES_OPTIONS.map((lives) => (
            <ModeChip
              key={lives}
              active={opts.citiesLives === lives}
              label={lives === 0 ? 'Безкінечний' : `${lives} життя`}
              tone="terracotta"
              onClick={() => onPatch({ citiesLives: lives })}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
