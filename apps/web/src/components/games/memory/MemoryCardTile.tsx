'use client';

import {
  MEMORY_OWL_NAMES_UK,
  type MemoryCardView,
} from '@boardgame/shared';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { cn } from '@/lib/cn';

export interface MemoryCardTileProps {
  card: MemoryCardView;
  displayOwlId: number | null;
  isFaceUp: boolean;
  isMismatchPeek: boolean;
  isLastMatched: boolean;
  canFlip: boolean;
  onFlip: (index: number) => void;
}

function CardBackOrnament(): JSX.Element {
  return (
    <div className="flex h-full w-full items-center justify-center rounded-[10px] border border-[#D8B467]/45 bg-[#4A6344] p-1.5 dark:border-[#D8B467]/40 dark:bg-[#31442D] sm:rounded-xl sm:p-2">
      <div className="flex h-full w-full items-center justify-center rounded-lg border border-[#E5C67E]/30 bg-[radial-gradient(circle_at_center,rgba(229,198,126,0.16),transparent_70%)]">
        <svg
          viewBox="0 0 36 36"
          className="h-6 w-6 text-[#E2C275] opacity-90 sm:h-8 sm:w-8"
          aria-hidden="true"
        >
          <path
            d="M18 3L22.2 13.8L33 18L22.2 22.2L18 33L13.8 22.2L3 18L13.8 13.8L18 3Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M18 11L21 18L18 25L15 18L18 11Z"
            fill="currentColor"
          />
        </svg>
      </div>
    </div>
  );
}

function MatchedBadge(): JSX.Element {
  return (
    <span
      aria-hidden="true"
      className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-olive text-onAccent shadow-sm sm:right-1.5 sm:top-1.5 sm:h-5 sm:w-5"
    >
      <svg viewBox="0 0 16 16" className="h-2.5 w-2.5 sm:h-3 sm:w-3" fill="none">
        <path
          d="M3.5 8.5L6.5 11.5L12.5 5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function CardFrontOwl({
  owlId,
  isMatched,
}: {
  owlId: number;
  isMatched: boolean;
}): JSX.Element {
  const owlName = MEMORY_OWL_NAMES_UK[owlId] ?? 'Сова';

  return (
    <div className="relative flex h-full w-full items-center justify-center p-1 sm:p-1.5">
      <AdaptiveImage
        src={`/owls/memory/owl-${owlId}.png`}
        alt={owlName}
        width={128}
        height={128}
        sizes="(max-width: 640px) 22vw, 110px"
        draggable={false}
        className="h-[80%] w-[80%] select-none object-contain"
      />
      {isMatched && <MatchedBadge />}
    </div>
  );
}

export function MemoryCardTile({
  card,
  displayOwlId,
  isFaceUp,
  isMismatchPeek,
  isLastMatched,
  canFlip,
  onFlip,
}: MemoryCardTileProps): JSX.Element {
  const owlName =
    displayOwlId !== null ? (MEMORY_OWL_NAMES_UK[displayOwlId] ?? 'Сова') : null;
  const ariaLabel = isFaceUp && owlName
    ? `${owlName}${card.isMatched ? ' — пару знайдено' : ''}`
    : `Закрита картка ${card.index + 1}`;

  return (
    <button
      type="button"
      disabled={!canFlip}
      aria-label={ariaLabel}
      aria-pressed={isFaceUp}
      onClick={() => onFlip(card.index)}
      className={cn(
        'relative aspect-square h-full w-full overflow-hidden rounded-xl border-2 transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta sm:rounded-2xl',
        !isFaceUp &&
          'border-[#384D33] bg-[#4A6344] p-1 shadow-[0_3px_0_rgba(45,62,40,0.35)] dark:border-[#243321] dark:bg-[#31442D] dark:shadow-[0_3px_0_rgba(10,16,10,0.55)]',
        !isFaceUp &&
          canFlip &&
          'cursor-pointer hover:-translate-y-0.5 hover:border-[#D8B467] hover:shadow-[0_5px_12px_rgba(58,44,32,0.18)] dark:hover:shadow-[0_5px_14px_rgba(0,0,0,0.5)] active:scale-95',
        !isFaceUp && !canFlip && 'cursor-default opacity-95',
        isFaceUp &&
          !card.isMatched &&
          !isMismatchPeek &&
          'border-terracotta/70 bg-surface shadow-md dark:border-terracotta/85 dark:bg-[#EAE0CE]',
        isMismatchPeek &&
          'border-terracotta bg-[#FFF8F5] ring-2 ring-terracotta/30 shadow-md dark:bg-[#F0D8D1]',
        card.isMatched &&
          'border-olive/70 bg-[#F3F8F0] shadow-sm dark:border-olive/80 dark:bg-[#D6E2D0]',
        isLastMatched && 'ring-2 ring-olive/40 dark:ring-olive/60',
      )}
    >
      {isFaceUp && displayOwlId !== null ? (
        <CardFrontOwl owlId={displayOwlId} isMatched={card.isMatched} />
      ) : (
        <CardBackOrnament />
      )}
    </button>
  );
}
