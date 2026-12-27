'use client';

import type { DurakCard, DurakSuit } from '@boardgame/shared';
import { cn } from '@/lib/cn';
import { SUIT_META } from './cardMeta';
import { CardBack, PlayingCard } from './PlayingCard';

export interface DeckPileProps {
  deckCount: number;
  discardCount: number;
  trumpSuit: DurakSuit;
  trumpCard: DurakCard | null;
  className?: string;
}

function EmptyDeckTrumpWatermark({ trumpSuit }: { trumpSuit: DurakSuit }): React.JSX.Element {
  const suitMeta = SUIT_META[trumpSuit];
  return (
    <div
      aria-label={`Колода порожня. Козир: ${suitMeta.labelUk}`}
      className="flex h-[66px] w-[48px] flex-col items-center justify-center rounded-[10px] border border-dashed border-olive/40 bg-surface/40 text-center dark:border-borderWarm/60 dark:bg-surface/50 sm:h-[88px] sm:w-[62px] md:h-[108px] md:w-[78px] lg:h-[120px] lg:w-[86px]"
    >
      <span
        aria-hidden="true"
        className={cn(
          'font-serif text-2xl leading-none opacity-85 sm:text-4xl',
          suitMeta.isRed ? 'text-terracotta' : 'text-textPrimary',
        )}
      >
        {suitMeta.glyph}
      </span>
      <span className="mt-1 text-[9px] font-bold uppercase tracking-wider text-olive dark:text-[#A9C79F] sm:text-[10px]">
        Козир
      </span>
    </div>
  );
}

export function DeckPile({
  deckCount,
  trumpSuit,
  trumpCard,
  className,
}: DeckPileProps): React.JSX.Element {
  const suitMeta = SUIT_META[trumpSuit];

  return (
    <div className={cn('flex flex-col items-center gap-1.5 select-none', className)}>
      {deckCount > 0 ? (
        <div
          aria-label={`У колоді ${deckCount} карт. Козир: ${suitMeta.labelUk}`}
          className="relative flex items-center pr-5 sm:pr-7"
        >
          {trumpCard && (
            <div className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 rotate-90 sm:left-7">
              <PlayingCard card={trumpCard} size="sm" isTrump />
            </div>
          )}

          <div className="relative z-10">
            {deckCount > 2 && (
              <CardBack
                size="sm"
                className="pointer-events-none absolute -left-1 top-1 opacity-85"
              />
            )}
            {deckCount > 1 && (
              <CardBack
                size="sm"
                className="pointer-events-none absolute -left-0.5 top-0.5 opacity-95"
              />
            )}
            <CardBack size="sm" className="relative" />
            <span className="absolute -bottom-1.5 -right-2 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-[#FFFDF8] bg-[#3A2C20] px-1 text-[11px] font-bold text-[#FFFDF8] shadow-md dark:border-borderWarm dark:bg-[#201A15] dark:text-[#F5EFE2] sm:h-7 sm:min-w-7 sm:text-xs">
              {deckCount}
            </span>
          </div>
        </div>
      ) : (
        <EmptyDeckTrumpWatermark trumpSuit={trumpSuit} />
      )}

      <div className="flex items-center rounded-full bg-[#3A2C20]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#5C4D3D] dark:bg-surface/75 dark:text-textMuted sm:text-[11px]">
        <span>Колода</span>
      </div>
    </div>
  );
}
