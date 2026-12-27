'use client';

import type { CheckersPiece } from '@boardgame/shared';
import { motion } from 'framer-motion';
import { Crown, X } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface CheckersPieceDiscProps {
  piece: CheckersPiece;
  isSelected: boolean;
  isMovable: boolean;
  isMandatoryCapture: boolean;
  isPendingCaptured: boolean;
}

const WHITE_DISC_STYLE = {
  background:
    'radial-gradient(circle at 34% 28%, #FFFDF8 0%, #F3E8D5 48%, #DCC9AC 88%, #C6B090 100%)',
  boxShadow:
    '0 4px 8px rgba(45, 30, 18, 0.34), 0 1px 2px rgba(45, 30, 18, 0.28), inset 0 1px 2px rgba(255, 255, 255, 0.85)',
};

const BLACK_DISC_STYLE = {
  background:
    'radial-gradient(circle at 34% 28%, #634634 0%, #442E20 46%, #2C1C12 88%, #1E120B 100%)',
  boxShadow:
    '0 4px 8px rgba(24, 14, 8, 0.48), 0 1px 2px rgba(24, 14, 8, 0.4), inset 0 1px 2px rgba(152, 114, 88, 0.42)',
};

function PieceRings({ isWhite }: { isWhite: boolean }): React.JSX.Element {
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-[14%] rounded-full border',
          isWhite
            ? 'border-[#C4AE8E]/80 shadow-[inset_0_1px_2px_rgba(92,68,45,0.22)]'
            : 'border-[#6E503D]/65 shadow-[inset_0_1px_2px_rgba(0,0,0,0.55)]',
        )}
      />
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-[28%] rounded-full border',
          isWhite
            ? 'border-[#D4C1A5]/85 shadow-[0_1px_1px_rgba(255,255,255,0.65)]'
            : 'border-[#573D2D]/60 shadow-[inset_0_1px_1px_rgba(0,0,0,0.45)]',
        )}
      />
    </>
  );
}

export function CheckersPieceDisc({
  piece,
  isSelected,
  isMovable,
  isMandatoryCapture,
  isPendingCaptured,
}: CheckersPieceDiscProps): React.JSX.Element {
  const isWhite = piece.color === 'white';
  const showCapturePulse = isMovable && isMandatoryCapture && !isSelected;

  return (
    <motion.div
      layout
      initial={{ scale: 0.84, opacity: 0 }}
      animate={{
        scale: isSelected ? 1.07 : 1,
        opacity: isPendingCaptured ? 0.45 : 1,
      }}
      exit={{ scale: 0.65, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      style={isWhite ? WHITE_DISC_STYLE : BLACK_DISC_STYLE}
      className={cn(
        'relative flex h-[78%] w-[78%] items-center justify-center rounded-full select-none',
        isSelected && 'ring-[3px] ring-terracotta ring-offset-1 ring-offset-boardDark',
        showCapturePulse && 'ring-2 ring-terracotta/80 animate-pulse',
        isPendingCaptured && 'ring-2 ring-dashed ring-terracotta/70 grayscale-[30%]',
        isMovable && !isSelected && 'transition-transform group-hover:scale-105',
      )}
    >
      <PieceRings isWhite={isWhite} />

      {piece.isKing && (
        <span
          aria-label="Дамка"
          className="relative z-10 flex h-[48%] w-[48%] items-center justify-center rounded-full bg-amber-500/20"
        >
          <Crown
            className={cn(
              'h-[76%] w-[76%] drop-shadow-[0_1px_2px_rgba(45,28,12,0.5)]',
              isWhite
                ? 'fill-amber-400 text-amber-700'
                : 'fill-amber-300 text-amber-200',
            )}
            strokeWidth={2.2}
          />
        </span>
      )}

      {isPendingCaptured && (
        <span
          aria-label="Збита у поточній серії"
          className="absolute -right-0.5 -top-0.5 z-20 flex h-4 w-4 items-center justify-center rounded-full bg-terracotta text-onAccent shadow-sm"
        >
          <X className="h-2.5 w-2.5" strokeWidth={3} />
        </span>
      )}
    </motion.div>
  );
}
