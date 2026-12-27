'use client';

import { Check } from 'lucide-react';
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
}: OptionChipProps): React.JSX.Element {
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
        'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-60',
        active ? activeStyle : 'border-borderWarm bg-surface text-textPrimary hover:bg-table/70',
      )}
    >
      {tone === 'olive' && active && <Check className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />}
      <span>{label}</span>
    </button>
  );
}
