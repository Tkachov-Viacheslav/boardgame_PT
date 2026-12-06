'use client';

import { cn } from '@/lib/cn';
import { CardBack } from './PlayingCard';

export interface DiscardPileProps {
  discardCount: number;
  className?: string;
}

export function DiscardPile({ discardCount, className }: DiscardPileProps): JSX.Element {
  return (
    <div
      aria-label={`Колода відбою: ${discardCount} карт`}
      className={cn('flex flex-col items-center gap-1.5 select-none', className)}
    >
      {discardCount === 0 ? (
        <div className="flex h-[66px] w-[48px] flex-col items-center justify-center rounded-[8px] border border-dashed border-[#56704F]/35 bg-[#FFFDF8]/25 text-center sm:h-[88px] sm:w-[62px] sm:rounded-[10px] md:h-[108px] md:w-[78px] lg:h-[120px] lg:w-[86px]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#56704F]/75 sm:text-xs">
            Відбій
          </span>
          <span className="mt-0.5 text-xs font-bold text-[#5C4D3D]/70 sm:text-sm">0</span>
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
          <span className="absolute -bottom-1.5 -right-2 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-[#FFFDF8] bg-[#3A2C20] px-1 text-[11px] font-bold text-[#FFFDF8] shadow-md sm:h-7 sm:min-w-7 sm:text-xs">
            {discardCount}
          </span>
        </div>
      )}

      {discardCount > 0 && (
        <div className="flex items-center rounded-full bg-[#3A2C20]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#5C4D3D] sm:text-[11px]">
          <span>Відбій</span>
        </div>
      )}
    </div>
  );
}
