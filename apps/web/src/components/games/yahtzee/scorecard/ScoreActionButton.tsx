'use client';

import { YAHTZEE_CATEGORY_LABELS_UK, type YahtzeeCategory } from '@boardgame/shared';
import { cn } from '@/lib/cn';

export interface ScoreActionButtonProps {
  category: YahtzeeCategory;
  potential: number;
  isBestOption: boolean;
  isConfirmingZero: boolean;
  compact?: boolean;
  onClick: () => void;
}

export function ScoreActionButton({
  category,
  potential,
  isBestOption,
  isConfirmingZero,
  compact = false,
  onClick,
}: ScoreActionButtonProps): React.JSX.Element {
  const isZero = potential === 0;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Записати ${potential} очок у категорію ${YAHTZEE_CATEGORY_LABELS_UK[category]}`}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-extrabold tabular-nums transition active:scale-95',
        compact
          ? 'h-7 min-w-[40px] px-1.5'
          : 'h-8 min-w-[48px] px-2 sm:min-w-[54px] sm:text-sm',
        isConfirmingZero
          ? 'border-terracotta bg-terracotta text-onAccent shadow-sm'
          : isZero
            ? 'border-dashed border-borderWarm bg-canvas/75 text-textMuted hover:border-terracotta/60 hover:bg-terracotta/10 hover:text-terracotta'
            : isBestOption
              ? 'border-terracotta bg-terracotta text-onAccent shadow-[0_4px_12px_-3px_rgba(196,93,62,0.42)] hover:bg-terracottaHover'
              : 'border-olive/55 bg-olive/15 text-[#354B30] hover:bg-olive hover:text-onAccent dark:border-olive/60 dark:bg-olive/25 dark:text-[#CBE6C3]',
      )}
    >
      {isConfirmingZero ? '0?' : isZero ? '0' : `+${potential}`}
    </button>
  );
}
