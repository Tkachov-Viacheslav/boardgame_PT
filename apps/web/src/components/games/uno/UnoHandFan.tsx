'use client';

import { useEffect, useRef, useState, type TouchEvent } from 'react';
import type { UnoCard as UnoCardModel } from '@boardgame/shared';
import { motion, type PanInfo } from 'framer-motion';
import { Eye } from 'lucide-react';
import { cn } from '@/lib/cn';
import { UnoCard } from './UnoCard';
import {
  formatUnoCardAriaLabel,
  getHandFanTransform,
  sortUnoHand,
} from './unoMeta';

export interface UnoHandFanProps {
  isSpectator: boolean;
  cards: UnoCardModel[];
  playableCardIds: Set<string>;
  jumpInCardIds: Set<string>;
  drawnPlayableCardId: string | null;
  isInteractive: boolean;
  canPass: boolean;
  canDraw: boolean;
  canCallUno: boolean;
  pendingDrawCount: number;
  onCardTap: (card: UnoCardModel) => void;
  onDraw: () => void;
  onPass: () => void;
  onCallUno: () => void;
}

interface ActionSpec {
  label: string;
  enabled: boolean;
  tone: 'olive' | 'terracotta';
  onClick: () => void;
}

function resolvePrimaryAction(
  canPass: boolean,
  canDraw: boolean,
  pendingDrawCount: number,
  onPass: () => void,
  onDraw: () => void,
): ActionSpec {
  if (canPass) {
    return { label: 'Пас', enabled: true, tone: 'olive', onClick: onPass };
  }
  if (pendingDrawCount > 0 && canDraw) {
    return {
      label: `Взяти +${pendingDrawCount}`,
      enabled: true,
      tone: 'terracotta',
      onClick: onDraw,
    };
  }
  if (canDraw) {
    return { label: 'Взяти карту', enabled: true, tone: 'olive', onClick: onDraw };
  }
  return { label: 'Очікування', enabled: false, tone: 'olive', onClick: onDraw };
}

function ActionControls({
  action,
  canCallUno,
  onCallUno,
  fullWidth,
}: {
  action: ActionSpec;
  canCallUno: boolean;
  onCallUno: () => void;
  fullWidth?: boolean;
}): React.JSX.Element {
  const toneClass =
    action.tone === 'terracotta'
      ? action.enabled
        ? 'bg-terracotta hover:bg-terracottaHover'
        : 'cursor-not-allowed bg-terracotta opacity-40'
      : action.enabled
        ? 'bg-olive hover:bg-oliveHover'
        : 'cursor-not-allowed bg-olive opacity-40';

  return (
    <div className={cn('flex items-center gap-2', fullWidth && 'w-full')}>
      {canCallUno && (
        <motion.button
          type="button"
          onClick={onCallUno}
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          className="min-h-[44px] shrink-0 rounded-xl bg-gradient-to-br from-[#DFA428] to-[#C45D3E] px-4 py-2 text-sm font-extrabold tracking-wide text-onAccent shadow-[0_0_16px_rgba(223,164,40,0.55)] ring-2 ring-[#FFFDF8]/85 dark:ring-[#F5EFE2]/75 sm:px-5 sm:text-base"
        >
          UNO!
        </motion.button>
      )}
      <button
        type="button"
        disabled={!action.enabled}
        onClick={action.onClick}
        className={cn(
          'min-h-[44px] rounded-xl px-4 py-2 text-sm font-bold text-onAccent shadow-sm transition active:scale-[0.98] sm:min-w-[144px] sm:px-5 sm:text-base',
          toneClass,
          fullWidth && 'flex-1',
        )}
      >
        {action.label}
      </button>
    </div>
  );
}

function computeOverlapPx(containerWidth: number, cardCount: number): number {
  if (cardCount <= 1 || containerWidth <= 0) {
    return 0;
  }
  const cardWidth = containerWidth >= 700 ? 96 : containerWidth >= 520 ? 84 : 74;
  const usableWidth = Math.max(200, containerWidth - 24);
  const idealStep = cardCount <= 6 ? 62 : 52;
  const maxStep = (usableWidth - cardWidth) / (cardCount - 1);
  const step = Math.max(12, Math.min(idealStep, maxStep));
  return Math.max(0, Math.round(cardWidth - step));
}

function useMeasuredWidth(): { ref: React.RefObject<HTMLDivElement | null>; width: number } {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number>(360);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver((entries) => {
      const nextWidth = entries[0]?.contentRect.width;
      if (nextWidth) setWidth(nextWidth);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, width };
}

interface UnoHandCardButtonProps {
  card: UnoCardModel;
  index: number;
  total: number;
  overlapPx: number;
  isPlayable: boolean;
  isJumpIn: boolean;
  isHighlighted: boolean;
  isDimmed: boolean;
  isPeeked: boolean;
  onPeek: (index: number) => void;
  onClick: (card: UnoCardModel) => void;
  onDragEnd: (card: UnoCardModel, info: PanInfo) => void;
}

function UnoHandCardButton({
  card,
  index,
  total,
  overlapPx,
  isPlayable,
  isJumpIn,
  isHighlighted,
  isDimmed,
  isPeeked,
  onPeek,
  onClick,
  onDragEnd,
}: UnoHandCardButtonProps): React.JSX.Element {
  const isClickable = isPlayable || isJumpIn;
  const { rotate, translateY } = getHandFanTransform(index, total);
  const restY = isPeeked
    ? translateY - 22
    : isHighlighted
      ? translateY - 12
      : isJumpIn
        ? translateY - 8
        : translateY;

  return (
    <motion.button
      type="button"
      data-card-index={index}
      disabled={!isClickable}
      drag={isClickable ? 'y' : false}
      dragSnapToOrigin
      dragElastic={0.35}
      dragConstraints={{ top: -130, bottom: 10 }}
      onDragStart={() => onPeek(index)}
      onDragEnd={isClickable ? (_, info) => onDragEnd(card, info) : undefined}
      onMouseEnter={() => onPeek(index)}
      title={isJumpIn ? 'Перехопити поза чергою' : undefined}
      onClick={() => onClick(card)}
      aria-label={
        isJumpIn
          ? `${formatUnoCardAriaLabel(card)} — перехопити поза чергою`
          : formatUnoCardAriaLabel(card)
      }
      initial={false}
      animate={{ rotate: isPeeked ? 0 : rotate, y: restY, scale: isPeeked ? 1.07 : 1 }}
      whileTap={isClickable ? { scale: 0.96 } : undefined}
      whileDrag={{ zIndex: 60, scale: 1.06, rotate: 0 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      style={{
        zIndex: isPeeked ? 50 : isHighlighted || isJumpIn ? 35 : index + 1,
        marginLeft: index > 0 ? `-${overlapPx}px` : undefined,
      }}
      className={cn(
        'relative shrink-0 touch-none rounded-[12px] focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta',
        isClickable ? 'cursor-pointer' : 'cursor-default',
      )}
    >
      <UnoCard
        card={card}
        size="lg"
        isPlayable={isPlayable}
        isHighlighted={isHighlighted}
        isJumpIn={isJumpIn}
        isDimmed={isDimmed}
      />
    </motion.button>
  );
}

type HandCardsRowProps = Pick<
  UnoHandFanProps,
  'cards' | 'playableCardIds' | 'jumpInCardIds' | 'drawnPlayableCardId' | 'isInteractive' | 'onCardTap'
>;

function HandCardsRow({
  cards,
  playableCardIds,
  jumpInCardIds,
  drawnPlayableCardId,
  isInteractive,
  onCardTap,
}: HandCardsRowProps): React.JSX.Element {
  const { ref, width } = useMeasuredWidth();
  const lastDragThrowRef = useRef<{ cardId: string; at: number } | null>(null);
  const [peekIndex, setPeekIndex] = useState<number | null>(null);

  function handleCardClick(card: UnoCardModel): void {
    const last = lastDragThrowRef.current;
    if (last && last.cardId === card.id && Date.now() - last.at < 140) return;
    setPeekIndex(null);
    onCardTap(card);
  }

  function handleCardDragEnd(card: UnoCardModel, info: PanInfo): void {
    if (info.offset.y < -52 || info.velocity.y < -420) {
      lastDragThrowRef.current = { cardId: card.id, at: Date.now() };
      setPeekIndex(null);
      onCardTap(card);
    }
  }

  function handleTouchMove(event: TouchEvent<HTMLDivElement>): void {
    const touch = event.touches[0];
    if (!touch) return;
    const hit = document.elementFromPoint(touch.clientX, touch.clientY)?.closest('[data-card-index]');
    const idxAttr = hit?.getAttribute('data-card-index');
    if (idxAttr !== null && idxAttr !== undefined) setPeekIndex(Number(idxAttr));
  }

  if (cards.length === 0) {
    return (
      <div className="flex h-[106px] items-center justify-center text-xs font-medium text-textMuted sm:h-[112px] sm:text-sm">
        У вас немає карт на руках
      </div>
    );
  }

  const overlapPx = computeOverlapPx(width, cards.length);
  const hasAnyActionable = playableCardIds.size > 0 || jumpInCardIds.size > 0;

  return (
    <div
      ref={ref}
      aria-label="Ваші карти"
      onMouseLeave={() => setPeekIndex(null)}
      onTouchMove={handleTouchMove}
      onTouchEnd={() => setPeekIndex(null)}
      onTouchCancel={() => setPeekIndex(null)}
      className="flex w-full touch-none items-end justify-center overflow-visible px-3 pb-4 pt-5 sm:px-4 sm:pb-1 sm:pt-6"
    >
      <div className="flex items-end justify-center overflow-visible">
        {cards.map((card, index) => {
          const isPlayable = isInteractive && playableCardIds.has(card.id);
          const isJumpIn = isInteractive && !isPlayable && jumpInCardIds.has(card.id);
          return (
            <UnoHandCardButton
              key={card.id}
              card={card}
              index={index}
              total={cards.length}
              overlapPx={overlapPx}
              isPlayable={isPlayable}
              isJumpIn={isJumpIn}
              isHighlighted={isPlayable && drawnPlayableCardId === card.id}
              isDimmed={isInteractive && hasAnyActionable && !isPlayable && !isJumpIn}
              isPeeked={peekIndex === index}
              onPeek={setPeekIndex}
              onClick={handleCardClick}
              onDragEnd={handleCardDragEnd}
            />
          );
        })}
      </div>
    </div>
  );
}

export function UnoHandFan(props: UnoHandFanProps): React.JSX.Element {
  if (props.isSpectator) {
    return (
      <div className="mt-1.5 flex shrink-0 items-center justify-center gap-2 rounded-2xl border border-borderWarm bg-surface/85 px-4 py-2.5 text-xs font-semibold text-textMuted sm:mt-2.5 sm:text-sm">
        <Eye className="h-4 w-4 text-olive" />
        <span>Режим глядача — карти гравців приховані</span>
      </div>
    );
  }

  const sortedCards = sortUnoHand(props.cards);
  const primaryAction = resolvePrimaryAction(
    props.canPass,
    props.canDraw,
    props.pendingDrawCount,
    props.onPass,
    props.onDraw,
  );

  return (
    <div className="relative z-20 flex shrink-0 flex-col overflow-visible sm:-mt-4 sm:flex-row sm:items-end sm:justify-between sm:gap-3 sm:px-3">
      <div className="hidden shrink-0 lg:block lg:w-[260px]" aria-hidden="true" />
      <div className="min-w-0 flex-1 overflow-visible">
        <HandCardsRow
          cards={sortedCards}
          playableCardIds={props.playableCardIds}
          jumpInCardIds={props.jumpInCardIds}
          drawnPlayableCardId={props.drawnPlayableCardId}
          isInteractive={props.isInteractive}
          onCardTap={props.onCardTap}
        />
      </div>
      <div className="hidden shrink-0 pb-2 sm:block">
        <ActionControls action={primaryAction} canCallUno={props.canCallUno} onCallUno={props.onCallUno} />
      </div>
      <div className="relative z-30 flex w-full pl-14 pr-1 pb-0.5 pt-2 sm:hidden">
        <ActionControls action={primaryAction} canCallUno={props.canCallUno} onCallUno={props.onCallUno} fullWidth />
      </div>
    </div>
  );
}
