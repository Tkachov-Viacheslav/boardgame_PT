'use client';

import type { DurakCard, DurakSuit } from '@boardgame/shared';
import { motion } from 'framer-motion';
import { cn } from '@/lib/cn';
import { formatCardAriaLabel } from './cardMeta';
import { PlayingCard } from './PlayingCard';

export interface PlayerHandFanProps {
  cards: DurakCard[];
  trumpSuit: DurakSuit;
  playableCardIds: Set<string>;
  transferableCardIds: Set<string>;
  selectedCardId: string | null;
  isInteractive: boolean;
  onCardTap: (card: DurakCard) => void;
}

function getOverlapClass(count: number): string {
  if (count <= 6) {
    return '-ml-3 sm:-ml-4';
  }
  if (count <= 10) {
    return '-ml-5 sm:-ml-6';
  }
  if (count <= 14) {
    return '-ml-7 sm:-ml-8';
  }
  return '-ml-8 sm:-ml-10';
}

function getFanTransform(index: number, total: number): { rotate: number; translateY: number } {
  if (total <= 1) {
    return { rotate: 0, translateY: 0 };
  }
  const mid = (total - 1) / 2;
  const normalized = (index - mid) / Math.max(mid, 1);
  const maxAngle = total > 10 ? 5 : 8;
  const rotate = normalized * maxAngle;
  const translateY = Math.round(normalized * normalized * (total > 10 ? 6 : 10));
  return { rotate, translateY };
}

export function PlayerHandFan({
  cards,
  trumpSuit,
  playableCardIds,
  transferableCardIds,
  selectedCardId,
  isInteractive,
  onCardTap,
}: PlayerHandFanProps): JSX.Element {
  const overlapClass = getOverlapClass(cards.length);
  const hasAnyPlayable = playableCardIds.size > 0;

  if (cards.length === 0) {
    return (
      <div className="flex h-[78px] items-center justify-center text-xs font-medium text-[#7A6A58] sm:h-[104px] sm:text-sm">
        У вас немає карт на руках
      </div>
    );
  }

  return (
    <div
      aria-label="Ваші карти"
      className="flex w-full items-end justify-center overflow-x-auto px-3 pb-1 pt-4 sm:px-4 sm:pt-5"
    >
      <div className="flex items-end justify-center">
        {cards.map((card, index) => {
          const isPlayable = isInteractive && playableCardIds.has(card.id);
          const isTransferable = isPlayable && transferableCardIds.has(card.id);
          const isSelected = isPlayable && selectedCardId === card.id;
          const isDimmed = isInteractive && hasAnyPlayable && !isPlayable;
          const { rotate, translateY } = getFanTransform(index, cards.length);

          return (
            <motion.button
              key={card.id}
              type="button"
              disabled={!isPlayable}
              onClick={() => onCardTap(card)}
              aria-label={formatCardAriaLabel(card)}
              aria-pressed={isSelected}
              initial={false}
              animate={{
                rotate: isSelected ? 0 : rotate,
                y: isSelected ? -16 : translateY,
              }}
              whileHover={isPlayable && !isSelected ? { y: translateY - 10 } : undefined}
              whileTap={isPlayable ? { scale: 0.97 } : undefined}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              style={{ zIndex: isSelected ? 40 : index + 1 }}
              className={cn(
                'relative shrink-0 rounded-[11px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C45D3E]',
                index > 0 && overlapClass,
                isPlayable ? 'cursor-pointer' : 'cursor-default',
              )}
            >
              <PlayingCard
                card={card}
                size="lg"
                isTrump={card.suit === trumpSuit}
                isTransferable={isTransferable}
                isSelected={isSelected}
                isPlayable={isPlayable}
                isDimmed={isDimmed}
              />
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
