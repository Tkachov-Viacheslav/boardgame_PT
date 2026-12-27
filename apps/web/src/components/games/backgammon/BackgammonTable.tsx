'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AckResponse,
  BackgammonMove,
  BackgammonView,
} from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { playDiceRoll, playWoodMove } from '@/lib/sound';
import { BackgammonBoard } from './BackgammonBoard';
import { BackgammonDiceBar } from './BackgammonDiceBar';
import {
  getBackgammonOpponent,
  getBackgammonStatusText,
  isBackgammonView,
  pickPreferredOffMove,
} from './backgammonMeta';

function BackgammonTableContent({
  view,
  roomState,
  isMuted,
  onMove,
}: GameTableSlotProps & { view: BackgammonView }): React.JSX.Element {
  const [selectedFrom, setSelectedFrom] = useState<number | 'bar' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);
  const lastDiceSigRef = useRef<string | null>(null);

  useEffect(() => {
    const sig = view.dice ? `${view.turnColor}:${view.dice.join(',')}` : null;
    if (sig && lastDiceSigRef.current !== null && lastDiceSigRef.current !== sig && !isMuted) {
      playDiceRoll();
    }
    lastDiceSigRef.current = sig;
  }, [isMuted, view.dice, view.turnColor]);

  const isSpectator = roomState.me.role === 'spectator';
  const isDisabled =
    isSpectator ||
    roomState.isPaused ||
    roomState.status !== 'playing' ||
    Boolean(view.result) ||
    isSubmitting;
  const isMyTurn = !isSpectator && view.myColor === view.turnColor;
  const isInteractive = !isDisabled && isMyTurn && view.phase === 'move';

  useEffect(() => {
    if (!errorUk) return;
    const timer = window.setTimeout(() => setErrorUk(null), 3000);
    return () => window.clearTimeout(timer);
  }, [errorUk]);

  // Auto-select bar when player must re-enter from bar, otherwise reset on turn/dice change
  useEffect(() => {
    if (isInteractive && view.legalMoves.length > 0 && view.legalMoves.every((m) => m.from === 'bar')) {
      setSelectedFrom('bar');
      return;
    }
    setSelectedFrom(null);
  }, [isInteractive, view.legalMoves, view.turnColor, view.remainingDice.length]);

  const submitMove = useCallback(
    async (move: BackgammonMove): Promise<void> => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      setErrorUk(null);
      if (!isMuted) {
        playWoodMove();
      }
      try {
        const ack: AckResponse = await onMove(move);
        if (!ack.ok) {
          setErrorUk(ack.errorUk ?? 'Не вдалося виконати хід');
        }
      } catch {
        setErrorUk('Помилка зʼєднання при надсиланні ходу');
      } finally {
        setIsSubmitting(false);
      }
    },
    [isMuted, isSubmitting, onMove],
  );

  const legalSourceSet = useMemo(
    () => new Set<number | 'bar'>(view.legalMoves.map((m) => m.from)),
    [view.legalMoves],
  );

  const movesFromSelected = useMemo(
    () =>
      selectedFrom === null
        ? []
        : view.legalMoves.filter((m) => m.from === selectedFrom),
    [selectedFrom, view.legalMoves],
  );

  const legalTargetPoints = useMemo(() => {
    const set = new Set<number>();
    movesFromSelected.forEach((m) => {
      if (typeof m.to === 'number') set.add(m.to);
    });
    return set;
  }, [movesFromSelected]);

  const offMovesFromSelected = useMemo(
    () => movesFromSelected.filter((m) => m.to === 'off'),
    [movesFromSelected],
  );

  const handlePointClick = (index: number): void => {
    if (!isInteractive) return;
    if (selectedFrom !== null) {
      const targetMove = movesFromSelected.find((m) => m.to === index);
      if (targetMove) {
        setSelectedFrom(null);
        void submitMove({
          type: 'move',
          from: targetMove.from,
          to: targetMove.to,
          die: targetMove.die,
        });
        return;
      }
    }
    if (legalSourceSet.has(index)) {
      setSelectedFrom((prev) => (prev === index ? null : index));
    } else {
      setSelectedFrom(null);
    }
  };

  const handleBearOffClick = (): void => {
    const move = pickPreferredOffMove(offMovesFromSelected);
    if (!move || !isInteractive) return;
    setSelectedFrom(null);
    void submitMove({ type: 'move', from: move.from, to: 'off', die: move.die });
  };

  const opponent = getBackgammonOpponent(view);

  return (
    <div className="flex h-full w-full flex-col items-center overflow-hidden bg-table px-2 pb-2 pt-1.5 sm:px-5 sm:pb-3 sm:pt-2.5">
      <div className="mb-1.5 flex w-full max-w-3xl shrink-0 items-center justify-between gap-2 px-1">
        <div className="inline-flex items-center gap-2 rounded-full border border-borderWarm bg-surface/90 px-3 py-1 text-xs font-semibold text-textPrimary shadow-sm">
          <span
            className={
              opponent.color === 'white'
                ? 'h-3 w-3 rounded-full border border-[#CBB89D] bg-[#FFFDF8] dark:border-[#A69276] dark:bg-[#E8DEC8]'
                : 'h-3 w-3 rounded-full bg-[#2B1F16] dark:border dark:border-[#6E523E]'
            }
          />
          <span>{opponent.nickname}</span>
          <span className="text-textMuted">({view.borneOff[opponent.color]}/15)</span>
        </div>

        <span className="rounded-full border border-borderWarm bg-table/80 px-2.5 py-0.5 text-[11px] font-semibold text-textPrimary/80 dark:bg-surface/85">
          {view.variant === 'long' ? 'Довгі нарди' : 'Короткі нарди'}
        </span>
      </div>

      <BackgammonBoard
        points={view.points}
        bar={view.bar}
        borneOff={view.borneOff}
        myColor={view.myColor}
        selectedFrom={selectedFrom}
        legalSourceSet={legalSourceSet}
        legalTargetPoints={legalTargetPoints}
        canBearOffSelected={isInteractive && offMovesFromSelected.length > 0}
        isInteractive={isInteractive}
        onPointClick={handlePointClick}
        onBarClick={() => {
          if (isInteractive && legalSourceSet.has('bar')) {
            setSelectedFrom((prev) => (prev === 'bar' ? null : 'bar'));
          }
        }}
        onBearOffClick={handleBearOffClick}
      />

      <div className="w-full max-w-3xl">
        <BackgammonDiceBar
          canRoll={!isDisabled && view.canRoll}
          isSubmitting={isSubmitting}
          dice={view.dice}
          remainingDice={view.remainingDice}
          borneOff={view.borneOff}
          statusText={getBackgammonStatusText(view, isSpectator, roomState.isPaused)}
          onRoll={() => void submitMove({ type: 'roll' })}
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

export function BackgammonTable(props: GameTableSlotProps): React.JSX.Element {
  const view = isBackgammonView(props.roomState.gameView) ? props.roomState.gameView : null;
  if (!view) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-table p-4 text-sm font-medium text-textMuted">
        Завантаження столу «Нарди»…
      </div>
    );
  }
  return <BackgammonTableContent {...props} view={view} />;
}
