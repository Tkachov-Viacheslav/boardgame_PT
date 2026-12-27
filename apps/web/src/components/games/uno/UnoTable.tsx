'use client';

import { useEffect, useMemo, useState } from 'react';
import type {
  ParticipantView,
  UnoCard as UnoCardModel,
  UnoColor,
  UnoMove,
  UnoView,
} from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { playCardFlip } from '@/lib/sound';
import { UnoCenterPile } from './UnoCenterPile';
import { UnoColorPickerModal } from './UnoColorPickerModal';
import { UnoHandFan } from './UnoHandFan';
import { UnoOpponentStrip } from './UnoOpponentStrip';
import { UnoSwapPickerModal } from './UnoSwapPickerModal';
import {
  getUnoStatusMessage,
  isUnoView,
  isWildCard,
  orderOpponents,
} from './unoMeta';

interface PendingSwap {
  cardId: string;
  moveType: 'play' | 'jump_in';
}

function UnoModeBadges({ view }: { view: UnoView }): React.JSX.Element | null {
  const badges: string[] = [];
  if (view.stacking) badges.push('+2/+4 стек');
  if (view.sevenZero) badges.push('7–0');
  if (view.drawUntilPlayable) badges.push('До придатної');
  if (view.jumpIn) badges.push('Jump-In');
  if (badges.length === 0) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute right-2.5 top-2 z-20 hidden flex-wrap justify-end gap-1 sm:right-5 sm:top-3 sm:flex">
      {badges.map((label) => (
        <span
          key={label}
          className="rounded-full border border-[#D8B894] bg-surface/90 px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#8F5A2B] shadow-sm dark:border-[#8F5A2B]/60 dark:text-[#E5B887] sm:text-[11px]"
        >
          {label}
        </span>
      ))}
    </div>
  );
}

export function UnoTable({
  roomState,
  onMove,
  activeReactions,
  isMuted,
}: GameTableSlotProps): React.JSX.Element {
  const [pendingWildCard, setPendingWildCard] = useState<UnoCardModel | null>(null);
  const [pendingSwap, setPendingSwap] = useState<PendingSwap | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);

  const view = isUnoView(roomState.gameView) ? roomState.gameView : null;
  const isSpectator = roomState.me.role === 'spectator';

  useEffect(() => {
    setPendingWildCard(null);
    setPendingSwap(null);
  }, [view?.activePlayerId, view?.topCard.id]);

  useEffect(() => {
    if (!errorUk) return;
    const timer = window.setTimeout(() => setErrorUk(null), 3200);
    return () => window.clearTimeout(timer);
  }, [errorUk]);

  const participantsById = useMemo(() => {
    const map: Record<string, ParticipantView> = {};
    roomState.participants.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [roomState.participants]);

  if (!view) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-table p-4 text-sm font-medium text-textMuted">
        Завантаження карткового столу «UNO»…
      </div>
    );
  }

  const opponents = orderOpponents(view.players, roomState.me.id);
  const activeOpponents = opponents.filter((p) => !p.isRemoved);
  const isDisabled =
    isSpectator ||
    roomState.isPaused ||
    roomState.status !== 'playing' ||
    Boolean(view.result) ||
    isSubmitting;

  const playableCardIds = new Set(isDisabled ? [] : view.legalActions.playableCardIds);
  const jumpInCardIds = new Set(
    isDisabled || !view.jumpIn ? [] : view.legalActions.jumpInCardIds,
  );
  const catchablePlayerIds = new Set(isDisabled ? [] : view.legalActions.catchablePlayerIds);
  const statusMessage = getUnoStatusMessage(view, roomState.me.id, isSpectator, roomState.isPaused);

  async function submitMove(move: UnoMove, withCardSound: boolean): Promise<void> {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrorUk(null);
    if (withCardSound && !isMuted) {
      playCardFlip();
    }
    try {
      const ack = await onMove(move);
      if (!ack.ok) {
        setErrorUk(ack.errorUk ?? 'Не вдалося виконати хід');
      }
    } catch {
      setErrorUk('Помилка зʼєднання при надсиланні ходу');
    } finally {
      setIsSubmitting(false);
    }
  }

  function dispatchPlayOrJump(card: UnoCardModel, moveType: 'play' | 'jump_in'): void {
    if (view?.sevenZero && card.value === '7' && view.myHand.length >= 2) {
      if (activeOpponents.length >= 2) {
        setPendingSwap({ cardId: card.id, moveType });
        return;
      }
      if (activeOpponents.length === 1) {
        const swapTargetId = activeOpponents[0].id;
        void submitMove({ type: moveType, cardId: card.id, swapTargetId }, true);
        return;
      }
    }
    void submitMove({ type: moveType, cardId: card.id }, true);
  }

  function handleCardTap(card: UnoCardModel): void {
    if (isDisabled) return;
    if (playableCardIds.has(card.id)) {
      if (isWildCard(card)) {
        setPendingWildCard(card);
        return;
      }
      dispatchPlayOrJump(card, 'play');
      return;
    }
    if (jumpInCardIds.has(card.id)) {
      dispatchPlayOrJump(card, 'jump_in');
    }
  }

  function handleSelectWildColor(chosenColor: UnoColor): void {
    if (!pendingWildCard || isDisabled) {
      setPendingWildCard(null);
      return;
    }
    const cardId = pendingWildCard.id;
    setPendingWildCard(null);
    void submitMove({ type: 'play', cardId, chosenColor }, true);
  }

  function handleSelectSwapTarget(swapTargetId: string): void {
    if (!pendingSwap || isDisabled) {
      setPendingSwap(null);
      return;
    }
    const { cardId, moveType } = pendingSwap;
    setPendingSwap(null);
    void submitMove({ type: moveType, cardId, swapTargetId }, true);
  }

  return (
    <div className="flex h-full w-full flex-col overflow-x-clip bg-table px-2 pb-1.5 pt-1 sm:px-5 sm:pb-3 sm:pt-2">
      <div data-felt-table="true" className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px] border-[4px] border-borderWarm bg-felt shadow-[inset_0_2px_16px_rgba(58,44,32,0.08)] dark:shadow-[inset_0_2px_20px_rgba(0,0,0,0.32)] sm:rounded-[48px] sm:border-[5px]">
        <UnoModeBadges view={view} />
        <UnoOpponentStrip
          opponents={opponents}
          participantsById={participantsById}
          activeReactions={activeReactions}
          catchablePlayerIds={catchablePlayerIds}
          isInteractive={!isDisabled}
          onCatchUno={(targetPlayerId) => void submitMove({ type: 'catch_uno', targetPlayerId }, false)}
        />
        <UnoCenterPile
          topCard={view.topCard}
          activeColor={view.activeColor}
          direction={view.direction}
          drawPileCount={view.drawPileCount}
          pendingDrawCount={view.pendingDrawCount}
          canDraw={!isDisabled && view.legalActions.canDraw}
          statusMessage={statusMessage}
          onDraw={() => void submitMove({ type: 'draw' }, true)}
        />
        {!isSpectator && (
          <div
            aria-label={`Карт у вас на руках: ${view.myHand.length}`}
            className="pointer-events-none absolute bottom-2 right-2.5 z-20 inline-flex items-center gap-1.5 rounded-full border border-borderWarm bg-surface/90 px-2.5 py-1 text-[11px] font-semibold text-textMuted shadow-sm sm:bottom-3 sm:right-5"
          >
            <span>Карт:</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#3A2C20] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#FFFDF8] dark:border dark:border-borderWarm dark:bg-[#201A15] dark:text-[#F5EFE2]">
              <span aria-hidden="true" className="inline-block h-2 w-1.5 rounded-[1px] bg-[#FFFDF8]/90 dark:bg-[#F5EFE2]/90" />
              {view.myHand.length}
            </span>
          </div>
        )}
        {errorUk && (
          <div
            role="alert"
            className="pointer-events-none absolute bottom-2 left-1/2 z-30 -translate-x-1/2 rounded-full border border-terracotta/40 bg-surface px-3.5 py-1 text-xs font-semibold text-terracotta shadow-md"
          >
            {errorUk}
          </div>
        )}
      </div>

      <UnoHandFan
        isSpectator={isSpectator}
        cards={view.myHand}
        playableCardIds={playableCardIds}
        jumpInCardIds={jumpInCardIds}
        drawnPlayableCardId={view.drawnPlayableCardId}
        isInteractive={!isDisabled}
        canPass={!isDisabled && view.legalActions.canPass}
        canDraw={!isDisabled && view.legalActions.canDraw}
        canCallUno={!isDisabled && view.legalActions.canCallUno}
        pendingDrawCount={view.pendingDrawCount}
        onCardTap={handleCardTap}
        onDraw={() => void submitMove({ type: 'draw' }, true)}
        onPass={() => void submitMove({ type: 'pass' }, false)}
        onCallUno={() => void submitMove({ type: 'call_uno' }, false)}
      />

      <UnoColorPickerModal
        isOpen={Boolean(pendingWildCard)}
        isWildFour={pendingWildCard?.value === 'wild4'}
        onSelectColor={handleSelectWildColor}
        onClose={() => setPendingWildCard(null)}
      />

      <UnoSwapPickerModal
        isOpen={Boolean(pendingSwap)}
        opponents={activeOpponents}
        participantsById={participantsById}
        onSelectTarget={handleSelectSwapTarget}
        onClose={() => setPendingSwap(null)}
      />
    </div>
  );
}
