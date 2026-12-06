'use client';

import type { UnoCard as UnoCardModel } from '@boardgame/shared';
import { motion } from 'framer-motion';
import { Eye } from 'lucide-react';
import { cn } from '@/lib/cn';
import { UnoCard } from './UnoCard';
import {
  formatUnoCardAriaLabel,
  getHandFanTransform,
  getHandOverlapClass,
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
}): JSX.Element {
  const toneClass =
    action.tone === 'terracotta'
      ? action.enabled
        ? 'bg-[#C45D3E] hover:bg-[#AE4E31]'
        : 'cursor-not-allowed bg-[#C45D3E] opacity-40'
      : action.enabled
        ? 'bg-[#56704F] hover:bg-[#496043]'
        : 'cursor-not-allowed bg-[#56704F] opacity-40';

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
          className="min-h-[44px] shrink-0 rounded-xl bg-gradient-to-br from-[#DFA428] to-[#C45D3E] px-4 py-2 text-sm font-extrabold tracking-wide text-[#FFFDF8] shadow-[0_0_16px_rgba(223,164,40,0.55)] ring-2 ring-[#FFFDF8]/85 sm:px-5 sm:text-base"
        >
          UNO!
        </motion.button>
      )}
      <button
        type="button"
        disabled={!action.enabled}
        onClick={action.onClick}
        className={cn(
          'min-h-[44px] rounded-xl px-4 py-2 text-sm font-bold text-[#FFFDF8] shadow-sm transition active:scale-[0.98] sm:min-w-[144px] sm:px-5 sm:text-base',
          toneClass,
          fullWidth && 'flex-1',
        )}
      >
        {action.label}
      </button>
    </div>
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
}: HandCardsRowProps): JSX.Element {
  const overlapClass = getHandOverlapClass(cards.length);
  const hasAnyActionable = playableCardIds.size > 0 || jumpInCardIds.size > 0;

  if (cards.length === 0) {
    return (
      <div className="flex h-[88px] items-center justify-center text-xs font-medium text-[#7A6A58] sm:h-[112px] sm:text-sm">
        У вас немає карт на руках
      </div>
    );
  }

  return (
    <div aria-label="Ваші карти" className="flex w-full items-end overflow-x-auto px-3 pb-1 pt-4 sm:px-4 sm:pt-5">
      <div className="mx-auto flex items-end justify-center">
        {cards.map((card, index) => {
          const isPlayable = isInteractive && playableCardIds.has(card.id);
          const isJumpIn = isInteractive && !isPlayable && jumpInCardIds.has(card.id);
          const isClickable = isPlayable || isJumpIn;
          const isHighlighted = isPlayable && drawnPlayableCardId === card.id;
          const isDimmed = isInteractive && hasAnyActionable && !isClickable;
          const { rotate, translateY } = getHandFanTransform(index, cards.length);
          const restY = isHighlighted ? translateY - 12 : isJumpIn ? translateY - 8 : translateY;

          return (
            <motion.button
              key={card.id}
              type="button"
              disabled={!isClickable}
              title={isJumpIn ? 'Перехопити поза чергою' : undefined}
              onClick={() => onCardTap(card)}
              aria-label={isJumpIn ? `${formatUnoCardAriaLabel(card)} — перехопити поза чергою` : formatUnoCardAriaLabel(card)}
              initial={false}
              animate={{ rotate, y: restY }}
              whileHover={isClickable ? { y: translateY - 14, zIndex: 40 } : undefined}
              whileTap={isClickable ? { scale: 0.96 } : undefined}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              style={{ zIndex: isHighlighted || isJumpIn ? 35 : index + 1 }}
              className={cn(
                'relative shrink-0 rounded-[12px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C45D3E]',
                index > 0 && overlapClass,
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
        })}
      </div>
    </div>
  );
}

export function UnoHandFan(props: UnoHandFanProps): JSX.Element {
  if (props.isSpectator) {
    return (
      <div className="mt-1.5 flex shrink-0 items-center justify-center gap-2 rounded-2xl border border-[#E2D6C1] bg-[#FFFDF8]/85 px-4 py-2.5 text-xs font-semibold text-[#7A6A58] sm:mt-2.5 sm:text-sm">
        <Eye className="h-4 w-4 text-[#56704F]" />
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
    <div className="flex shrink-0 flex-col sm:-mt-4 sm:flex-row sm:items-end sm:justify-between sm:gap-3 sm:px-3">
      <div className="hidden shrink-0 lg:block lg:w-[260px]" aria-hidden="true" />
      <div className="min-w-0 flex-1">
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
      <div className="flex w-full px-1 pb-0.5 pt-1 sm:hidden">
        <ActionControls action={primaryAction} canCallUno={props.canCallUno} onCallUno={props.onCallUno} fullWidth />
      </div>
    </div>
  );
}
