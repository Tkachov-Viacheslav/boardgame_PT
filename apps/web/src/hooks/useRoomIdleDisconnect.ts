'use client';

import { useCallback, useEffect, useRef } from 'react';

export const ROOM_IDLE_DISCONNECT_MS = 10 * 60 * 1000;
export const ACTIVITY_RESET_THROTTLE_MS = 30_000;

export interface UseRoomIdleDisconnectParams {
  enabled: boolean;
  isIdlePaused: boolean;
  serverActivityTick: number;
  idleTimeoutMs?: number;
  onIdlePause: () => void;
  onResumeFromIdle: () => void;
}

function subscribeResumeListeners(onResume: () => void): () => void {
  let triggered = false;
  const triggerOnce = (): void => {
    if (triggered) {
      return;
    }
    triggered = true;
    onResume();
  };
  const onVisibilityChange = (): void => {
    if (document.visibilityState === 'visible') {
      triggerOnce();
    }
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('focus', triggerOnce);
  window.addEventListener('pointerdown', triggerOnce, { passive: true });
  window.addEventListener('keydown', triggerOnce);

  return () => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('focus', triggerOnce);
    window.removeEventListener('pointerdown', triggerOnce);
    window.removeEventListener('keydown', triggerOnce);
  };
}

/**
 * Призупиняє сокет після тривалої неактивності на клієнті (без запитів до сервера)
 * і відновлює з’єднання при поверненні користувача у вкладку.
 */
export function useRoomIdleDisconnect({
  enabled,
  isIdlePaused,
  serverActivityTick,
  idleTimeoutMs = ROOM_IDLE_DISCONNECT_MS,
  onIdlePause,
  onResumeFromIdle,
}: UseRoomIdleDisconnectParams): void {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastResetAtRef = useRef<number>(0);

  const clearIdleTimer = useCallback((): void => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const resetIdleTimer = useCallback(
    (force = false): void => {
      if (!enabled || isIdlePaused) {
        clearIdleTimer();
        return;
      }
      const now = Date.now();
      if (!force && now - lastResetAtRef.current < ACTIVITY_RESET_THROTTLE_MS) {
        return;
      }
      lastResetAtRef.current = now;
      clearIdleTimer();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        onIdlePause();
      }, idleTimeoutMs);
    },
    [clearIdleTimer, enabled, idleTimeoutMs, isIdlePaused, onIdlePause],
  );

  useEffect(() => {
    if (!enabled) {
      clearIdleTimer();
      return;
    }
    if (isIdlePaused) {
      clearIdleTimer();
      return subscribeResumeListeners(onResumeFromIdle);
    }

    resetIdleTimer(true);

    const onUserActivity = (): void => {
      if (document.visibilityState === 'visible') {
        resetIdleTimer(false);
      }
    };
    const onVisibilityChange = (): void => {
      resetIdleTimer(true);
    };

    window.addEventListener('pointerdown', onUserActivity, { passive: true });
    window.addEventListener('keydown', onUserActivity);
    window.addEventListener('touchstart', onUserActivity, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      clearIdleTimer();
      window.removeEventListener('pointerdown', onUserActivity);
      window.removeEventListener('keydown', onUserActivity);
      window.removeEventListener('touchstart', onUserActivity);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [clearIdleTimer, enabled, isIdlePaused, onResumeFromIdle, resetIdleTimer]);

  useEffect(() => {
    if (
      enabled &&
      !isIdlePaused &&
      serverActivityTick > 0 &&
      document.visibilityState === 'visible'
    ) {
      resetIdleTimer(false);
    }
  }, [enabled, isIdlePaused, resetIdleTimer, serverActivityTick]);
}
