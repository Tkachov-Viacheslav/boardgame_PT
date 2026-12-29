'use client';

import {
  CODENAMES_PACK_IDS,
  CODENAMES_PACK_LABELS_UK,
  type CodenamesPackId,
} from '@boardgame/shared';
import { cn } from '@/lib/cn';

export function CodenamesModeChips({
  cfg,
  onPatchConfig,
}: {
  cfg: Record<string, unknown>;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}) {
  const rawPacks = Array.isArray(cfg.packs)
    ? cfg.packs.filter((p): p is CodenamesPackId =>
        CODENAMES_PACK_IDS.includes(p as CodenamesPackId),
      )
    : [];
  const activePacks: CodenamesPackId[] = rawPacks.length > 0 ? rawPacks : ['base'];

  const togglePack = (packId: CodenamesPackId) => {
    const exists = activePacks.includes(packId);
    if (exists && activePacks.length === 1) return;
    const next = exists
      ? activePacks.filter((id) => id !== packId)
      : [...activePacks, packId];
    onPatchConfig({ packs: next });
  };

  return (
    <div className="flex flex-wrap gap-1.5">
      {CODENAMES_PACK_IDS.map((packId) => {
        const active = activePacks.includes(packId);
        return (
          <button
            key={packId}
            type="button"
            onClick={() => togglePack(packId)}
            className={cn(
              'rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition',
              active
                ? 'border-terracotta bg-terracotta/15 text-terracotta'
                : 'border-borderWarm bg-surface text-textMuted hover:text-textPrimary',
            )}
          >
            {CODENAMES_PACK_LABELS_UK[packId]}
          </button>
        );
      })}
    </div>
  );
}
