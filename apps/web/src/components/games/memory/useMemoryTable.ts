'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AckResponse,
  MemoryLastMismatch,
  MemoryMove,
  MemoryView,
} from '@boardgame/shared';
import { playCardFlip, playWoodCapture } from '@/lib/sound';

const MISMATCH_PEEK_MS = 1100;

export function isMemoryView(value: unknown): value is MemoryView {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const c = value as Partial<MemoryView>;
  return (
    Array.isArray(c.cards) &&
    Array.isArray(c.players) &&
    Array.isArray(c.canFlipIndices) &&
    typeof c.matchedPairs === 'number' &&
    typeof c.totalPairs === 'number'
  );
}

export function getMemoryStatusText(
  view: MemoryView,
  selfId: string,
  isSpectator: boolean,
  isPaused: boolean,
): string {
  if (isPaused) {
    return 'Гру призупинено';
  }
  if (view.result) {
    return 'Партію завершено';
  }
  if (!isSpectator && view.activePlayerId === selfId) {
    return 'Ваш хід — відкрийте дві картки';
  }
  const active = view.players.find((p) => p.id === view.activePlayerId);
  return active ? `Хід гравця ${active.nickname}` : 'Очікування ходу';
}

export function useMismatchPeek(view: MemoryView | null): {
  peekMap: Map<number, number>;
  clearPeek: () => void;
} {
  const [peekMismatch, setPeekMismatch] = useState<MemoryLastMismatch | null>(null);
  const seenSeqRef = useRef<number | null>(view?.lastMismatch?.turnSeq ?? null);
  const hasReveal = view?.cards.some((c) => c.isRevealed && !c.isMatched) ?? false;

  useEffect(() => {
    const latest = view?.lastMismatch ?? null;
    if (!latest || latest.turnSeq === seenSeqRef.current) {
      return;
    }
    seenSeqRef.current = latest.turnSeq;
    setPeekMismatch(latest);
    const timer = window.setTimeout(() => setPeekMismatch(null), MISMATCH_PEEK_MS);
    return () => window.clearTimeout(timer);
  }, [view?.lastMismatch?.turnSeq, view?.lastMismatch]);

  useEffect(() => {
    if (hasReveal) {
      setPeekMismatch(null);
    }
  }, [hasReveal]);

  const peekMap = useMemo(() => {
    const map = new Map<number, number>();
    peekMismatch?.cards.forEach((item) => map.set(item.index, item.owlId));
    return map;
  }, [peekMismatch]);

  return { peekMap, clearPeek: () => setPeekMismatch(null) };
}

export function useMatchSound(matchedPairs: number | null, isMuted: boolean): void {
  const prevRef = useRef<number | null>(matchedPairs);

  useEffect(() => {
    if (
      matchedPairs !== null &&
      prevRef.current !== null &&
      matchedPairs > prevRef.current &&
      !isMuted
    ) {
      playWoodCapture();
    }
    prevRef.current = matchedPairs;
  }, [matchedPairs, isMuted]);
}

export function useMemoryFlip(
  onMove: (move: unknown) => Promise<AckResponse>,
  isMuted: boolean,
  clearPeek: () => void,
): {
  isSubmitting: boolean;
  errorUk: string | null;
  submitFlip: (index: number) => Promise<void>;
} {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);

  useEffect(() => {
    if (!errorUk) {
      return;
    }
    const timer = window.setTimeout(() => setErrorUk(null), 3000);
    return () => window.clearTimeout(timer);
  }, [errorUk]);

  async function submitFlip(index: number): Promise<void> {
    clearPeek();
    setIsSubmitting(true);
    setErrorUk(null);
    if (!isMuted) {
      playCardFlip();
    }
    try {
      const move: MemoryMove = { type: 'flip', index };
      const ack = await onMove(move);
      if (!ack.ok) {
        setErrorUk(ack.errorUk ?? 'Не вдалося відкрити картку');
      }
    } catch {
      setErrorUk('Помилка зʼєднання при надсиланні ходу');
    } finally {
      setIsSubmitting(false);
    }
  }

  return { isSubmitting, errorUk, submitFlip };
}
