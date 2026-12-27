'use client';

import type { CSSProperties } from 'react';
import { cn } from '@/lib/cn';

export interface DominoTileProps {
  first: number;
  second: number;
  orientation: 'vertical' | 'horizontal';
  size?: 'sm' | 'md' | 'lg';
  isPlayable?: boolean;
  isSelected?: boolean;
  isDimmed?: boolean;
  className?: string;
  style?: CSSProperties;
}

const VERTICAL_PIPS: Record<number, readonly number[]> = {
  0: [],
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const HORIZONTAL_SIX_PIPS: readonly number[] = [0, 1, 2, 6, 7, 8];

const TILE_SIZES: Record<'vertical' | 'horizontal', Record<'sm' | 'md' | 'lg', string>> = {
  vertical: {
    sm: 'h-14 w-7 p-[3px] sm:h-16 sm:w-8 sm:p-1',
    md: 'h-16 w-8 p-1 sm:h-20 sm:w-10 sm:p-1',
    lg: 'h-[78px] w-[40px] p-1 sm:h-[94px] sm:w-[48px] sm:p-1.5',
  },
  horizontal: {
    sm: 'h-7 w-14 p-[3px] sm:h-8 sm:w-16 sm:p-1',
    md: 'h-8 w-16 p-1 sm:h-10 sm:w-20 sm:p-1',
    lg: 'h-[40px] w-[78px] p-1 sm:h-[48px] sm:w-[94px] sm:p-1.5',
  },
};

const PIP_SIZES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-1 w-1 sm:h-[5px] sm:w-[5px]',
  md: 'h-[5px] w-[5px] sm:h-1.5 sm:w-1.5',
  lg: 'h-1.5 w-1.5 sm:h-[7px] sm:w-[7px]',
};

const GRID_CELLS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;

function getActivePips(value: number, isHorizontal: boolean): readonly number[] {
  const clamped = Math.max(0, Math.min(6, Math.round(value)));
  if (isHorizontal && clamped === 6) {
    return HORIZONTAL_SIX_PIPS;
  }
  return VERTICAL_PIPS[clamped] ?? [];
}

function PipHalf({
  value,
  isHorizontal,
  size,
}: {
  value: number;
  isHorizontal: boolean;
  size: 'sm' | 'md' | 'lg';
}): React.JSX.Element {
  const active = getActivePips(value, isHorizontal);

  return (
    <div className="grid flex-1 grid-cols-3 grid-rows-3 place-items-center">
      {GRID_CELLS.map((cell) => (
        <span
          key={cell}
          className={cn(
            'rounded-full',
            PIP_SIZES[size],
            active.includes(cell) ? 'bg-[#3A2C20] shadow-[inset_0_1px_1px_rgba(0,0,0,0.35)]' : 'bg-transparent',
          )}
        />
      ))}
    </div>
  );
}

export function DominoTile({
  first,
  second,
  orientation,
  size = 'md',
  isPlayable = false,
  isSelected = false,
  isDimmed = false,
  className,
  style,
}: DominoTileProps): React.JSX.Element {
  const isHorizontal = orientation === 'horizontal';

  return (
    <div
      aria-hidden="true"
      style={style}
      className={cn(
        'relative flex select-none rounded-[8px] border bg-gradient-to-b from-[#FFFDF8] to-[#F5ECDC] transition-all duration-150 dark:from-[#E8DEC8] dark:to-[#DCD0B6]',
        isHorizontal ? 'flex-row' : 'flex-col',
        TILE_SIZES[orientation][size],
        isSelected
          ? 'border-olive shadow-[0_6px_14px_rgba(86,112,79,0.32)] ring-2 ring-olive'
          : isPlayable
            ? 'border-olive/85 shadow-[0_0_12px_rgba(86,112,79,0.35),0_3px_0_#9EAD96] ring-1 ring-olive/70 dark:shadow-[0_0_12px_rgba(103,136,94,0.45),0_3px_0_#596B52]'
            : 'border-[#D5C3A8] shadow-[0_2px_0_#C9B69A,0_2px_5px_rgba(58,44,32,0.1)] dark:border-[#B6A58B] dark:shadow-[0_2px_0_#8F7E66,0_3px_8px_rgba(0,0,0,0.45)]',
        isDimmed && 'opacity-45 saturate-75',
        className,
      )}
    >
      <PipHalf value={first} isHorizontal={isHorizontal} size={size} />
      <div
        className={cn(
          'shrink-0 bg-[#CBB89D] dark:bg-[#A69377]',
          isHorizontal ? 'mx-[2px] my-0.5 w-[1.5px]' : 'mx-0.5 my-[2px] h-[1.5px]',
        )}
      />
      <PipHalf value={second} isHorizontal={isHorizontal} size={size} />
    </div>
  );
}
