'use client';

import { Clock, Pause } from 'lucide-react';
import type { RoomStateView } from '@boardgame/shared';
import { useTurnCountdown } from '@/hooks/useTurnCountdown';
import { cn } from '@/lib/cn';

function readInvestigationCaseTimerSec(gameConfig: unknown): number {
  if (gameConfig === null || typeof gameConfig !== 'object') return 0;
  const val = (gameConfig as Record<string, unknown>).caseTimerSec;
  return typeof val === 'number' && val > 0 ? val : 0;
}

function formatSecondsSimple(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function TurnTimerBadge({ roomState }: { roomState: RoomStateView }): React.JSX.Element {
  const isInvestigation = roomState.gameId === 'investigation';
  const investigationCaseSec = isInvestigation
    ? readInvestigationCaseTimerSec(roomState.gameConfig)
    : 0;
  const fallbackTurnTimerSec = isInvestigation ? 0 : roomState.turnTimerSec;
  const countdown = useTurnCountdown(roomState.timer, fallbackTurnTimerSec);
  const isMyTurn =
    roomState.status === 'playing' &&
    roomState.timer.targetPlayerId === roomState.me.id;
  const isPaused = roomState.isPaused || countdown.isPaused;

  if (isInvestigation && roomState.status === 'lobby' && investigationCaseSec > 0) {
    return (
      <div
        title="Таймер на справу"
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-3.5 text-sm font-bold tabular-nums text-textPrimary sm:text-base"
      >
        <Clock className="h-3.5 w-3.5 text-textMuted" />
        <span>{formatSecondsSimple(investigationCaseSec)}</span>
      </div>
    );
  }

  if (!countdown.enabled) {
    return (
      <div
        title="Без обмеження часу"
        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-3 text-sm font-semibold tabular-nums text-textMuted"
      >
        <span>∞</span>
      </div>
    );
  }

  if (isPaused) {
    return (
      <div className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#D9B88C] bg-[#F8EBD7] px-3 text-xs font-semibold text-textPrimary dark:border-[#755A3B] dark:bg-[#33271B] sm:text-sm">
        <Pause className="h-3.5 w-3.5 text-terracotta" />
        <span>Пауза</span>
      </div>
    );
  }

  const isUrgent = roomState.status === 'playing' && !isPaused && countdown.isLow;
  const isCritical = isUrgent && countdown.remainingSec <= 5;
  const highlightTerracotta = roomState.status === 'playing' && isMyTurn;

  if (isUrgent) {
    return (
      <>
        <div aria-hidden="true" className="h-9 min-w-[78px] shrink-0" />
        <div className="pointer-events-none fixed left-1/2 top-2 z-40 -translate-x-1/2 sm:top-2.5">
          <div
            className={cn(
              'inline-flex items-center justify-center rounded-2xl border-2 border-onAccent/85 bg-terracotta px-4 py-1.5 font-extrabold tabular-nums text-onAccent shadow-[0_10px_28px_rgba(196,93,62,0.48)] transition-[font-size]',
              isCritical
                ? 'animate-timer-shake-fast text-3xl sm:text-4xl'
                : 'animate-timer-shake text-2xl sm:text-3xl',
            )}
          >
            <span>{countdown.formattedClock}</span>
          </div>
        </div>
      </>
    );
  }

  return (
    <div
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-sm font-bold tabular-nums transition sm:text-base',
        highlightTerracotta
          ? 'bg-terracotta text-onAccent shadow-[0_3px_10px_rgba(196,93,62,0.28)]'
          : 'border border-borderWarm bg-surface text-textPrimary',
      )}
    >
      {!highlightTerracotta && <Clock className="h-3.5 w-3.5 text-textMuted" />}
      <span>{countdown.formattedClock}</span>
    </div>
  );
}
