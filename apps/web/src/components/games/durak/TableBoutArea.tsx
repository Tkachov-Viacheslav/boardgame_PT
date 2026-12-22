'use client';

import type { DurakSuit, DurakTablePair } from '@boardgame/shared';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/cn';
import { PlayingCard } from './PlayingCard';
import type { SettlingBoutState } from './useDurakBoutTransition';

export interface TableBoutAreaProps {
  tablePairs: DurakTablePair[];
  trumpSuit: DurakSuit;
  targetablePairIndices: Set<number>;
  statusMessage: string | null;
  settlingBout?: SettlingBoutState | null;
  myId?: string;
  canCatchCheat?: boolean;
  onSelectTargetPair: (pairIndex: number) => void;
  onCatchCheat?: (pairIndex: number, slot: 'attack' | 'defense') => void;
}

interface BoutPairItemProps {
  pair: DurakTablePair;
  index: number;
  trumpSuit: DurakSuit;
  isTargetable: boolean;
  canCatchCheat: boolean;
  compact: boolean;
  onSelect: (pairIndex: number) => void;
  onCatchCheat?: (pairIndex: number, slot: 'attack' | 'defense') => void;
}

function BoutPairItem({
  pair,
  index,
  trumpSuit,
  isTargetable,
  canCatchCheat,
  compact,
  onSelect,
  onCatchCheat,
}: BoutPairItemProps): JSX.Element {
  const cardSize = compact ? 'sm' : 'md';
  const catchable = canCatchCheat && !isTargetable && Boolean(onCatchCheat);
  const content = (
    <div className="relative pb-3 pr-3 sm:pb-4 sm:pr-4">
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        onClick={catchable ? () => onCatchCheat?.(index, 'attack') : undefined}
        className={cn(catchable && 'cursor-pointer')}
      >
        <PlayingCard
          card={pair.attack}
          size={cardSize}
          isTrump={pair.attack.suit === trumpSuit}
          className={cn(isTargetable && 'border-olive')}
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
            onClick={
              catchable
                ? (e) => {
                    e.stopPropagation();
                    onCatchCheat?.(index, 'defense');
                  }
                : undefined
            }
            className={cn(
              'absolute left-3 top-3 rotate-[6deg] sm:left-4 sm:top-4 md:left-5 md:top-5',
              catchable && 'cursor-pointer',
            )}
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
        <span className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-olive px-2 py-0.5 text-[10px] font-bold text-onAccent shadow-sm">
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
        className="rounded-xl p-0.5 ring-2 ring-olive ring-offset-2 ring-offset-felt transition-transform hover:scale-[1.04] active:scale-[0.98]"
      >
        {content}
      </button>
    );
  }

  return <div className="p-0.5">{content}</div>;
}

function getSettlingExitTarget(
  settling: SettlingBoutState,
  myId: string | undefined,
  reducedMotion: boolean,
): { x: number; y: number; scale: number; opacity: number } {
  if (settling.stage !== 'exit') {
    return { x: 0, y: 0, scale: 1, opacity: 1 };
  }
  if (reducedMotion) {
    return { x: 0, y: 0, scale: 0.96, opacity: 0 };
  }
  if (settling.bout.outcome === 'bito') {
    return { x: 110, y: -18, scale: 0.78, opacity: 0 };
  }
  if (myId && settling.bout.defenderId === myId) {
    return { x: 0, y: 95, scale: 0.82, opacity: 0 };
  }
  return { x: 0, y: -90, scale: 0.82, opacity: 0 };
}

export function TableBoutArea({
  tablePairs,
  trumpSuit,
  targetablePairIndices,
  statusMessage,
  settlingBout = null,
  myId,
  canCatchCheat = false,
  onSelectTargetPair,
  onCatchCheat,
}: TableBoutAreaProps): JSX.Element {
  const reducedMotion = Boolean(useReducedMotion());
  const showingSettling = tablePairs.length === 0 && settlingBout !== null;
  const displayedPairs = showingSettling ? settlingBout.bout.pairs : tablePairs;
  const compact = displayedPairs.length >= 4;
  const emptyTarget = new Set<number>();

  return (
    <div className="flex h-full w-full flex-col items-center justify-center px-2 py-1 sm:px-32 md:px-40 lg:px-48">
      {showingSettling ? (
        <motion.div
          key={`outcome-${settlingBout.bout.id}`}
          initial={{ opacity: 0, y: -6, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.2 }}
          role="status"
          className={cn(
            'mb-1.5 max-w-[92%] rounded-full px-3.5 py-1 text-center text-[11px] font-bold text-onAccent shadow-sm sm:mb-3 sm:px-4 sm:text-xs',
            settlingBout.bout.outcome === 'bito' ? 'bg-olive' : 'bg-terracotta',
          )}
        >
          {settlingBout.bout.outcome === 'bito'
            ? 'Бито! Карти йдуть у відбій'
            : `${settlingBout.bout.defenderNickname} забирає карти`}
        </motion.div>
      ) : (
        statusMessage && (
          <div className="mb-1.5 max-w-[92%] rounded-full border border-borderWarm bg-surface/90 px-3 py-1 text-center text-[11px] font-semibold text-textPrimary shadow-sm backdrop-blur-[2px] sm:mb-3 sm:px-4 sm:text-xs">
            {statusMessage}
          </div>
        )
      )}

      {displayedPairs.length === 0 ? (
        <div className="flex min-h-[84px] items-center justify-center rounded-2xl border border-dashed border-olive/30 px-5 py-3 text-center text-xs font-medium text-olive/80 dark:border-borderWarm/50 dark:text-textMuted sm:min-h-[112px] sm:text-sm">
          Стіл порожній — очікуємо атаку
        </div>
      ) : showingSettling ? (
        <motion.div
          key={`settling-pairs-${settlingBout.bout.id}`}
          aria-label="Завершений кін"
          initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
          animate={getSettlingExitTarget(settlingBout, myId, reducedMotion)}
          transition={{ duration: reducedMotion ? 0.2 : 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none flex max-w-[780px] flex-wrap items-center justify-center gap-x-2.5 gap-y-2 sm:gap-x-5 sm:gap-y-3 md:gap-x-6 md:gap-y-4 lg:max-w-[920px]"
        >
          {settlingBout.bout.pairs.map((pair, index) => (
            <BoutPairItem
              key={`settling-${settlingBout.bout.id}-${pair.attack.id}-${index}`}
              pair={pair}
              index={index}
              trumpSuit={trumpSuit}
              isTargetable={emptyTarget.has(index)}
              canCatchCheat={false}
              compact={compact}
              onSelect={onSelectTargetPair}
            />
          ))}
        </motion.div>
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
              canCatchCheat={canCatchCheat}
              compact={compact}
              onSelect={onSelectTargetPair}
              onCatchCheat={onCatchCheat}
            />
          ))}
        </div>
      )}
    </div>
  );
}
