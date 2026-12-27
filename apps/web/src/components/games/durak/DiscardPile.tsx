'use client';

import { cn } from '@/lib/cn';
import { CardBack } from './PlayingCard';

export interface DiscardPileProps {
  discardCount: number;
  isHighlighted?: boolean;
  className?: string;
}

export function DiscardPile({
  discardCount,
  isHighlighted = false,
  className,
}: DiscardPileProps): React.JSX.Element {
  return (
    <div
      aria-label={`Колода відбою: ${discardCount} карт`}
      className={cn(
        'flex flex-col items-center gap-1.5 select-none rounded-xl transition-transform duration-300',
        isHighlighted && 'scale-105 ring-2 ring-olive/60 ring-offset-2 ring-offset-felt',
        className,
      )}
    >
      {discardCount === 0 ? (
        <div className="flex h-[66px] w-[48px] flex-col items-center justify-center rounded-[8px] border border-dashed border-olive/35 bg-surface/30 text-center dark:border-borderWarm/60 dark:bg-surface/40 sm:h-[88px] sm:w-[62px] sm:rounded-[10px] md:h-[108px] md:w-[78px] lg:h-[120px] lg:w-[86px]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-olive/75 dark:text-textMuted sm:text-xs">
            Відбій
          </span>
          <span className="mt-0.5 text-xs font-bold text-[#5C4D3D]/70 dark:text-textMuted/80 sm:text-sm">0</span>
        </div>
      ) : (
        <div className="relative">
          {discardCount >= 3 && (
            <CardBack
              size="sm"
              className="pointer-events-none absolute inset-0 -rotate-6 opacity-80"
            />
          )}
          {discardCount >= 2 && (
            <CardBack
              size="sm"
              className="pointer-events-none absolute inset-0 rotate-3 opacity-90"
            />
          )}
          <CardBack size="sm" className="relative -rotate-2" />
          <span className="absolute -bottom-1.5 -right-2 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-[#FFFDF8] bg-[#3A2C20] px-1 text-[11px] font-bold text-[#FFFDF8] shadow-md dark:border-borderWarm dark:bg-[#201A15] dark:text-[#F5EFE2] sm:h-7 sm:min-w-7 sm:text-xs">
            {discardCount}
          </span>
        </div>
      )}

      {discardCount > 0 && (
        <div className="flex items-center rounded-full bg-[#3A2C20]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#5C4D3D] dark:bg-surface/75 dark:text-textMuted sm:text-[11px]">
          <span>Відбій</span>
        </div>
      )}
    </div>
  );
}
