'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AckResponse,
  ParticipantView,
  YahtzeeCategory,
  YahtzeeHeldTuple,
  YahtzeeMove,
  YahtzeeView,
} from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { playDiceRoll, playWoodMove, playYourTurnChime } from '@/lib/sound';
import { YahtzeeActionBar } from './YahtzeeActionBar';
import { YahtzeeDiceTray } from './YahtzeeDiceTray';
import { YahtzeePlayerStrip } from './YahtzeePlayerStrip';
import { YahtzeeScorecard } from './YahtzeeScorecard';
import {
  getYahtzeeStatusText,
  isYahtzeeView,
} from './yahtzeeMeta';

const EMPTY_HELD: YahtzeeHeldTuple = [false, false, false, false, false];

function YahtzeeTableContent({
  view,
  roomState,
  isMuted,
  onMove,
}: GameTableSlotProps & { view: YahtzeeView }): JSX.Element {
  const [localHeld, setLocalHeld] = useState<YahtzeeHeldTuple>(view.held);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);
  const prevRollSeqRef = useRef<number>(view.rollSeq);
  const prevTurnKeyRef = useRef<string>(`${view.activePlayerId ?? ''}:${view.turnNumber}`);

  const selfId = roomState.me.id;
  const isSpectator = roomState.me.role === 'spectator';
  const isDisabled =
    isSpectator ||
    roomState.isPaused ||
    roomState.status !== 'playing' ||
    Boolean(view.result);

  const lastSyncedTurnRollRef = useRef<string>(`${view.turnNumber}:${view.rollSeq}`);

  useEffect(() => {
    const key = `${view.turnNumber}:${view.rollSeq}`;
    if (lastSyncedTurnRollRef.current !== key) {
      lastSyncedTurnRollRef.current = key;
      setLocalHeld(view.held);
    }
  }, [view.held, view.rollSeq, view.turnNumber]);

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
  }, [isMuted, isSpectator, selfId, view.activePlayerId, view.players.length, view.result, view.turnNumber]);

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

  const canToggleHold = !isDisabled && view.canToggleHold;
  const allLocalHeld = localHeld.every(Boolean);
  const canRollNow =
    !isDisabled &&
    !isSubmitting &&
    view.rollsLeft > 0 &&
    view.activePlayerId === selfId &&
    (view.rollsUsed === 0 || !allLocalHeld);
  const canScoreNow = !isDisabled && !isSubmitting && view.canScore;

  const handleToggleHold = useCallback(
    (index: number): void => {
      if (!canToggleHold) return;
      if (!isMuted) playWoodMove();
      setLocalHeld((prev) => {
        const next: [boolean, boolean, boolean, boolean, boolean] = [...prev];
        next[index] = !next[index];
        return next;
      });
      void sendMove({ type: 'toggleHold', index }, false);
    },
    [canToggleHold, isMuted, sendMove],
  );

  const handleReleaseAll = useCallback((): void => {
    if (!canToggleHold) return;
    if (!isMuted) playWoodMove();
    localHeld.forEach((isHeld, idx) => {
      if (isHeld) {
        void sendMove({ type: 'toggleHold', index: idx }, false);
      }
    });
    setLocalHeld(EMPTY_HELD);
  }, [canToggleHold, isMuted, localHeld, sendMove]);

  const handleRoll = useCallback((): void => {
    if (!canRollNow) return;
    const move: YahtzeeMove =
      view.rollsUsed === 0 ? { type: 'roll' } : { type: 'roll', held: localHeld };
    void sendMove(move, true);
  }, [canRollNow, localHeld, sendMove, view.rollsUsed]);

  const handleSelectCategory = useCallback(
    (category: YahtzeeCategory): void => {
      if (!canScoreNow) return;
      if (!isMuted) playWoodMove();
      void sendMove({ type: 'score', category }, true);
    },
    [canScoreNow, isMuted, sendMove],
  );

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
  const statusText = getYahtzeeStatusText(view, selfId, isSpectator, roomState.isPaused);

  return (
    <div className="flex h-full w-full flex-col items-center overflow-hidden bg-table px-2 pb-2 pt-1 sm:px-5 sm:pb-3">
      <YahtzeePlayerStrip
        players={view.players}
        activePlayerId={view.activePlayerId}
        selfPlayerId={selfId}
        round={view.round}
        totalRounds={view.totalRounds}
        isOrdered={view.config.variant === 'ordered'}
        participantsById={participantsById}
      />

      <div className="flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-2 lg:grid lg:grid-cols-12 lg:gap-4">
        <div className="flex shrink-0 flex-col justify-center lg:col-span-5">
          <YahtzeeDiceTray
            dice={view.dice}
            held={displayedHeld}
            rolledMask={view.rolledMask}
            rollsUsed={view.rollsUsed}
            rollSeq={view.rollSeq}
            canToggleHold={canToggleHold}
            comboBadgeUk={view.comboBadgeUk}
            potentialYahtzeeBonus={view.potentialYahtzeeBonus}
            onToggleHold={handleToggleHold}
          />
        </div>

        <div className="flex min-h-0 flex-1 flex-col lg:col-span-7">
          <YahtzeeScorecard
            players={view.players}
            activePlayerId={view.activePlayerId}
            selfPlayerId={selfId}
            isOrdered={view.config.variant === 'ordered'}
            yahtzeeBonusEnabled={view.config.yahtzeeBonus}
            canScore={canScoreNow}
            availableCategories={view.availableCategories}
            potentialScores={view.potentialScores}
            lastScored={view.lastScored}
            onSelectCategory={handleSelectCategory}
          />
        </div>
      </div>

      <div className="w-full max-w-6xl">
        <YahtzeeActionBar
          statusText={statusText}
          lastActionUk={view.lastActionUk}
          rollsUsed={view.rollsUsed}
          rollsLeft={view.rollsLeft}
          hasHeldDice={displayedHeld.some(Boolean)}
          allDiceHeld={view.rollsUsed > 0 && displayedHeld.every(Boolean)}
          canRoll={canRollNow}
          canToggleHold={canToggleHold}
          isSubmitting={isSubmitting}
          onRoll={handleRoll}
          onReleaseAll={handleReleaseAll}
        />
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

export function YahtzeeTable(props: GameTableSlotProps): JSX.Element {
  const view = isYahtzeeView(props.roomState.gameView) ? props.roomState.gameView : null;
  if (!view) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-table p-4 text-sm font-medium text-textMuted">
        Завантаження столу «Яцзи»…
      </div>
    );
  }
  return <YahtzeeTableContent {...props} view={view} />;
}
