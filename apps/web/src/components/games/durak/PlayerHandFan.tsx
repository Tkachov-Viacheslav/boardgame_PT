'use client';

import { useEffect, useRef, useState, type TouchEvent } from 'react';
import type { DurakCard, DurakSuit } from '@boardgame/shared';
import { motion, type PanInfo } from 'framer-motion';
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

function getCardWidthPx(viewportWidth: number): number {
  if (viewportWidth >= 1024) return 106;
  if (viewportWidth >= 768) return 94;
  if (viewportWidth >= 640) return 82;
  return 76;
}

function computeDurakOverlap(
  containerWidth: number,
  viewportWidth: number,
  cardCount: number,
): { overlapPx: number; needsScroll: boolean } {
  if (cardCount <= 1 || containerWidth <= 0) {
    return { overlapPx: 0, needsScroll: false };
  }
  const cardWidth = getCardWidthPx(viewportWidth);
  const usableWidth = Math.max(200, containerWidth - 32);
  const idealStep = cardCount <= 6 ? Math.round(cardWidth * 0.72) : Math.round(cardWidth * 0.58);
  const maxStep = (usableWidth - cardWidth) / (cardCount - 1);
  const step = Math.max(14, Math.min(idealStep, maxStep));
  const overlapPx = Math.max(0, Math.round(cardWidth - step));
  const needsScroll = cardWidth + (cardCount - 1) * step > usableWidth + 1;
  return { overlapPx, needsScroll };
}

function useMeasuredHandMetrics(): {
  ref: React.RefObject<HTMLDivElement>;
  containerWidth: number;
  viewportWidth: number;
} {
  const ref = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(360);
  const [viewportWidth, setViewportWidth] = useState<number>(390);

  useEffect(() => {
    const el = ref.current;
    const update = (): void => {
      if (el) setContainerWidth(el.clientWidth);
      if (typeof window !== 'undefined') setViewportWidth(window.innerWidth);
    };
    update();
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const nextWidth = entries[0]?.contentRect.width;
      if (nextWidth) setContainerWidth(nextWidth);
      if (typeof window !== 'undefined') setViewportWidth(window.innerWidth);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, containerWidth, viewportWidth };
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

interface DurakHandCardButtonProps {
  card: DurakCard;
  index: number;
  total: number;
  overlapPx: number;
  needsScroll: boolean;
  trumpSuit: DurakSuit;
  isPlayable: boolean;
  isTransferable: boolean;
  isSelected: boolean;
  isDimmed: boolean;
  isPeeked: boolean;
  onPeek: (index: number) => void;
  onClick: (card: DurakCard, isPlayable: boolean) => void;
  onDragStart: (card: DurakCard, index: number) => void;
  onDragEnd: (card: DurakCard, isPlayable: boolean, info: PanInfo) => void;
}

function DurakHandCardButton({
  card,
  index,
  total,
  overlapPx,
  needsScroll,
  trumpSuit,
  isPlayable,
  isTransferable,
  isSelected,
  isDimmed,
  isPeeked,
  onPeek,
  onClick,
  onDragStart,
  onDragEnd,
}: DurakHandCardButtonProps): JSX.Element {
  const { rotate, translateY } = getFanTransform(index, total);
  const restY = isSelected ? -16 : isPeeked ? translateY - 22 : translateY;

  return (
    <motion.button
      type="button"
      aria-disabled={!isPlayable}
      onClick={() => onClick(card, isPlayable)}
      drag={isPlayable ? 'y' : false}
      dragDirectionLock
      dragSnapToOrigin
      dragElastic={0.35}
      dragConstraints={{ top: -130, bottom: 10 }}
      onDragStart={() => onDragStart(card, index)}
      onDragEnd={(_, info) => onDragEnd(card, isPlayable, info)}
      onMouseEnter={() => onPeek(index)}
      aria-label={formatCardAriaLabel(card)}
      aria-pressed={isSelected}
      initial={false}
      animate={{
        rotate: isSelected || isPeeked ? 0 : rotate,
        y: restY,
        scale: isPeeked && !isSelected ? 1.07 : 1,
      }}
      whileDrag={isPlayable ? { scale: 1.05, zIndex: 60, rotate: 0 } : undefined}
      whileTap={isPlayable ? { scale: 0.97 } : undefined}
      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
      style={{
        zIndex: isPeeked ? 50 : isSelected ? 40 : index + 1,
        marginLeft: index > 0 && overlapPx > 0 ? `-${overlapPx}px` : undefined,
      }}
      className={cn(
        'relative shrink-0 rounded-[11px] focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta',
        needsScroll ? 'touch-pan-x' : 'touch-none',
        isPlayable ? 'cursor-grab active:cursor-grabbing' : 'cursor-default',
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
  const draggedCardIdRef = useRef<{ id: string; at: number } | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const isScrubbingRef = useRef<boolean>(false);
  const lastScrubAtRef = useRef<number>(0);
  const fanRowRef = useRef<HTMLDivElement>(null);
  const [peekIndex, setPeekIndex] = useState<number | null>(null);

  const { ref, containerWidth, viewportWidth } = useMeasuredHandMetrics();
  const { overlapPx, needsScroll } = computeDurakOverlap(
    containerWidth,
    viewportWidth,
    cards.length,
  );
  const hasAnyPlayable = playableCardIds.size > 0;

  function handleCardClick(card: DurakCard, isPlayable: boolean): void {
    if (!isPlayable || Date.now() - lastScrubAtRef.current < 180) return;
    const lastDrag = draggedCardIdRef.current;
    if (lastDrag && lastDrag.id === card.id && Date.now() - lastDrag.at < 140) return;
    setPeekIndex(null);
    onCardTap(card);
  }

  function handleCardDragStart(card: DurakCard, index: number): void {
    if (isScrubbingRef.current) return;
    draggedCardIdRef.current = { id: card.id, at: Date.now() };
    setPeekIndex(index);
  }

  function handleCardDragEnd(card: DurakCard, isPlayable: boolean, info: PanInfo): void {
    if (isScrubbingRef.current) return;
    draggedCardIdRef.current = { id: card.id, at: Date.now() };
    setPeekIndex(null);
    if (isPlayable && (info.offset.y < -52 || info.velocity.y < -420)) {
      onCardTap(card);
    }
  }

  function handleTouchStart(event: TouchEvent<HTMLDivElement>): void {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    isScrubbingRef.current = false;
  }

  function handleTouchMove(event: TouchEvent<HTMLDivElement>): void {
    if (needsScroll) return;
    const touch = event.touches[0];
    const start = touchStartRef.current;
    const row = fanRowRef.current;
    if (!touch || !start || !row || cards.length === 0) return;

    const dx = Math.abs(touch.clientX - start.x);
    const dy = Math.abs(touch.clientY - start.y);
    if (!isScrubbingRef.current) {
      if (dx <= 8 || dx < dy) return;
      isScrubbingRef.current = true;
    }

    const rect = row.getBoundingClientRect();
    const ratio = rect.width > 0 ? (touch.clientX - rect.left) / rect.width : 0;
    const nextIndex = Math.floor(Math.max(0, Math.min(0.9999, ratio)) * cards.length);
    setPeekIndex(nextIndex);
  }

  function handleTouchEnd(): void {
    if (isScrubbingRef.current) {
      lastScrubAtRef.current = Date.now();
    }
    touchStartRef.current = null;
    isScrubbingRef.current = false;
    setPeekIndex(null);
  }

  if (cards.length === 0) {
    return (
      <div className="flex h-[78px] items-center justify-center text-xs font-medium text-textMuted sm:h-[104px] sm:text-sm">
        У вас немає карт на руках
      </div>
    );
  }

  return (
    <div
      ref={ref}
      aria-label="Ваші карти"
      onMouseLeave={() => setPeekIndex(null)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className={cn(
        'w-full px-4 pb-4 sm:pb-2',
        needsScroll
          ? '-mt-8 overflow-x-auto pt-12 sm:-mt-6 sm:pt-12'
          : 'flex touch-none items-end justify-center overflow-visible pt-4 sm:pt-5',
      )}
    >
      <div
        ref={fanRowRef}
        className={cn('flex items-end', needsScroll ? 'mx-auto w-max' : 'justify-center')}
      >
        {cards.map((card, index) => {
          const isPlayable = isInteractive && playableCardIds.has(card.id);
          const isTransferable = isPlayable && transferableCardIds.has(card.id);
          const isSelected = isPlayable && selectedCardId === card.id;
          const isDimmed = isInteractive && hasAnyPlayable && !isPlayable;

          return (
            <DurakHandCardButton
              key={card.id}
              card={card}
              index={index}
              total={cards.length}
              overlapPx={overlapPx}
              needsScroll={needsScroll}
              trumpSuit={trumpSuit}
              isPlayable={isPlayable}
              isTransferable={isTransferable}
              isSelected={isSelected}
              isDimmed={isDimmed}
              isPeeked={peekIndex === index}
              onPeek={setPeekIndex}
              onClick={handleCardClick}
              onDragStart={handleCardDragStart}
              onDragEnd={handleCardDragEnd}
            />
          );
        })}
      </div>
    </div>
  );
}
