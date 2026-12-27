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
  compact: boolean;
  onFlip: (index: number) => void;
}

function CardBackOrnament({ compact }: { compact: boolean }): React.JSX.Element {
  return (
    <div
      className={cn(
        'flex h-full w-full items-center justify-center rounded-[10px] border border-[#D8B467]/55 bg-gradient-to-br from-[#4F6B48] via-[#435B3D] to-[#344A2F] dark:border-[#D8B467]/45 dark:from-[#34482F] dark:via-[#2B3C27] dark:to-[#22301F]',
        compact ? 'p-1 sm:rounded-xl sm:p-1.5' : 'p-1.5 sm:rounded-xl sm:p-2',
      )}
    >
      <div className="relative flex h-full w-full items-center justify-center rounded-lg border border-[#E5C67E]/35 bg-[radial-gradient(circle_at_center,rgba(229,198,126,0.22),transparent_72%)]">
        <svg
          viewBox="0 0 40 40"
          className={cn(
            'text-[#E5C67E] opacity-90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]',
            compact ? 'h-5 w-5 sm:h-6 sm:w-6' : 'h-7 w-7 sm:h-9 sm:w-9',
          )}
          aria-hidden="true"
        >
          <path
            d="M20 4L24.5 14.5L36 20L24.5 25.5L20 36L15.5 25.5L4 20L15.5 14.5L20 4Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="15.5" cy="19.5" r="2.2" fill="currentColor" />
          <circle cx="24.5" cy="19.5" r="2.2" fill="currentColor" />
          <path d="M18.2 22.8L20 25.2L21.8 22.8H18.2Z" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}

function MatchedBadge({ compact }: { compact: boolean }): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute right-1 top-1 flex items-center justify-center rounded-full bg-olive text-onAccent shadow-sm',
        compact ? 'h-3.5 w-3.5 sm:h-4 sm:w-4' : 'h-4 w-4 sm:right-1.5 sm:top-1.5 sm:h-5 sm:w-5',
      )}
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
  compact,
}: {
  owlId: number;
  isMatched: boolean;
  compact: boolean;
}): React.JSX.Element {
  const owlName = MEMORY_OWL_NAMES_UK[owlId] ?? 'Сова';

  return (
    <div
      className={cn(
        'relative flex h-full w-full flex-col items-center justify-center',
        compact ? 'p-0.5 sm:p-1' : 'p-1 sm:p-1.5',
      )}
    >
      <AdaptiveImage
        src={`/owls/memory/owl-${owlId}.png`}
        alt={owlName}
        width={128}
        height={128}
        sizes={compact ? '(max-width: 640px) 15vw, 84px' : '(max-width: 640px) 22vw, 110px'}
        draggable={false}
        className={cn(
          'select-none object-contain',
          compact ? 'h-[78%] w-[78%] sm:h-[72%] sm:w-[72%]' : 'h-[72%] w-[72%]',
        )}
      />
      <span
        className={cn(
          'mt-0.5 max-w-full truncate px-1 text-center font-semibold leading-tight text-textPrimary/85 dark:text-[#3A2C20]',
          compact
            ? 'hidden text-[9px] sm:block'
            : 'text-[9px] sm:text-[10px]',
        )}
      >
        {owlName}
      </span>
      {isMatched && <MatchedBadge compact={compact} />}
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
  compact,
  onFlip,
}: MemoryCardTileProps): React.JSX.Element {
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
      title={isFaceUp && owlName ? owlName : undefined}
      onClick={() => onFlip(card.index)}
      className={cn(
        'memory-card-perspective relative aspect-square h-full w-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta sm:rounded-2xl',
        !isFaceUp && canFlip && 'cursor-pointer hover:-translate-y-0.5 active:scale-95 transition-transform duration-150',
        !isFaceUp && !canFlip && 'cursor-default opacity-95',
        isLastMatched && 'animate-memory-match',
        isMismatchPeek && 'animate-memory-mismatch',
      )}
    >
      <div className={cn('memory-card-inner', isFaceUp && 'memory-card-flipped')}>
        <div
          className={cn(
            'memory-card-face overflow-hidden rounded-xl border-2 border-[#384D33] bg-[#4A6344] p-1 shadow-[0_3px_0_rgba(45,62,40,0.35)] dark:border-[#243321] dark:bg-[#31442D] dark:shadow-[0_3px_0_rgba(10,16,10,0.55)] sm:rounded-2xl',
            !isFaceUp && canFlip && 'hover:border-[#D8B467] hover:shadow-[0_5px_12px_rgba(58,44,32,0.18)]',
          )}
        >
          <CardBackOrnament compact={compact} />
        </div>

        <div
          className={cn(
            'memory-card-face memory-card-front overflow-hidden rounded-xl border-2 sm:rounded-2xl',
            !card.isMatched &&
              !isMismatchPeek &&
              'border-terracotta/70 bg-surface shadow-md dark:border-terracotta/85 dark:bg-[#EAE0CE]',
            isMismatchPeek &&
              'border-terracotta bg-[#FFF8F5] ring-2 ring-terracotta/30 shadow-md dark:bg-[#F0D8D1]',
            card.isMatched &&
              'border-olive/70 bg-[#F3F8F0] shadow-sm dark:border-olive/80 dark:bg-[#D6E2D0]',
            isLastMatched && 'ring-2 ring-olive/50 dark:ring-olive/70',
          )}
        >
          {displayOwlId !== null && (
            <CardFrontOwl owlId={displayOwlId} isMatched={card.isMatched} compact={compact} />
          )}
        </div>
      </div>
    </button>
  );
}
