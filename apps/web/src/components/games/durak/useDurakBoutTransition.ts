'use client';

import { useEffect, useRef, useState } from 'react';
import type { DurakLastBout, DurakView } from '@boardgame/shared';

export type BoutTransitionStage = 'hold' | 'exit';

export interface SettlingBoutState {
  bout: DurakLastBout;
  stage: BoutTransitionStage;
}

const HOLD_MS = 850;
const EXIT_MS = 450;
const REDUCED_HOLD_MS = 600;
const REDUCED_EXIT_MS = 200;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useDurakBoutTransition(view: DurakView | null): SettlingBoutState | null {
  const [settlingBout, setSettlingBout] = useState<SettlingBoutState | null>(null);
  const seenBoutIdRef = useRef<number>(view?.lastBout?.id ?? 0);
  const latestLastBoutRef = useRef<DurakLastBout | null>(view?.lastBout ?? null);
  latestLastBoutRef.current = view?.lastBout ?? null;

  const hasView = view !== null;
  const tablePairCount = view?.tablePairs.length ?? 0;
  const lastBoutId = view?.lastBout?.id ?? 0;

  useEffect(() => {
    if (!hasView || tablePairCount > 0) {
      if (lastBoutId > seenBoutIdRef.current) {
        seenBoutIdRef.current = lastBoutId;
      }
      setSettlingBout(null);
      return;
    }

    const latestBout = latestLastBoutRef.current;
    if (!latestBout || latestBout.id <= seenBoutIdRef.current) {
      return;
    }

    seenBoutIdRef.current = latestBout.id;
    const reduced = prefersReducedMotion();
    const holdMs = reduced ? REDUCED_HOLD_MS : HOLD_MS;
    const exitMs = reduced ? REDUCED_EXIT_MS : EXIT_MS;

    setSettlingBout({ bout: latestBout, stage: 'hold' });

    const exitTimer = window.setTimeout(() => {
      setSettlingBout((prev) =>
        prev && prev.bout.id === latestBout.id ? { ...prev, stage: 'exit' } : prev,
      );
    }, holdMs);

    const clearTimer = window.setTimeout(() => {
      setSettlingBout((prev) => (prev && prev.bout.id === latestBout.id ? null : prev));
    }, holdMs + exitMs);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(clearTimer);
    };
  }, [hasView, tablePairCount, lastBoutId]);

  return settlingBout;
}
