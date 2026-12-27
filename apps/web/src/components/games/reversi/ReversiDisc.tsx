'use client';

import type { ReversiColor } from '@boardgame/shared';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/cn';

export interface ReversiDiscProps {
  color: ReversiColor;
  isLastPlaced: boolean;
  isJustFlipped: boolean;
  isPreviewFlipped: boolean;
  flipDelayIndex?: number;
}

const WHITE_DISC_STYLE = {
  background:
    'radial-gradient(circle at 33% 26%, #FFFFFF 0%, #F6EFE2 50%, #DFD0B7 88%, #C6B294 100%)',
  boxShadow:
    '0 4px 8px rgba(15, 36, 22, 0.42), 0 1px 2px rgba(15, 36, 22, 0.3), inset 0 1px 2px rgba(255, 255, 255, 0.9)',
};

const BLACK_DISC_STYLE = {
  background:
    'radial-gradient(circle at 33% 26%, #56524E 0%, #2D2A27 48%, #1A1816 86%, #100E0D 100%)',
  boxShadow:
    '0 4px 9px rgba(8, 22, 13, 0.56), 0 1px 2px rgba(8, 22, 13, 0.44), inset 0 1px 2px rgba(145, 139, 132, 0.36)',
};

export function ReversiDisc({
  color,
  isLastPlaced,
  isJustFlipped,
  isPreviewFlipped,
  flipDelayIndex = 0,
}: ReversiDiscProps): React.JSX.Element {
  const isWhite = color === 'white';
  const prefersReducedMotion = useReducedMotion();
  const delay = isJustFlipped && !prefersReducedMotion ? Math.min(flipDelayIndex * 0.035, 0.24) : 0;

  return (
    <motion.div
      initial={
        prefersReducedMotion
          ? false
          : isJustFlipped
            ? { scaleX: 0.12, scaleY: 1.06 }
            : isLastPlaced
              ? { scale: 0.65, opacity: 0 }
              : false
      }
      animate={{ scaleX: 1, scaleY: 1, scale: 1, opacity: 1 }}
      transition={{
        duration: prefersReducedMotion ? 0 : isJustFlipped ? 0.28 : 0.2,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      style={isWhite ? WHITE_DISC_STYLE : BLACK_DISC_STYLE}
      className={cn(
        'relative flex h-[80%] w-[80%] items-center justify-center rounded-full select-none transition-transform duration-150',
        isPreviewFlipped && 'ring-2 ring-amber-300/95 ring-offset-1 ring-offset-[#266041] scale-[0.94]',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-[13%] rounded-full border',
          isWhite
            ? 'border-[#C9B79A]/70 shadow-[inset_0_1px_2px_rgba(92,68,45,0.18)]'
            : 'border-[#57524C]/55 shadow-[inset_0_1px_2px_rgba(0,0,0,0.55)]',
        )}
      />

      {isLastPlaced && (
        <span
          aria-hidden="true"
          className={cn(
            'relative z-10 h-[22%] w-[22%] rounded-full shadow-sm',
            isWhite ? 'bg-terracotta/90' : 'bg-amber-300/90',
          )}
        />
      )}
    </motion.div>
  );
}
