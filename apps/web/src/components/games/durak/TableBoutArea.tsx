'use client';

import type { DurakSuit, DurakTablePair } from '@boardgame/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/cn';
import { PlayingCard } from './PlayingCard';

export interface TableBoutAreaProps {
  tablePairs: DurakTablePair[];
  trumpSuit: DurakSuit;
  targetablePairIndices: Set<number>;
  statusMessage: string | null;
  onSelectTargetPair: (pairIndex: number) => void;
}

interface BoutPairItemProps {
  pair: DurakTablePair;
  index: number;
  trumpSuit: DurakSuit;
  isTargetable: boolean;
  compact: boolean;
  onSelect: (pairIndex: number) => void;
}

function BoutPairItem({
  pair,
  index,
  trumpSuit,
  isTargetable,
  compact,
  onSelect,
}: BoutPairItemProps): JSX.Element {
  const cardSize = compact ? 'sm' : 'md';
  const content = (
    <div className="relative pb-3 pr-3 sm:pb-4 sm:pr-4">
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
      >
        <PlayingCard
          card={pair.attack}
          size={cardSize}
          isTrump={pair.attack.suit === trumpSuit}
          className={cn(isTargetable && 'border-[#56704F]')}
        />
      </motion.div>

      <AnimatePresence>
        {pair.defense && (
          <motion.div
            key={pair.defense.id}
            initial={{ opacity: 0, x: 14, y: -12, scale: 0.94 }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="absolute left-3 top-3 rotate-[6deg] sm:left-4 sm:top-4 md:left-5 md:top-5"
          >
            <PlayingCard
              card={pair.defense}
              size={cardSize}
              isTrump={pair.defense.suit === trumpSuit}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {isTargetable && (
        <span className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#56704F] px-2 py-0.5 text-[10px] font-bold text-[#FFFDF8] shadow-sm">
          Побити
        </span>
      )}
    </div>
  );

  if (isTargetable) {
    return (
      <button
        type="button"
        onClick={() => onSelect(index)}
        aria-label={`Побити карту ${index + 1}`}
        className="rounded-xl p-0.5 ring-2 ring-[#56704F] ring-offset-2 ring-offset-[#DDE5D7] transition-transform hover:scale-[1.04] active:scale-[0.98]"
      >
        {content}
      </button>
    );
  }

  return <div className="p-0.5">{content}</div>;
}

export function TableBoutArea({
  tablePairs,
  trumpSuit,
  targetablePairIndices,
  statusMessage,
  onSelectTargetPair,
}: TableBoutAreaProps): JSX.Element {
  const compact = tablePairs.length >= 4;

  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-2 py-1 sm:px-32 md:px-40 lg:px-48">
      {statusMessage && (
        <div className="mb-1.5 max-w-[92%] rounded-full border border-[#C8D4BF] bg-[#FFFDF8]/85 px-3 py-1 text-center text-[11px] font-semibold text-[#3A2C20] shadow-sm backdrop-blur-[2px] sm:mb-3 sm:px-4 sm:text-xs">
          {statusMessage}
        </div>
      )}

      {tablePairs.length === 0 ? (
        <div className="flex min-h-[84px] items-center justify-center rounded-2xl border border-dashed border-[#56704F]/25 px-5 py-3 text-center text-xs font-medium text-[#56704F]/75 sm:min-h-[112px] sm:text-sm">
          Стіл порожній — очікуємо атаку
        </div>
      ) : (
        <div
          aria-label="Карти на столі"
          className="flex max-w-[780px] flex-wrap items-center justify-center gap-x-2.5 gap-y-2 sm:gap-x-5 sm:gap-y-3 md:gap-x-6 md:gap-y-4 lg:max-w-[920px]"
        >
          {tablePairs.map((pair, index) => (
            <BoutPairItem
              key={`${pair.attack.id}-${index}`}
              pair={pair}
              index={index}
              trumpSuit={trumpSuit}
              isTargetable={targetablePairIndices.has(index)}
              compact={compact}
              onSelect={onSelectTargetPair}
            />
          ))}
        </div>
      )}
    </div>
  );
}
