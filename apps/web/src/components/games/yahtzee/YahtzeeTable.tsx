'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  countDiceFaces,
  isYahtzeeJokerApplicable,
  type AckResponse,
  type ParticipantView,
  type YahtzeeCategory,
  type YahtzeeHeldTuple,
  type YahtzeeMove,
  type YahtzeeView,
} from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { playDiceRoll, playWoodMove, playYourTurnChime } from '@/lib/sound';
import { YahtzeeDiceTray } from './YahtzeeDiceTray';
import { YahtzeePlayerStrip } from './YahtzeePlayerStrip';
import { YahtzeeScorecard } from './YahtzeeScorecard';
import { KregTable } from './KregTable';
import {
  getMatchingDiceMask,
  getYahtzeeStatusText,
  isYahtzeeView,
} from './yahtzeeMeta';

const EMPTY_HELD: YahtzeeHeldTuple = [false, false, false, false, false];

function YahtzeeTableContent({
  view,
  roomState,
  isMuted,
  onMove,
}: GameTableSlotProps & { view: YahtzeeView }): React.JSX.Element {
  const selfId = roomState.me.id;
  const isSpectator = roomState.me.role === 'spectator';

  const [localHeld, setLocalHeld] = useState<YahtzeeHeldTuple>(view.held);
  const localHeldRef = useRef<YahtzeeHeldTuple>(view.held);
  localHeldRef.current = localHeld;

  const [inspectedPlayerId, setInspectedPlayerId] = useState<string>(
    () => (isSpectator ? view.activePlayerId ?? view.players[0]?.id ?? selfId : selfId),
  );
  const [mobileShowAllTable, setMobileShowAllTable] = useState<boolean>(false);
  const [hoveredCategory, setHoveredCategory] = useState<YahtzeeCategory | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);
  const prevRollSeqRef = useRef<number>(view.rollSeq);
  const prevTurnKeyRef = useRef<string>(`${view.activePlayerId ?? ''}:${view.turnNumber}`);
  const lastSyncedTurnRef = useRef<number>(view.turnNumber);

  const isDisabled =
    isSpectator ||
    roomState.isPaused ||
    roomState.status !== 'playing' ||
    Boolean(view.result);

  useEffect(() => {
    if (lastSyncedTurnRef.current !== view.turnNumber || view.rollsUsed === 0) {
      lastSyncedTurnRef.current = view.turnNumber;
      setLocalHeld(EMPTY_HELD);
    }
  }, [view.rollsUsed, view.turnNumber]);

  useEffect(() => {
    if (isSpectator && view.activePlayerId) {
      setInspectedPlayerId(view.activePlayerId);
    } else if (!isSpectator && view.activePlayerId === selfId) {
      setInspectedPlayerId(selfId);
      setMobileShowAllTable(false);
    }
  }, [isSpectator, selfId, view.activePlayerId, view.turnNumber]);

  useEffect(() => {
    if (view.rollSeq > prevRollSeqRef.current && !isMuted) {
      playDiceRoll();
    }
    prevRollSeqRef.current = view.rollSeq;
  }, [isMuted, view.rollSeq]);

  useEffect(() => {
    const turnKey = `${view.activePlayerId ?? ''}:${view.turnNumber}`;
    if (
      turnKey !== prevTurnKeyRef.current &&
      !isSpectator &&
      view.players.length > 1 &&
      view.activePlayerId === selfId &&
      !view.result &&
      !isMuted
    ) {
      playYourTurnChime();
    }
    prevTurnKeyRef.current = turnKey;
  }, [
    isMuted,
    isSpectator,
    selfId,
    view.activePlayerId,
    view.players.length,
    view.result,
    view.turnNumber,
  ]);

  useEffect(() => {
    if (!errorUk) return undefined;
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

  const sendMove = useCallback(
    async (move: YahtzeeMove, blocking = true): Promise<void> => {
      if (blocking && isSubmitting) return;
      if (blocking) setIsSubmitting(true);
      setErrorUk(null);
      try {
        const ack: AckResponse = await onMove(move);
        if (!ack.ok) {
          setErrorUk(ack.errorUk ?? 'Не вдалося виконати дію');
        }
      } catch {
        setErrorUk('Помилка з’єднання при надсиланні ходу');
      } finally {
        if (blocking) setIsSubmitting(false);
      }
    },
    [isSubmitting, onMove],
  );

  const isMyActiveTurn = !isDisabled && view.activePlayerId === selfId;
  const canToggleHold = isMyActiveTurn && view.rollsUsed > 0 && view.rollsLeft > 0;
  const allLocalHeld = localHeld.every(Boolean);
  const canRollNow =
    isMyActiveTurn &&
    !isSubmitting &&
    view.rollsLeft > 0 &&
    (view.rollsUsed === 0 || !allLocalHeld);
  const canScoreNow = !isDisabled && !isSubmitting && view.canScore;

  const applyHeldChange = useCallback(
    (nextHeld: YahtzeeHeldTuple): void => {
      if (!canToggleHold) return;
      if (!isMuted) playWoodMove();
      localHeldRef.current = nextHeld;
      setLocalHeld(nextHeld);
      void sendMove({ type: 'setHeld', held: nextHeld }, false);
    },
    [canToggleHold, isMuted, sendMove],
  );

  const handleToggleHold = useCallback(
    (index: number): void => {
      if (!canToggleHold) return;
      const current = localHeldRef.current;
      const next: [boolean, boolean, boolean, boolean, boolean] = [...current];
      next[index] = !next[index];
      applyHeldChange(next);
    },
    [applyHeldChange, canToggleHold],
  );

  const handleReleaseAll = useCallback((): void => {
    applyHeldChange(EMPTY_HELD);
  }, [applyHeldChange]);

  const handleRoll = useCallback((): void => {
    if (!canRollNow) return;
    const heldSnapshot = localHeldRef.current;
    const move: YahtzeeMove =
      view.rollsUsed === 0 ? { type: 'roll' } : { type: 'roll', held: heldSnapshot };
    void sendMove(move, true);
  }, [canRollNow, sendMove, view.rollsUsed]);

  const handleSelectCategory = useCallback(
    (category: YahtzeeCategory): void => {
      if (!canScoreNow) return;
      if (!isMuted) playWoodMove();
      setHoveredCategory(null);
      void sendMove({ type: 'score', category }, true);
    },
    [canScoreNow, isMuted, sendMove],
  );

  const handleInspectPlayer = useCallback((playerId: string): void => {
    setMobileShowAllTable(false);
    setInspectedPlayerId(playerId);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key >= '1' && event.key <= '5' && canToggleHold) {
        event.preventDefault();
        handleToggleHold(Number(event.key) - 1);
      } else if (event.key === ' ' && canRollNow) {
        event.preventDefault();
        handleRoll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canRollNow, canToggleHold, handleRoll, handleToggleHold]);

  const displayedHeld = view.activePlayerId === selfId ? localHeld : view.held;
  const activePlayer = view.players.find((p) => p.id === view.activePlayerId);
  const isJoker = activePlayer
    ? isYahtzeeJokerApplicable(countDiceFaces(view.dice), activePlayer.scores, view.config)
    : false;
  const highlightMask = useMemo(
    () => getMatchingDiceMask(hoveredCategory, view.dice, view.rollsUsed, isJoker),
    [hoveredCategory, view.dice, view.rollsUsed, isJoker],
  );
  const statusText = getYahtzeeStatusText(view, selfId, isSpectator, roomState.isPaused);

  return (
    <div className="flex h-full w-full flex-col items-center overflow-hidden bg-table px-2 pb-2 pt-1 sm:px-5 sm:pb-3">
      <YahtzeePlayerStrip
        players={view.players}
        activePlayerId={view.activePlayerId}
        selfPlayerId={selfId}
        inspectedPlayerId={inspectedPlayerId}
        mobileShowAllTable={mobileShowAllTable}
        round={view.round}
        totalRounds={view.totalRounds}
        isOrdered={view.config.variant === 'ordered'}
        participantsById={participantsById}
        onInspectPlayer={handleInspectPlayer}
        onToggleMobileAllTable={() => setMobileShowAllTable((prev) => !prev)}
      />

      <div className="my-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-2 lg:grid lg:flex-initial lg:grid-cols-12 lg:items-start lg:gap-4">
        <div className="order-2 flex shrink-0 flex-col lg:order-1 lg:col-span-5">
          <YahtzeeDiceTray
            activePlayer={activePlayer}
            activeParticipant={activePlayer ? participantsById[activePlayer.id] : undefined}
            isMyTurn={view.activePlayerId === selfId && !isSpectator}
            round={view.round}
            totalRounds={view.totalRounds}
            statusText={statusText}
            lastActionUk={view.lastActionUk}
            dice={view.dice}
            held={displayedHeld}
            rolledMask={view.rolledMask}
            highlightMask={highlightMask}
            rollsUsed={view.rollsUsed}
            rollsLeft={view.rollsLeft}
            rollSeq={view.rollSeq}
            canRoll={canRollNow}
            canToggleHold={canToggleHold}
            canScore={canScoreNow}
            allDiceHeld={view.rollsUsed > 0 && displayedHeld.every(Boolean)}
            isSubmitting={isSubmitting}
            comboBadgeUk={view.comboBadgeUk}
            potentialYahtzeeBonus={view.potentialYahtzeeBonus}
            availableCategories={view.availableCategories}
            potentialScores={view.potentialScores}
            onToggleHold={handleToggleHold}
            onReleaseAll={handleReleaseAll}
            onRoll={handleRoll}
            onQuickScore={handleSelectCategory}
            onHoverCategory={setHoveredCategory}
          />
        </div>

        <div className="order-1 flex min-h-0 flex-1 flex-col lg:order-2 lg:col-span-7 lg:max-h-[calc(100dvh-136px)]">
          <YahtzeeScorecard
            players={view.players}
            activePlayerId={view.activePlayerId}
            selfPlayerId={selfId}
            inspectedPlayerId={inspectedPlayerId}
            mobileShowAllTable={mobileShowAllTable}
            rollsLeft={view.rollsLeft}
            isOrdered={view.config.variant === 'ordered'}
            yahtzeeBonusEnabled={view.config.yahtzeeBonus}
            canScore={canScoreNow}
            availableCategories={view.availableCategories}
            potentialScores={view.potentialScores}
            lastScored={view.lastScored}
            onHoverCategory={setHoveredCategory}
            onSelectCategory={handleSelectCategory}
            onResetInspectToSelf={() => setInspectedPlayerId(selfId)}
          />
        </div>
      </div>

      {errorUk && (
        <div
          role="alert"
          className="pointer-events-none fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-full border border-terracotta/40 bg-surface px-3.5 py-1 text-xs font-semibold text-terracotta shadow-md"
        >
          {errorUk}
        </div>
      )}
    </div>
  );
}

export function YahtzeeTable(props: GameTableSlotProps): React.JSX.Element {
  const rawView = props.roomState.gameView;
  if (
    rawView !== null &&
    typeof rawView === 'object' &&
    'currentCombination' in rawView &&
    'totalRounds' in rawView
  ) {
    return <KregTable {...props} />;
  }
  const view = isYahtzeeView(props.roomState.gameView) ? props.roomState.gameView : null;
  if (!view) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-table p-4 text-sm font-medium text-textMuted">
        Завантаження столу «Гральні кістки»…
      </div>
    );
  }
  return <YahtzeeTableContent {...props} view={view} />;
}
