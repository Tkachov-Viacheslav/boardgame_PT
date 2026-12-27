'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { DurakCard, DurakMove, ParticipantView } from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { playCardFlip } from '@/lib/sound';
import { getPhaseStatusMessage, isDurakView, orderOpponents } from './cardMeta';
import { DeckPile } from './DeckPile';
import { DiscardPile } from './DiscardPile';
import { DurakActionBar } from './DurakActionBar';
import { OpponentStrip } from './OpponentStrip';
import type { CardDropPayload } from './PlayerHandFan';
import { TableBoutArea, type DurakDropTarget } from './TableBoutArea';
import { useDurakBoutTransition } from './useDurakBoutTransition';

export function DurakTable({
  roomState,
  onMove,
  activeReactions,
  isMuted,
}: GameTableSlotProps): React.JSX.Element {
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null);
  const [hoveredDropTarget, setHoveredDropTarget] = useState<DurakDropTarget | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);
  const [cheatBannerUk, setCheatBannerUk] = useState<string | null>(null);
  const lastDragHitTestAtRef = useRef<number>(0);

  const view = isDurakView(roomState.gameView) ? roomState.gameView : null;
  const isSpectator = roomState.me.role === 'spectator';
  const settlingBout = useDurakBoutTransition(view);

  useEffect(() => {
    setSelectedCardId(null);
    setDraggingCardId(null);
    setHoveredDropTarget(null);
  }, [view?.phase, view?.tablePairs.length, view?.activePlayerId]);

  useEffect(() => {
    const caught = view?.lastCheatCatch;
    if (!caught) {
      return;
    }
    const penaltyText =
      caught.penalty === 'take_table'
        ? `${caught.cheaterNickname} забирає стіл!`
        : 'Карту повернено в руку!';
    setCheatBannerUk(
      `${caught.catcherNickname} викрив(ла) обман ${caught.cheaterNickname} — ${penaltyText}`,
    );
    const timer = window.setTimeout(() => setCheatBannerUk(null), 3500);
    return () => window.clearTimeout(timer);
  }, [view?.lastCheatCatch?.id]);

  useEffect(() => {
    if (!errorUk) {
      return;
    }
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
        Завантаження карткового столу «Дурень»…
      </div>
    );
  }

  const opponents = orderOpponents(view.players, roomState.me.id);
  const isDisabled =
    isSpectator ||
    roomState.isPaused ||
    roomState.status !== 'playing' ||
    view.phase === 'finished' ||
    Boolean(settlingBout) ||
    isSubmitting;

  const playableCardIds = new Set(isDisabled ? [] : view.legalActions.playableCardIds);
  const transferableCardIds = new Set(
    !isDisabled && view.phase === 'defending' ? view.legalActions.transferableCardIds : [],
  );
  const activeSelectedId =
    selectedCardId && playableCardIds.has(selectedCardId) ? selectedCardId : null;
  const activeDraggingId =
    draggingCardId && playableCardIds.has(draggingCardId) ? draggingCardId : null;
  const highlightedCardId = activeDraggingId ?? activeSelectedId;
  const canTransferSelected = Boolean(
    activeSelectedId && view.phase === 'defending' && transferableCardIds.has(activeSelectedId),
  );
  const canTransferHighlighted = Boolean(
    highlightedCardId && view.phase === 'defending' && transferableCardIds.has(highlightedCardId),
  );
  const selectedDefendPairs =
    activeSelectedId && view.phase === 'defending'
      ? (view.legalActions.defendablePairsByCardId[activeSelectedId] ?? [])
      : [];
  const singleDefendPairIndex = selectedDefendPairs.length === 1 ? selectedDefendPairs[0] : null;
  const targetablePairIndices = new Set(
    highlightedCardId && view.phase === 'defending'
      ? (view.legalActions.defendablePairsByCardId[highlightedCardId] ?? [])
      : [],
  );

  const statusMessage = getPhaseStatusMessage(
    view,
    roomState.me.id,
    isSpectator,
    roomState.isPaused,
    Boolean(highlightedCardId),
    canTransferHighlighted,
  );

  async function submitMove(
    move: DurakMove,
    playSound: boolean,
    silentOnError = false,
  ): Promise<void> {
    if (isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    if (!silentOnError) {
      setErrorUk(null);
    }
    if (playSound && !isMuted) {
      playCardFlip();
    }
    try {
      const ack = await onMove(move);
      if (!ack.ok && !silentOnError) {
        setErrorUk(ack.errorUk ?? 'Не вдалося виконати хід');
      }
    } catch {
      if (!silentOnError) {
        setErrorUk('Помилка зʼєднання при надсиланні ходу');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleCardTap(card: DurakCard): void {
    if (isDisabled || !playableCardIds.has(card.id)) {
      return;
    }
    if (view?.phase === 'defending') {
      const targets = view.legalActions.defendablePairsByCardId[card.id] ?? [];
      const canTransfer = transferableCardIds.has(card.id);
      if (canTransfer || targets.length > 1) {
        setSelectedCardId((prev) => (prev === card.id ? null : card.id));
        return;
      }
      if (targets.length === 1) {
        setSelectedCardId(null);
        void submitMove({ type: 'defend', cardId: card.id, pairIndex: targets[0] }, true);
      }
      return;
    }
    setSelectedCardId(null);
    void submitMove({ type: 'attack', cardId: card.id }, true);
  }

  function handleSelectTargetPair(pairIndex: number): void {
    if (isDisabled || !activeSelectedId) {
      return;
    }
    const cardId = activeSelectedId;
    setSelectedCardId(null);
    void submitMove({ type: 'defend', cardId, pairIndex }, true);
  }

  function handleTransferSelected(): void {
    if (isDisabled || !activeSelectedId || !canTransferSelected) {
      return;
    }
    const cardId = activeSelectedId;
    setSelectedCardId(null);
    void submitMove({ type: 'transfer', cardId }, true);
  }

  function resolveDropTarget(
    pointX: number,
    pointY: number,
    cardId: string,
  ): DurakDropTarget | null {
    if (typeof document === 'undefined' || !view) {
      return null;
    }
    const clientX = pointX - window.scrollX;
    const clientY = pointY - window.scrollY;
    const elements = document.elementsFromPoint(clientX, clientY);
    if (view.phase === 'defending') {
      const canTransfer = transferableCardIds.has(cardId);
      const validPairs = new Set(view.legalActions.defendablePairsByCardId[cardId] ?? []);
      for (const el of elements) {
        if (canTransfer && el.closest('[data-drop-transfer="true"]')) {
          return { type: 'transfer' };
        }
        const defendEl = el.closest<HTMLElement>('[data-drop-defend]');
        if (defendEl) {
          const idx = Number(defendEl.dataset.dropDefend);
          if (Number.isInteger(idx) && validPairs.has(idx)) {
            return { type: 'defend', pairIndex: idx };
          }
        }
      }
      return null;
    }
    for (const el of elements) {
      if (el.closest('[data-drop-attack="true"]')) {
        return { type: 'attack' };
      }
    }
    return null;
  }

  function handleCardDragStart(card: DurakCard): void {
    if (isDisabled || !playableCardIds.has(card.id)) {
      return;
    }
    setDraggingCardId(card.id);
    setHoveredDropTarget(null);
  }

  function handleCardDragMove(card: DurakCard, pointX: number, pointY: number): void {
    if (isDisabled || !playableCardIds.has(card.id)) {
      return;
    }
    const now = performance.now();
    if (now - lastDragHitTestAtRef.current < 40) {
      return;
    }
    lastDragHitTestAtRef.current = now;
    const next = resolveDropTarget(pointX, pointY, card.id);
    setHoveredDropTarget((prev) => {
      if (prev === next) return prev;
      if (
        prev?.type === next?.type &&
        (prev?.type !== 'defend' ||
          (next?.type === 'defend' && prev.pairIndex === next.pairIndex))
      ) {
        return prev;
      }
      return next;
    });
  }

  function handleCardDragEnd({
    card,
    pointX,
    pointY,
    offsetY,
    velocityY,
  }: CardDropPayload): void {
    setDraggingCardId(null);
    setHoveredDropTarget(null);
    if (isDisabled || !playableCardIds.has(card.id)) {
      return;
    }
    const target = resolveDropTarget(pointX, pointY, card.id);
    if (target?.type === 'transfer') {
      setSelectedCardId(null);
      void submitMove({ type: 'transfer', cardId: card.id }, true);
      return;
    }
    if (target?.type === 'defend') {
      setSelectedCardId(null);
      void submitMove({ type: 'defend', cardId: card.id, pairIndex: target.pairIndex }, true);
      return;
    }
    if (target?.type === 'attack') {
      setSelectedCardId(null);
      void submitMove({ type: 'attack', cardId: card.id }, true);
      return;
    }
    if (offsetY < -60 || velocityY < -420) {
      handleCardTap(card);
    }
  }

  function handleCatchCheat(pairIndex: number, slot: 'attack' | 'defense'): void {
    if (isDisabled || !view?.cheatMode) {
      return;
    }
    void submitMove({ type: 'catch_cheat', pairIndex, slot }, false, true);
  }

  const modeBadges: Array<{ label: string; tone: string }> = [];
  if (view.deckSize === 52) {
    modeBadges.push({
      label: '52 карти',
      tone: 'border-[#C8D4BF] text-[#4A6344] dark:border-olive/50 dark:text-[#A9C79F]',
    });
  }
  if (view.transferable) {
    modeBadges.push({
      label: '⇄ Перевідний',
      tone: 'border-[#D8B894] text-[#8F5A2B] dark:border-[#8F5A2B]/60 dark:text-[#E5B887]',
    });
  }
  if (view.teamMode) {
    modeBadges.push({
      label: '2 на 2',
      tone: 'border-olive/40 text-[#3E5538] dark:border-olive/55 dark:text-[#A9C79F]',
    });
  }
  if (view.neighborsOnly) {
    modeBadges.push({ label: 'Сусіди', tone: 'border-borderWarm text-textMuted' });
  }
  if (view.jokers) {
    modeBadges.push({
      label: '2 Джокери',
      tone: 'border-[#E2AF38]/60 text-[#9A6E1B] dark:border-[#E2AF38]/50 dark:text-[#F0C96A]',
    });
  }
  if (view.cheatMode) {
    modeBadges.push({
      label: 'З хитрощами',
      tone: 'border-terracotta/50 text-terracotta dark:border-terracotta/60',
    });
  }

  return (
    <div className="flex h-full w-full flex-col overflow-x-clip bg-table px-2 pb-1.5 pt-1 sm:px-5 sm:pb-3 sm:pt-2">
      <div data-felt-table="true" className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[28px] border-[4px] border-borderWarm bg-felt shadow-[inset_0_2px_16px_rgba(58,44,32,0.08)] dark:shadow-[inset_0_2px_20px_rgba(0,0,0,0.32)] sm:rounded-[48px] sm:border-[5px]">
        {modeBadges.length > 0 && (
          <div className="pointer-events-none absolute right-2.5 top-2 z-20 flex max-w-[55%] flex-wrap justify-end gap-1 sm:right-5 sm:top-3">
            {modeBadges.map((badge) => (
              <span
                key={badge.label}
                className={`rounded-full border bg-surface/90 px-2 py-0.5 text-[10px] font-bold tracking-wide shadow-sm sm:px-2.5 sm:text-[11px] ${badge.tone}`}
              >
                {badge.label}
              </span>
            ))}
          </div>
        )}

        <OpponentStrip
          opponents={opponents}
          participantsById={participantsById}
          activeReactions={activeReactions}
          teamMode={view.teamMode}
        />

        <div className="relative flex min-h-0 flex-1 items-center justify-center">
          <DeckPile
            deckCount={view.deckCount}
            discardCount={view.discardCount}
            trumpSuit={view.trumpSuit}
            trumpCard={view.trumpCard}
            className="absolute left-1.5 top-1 z-10 origin-top-left scale-[0.8] sm:left-5 sm:top-1/2 sm:-translate-y-1/2 sm:scale-100 md:left-7"
          />

          <TableBoutArea
            tablePairs={view.tablePairs}
            trumpSuit={view.trumpSuit}
            targetablePairIndices={targetablePairIndices}
            canTransfer={canTransferHighlighted}
            hoveredDropTarget={hoveredDropTarget}
            statusMessage={statusMessage}
            settlingBout={settlingBout}
            myId={roomState.me.id}
            canCatchCheat={!isDisabled && view.cheatMode && targetablePairIndices.size === 0}
            onSelectTargetPair={handleSelectTargetPair}
            onTransfer={handleTransferSelected}
            onCatchCheat={handleCatchCheat}
          />

          <DiscardPile
            discardCount={view.discardCount}
            isHighlighted={settlingBout?.bout.outcome === 'bito' && settlingBout.stage === 'exit'}
            className="absolute right-1.5 top-1 z-10 origin-top-right scale-[0.78] sm:right-5 sm:top-1/2 sm:-translate-y-1/2 sm:scale-100 md:right-7"
          />
        </div>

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

        {cheatBannerUk && (
          <div
            role="status"
            className="pointer-events-none absolute bottom-10 left-1/2 z-30 max-w-[90%] -translate-x-1/2 rounded-full border border-terracotta/50 bg-terracotta px-3.5 py-1 text-center text-xs font-bold text-onAccent shadow-md"
          >
            {cheatBannerUk}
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

      <DurakActionBar
        isSpectator={isSpectator}
        cards={view.myHand}
        trumpSuit={view.trumpSuit}
        playableCardIds={playableCardIds}
        transferableCardIds={transferableCardIds}
        selectedCardId={activeSelectedId}
        canTransferSelected={canTransferSelected}
        singleDefendPairIndex={singleDefendPairIndex}
        isInteractive={!isDisabled}
        passLabel={view.legalActions.passLabelUk ?? 'Бито'}
        canPass={!isDisabled && view.legalActions.canPass}
        canTake={!isDisabled && view.legalActions.canTake}
        onCardTap={handleCardTap}
        onPass={() => void submitMove({ type: 'pass' }, false)}
        onTake={() => void submitMove({ type: 'take' }, false)}
        onTransfer={handleTransferSelected}
        onDefendSingle={handleSelectTargetPair}
        onCardDragStart={handleCardDragStart}
        onCardDragMove={handleCardDragMove}
        onCardDragEnd={handleCardDragEnd}
      />
    </div>
  );
}
