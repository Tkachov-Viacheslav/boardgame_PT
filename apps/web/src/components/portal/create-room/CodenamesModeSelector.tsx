'use client';

import {
  CODENAMES_PACK_IDS,
  CODENAMES_PACK_LABELS_UK,
  type CodenamesPackId,
} from '@boardgame/shared';
import { cn } from '@/lib/cn';
import type { ModeOptionsState } from './modeOptions';

export function CodenamesModeSelector({
  opts,
  onPatch,
}: {
  opts: ModeOptionsState;
  onPatch: (patch: Partial<ModeOptionsState>) => void;
}) {
  const togglePack = (packId: CodenamesPackId) => {
    const exists = opts.codenamesPacks.includes(packId);
    if (exists && opts.codenamesPacks.length === 1) return;
    const next = exists
      ? opts.codenamesPacks.filter((id) => id !== packId)
      : [...opts.codenamesPacks, packId];
    onPatch({ codenamesPacks: next });
  };

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-textMuted">
        Тематичні паки слів (можна об’єднувати)
      </p>
      <div className="grid grid-cols-3 gap-1.5">
        {CODENAMES_PACK_IDS.map((packId) => {
          const active = opts.codenamesPacks.includes(packId);
          return (
            <button
              key={packId}
              type="button"
              onClick={() => togglePack(packId)}
              className={cn(
                'rounded-xl border px-3 py-2 text-xs font-semibold transition',
                active
                  ? 'border-terracotta bg-terracotta/15 text-terracotta'
                  : 'border-borderWarm bg-surface text-textPrimary hover:border-terracotta/50',
              )}
            >
              {CODENAMES_PACK_LABELS_UK[packId]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
