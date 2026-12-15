'use client';

import { cn } from '@/lib/cn';

export interface OptionChipProps {
  active: boolean;
  label: string;
  tone?: 'olive' | 'terracotta';
  disabled?: boolean;
  onClick: () => void;
}

export function OptionChip({
  active,
  label,
  tone = 'olive',
  disabled = false,
  onClick,
}: OptionChipProps): JSX.Element {
  const activeStyle =
    tone === 'olive'
      ? 'border-olive bg-olive text-onAccent shadow-sm'
      : 'border-terracotta bg-terracotta text-onAccent shadow-sm';

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'rounded-xl border px-3 py-1.5 text-xs font-semibold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-60',
        active ? activeStyle : 'border-borderWarm bg-surface text-textPrimary hover:bg-table/70',
      )}
    >
      {label}
    </button>
  );
}
