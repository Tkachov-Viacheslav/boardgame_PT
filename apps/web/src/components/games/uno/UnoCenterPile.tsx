'use client';

import type {
  UnoCard as UnoCardModel,
  UnoColor,
  UnoDirection,
} from '@boardgame/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { OwlCardBackSvg } from '@/components/games/durak/OwlCardBackSvg';
import { cn } from '@/lib/cn';
import { UnoCard } from './UnoCard';
import { UNO_COLOR_META } from './unoMeta';

export interface UnoCenterPileProps {
  topCard: UnoCardModel;
  activeColor: UnoColor;
  direction: UnoDirection;
  drawPileCount: number;
  pendingDrawCount: number;
  canDraw: boolean;
  statusMessage: string;
  onDraw: () => void;
}

interface DrawPileStackProps {
  count: number;
  canDraw: boolean;
  onDraw: () => void;
}

function DrawPileStack({ count, canDraw, onDraw }: DrawPileStackProps): React.JSX.Element {
  return (
    <motion.button
      type="button"
      disabled={!canDraw}
      onClick={onDraw}
      whileHover={canDraw ? { y: -4, scale: 1.03 } : undefined}
      whileTap={canDraw ? { scale: 0.96 } : undefined}
      aria-label={`Колода добору: ${count} карт${canDraw ? '. Натисніть, щоб взяти карту' : ''}`}
      className={cn(
        'group relative flex flex-col items-center focus:outline-none',
        canDraw ? 'cursor-pointer' : 'cursor-default',
      )}
    >
      <div className="relative h-[98px] w-[68px] sm:h-[118px] sm:w-[82px]">
        {count > 2 && (
          <div
            aria-hidden="true"
            className="absolute left-1.5 top-1.5 h-full w-full rounded-[11px] border border-[#FFFDF8] bg-[#FFFDF8] p-[3px] opacity-70 shadow-sm dark:border-[#DFD4BF] dark:bg-[#F5EFE2] sm:rounded-[13px]"
          >
            <OwlCardBackSvg compact className="rounded-[8px]" />
          </div>
        )}
        {count > 1 && (
          <div
            aria-hidden="true"
            className="absolute left-0.5 top-0.5 h-full w-full rounded-[11px] border border-[#FFFDF8] bg-[#FFFDF8] p-[3px] opacity-85 shadow-sm dark:border-[#DFD4BF] dark:bg-[#F5EFE2] sm:rounded-[13px]"
          >
            <OwlCardBackSvg compact className="rounded-[8px]" />
          </div>
        )}
        <div
          className={cn(
            'relative h-full w-full overflow-hidden rounded-[11px] border-2 bg-[#FFFDF8] p-[3px] shadow-md transition dark:bg-[#F5EFE2] dark:shadow-[0_6px_14px_rgba(0,0,0,0.45)] sm:rounded-[13px]',
            canDraw
              ? 'border-[#DFA428] ring-2 ring-[#DFA428]/50 shadow-[0_8px_18px_rgba(196,93,62,0.28)]'
              : 'border-[#FFFDF8] dark:border-[#DFD4BF]',
          )}
        >
          <OwlCardBackSvg className="rounded-[8px]" />
        </div>

        <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 rounded-full border border-[#FFFDF8]/70 bg-[#3A2C20] px-2.5 py-0.5 text-[11px] font-extrabold leading-none text-[#FFFDF8] shadow dark:border-borderWarm dark:bg-[#201A15] dark:text-[#F5EFE2]">
          {count}
        </span>
      </div>
    </motion.button>
  );
}

interface PileStatusPillsProps {
  activeColor: UnoColor;
  direction: UnoDirection;
  pendingDrawCount: number;
}

function PileStatusPills({
  activeColor,
  direction,
  pendingDrawCount,
}: PileStatusPillsProps): React.JSX.Element {
  const colorMeta = UNO_COLOR_META[activeColor];
  const directionGlyph = direction === 1 ? '↻' : '↺';
  const directionLabel = direction === 1 ? 'За годинниковою' : 'Проти годинникової';

  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold shadow-sm sm:text-xs',
          colorMeta.pillBg,
          colorMeta.pillText,
        )}
      >
        <span
          aria-hidden="true"
          style={{ backgroundColor: colorMeta.hex }}
          className="h-2.5 w-2.5 rounded-full border border-[#FFFDF8]/80 shadow-sm"
        />
        {colorMeta.labelUk}
      </span>

      <span
        title={directionLabel}
        aria-label={`Напрямок ходу: ${directionLabel}`}
        className="inline-flex items-center gap-1 rounded-full border border-borderWarm bg-surface/90 px-2.5 py-0.5 text-xs font-extrabold text-textPrimary shadow-sm"
      >
        <span aria-hidden="true" className="text-sm leading-none">
          {directionGlyph}
        </span>
        <span className="hidden sm:inline">{direction === 1 ? 'Вправо' : 'Вліво'}</span>
      </span>

      {pendingDrawCount > 0 && (
        <motion.span
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="inline-flex items-center rounded-full bg-terracotta px-2.5 py-0.5 text-xs font-extrabold text-onAccent shadow-md ring-2 ring-[#FFFDF8]/80 dark:ring-borderWarm"
        >
          +{pendingDrawCount}
        </motion.span>
      )}
    </div>
  );
}

export function UnoCenterPile({
  topCard,
  activeColor,
  direction,
  drawPileCount,
  pendingDrawCount,
  canDraw,
  statusMessage,
  onDraw,
}: UnoCenterPileProps): React.JSX.Element {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2.5 px-3 py-1 sm:gap-3.5">
      <div className="flex items-center justify-center gap-6 sm:gap-10">
        <DrawPileStack count={drawPileCount} canDraw={canDraw} onDraw={onDraw} />

        <div className="relative flex items-center justify-center">
          <AnimatePresence mode="popLayout">
            <motion.div
              key={topCard.id}
              initial={{ opacity: 0, scale: 0.78, rotate: -10, y: -12 }}
              animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 420, damping: 26 }}
            >
              <UnoCard card={topCard} size="md" />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <PileStatusPills
        activeColor={activeColor}
        direction={direction}
        pendingDrawCount={pendingDrawCount}
      />

      <p
        aria-live="polite"
        className="max-w-md truncate rounded-full border border-borderWarm/80 bg-surface/85 px-3.5 py-1 text-center text-[11px] font-semibold text-textPrimary shadow-sm sm:text-xs"
      >
        {statusMessage}
      </p>
    </div>
  );
}
