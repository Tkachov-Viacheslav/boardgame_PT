'use client';

import { useEffect, useRef, useState, type TouchEvent } from 'react';
import type { DurakCard, DurakSuit } from '@boardgame/shared';
import { motion, type PanInfo } from 'framer-motion';
import { cn } from '@/lib/cn';
import { formatCardAriaLabel } from './cardMeta';
import { PlayingCard } from './PlayingCard';

export interface CardDropPayload {
  card: DurakCard;
  pointX: number;
  pointY: number;
  offsetY: number;
  velocityY: number;
}

export interface PlayerHandFanProps {
  cards: DurakCard[];
  trumpSuit: DurakSuit;
  playableCardIds: Set<string>;
  transferableCardIds: Set<string>;
  selectedCardId: string | null;
  canTransferSelected: boolean;
  singleDefendPairIndex: number | null;
  isInteractive: boolean;
  onCardTap: (card: DurakCard) => void;
  onTransferSelected: () => void;
  onDefendSingle: (pairIndex: number) => void;
  onCardDragStart?: (card: DurakCard) => void;
  onCardDragMove?: (card: DurakCard, pointX: number, pointY: number) => void;
  onCardDragEnd?: (payload: CardDropPayload) => void;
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
  ref: React.RefObject<HTMLDivElement | null>;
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
  isDragging: boolean;
  showChoicePopover: boolean;
  singleDefendPairIndex: number | null;
  isDimmed: boolean;
  isPeeked: boolean;
  onPeek: (index: number) => void;
  onClick: (card: DurakCard, isPlayable: boolean) => void;
  onTransferSelected: () => void;
  onDefendSingle: (pairIndex: number) => void;
  onDragStart: (card: DurakCard, index: number) => void;
  onDragMove: (card: DurakCard, isPlayable: boolean, info: PanInfo) => void;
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
  isDragging,
  showChoicePopover,
  singleDefendPairIndex,
  isDimmed,
  isPeeked,
  onPeek,
  onClick,
  onTransferSelected,
  onDefendSingle,
  onDragStart,
  onDragMove,
  onDragEnd,
}: DurakHandCardButtonProps): React.JSX.Element {
  const { rotate, translateY } = getFanTransform(index, total);
  const restY = isSelected ? -16 : isPeeked ? translateY - 22 : translateY;
  const restRotate = isSelected || isPeeked || isDragging ? 0 : rotate;
  const restScale = isPeeked && !isSelected && !isDragging ? 1.07 : 1;

  return (
    <div
      style={{
        zIndex: isDragging ? 95 : showChoicePopover ? 70 : isPeeked ? 50 : isSelected ? 40 : index + 1,
        marginLeft: index > 0 && overlapPx > 0 ? `-${overlapPx}px` : undefined,
        transform: `translateY(${restY}px) rotate(${restRotate}deg) scale(${restScale})`,
      }}
      className={cn(
        'relative shrink-0',
        !isDragging && 'transition-transform duration-150 ease-out',
      )}
    >
      {showChoicePopover && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="absolute -top-14 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-1 rounded-full border border-borderWarm bg-surface/95 p-1 shadow-lg backdrop-blur-sm"
        >
          {singleDefendPairIndex !== null && (
            <button
              type="button"
              onClick={() => onDefendSingle(singleDefendPairIndex)}
              className="whitespace-nowrap rounded-full bg-olive px-2.5 py-1 text-[11px] font-bold text-onAccent shadow-sm transition hover:bg-oliveHover active:scale-95 sm:text-xs"
            >
              Побити
            </button>
          )}
          <button
            type="button"
            onClick={onTransferSelected}
            className="whitespace-nowrap rounded-full bg-[#B57B3E] px-2.5 py-1 text-[11px] font-bold text-onAccent shadow-sm transition hover:bg-[#9D6832] active:scale-95 sm:text-xs"
          >
            ⇄ Перевести
          </button>
        </div>
      )}

      <motion.button
        type="button"
        aria-disabled={!isPlayable}
        onClick={() => onClick(card, isPlayable)}
        drag={isPlayable}
        dragSnapToOrigin
        dragElastic={0.15}
        onDragStart={() => onDragStart(card, index)}
        onDrag={(_, info) => onDragMove(card, isPlayable, info)}
        onDragEnd={(_, info) => onDragEnd(card, isPlayable, info)}
        onMouseEnter={() => onPeek(index)}
        aria-label={formatCardAriaLabel(card)}
        aria-pressed={isSelected}
        whileDrag={isPlayable ? { scale: 1.06 } : undefined}
        whileTap={isPlayable ? { scale: 0.97 } : undefined}
        className={cn(
          'relative rounded-[11px] focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta',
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
    </div>
  );
}

export function PlayerHandFan({
  cards,
  trumpSuit,
  playableCardIds,
  transferableCardIds,
  selectedCardId,
  canTransferSelected,
  singleDefendPairIndex,
  isInteractive,
  onCardTap,
  onTransferSelected,
  onDefendSingle,
  onCardDragStart,
  onCardDragMove,
  onCardDragEnd,
}: PlayerHandFanProps): React.JSX.Element {
  const draggedCardIdRef = useRef<{ id: string; at: number } | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const isScrubbingRef = useRef<boolean>(false);
  const lastScrubAtRef = useRef<number>(0);
  const fanRowRef = useRef<HTMLDivElement>(null);
  const draggingIdRef = useRef<string | null>(null);
  const [peekIndex, setPeekIndex] = useState<number | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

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

  function handleCardDragStart(card: DurakCard): void {
    if (isScrubbingRef.current) return;
    draggedCardIdRef.current = { id: card.id, at: Date.now() };
    draggingIdRef.current = card.id;
    setDraggingId(card.id);
    onCardDragStart?.(card);
  }

  function handleCardDragMove(card: DurakCard, isPlayable: boolean, info: PanInfo): void {
    if (isScrubbingRef.current || !isPlayable) return;
    onCardDragMove?.(card, info.point.x, info.point.y);
  }

  function handleCardDragEnd(card: DurakCard, isPlayable: boolean, info: PanInfo): void {
    if (isScrubbingRef.current) return;
    draggedCardIdRef.current = { id: card.id, at: Date.now() };
    draggingIdRef.current = null;
    setDraggingId(null);
    setPeekIndex(null);
    if (!isPlayable) return;
    if (onCardDragEnd) {
      onCardDragEnd({
        card,
        pointX: info.point.x,
        pointY: info.point.y,
        offsetY: info.offset.y,
        velocityY: info.velocity.y,
      });
      return;
    }
    if (info.offset.y < -52 || info.velocity.y < -420) {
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
    if (needsScroll || draggingIdRef.current !== null) return;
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
              isDragging={draggingId === card.id}
              showChoicePopover={isSelected && canTransferSelected && draggingId !== card.id}
              singleDefendPairIndex={singleDefendPairIndex}
              isDimmed={isDimmed}
              isPeeked={peekIndex === index}
              onPeek={setPeekIndex}
              onClick={handleCardClick}
              onTransferSelected={onTransferSelected}
              onDefendSingle={onDefendSingle}
              onDragStart={handleCardDragStart}
              onDragMove={handleCardDragMove}
              onDragEnd={handleCardDragEnd}
            />
          );
        })}
      </div>
    </div>
  );
}
