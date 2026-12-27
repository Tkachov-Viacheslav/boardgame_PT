'use client';

import { ImageIcon } from 'lucide-react';
import { useImageQuality } from '@/hooks/useImageQuality';
import { cn } from '@/lib/cn';
import {
  IMAGE_QUALITY_OPTIONS,
  type ResolvedImageQuality,
} from '@/lib/imageQuality';

const RESOLVED_QUALITY_LABELS: Record<ResolvedImageQuality, string> = {
  low: 'Економ',
  medium: 'Стандарт',
  high: 'Висока',
};

export interface ImageQualityControlProps {
  className?: string;
}

export function ImageQualityControl({
  className,
}: ImageQualityControlProps): React.JSX.Element {
  const { preset, resolvedQuality, setPreset } = useImageQuality();
  const activeOption =
    IMAGE_QUALITY_OPTIONS.find((option) => option.id === preset) ??
    IMAGE_QUALITY_OPTIONS[0];

  const hintText =
    preset === 'auto'
      ? `${activeOption.descriptionUk} (зараз: ${RESOLVED_QUALITY_LABELS[resolvedQuality]})`
      : activeOption.descriptionUk;

  return (
    <div
      className={cn(
        'rounded-2xl border border-borderWarm bg-canvas/75 p-3',
        className,
      )}
    >
      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-textMuted">
        <ImageIcon className="h-3.5 w-3.5 text-terracotta" />
        <span>Якість графіки</span>
      </div>

      <div
        role="group"
        aria-label="Вибір якості графіки"
        className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-borderWarm/80 bg-surface p-1"
      >
        {IMAGE_QUALITY_OPTIONS.map((option) => {
          const isActive = option.id === preset;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => setPreset(option.id)}
              className={cn(
                'rounded-lg px-2 py-1.5 text-xs font-semibold transition',
                isActive
                  ? 'bg-terracotta text-onAccent shadow-sm'
                  : 'text-textMuted hover:bg-table/70 hover:text-textPrimary',
              )}
            >
              {option.labelUk}
            </button>
          );
        })}
      </div>

      <p className="mt-2 text-[11px] leading-snug text-textMuted">{hintText}</p>
    </div>
  );
}
