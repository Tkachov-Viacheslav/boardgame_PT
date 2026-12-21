'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoomReactionEvent, RoomStateView } from '@boardgame/shared';
import {
  playGameEndFanfare,
  playReactionPop,
  playYourTurnChime,
} from '@/lib/sound';

export type RoomToastVariant = 'info' | 'warning' | 'error' | 'success';

export interface RoomToastItem {
  id: string;
  messageUk: string;
  variant: RoomToastVariant;
  fromAdmin?: boolean;
}

export interface RoomToastOptions {
  fromAdmin?: boolean;
}

export function useRoomToasts(): {
  toasts: RoomToastItem[];
  pushToast: (
    messageUk: string,
    variant?: RoomToastVariant,
    options?: RoomToastOptions,
  ) => void;
  dismissToast: (id: string) => void;
} {
  const [toasts, setToasts] = useState<RoomToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismissToast = useCallback((id: string): void => {
    const existing = timersRef.current.get(id);
    if (existing) {
      clearTimeout(existing);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (
      messageUk: string,
      variant: RoomToastVariant = 'info',
      options?: RoomToastOptions,
    ): void => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const fromAdmin = Boolean(options?.fromAdmin);
      setToasts((prev) => {
        const pinned = prev.filter((item) => item.fromAdmin);
        const regular = prev.filter((item) => !item.fromAdmin).slice(-3);
        const nextItem: RoomToastItem = fromAdmin
          ? { id, messageUk, variant, fromAdmin: true }
          : { id, messageUk, variant };
        return [...pinned, ...regular, nextItem];
      });
      if (!fromAdmin) {
        const timer = setTimeout(() => {
          dismissToast(id);
        }, 3_600);
        timersRef.current.set(id, timer);
      }
    },
    [dismissToast],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  return { toasts, pushToast, dismissToast };
}

export function useRoomReactions(): {
  activeReactions: Record<string, RoomReactionEvent>;
  reactionFeed: RoomReactionEvent[];
  recordReaction: (event: RoomReactionEvent) => void;
} {
  const [activeReactions, setActiveReactions] = useState<
    Record<string, RoomReactionEvent>
  >({});
  const [reactionFeed, setReactionFeed] = useState<RoomReactionEvent[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const recordReaction = useCallback((event: RoomReactionEvent): void => {
    playReactionPop();
    setActiveReactions((prev) => ({ ...prev, [event.playerId]: event }));
    setReactionFeed((prev) => [...prev.slice(-4), event]);

    const prevPlayerTimer = timersRef.current.get(`p:${event.playerId}`);
    if (prevPlayerTimer) {
      clearTimeout(prevPlayerTimer);
    }
    const playerTimer = setTimeout(() => {
      setActiveReactions((prev) => {
        if (prev[event.playerId]?.id !== event.id) {
          return prev;
        }
        const copy = { ...prev };
        delete copy[event.playerId];
        return copy;
      });
    }, 3_000);
    timersRef.current.set(`p:${event.playerId}`, playerTimer);

    const feedTimer = setTimeout(() => {
      setReactionFeed((prev) => prev.filter((item) => item.id !== event.id));
    }, 3_000);
    timersRef.current.set(`f:${event.id}`, feedTimer);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  return { activeReactions, reactionFeed, recordReaction };
}

function resolveActivePlayerId(roomState: RoomStateView): string | null {
  if (roomState.timer.targetPlayerId) {
    return roomState.timer.targetPlayerId;
  }
  const view = roomState.gameView;
  if (
    view !== null &&
    typeof view === 'object' &&
    'activePlayerId' in view &&
    typeof (view as { activePlayerId?: unknown }).activePlayerId === 'string'
  ) {
    return (view as { activePlayerId: string }).activePlayerId;
  }
  return null;
}

export function useRoomAudioCues(roomState: RoomStateView | null): void {
  const prevTargetRef = useRef<string | null>(null);
  const prevStatusRef = useRef<RoomStateView['status'] | null>(null);
  const fanfareTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (fanfareTimerRef.current !== null) {
        clearTimeout(fanfareTimerRef.current);
        fanfareTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!roomState) {
      prevTargetRef.current = null;
      prevStatusRef.current = null;
      if (fanfareTimerRef.current !== null) {
        clearTimeout(fanfareTimerRef.current);
        fanfareTimerRef.current = null;
      }
      return;
    }

    const prevStatus = prevStatusRef.current;
    const prevTarget = prevTargetRef.current;
    const nextTarget = resolveActivePlayerId(roomState);

    if (roomState.status !== 'finished' && fanfareTimerRef.current !== null) {
      clearTimeout(fanfareTimerRef.current);
      fanfareTimerRef.current = null;
    }

    if (prevStatus === 'playing' && roomState.status === 'finished') {
      const delayMs = roomState.gameId === 'durak' ? 1_450 : 1_000;
      if (fanfareTimerRef.current !== null) {
        clearTimeout(fanfareTimerRef.current);
      }
      fanfareTimerRef.current = setTimeout(() => {
        fanfareTimerRef.current = null;
        playGameEndFanfare();
      }, delayMs);
    } else if (
      roomState.status === 'playing' &&
      !roomState.isPaused &&
      roomState.me.role === 'player' &&
      nextTarget === roomState.me.id &&
      prevTarget !== roomState.me.id
    ) {
      playYourTurnChime();
    }

    prevStatusRef.current = roomState.status;
    prevTargetRef.current = nextTarget;
  }, [roomState]);
}
