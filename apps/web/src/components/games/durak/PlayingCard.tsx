'use client';

import type { DurakCard } from '@boardgame/shared';
import { cn } from '@/lib/cn';
import {
  formatCardAriaLabel,
  getRankLabel,
  isJokerCard,
  isRedJoker,
  SUIT_META,
} from './cardMeta';
import { OwlCardBackSvg } from './OwlCardBackSvg';

export type CardSize = 'xs' | 'sm' | 'md' | 'lg';

interface SizeTokens {
  box: string;
  rank: string;
  cornerSuit: string;
  centerSuit: string;
  padding: string;
}

const SIZE_TOKENS: Record<CardSize, SizeTokens> = {
  xs: {
    box: 'h-[42px] w-[30px] rounded-[5px]',
    rank: 'text-[9px] leading-none',
    cornerSuit: 'text-[8px] leading-none',
    centerSuit: 'text-sm leading-none',
    padding: 'p-0.5',
  },
  sm: {
    box: 'h-[74px] w-[54px] sm:h-[88px] sm:w-[62px] md:h-[108px] md:w-[78px] lg:h-[120px] lg:w-[86px] rounded-[8px] sm:rounded-[10px]',
    rank: 'text-[11px] sm:text-xs md:text-sm leading-none',
    cornerSuit: 'text-[9px] sm:text-[10px] md:text-xs leading-none',
    centerSuit: 'text-xl sm:text-2xl md:text-[34px] lg:text-[38px] leading-none',
    padding: 'p-1 sm:p-1.5 md:p-2',
  },
  md: {
    box: 'h-[96px] w-[68px] sm:h-[108px] sm:w-[76px] md:h-[128px] md:w-[92px] lg:h-[144px] lg:w-[104px] rounded-[9px] sm:rounded-[12px]',
    rank: 'text-sm md:text-base lg:text-lg leading-none',
    cornerSuit: 'text-[11px] sm:text-xs md:text-sm leading-none',
    centerSuit: 'text-[30px] sm:text-[34px] md:text-[42px] lg:text-[50px] leading-none',
    padding: 'p-1.5 md:p-2',
  },
  lg: {
    box: 'h-[108px] w-[76px] sm:h-[116px] sm:w-[82px] md:h-[132px] md:w-[94px] lg:h-[148px] lg:w-[106px] rounded-[10px] sm:rounded-[12px]',
    rank: 'text-[15px] sm:text-base md:text-lg leading-none',
    cornerSuit: 'text-xs md:text-sm leading-none',
    centerSuit: 'text-[34px] sm:text-[36px] md:text-[44px] lg:text-[50px] leading-none',
    padding: 'p-1.5 sm:p-2',
  },
};

export interface PlayingCardProps {
  card: DurakCard;
  size?: CardSize;
  isTrump?: boolean;
  isTransferable?: boolean;
  isSelected?: boolean;
  isPlayable?: boolean;
  isDimmed?: boolean;
  className?: string;
}

function JokerCrownSvg({ isRed, size }: { isRed: boolean; size: CardSize }): React.JSX.Element {
  const mainFill = isRed ? '#C45D3E' : '#3A2C20';
  const dimClass =
    size === 'xs'
      ? 'h-4 w-4'
      : size === 'sm'
        ? 'h-6 w-6 sm:h-7 sm:w-7'
        : size === 'md'
          ? 'h-7 w-7 sm:h-10 sm:w-10'
          : 'h-8 w-8 sm:h-11 sm:w-11';

  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={dimClass}>
      <path
        d="M6 27 L9 14 L17 21 L20 10 L23 21 L31 14 L34 27 Z"
        fill={mainFill}
        stroke="#2B2118"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="6" y="27" width="28" height="4.5" rx="2" fill="#E2AF38" stroke="#2B2118" strokeWidth="1.2" />
      <circle cx="9" cy="12" r="2.6" fill="#E2AF38" stroke="#2B2118" strokeWidth="1.1" />
      <circle cx="20" cy="8" r="2.8" fill="#E2AF38" stroke="#2B2118" strokeWidth="1.1" />
      <circle cx="31" cy="12" r="2.6" fill="#E2AF38" stroke="#2B2118" strokeWidth="1.1" />
      <path d="M20 18.5 L21.3 21.3 L24.2 21.7 L22 23.6 L22.6 26.5 L20 25 L17.4 26.5 L18 23.6 L15.8 21.7 L18.7 21.3 Z" fill="#FFFDF8" />
    </svg>
  );
}

export function PlayingCard({
  card,
  size = 'md',
  isTrump = false,
  isTransferable = false,
  isSelected = false,
  isPlayable = false,
  isDimmed = false,
  className,
}: PlayingCardProps): React.JSX.Element {
  const tokens = SIZE_TOKENS[size];
  const joker = isJokerCard(card);
  const redTone = joker ? isRedJoker(card) : SUIT_META[card.suit].isRed;
  const suitGlyph = joker ? '★' : SUIT_META[card.suit].glyph;
  const rank = joker ? 'JK' : getRankLabel(card.rank);
  const inkColor = redTone ? 'text-[#C45D3E]' : 'text-[#3A2C20]';

  return (
    <div
      aria-label={formatCardAriaLabel(card)}
      className={cn(
        'relative select-none border shadow-[0_3px_10px_-3px_rgba(58,44,32,0.22)] transition-shadow dark:shadow-[0_6px_16px_-3px_rgba(0,0,0,0.55)]',
        joker
          ? 'bg-gradient-to-b from-[#FFFDF8] to-[#FBF2DC] dark:from-[#F5EFE2] dark:to-[#EADBC0]'
          : 'bg-[#FFFDF8] dark:bg-[#F5EFE2]',
        tokens.box,
        tokens.padding,
        isSelected
          ? 'border-[#C45D3E] ring-2 ring-[#C45D3E]/70 shadow-[0_8px_18px_-4px_rgba(196,93,62,0.38)]'
          : joker
            ? 'border-[#D9A73E] ring-1 ring-[#E8BF5A]/45 hover:border-[#C45D3E]'
            : isPlayable
              ? 'border-[#D5C3A5] hover:border-[#56704F] hover:shadow-[0_6px_14px_-3px_rgba(58,44,32,0.28)] dark:border-[#C2B094] dark:hover:shadow-[0_8px_18px_-3px_rgba(0,0,0,0.65)]'
              : 'border-[#E2D6C1] dark:border-[#CBBBA0]',
        isDimmed && 'opacity-65 saturate-[0.85]',
        className,
      )}
    >
      <div className={cn('flex flex-col items-start font-serif font-bold', inkColor)}>
        <span className={tokens.rank}>{rank}</span>
        <span className={cn(tokens.cornerSuit, joker && 'text-[#D9A73E]')}>{suitGlyph}</span>
      </div>

      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 flex flex-col items-center justify-center font-serif',
          tokens.centerSuit,
          inkColor,
        )}
      >
        {joker ? (
          <>
            <JokerCrownSvg isRed={redTone} size={size} />
            {(size === 'md' || size === 'lg') && (
              <span className="mt-0.5 text-[7px] font-extrabold tracking-[0.16em] text-[#9A7426] sm:text-[8px]">
                JOKER
              </span>
            )}
          </>
        ) : (
          suitGlyph
        )}
      </span>

      <div
        aria-hidden="true"
        className={cn(
          'absolute bottom-1 right-1 flex rotate-180 flex-col items-start font-serif font-bold sm:bottom-1.5 sm:right-1.5',
          inkColor,
        )}
      >
        <span className={tokens.rank}>{rank}</span>
        <span className={cn(tokens.cornerSuit, joker && 'text-[#D9A73E]')}>{suitGlyph}</span>
      </div>

      {isTransferable ? (
        <span
          aria-hidden="true"
          title="Можна перевести"
          className="pointer-events-none absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#B57B3E] text-[9px] font-bold leading-none text-onAccent shadow-sm sm:h-[18px] sm:w-[18px] sm:text-[10px]"
        >
          ⇄
        </span>
      ) : (
        isTrump && !joker && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-[#C45D3E]/70"
          />
        )
      )}
    </div>
  );
}

export interface CardBackProps {
  size?: CardSize;
  compact?: boolean;
  className?: string;
}

export function CardBack({ size = 'md', compact = false, className }: CardBackProps): React.JSX.Element {
  const tokens = SIZE_TOKENS[size];

  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative select-none overflow-hidden border border-[#E2D6C1] bg-[#FFFDF8] p-[2.5px] shadow-[0_2px_6px_-2px_rgba(58,44,32,0.25)] dark:border-[#CBBBA0] dark:bg-[#F5EFE2] dark:shadow-[0_6px_14px_-2px_rgba(0,0,0,0.55)]',
        tokens.box,
        className,
      )}
    >
      <OwlCardBackSvg compact={compact || size === 'xs'} className="rounded-[4px]" />
    </div>
  );
}
