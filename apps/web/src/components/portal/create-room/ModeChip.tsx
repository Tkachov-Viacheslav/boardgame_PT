'use client';

import { cn } from '@/lib/cn';

export interface ModeChipProps {
  active: boolean;
  label: string;
  tone?: 'olive' | 'terracotta';
  onClick: () => void;
}

export function ModeChip({
  active,
  label,
  tone = 'olive',
  onClick,
}: ModeChipProps): React.JSX.Element {
  const activeStyle =
    tone === 'olive'
      ? 'border-olive bg-olive text-onAccent shadow-sm'
      : 'border-terracotta bg-terracotta text-onAccent shadow-sm';

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-xl border px-3 py-1.5 text-xs font-semibold transition sm:text-sm',
        active ? activeStyle : 'border-borderWarm bg-canvas/70 text-textPrimary hover:bg-table/70',
      )}
    >
      {label}
    </button>
  );
}
