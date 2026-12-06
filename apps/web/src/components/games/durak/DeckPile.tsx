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

function EmptyDeckTrumpWatermark({ trumpSuit }: { trumpSuit: DurakSuit }): JSX.Element {
  const suitMeta = SUIT_META[trumpSuit];
  return (
    <div
      aria-label={`Колода порожня. Козир: ${suitMeta.labelUk}`}
      className="flex h-[66px] w-[48px] flex-col items-center justify-center rounded-[10px] border border-dashed border-[#56704F]/40 bg-[#FFFDF8]/35 text-center sm:h-[88px] sm:w-[62px] md:h-[108px] md:w-[78px] lg:h-[120px] lg:w-[86px]"
    >
      <span
        aria-hidden="true"
        className={cn(
          'font-serif text-2xl leading-none opacity-80 sm:text-4xl',
          suitMeta.isRed ? 'text-[#C45D3E]' : 'text-[#3A2C20]',
        )}
      >
        {suitMeta.glyph}
      </span>
      <span className="mt-1 text-[9px] font-bold uppercase tracking-wider text-[#56704F] sm:text-[10px]">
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
}: DeckPileProps): JSX.Element {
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
            <span className="absolute -bottom-1.5 -right-2 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-[#FFFDF8] bg-[#3A2C20] px-1 text-[11px] font-bold text-[#FFFDF8] shadow-md sm:h-7 sm:min-w-7 sm:text-xs">
              {deckCount}
            </span>
          </div>
        </div>
      ) : (
        <EmptyDeckTrumpWatermark trumpSuit={trumpSuit} />
      )}

      <div className="flex items-center rounded-full bg-[#3A2C20]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#5C4D3D] sm:text-[11px]">
        <span>Колода</span>
      </div>
    </div>
  );
}
