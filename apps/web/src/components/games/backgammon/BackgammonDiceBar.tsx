'use client';

import { useEffect, useRef, useState } from 'react';
import type { BackgammonColor } from '@boardgame/shared';
import { Dices } from 'lucide-react';
import { cn } from '@/lib/cn';

const PIP_MAP: Record<number, readonly number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function randomFace(): number {
  return Math.floor(Math.random() * 6) + 1;
}

function DieFace({
  value,
  used,
  tumble,
  delayMs = 0,
}: {
  value: number;
  used: boolean;
  tumble?: boolean;
  delayMs?: number;
}): React.JSX.Element {
  const pips = PIP_MAP[value] ?? [];
  return (
    <div
      aria-label={`Кубик ${value}`}
      style={tumble && delayMs > 0 ? { animationDelay: `${delayMs}ms` } : undefined}
      className={cn(
        'grid h-10 w-10 grid-cols-3 grid-rows-3 place-items-center rounded-xl border p-1.5 transition sm:h-11 sm:w-11',
        used
          ? 'border-[#D5C3A8] bg-[#EFE6D5] opacity-40 shadow-none dark:border-[#5D4C3D] dark:bg-[#3A2F26]'
          : 'border-[#BBA483] bg-gradient-to-br from-[#FFFDF9] to-[#EAE0CE] shadow-[0_3px_0_#BBA483,0_5px_10px_rgba(58,44,32,0.16)] dark:border-[#9E8B6E] dark:from-[#EFE6D5] dark:to-[#D5C5AA] dark:shadow-[0_3px_0_#7F6D54,0_5px_12px_rgba(0,0,0,0.45)]',
        tumble && 'animate-dice-tumble',
      )}
    >
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((cell) => (
        <span
          key={cell}
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            pips.includes(cell) ? 'bg-[#3A2C20]' : 'bg-transparent',
          )}
        />
      ))}
    </div>
  );
}

function buildDisplayDice(
  dice: readonly [number, number] | null,
  remainingDice: readonly number[],
): Array<{ value: number; used: boolean }> {
  if (!dice) return [];
  const pool = [...remainingDice];
  const shown =
    dice[0] === dice[1] ? [dice[0], dice[0], dice[0], dice[0]] : [dice[0], dice[1]];

  return shown.map((val) => {
    const idx = pool.indexOf(val);
    if (idx !== -1) {
      pool.splice(idx, 1);
      return { value: val, used: false };
    }
    return { value: val, used: true };
  });
}

function useDiceRollAnimation(
  dice: readonly [number, number] | null,
  isPendingSubmit: boolean,
): { isRolling: boolean; rollId: number; previewFaces: [number, number] } {
  const diceKey = dice ? `${dice[0]}-${dice[1]}` : null;
  const prevKeyRef = useRef<string | null>(diceKey);
  const [rollId, setRollId] = useState<number>(0);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [previewFaces, setPreviewFaces] = useState<[number, number]>([1, 6]);

  useEffect(() => {
    const prevKey = prevKeyRef.current;
    prevKeyRef.current = diceKey;
    if (!diceKey || diceKey === prevKey) {
      return;
    }

    setRollId((prev) => prev + 1);
    setIsRolling(true);
    setPreviewFaces([randomFace(), randomFace()]);

    const tick = window.setInterval(() => {
      setPreviewFaces([randomFace(), randomFace()]);
    }, 65);
    const done = window.setTimeout(() => {
      window.clearInterval(tick);
      setIsRolling(false);
    }, 460);

    return () => {
      window.clearInterval(tick);
      window.clearTimeout(done);
    };
  }, [diceKey]);

  useEffect(() => {
    if (!isPendingSubmit) return;
    setPreviewFaces([randomFace(), randomFace()]);
    const tick = window.setInterval(() => {
      setPreviewFaces([randomFace(), randomFace()]);
    }, 65);
    return () => window.clearInterval(tick);
  }, [isPendingSubmit]);

  return { isRolling, rollId, previewFaces };
}

export interface BackgammonDiceBarProps {
  canRoll: boolean;
  isSubmitting: boolean;
  dice: readonly [number, number] | null;
  remainingDice: readonly number[];
  borneOff: Readonly<Record<BackgammonColor, number>>;
  statusText: string;
  onRoll: () => void;
}

export function BackgammonDiceBar({
  canRoll,
  isSubmitting,
  dice,
  remainingDice,
  borneOff,
  statusText,
  onRoll,
}: BackgammonDiceBarProps): React.JSX.Element {
  const isPendingRoll = canRoll && isSubmitting;
  const { isRolling, rollId, previewFaces } = useDiceRollAnimation(dice, isPendingRoll);
  const displayDice = buildDisplayDice(dice, remainingDice);

  return (
    <div className="ml-12 mt-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-borderWarm bg-surface/90 px-3 py-2 shadow-sm sm:ml-0 sm:px-4">
      <div className="flex items-center gap-2 text-xs font-semibold text-textPrimary/80 sm:text-sm">
        <span className="rounded-lg border border-borderWarm bg-table/70 px-2 py-0.5 text-textPrimary dark:bg-table">
          Білі: {borneOff.white}/15
        </span>
        <span className="rounded-lg border border-[#4E3929]/35 bg-[#3A2C20] px-2 py-0.5 text-[#FFFDF8] dark:border-[#6A5340] dark:bg-[#221913]">
          Чорні: {borneOff.black}/15
        </span>
      </div>

      <span className="text-xs font-semibold text-textMuted sm:text-sm">{statusText}</span>

      <div className="flex items-center gap-2">
        {isRolling || isPendingRoll ? (
          <div key={`roll-${rollId}`} className="flex items-center gap-1.5">
            <DieFace value={previewFaces[0]} used={false} tumble />
            <DieFace value={previewFaces[1]} used={false} tumble delayMs={65} />
          </div>
        ) : canRoll ? (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onRoll}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-terracotta px-4 py-2 text-xs font-bold text-onAccent shadow-[0_4px_12px_rgba(196,93,62,0.28)] transition hover:bg-terracottaHover active:scale-95 disabled:opacity-50 sm:px-5 sm:text-sm"
          >
            <Dices className="h-4 w-4" />
            <span>Кинути кубики</span>
          </button>
        ) : displayDice.length > 0 ? (
          <div className="flex items-center gap-1.5">
            {displayDice.map((item, idx) => (
              <DieFace key={`${item.value}-${idx}`} value={item.value} used={item.used} />
            ))}
          </div>
        ) : (
          <span className="text-xs font-medium text-textMuted">Очікуємо кидка…</span>
        )}
      </div>
    </div>
  );
}
