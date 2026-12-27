'use client';

import type { UnoCard as UnoCardModel } from '@boardgame/shared';
import { cn } from '@/lib/cn';
import { getUnoGlyph, UNO_CARD_HEX } from './unoMeta';

export type UnoCardSize = 'sm' | 'md' | 'lg';

export interface UnoCardProps {
  card: UnoCardModel;
  size?: UnoCardSize;
  isPlayable?: boolean;
  isDimmed?: boolean;
  isHighlighted?: boolean;
  isJumpIn?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<UnoCardSize, string> = {
  sm: 'h-[78px] w-[54px] rounded-[9px] p-[3px]',
  md: 'h-[96px] w-[68px] rounded-[11px] p-[3.5px] sm:h-[118px] sm:w-[82px] sm:rounded-[13px] sm:p-1',
  lg: 'h-[106px] w-[74px] rounded-[11px] p-[3.5px] sm:h-[112px] sm:w-[78px] sm:rounded-[12px] sm:p-1 md:h-[126px] md:w-[88px] lg:h-[138px] lg:w-[96px] lg:rounded-[14px]',
};

const CORNER_TEXT_CLASSES: Record<UnoCardSize, string> = {
  sm: 'text-[10px] leading-none',
  md: 'text-[12px] leading-none sm:text-[13px]',
  lg: 'text-[12px] leading-none sm:text-[13px] lg:text-[15px]',
};

const CENTER_TEXT_CLASSES: Record<UnoCardSize, string> = {
  sm: 'text-xl',
  md: 'text-[26px] sm:text-3xl',
  lg: 'text-[28px] sm:text-3xl lg:text-[38px]',
};

function WildDiamondQuadrants(): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className="h-[58%] w-[58%] rotate-12 drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
    >
      <polygon points="20,2 38,20 20,20" fill="#DFA428" />
      <polygon points="20,2 20,20 2,20" fill="#C9493B" />
      <polygon points="2,20 20,20 20,38" fill="#4F7D4C" />
      <polygon points="20,20 38,20 20,38" fill="#3C6E9C" />
      <polygon
        points="20,2 38,20 20,38 2,20"
        fill="none"
        stroke="#FFFDF8"
        strokeWidth="2.2"
      />
    </svg>
  );
}

function CardCenterMark({
  card,
  size,
}: {
  card: UnoCardModel;
  size: UnoCardSize;
}): React.JSX.Element {
  const glyph = getUnoGlyph(card.value);
  const isWild = card.color === 'wild';
  const isNumber69 = card.value === '6' || card.value === '9';

  return (
    <div className="relative flex h-[66%] w-[78%] -rotate-[22deg] items-center justify-center rounded-[50%] border-[2px] border-[#FFFDF8]/85 bg-[#FFFDF8]/14 shadow-inner">
      {isWild ? (
        <div className="flex rotate-[22deg] flex-col items-center justify-center">
          {card.value === 'wild' ? (
            <WildDiamondQuadrants />
          ) : (
            <div className="relative flex items-center justify-center">
              <div className="absolute inset-0 flex items-center justify-center opacity-70">
                <WildDiamondQuadrants />
              </div>
              <span
                className={cn(
                  'relative font-serif font-extrabold tracking-tight text-[#FFFDF8] drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)]',
                  CENTER_TEXT_CLASSES[size],
                )}
              >
                {glyph}
              </span>
            </div>
          )}
        </div>
      ) : (
        <span
          className={cn(
            'rotate-[22deg] font-serif font-extrabold tracking-tight text-[#FFFDF8] drop-shadow-[0_2px_2px_rgba(46,36,28,0.4)]',
            CENTER_TEXT_CLASSES[size],
            isNumber69 && 'underline decoration-[#FFFDF8]/90 decoration-2 underline-offset-2',
          )}
        >
          {glyph}
        </span>
      )}
    </div>
  );
}

export function UnoCard({
  card,
  size = 'lg',
  isPlayable = false,
  isDimmed = false,
  isHighlighted = false,
  isJumpIn = false,
  className,
}: UnoCardProps): React.JSX.Element {
  const bgHex = UNO_CARD_HEX[card.color];
  const glyph = getUnoGlyph(card.value);

  return (
    <div
      className={cn(
        'relative select-none border border-[#E2D6C1] bg-[#FFFDF8] shadow-[0_3px_10px_rgba(58,44,32,0.2)] transition-all dark:border-[#CBBBA0] dark:bg-[#F5EFE2] dark:shadow-[0_6px_16px_rgba(0,0,0,0.5)]',
        SIZE_CLASSES[size],
        isPlayable &&
          'ring-2 ring-[#FFFDF8]/90 shadow-[0_6px_14px_rgba(58,44,32,0.28)] dark:ring-[#F5EFE2]/80 dark:shadow-[0_8px_18px_rgba(0,0,0,0.55)]',
        isHighlighted && 'ring-2 ring-[#DFA428] shadow-[0_0_0_3px_rgba(223,164,40,0.4)]',
        isJumpIn && 'ring-2 ring-[#DFA428] shadow-[0_0_16px_rgba(223,164,40,0.7)]',
        isDimmed && 'opacity-55 saturate-[0.75]',
        className,
      )}
    >
      {isJumpIn && (
        <span
          title="Перехопити поза чергою"
          className="absolute -right-1.5 -top-1.5 z-20 flex h-5 w-5 items-center justify-center rounded-full border border-[#FFFDF8] bg-[#DFA428] text-[10px] font-extrabold leading-none text-[#3A2C20] shadow-md"
        >
          ⚡
        </span>
      )}
      <div
        style={{ backgroundColor: bgHex }}
        className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-[7px] sm:rounded-[9px]"
      >
        <span
          aria-hidden="true"
          className={cn(
            'absolute left-1.5 top-1 font-serif font-extrabold text-[#FFFDF8] drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]',
            CORNER_TEXT_CLASSES[size],
          )}
        >
          {glyph}
        </span>

        <CardCenterMark card={card} size={size} />

        <span
          aria-hidden="true"
          className={cn(
            'absolute bottom-1 right-1.5 rotate-180 font-serif font-extrabold text-[#FFFDF8] drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]',
            CORNER_TEXT_CLASSES[size],
          )}
        >
          {glyph}
        </span>
      </div>
    </div>
  );
}
