'use client';

import type { DurakCard, DurakSuit } from '@boardgame/shared';
import { Eye } from 'lucide-react';
import { cn } from '@/lib/cn';
import { PlayerHandFan, type CardDropPayload } from './PlayerHandFan';

export interface DurakActionBarProps {
  isSpectator: boolean;
  cards: DurakCard[];
  trumpSuit: DurakSuit;
  playableCardIds: Set<string>;
  transferableCardIds: Set<string>;
  selectedCardId: string | null;
  canTransferSelected: boolean;
  singleDefendPairIndex: number | null;
  isInteractive: boolean;
  passLabel: string;
  canPass: boolean;
  canTake: boolean;
  onCardTap: (card: DurakCard) => void;
  onPass: () => void;
  onTake: () => void;
  onTransfer: () => void;
  onDefendSingle: (pairIndex: number) => void;
  onCardDragStart?: (card: DurakCard) => void;
  onCardDragMove?: (card: DurakCard, pointX: number, pointY: number) => void;
  onCardDragEnd?: (payload: CardDropPayload) => void;
}

interface ActionButtonProps {
  label: string;
  enabled: boolean;
  tone: 'olive' | 'terracotta' | 'amber';
  fullFlex?: boolean;
  onClick: () => void;
}

function ActionButton({
  label,
  enabled,
  tone,
  fullFlex = false,
  onClick,
}: ActionButtonProps): React.JSX.Element {
  const toneClass =
    tone === 'olive'
      ? enabled
        ? 'bg-olive hover:bg-oliveHover'
        : 'bg-olive cursor-not-allowed opacity-40'
      : tone === 'amber'
        ? enabled
          ? 'bg-[#B57B3E] hover:bg-[#9D6832] ring-2 ring-[#FFFDF8]/70 dark:ring-borderWarm/80'
          : 'bg-[#B57B3E] cursor-not-allowed opacity-40'
        : enabled
          ? 'bg-terracotta hover:bg-terracottaHover'
          : 'bg-terracotta cursor-not-allowed opacity-40';

  return (
    <button
      type="button"
      disabled={!enabled}
      onClick={onClick}
      className={cn(
        'min-h-[44px] rounded-xl px-5 py-2.5 text-sm font-bold text-onAccent shadow-sm transition active:scale-[0.98] sm:min-w-[144px] sm:text-base',
        toneClass,
        fullFlex && 'flex-1',
      )}
    >
      {label}
    </button>
  );
}

interface PrimaryActionInput {
  canTake: boolean;
  canPass: boolean;
  passLabel: string;
  onTake: () => void;
  onPass: () => void;
}

function resolvePrimaryAction({
  canTake,
  canPass,
  passLabel,
  onTake,
  onPass,
}: PrimaryActionInput): Omit<ActionButtonProps, 'fullFlex'> {
  if (canTake) {
    return { label: 'Взяти', enabled: true, tone: 'terracotta', onClick: onTake };
  }
  if (canPass) {
    return { label: passLabel, enabled: true, tone: 'olive', onClick: onPass };
  }
  return { label: passLabel, enabled: false, tone: 'olive', onClick: onPass };
}

export function DurakActionBar({
  isSpectator,
  cards,
  trumpSuit,
  playableCardIds,
  transferableCardIds,
  selectedCardId,
  canTransferSelected,
  singleDefendPairIndex,
  isInteractive,
  passLabel,
  canPass,
  canTake,
  onCardTap,
  onPass,
  onTake,
  onTransfer,
  onDefendSingle,
  onCardDragStart,
  onCardDragMove,
  onCardDragEnd,
}: DurakActionBarProps): React.JSX.Element {
  if (isSpectator) {
    return (
      <div className="mt-1.5 flex shrink-0 items-center justify-center gap-2 rounded-2xl border border-borderWarm bg-surface/85 px-4 py-2.5 text-xs font-semibold text-textMuted sm:mt-2.5 sm:text-sm">
        <Eye className="h-4 w-4 text-olive" />
        <span>Режим глядача — карти гравців приховані</span>
      </div>
    );
  }

  const primaryAction = resolvePrimaryAction({
    canTake,
    canPass,
    passLabel,
    onTake,
    onPass,
  });

  return (
    <div className="relative z-20 flex shrink-0 flex-col overflow-visible sm:-mt-5 sm:flex-row sm:items-end sm:justify-between sm:gap-4 sm:px-3">
      <div className="hidden shrink-0 lg:block lg:w-[260px]" aria-hidden="true" />

      <div className="min-w-0 flex-1 overflow-visible">
        <PlayerHandFan
          cards={cards}
          trumpSuit={trumpSuit}
          playableCardIds={playableCardIds}
          transferableCardIds={transferableCardIds}
          selectedCardId={selectedCardId}
          canTransferSelected={canTransferSelected}
          singleDefendPairIndex={singleDefendPairIndex}
          isInteractive={isInteractive}
          onCardTap={onCardTap}
          onTransferSelected={onTransfer}
          onDefendSingle={onDefendSingle}
          onCardDragStart={onCardDragStart}
          onCardDragMove={onCardDragMove}
          onCardDragEnd={onCardDragEnd}
        />
      </div>

      <div className="hidden shrink-0 pb-2 sm:block">
        <ActionButton {...primaryAction} />
      </div>

      <div className="relative z-30 flex w-full pl-14 pr-1 pb-0.5 pt-2 sm:hidden">
        <ActionButton {...primaryAction} fullFlex />
      </div>
    </div>
  );
}
