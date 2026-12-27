'use client';

import { useEffect, useRef, useState } from 'react';
import type { RoomTimerView, TurnTimerOption } from '@boardgame/shared';

export interface TurnCountdownState {
  enabled: boolean;
  isPaused: boolean;
  remainingMs: number;
  remainingSec: number;
  formattedClock: string;
  isLow: boolean;
}

function formatSecondsAsClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function computeSnapshotRemainingMs(
  timer: RoomTimerView,
  clockOffsetMs: number,
): number {
  if (!timer.enabled || timer.durationMs <= 0) {
    return 0;
  }
  if (timer.paused || timer.endsAtServerMs === null) {
    return Math.max(0, timer.remainingMs);
  }
  const estimatedServerNow = Date.now() - clockOffsetMs;
  return Math.max(0, timer.endsAtServerMs - estimatedServerNow);
}

export function useTurnCountdown(
  timer: RoomTimerView | null | undefined,
  turnTimerSec: TurnTimerOption = 0,
): TurnCountdownState {
  const offsetRef = useRef<number>(0);
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    timer ? Math.max(0, timer.remainingMs) : turnTimerSec * 1000,
  );

  useEffect(() => {
    if (!timer) {
      setRemainingMs(turnTimerSec * 1000);
      return;
    }

    const offsetMs = Date.now() - timer.serverNowMs;
    offsetRef.current = offsetMs;
    setRemainingMs(computeSnapshotRemainingMs(timer, offsetMs));

    if (!timer.enabled || timer.paused || timer.endsAtServerMs === null) {
      return;
    }

    const intervalId = setInterval(() => {
      const nextMs = computeSnapshotRemainingMs(timer, offsetRef.current);
      setRemainingMs((prev) => {
        if (nextMs === 0 && prev === 0) return prev;
        if (Math.ceil(nextMs / 1000) === Math.ceil(prev / 1000) && (nextMs > 0) === (prev > 0)) {
          return prev;
        }
        return nextMs;
      });
    }, 250);

    return () => {
      clearInterval(intervalId);
    };
  }, [timer, turnTimerSec]);

  if (!timer) {
    const enabled = turnTimerSec > 0;
    return {
      enabled,
      isPaused: false,
      remainingMs: turnTimerSec * 1000,
      remainingSec: turnTimerSec,
      formattedClock: enabled ? formatSecondsAsClock(turnTimerSec) : '∞',
      isLow: false,
    };
  }

  if (!timer.enabled && turnTimerSec === 0) {
    return {
      enabled: false,
      isPaused: timer.paused,
      remainingMs: 0,
      remainingSec: 0,
      formattedClock: '∞',
      isLow: false,
    };
  }

  if (!timer.enabled && turnTimerSec > 0) {
    return {
      enabled: true,
      isPaused: timer.paused,
      remainingMs: turnTimerSec * 1000,
      remainingSec: turnTimerSec,
      formattedClock: timer.paused ? 'Пауза' : formatSecondsAsClock(turnTimerSec),
      isLow: false,
    };
  }

  const remainingSec = Math.ceil(remainingMs / 1000);
  const isPaused = timer.paused;
  const formattedClock = isPaused
    ? 'Пауза'
    : formatSecondsAsClock(remainingMs / 1000);

  return {
    enabled: true,
    isPaused,
    remainingMs,
    remainingSec,
    formattedClock,
    isLow: !isPaused && remainingMs > 0 && remainingMs <= 12_000,
  };
}
