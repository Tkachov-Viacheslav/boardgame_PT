'use client';

import { useEffect, useRef, useState } from 'react';
import type { YahtzeeDiceTuple, YahtzeeHeldTuple } from '@boardgame/shared';
import { Lock, Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import { YAHTZEE_PIP_MAP } from './yahtzeeMeta';

function randomDieFace(): number {
  return Math.floor(Math.random() * 6) + 1;
}

function useYahtzeeRollAnimation(
  rollSeq: number,
  rolledMask: YahtzeeHeldTuple,
): {
  isAnimating: boolean;
  previewFaces: YahtzeeDiceTuple;
} {
  const prevSeqRef = useRef<number>(rollSeq);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [previewFaces, setPreviewFaces] = useState<YahtzeeDiceTuple>([1, 3, 5, 2, 6]);

  useEffect(() => {
    const prev = prevSeqRef.current;
    prevSeqRef.current = rollSeq;
    if (rollSeq <= 0 || rollSeq === prev || !rolledMask.some(Boolean)) {
      return undefined;
    }

    setIsAnimating(true);
    setPreviewFaces([
      randomDieFace(),
      randomDieFace(),
      randomDieFace(),
      randomDieFace(),
      randomDieFace(),
    ]);

    const tick = window.setInterval(() => {
      setPreviewFaces([
        randomDieFace(),
        randomDieFace(),
        randomDieFace(),
        randomDieFace(),
        randomDieFace(),
      ]);
    }, 65);

    const done = window.setTimeout(() => {
      window.clearInterval(tick);
      setIsAnimating(false);
    }, 420);

    return () => {
      window.clearInterval(tick);
      window.clearTimeout(done);
    };
  }, [rollSeq, rolledMask]);

  return { isAnimating, previewFaces };
}

function InteractiveDie({
  index,
  value,
  held,
  hasRolled,
  canToggle,
  tumble,
  onToggle,
}: {
  index: number;
  value: number;
  held: boolean;
  hasRolled: boolean;
  canToggle: boolean;
  tumble: boolean;
  onToggle: (index: number) => void;
}): JSX.Element {
  const pips = YAHTZEE_PIP_MAP[value] ?? [];

  return (
    <button
      type="button"
      disabled={!canToggle}
      aria-pressed={held}
      aria-label={`Кубик ${index + 1}: значення ${value}${held ? ', зафіксовано' : ''}`}
      onClick={() => onToggle(index)}
      style={tumble ? { animationDelay: `${index * 35}ms` } : undefined}
      className={cn(
        'group relative flex flex-col items-center focus:outline-none',
        canToggle ? 'cursor-pointer' : 'cursor-default',
      )}
    >
      <div
        className={cn(
          'grid h-12 w-12 grid-cols-3 grid-rows-3 place-items-center rounded-2xl border-2 p-2 transition-all sm:h-14 sm:w-14 sm:p-2.5',
          !hasRolled
            ? 'border-dashed border-white/30 bg-white/10 opacity-50'
            : held
              ? '-translate-y-1 border-terracotta bg-gradient-to-br from-[#FFFDF9] to-[#F3E4CB] shadow-[0_4px_0_#C45D3E,0_8px_16px_rgba(0,0,0,0.28)] ring-2 ring-terracotta/40 dark:from-[#F4EBDD] dark:to-[#DFCCA9]'
              : 'border-[#BBA483] bg-gradient-to-br from-[#FFFDF9] to-[#EAE0CE] shadow-[0_4px_0_#9E8767,0_6px_14px_rgba(0,0,0,0.24)] dark:border-[#9E8B6E] dark:from-[#EFE6D5] dark:to-[#D5C5AA]',
          canToggle && !held && 'hover:-translate-y-0.5 hover:border-terracotta/70 active:scale-95',
          tumble && 'animate-dice-tumble',
        )}
      >
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((cell) => (
          <span
            key={cell}
            className={cn(
              'h-2 w-2 rounded-full transition-colors sm:h-2.5 sm:w-2.5',
              !hasRolled
                ? 'bg-transparent'
                : pips.includes(cell)
                  ? value === 1 && cell === 4
                    ? 'bg-terracotta'
                    : 'bg-[#3A2C20]'
                  : 'bg-transparent',
            )}
          />
        ))}
      </div>

      <span
        className={cn(
          'mt-1.5 inline-flex h-4 items-center gap-0.5 rounded-full px-1.5 text-[10px] font-bold transition-all',
          held && hasRolled
            ? 'bg-terracotta text-onAccent shadow-sm'
            : 'text-white/70',
        )}
      >
        {held && hasRolled ? (
          <>
            <Lock className="h-2.5 w-2.5" />
            <span>Тримаю</span>
          </>
        ) : (
          <span className="font-mono opacity-75">[{index + 1}]</span>
        )}
      </span>
    </button>
  );
}

export interface YahtzeeDiceTrayProps {
  dice: YahtzeeDiceTuple;
  held: YahtzeeHeldTuple;
  rolledMask: YahtzeeHeldTuple;
  rollsUsed: number;
  rollSeq: number;
  canToggleHold: boolean;
  comboBadgeUk: string | null;
  potentialYahtzeeBonus: boolean;
  onToggleHold: (index: number) => void;
}

export function YahtzeeDiceTray({
  dice,
  held,
  rolledMask,
  rollsUsed,
  rollSeq,
  canToggleHold,
  comboBadgeUk,
  potentialYahtzeeBonus,
  onToggleHold,
}: YahtzeeDiceTrayProps): JSX.Element {
  const { isAnimating, previewFaces } = useYahtzeeRollAnimation(rollSeq, rolledMask);
  const hasRolled = rollsUsed > 0;
  const diceSum = hasRolled ? dice[0] + dice[1] + dice[2] + dice[3] + dice[4] : 0;

  return (
    <div className="relative w-full overflow-hidden rounded-3xl border-4 border-[#6E4E34] bg-gradient-to-br from-[#4D6846] via-[#3F5739] to-[#34492F] px-3 py-3.5 shadow-[inset_0_3px_14px_rgba(0,0,0,0.35),0_8px_20px_rgba(58,44,32,0.16)] dark:border-[#533A26] dark:from-[#374B32] dark:via-[#2C3D28] dark:to-[#243321] sm:px-5 sm:py-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {[1, 2, 3].map((step) => (
            <span
              key={step}
              className={cn(
                'h-2.5 w-2.5 rounded-full border transition-all',
                step <= rollsUsed
                  ? 'border-[#FFE6B3] bg-[#F4C46B] shadow-[0_0_6px_rgba(244,196,107,0.65)]'
                  : 'border-white/35 bg-white/10',
              )}
            />
          ))}
          <span className="ml-1 text-xs font-semibold text-[#F7F1E3]/90">
            {hasRolled ? `Кидок ${rollsUsed}/3` : 'Перший кидок (0/3)'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {hasRolled && !isAnimating && (
            <span className="rounded-full border border-white/20 bg-black/20 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#F7F1E3]/90">
              Сума: {diceSum}
            </span>
          )}
          {hasRolled && !isAnimating && comboBadgeUk && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#F5D28B]/60 bg-[#F4C46B]/25 px-2.5 py-0.5 text-xs font-bold text-[#FFF3D1] shadow-sm">
              <Sparkles className="h-3 w-3 text-[#F4C46B]" />
              {comboBadgeUk}
            </span>
          )}
          {hasRolled && !isAnimating && potentialYahtzeeBonus && (
            <span className="rounded-full bg-terracotta px-2.5 py-0.5 text-[11px] font-extrabold text-onAccent shadow-sm">
              +100 Бонус!
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-center gap-2 sm:gap-3.5">
        {[0, 1, 2, 3, 4].map((idx) => {
          const dieTumbling = isAnimating && rolledMask[idx]!;
          const face = dieTumbling ? previewFaces[idx]! : dice[idx]!;
          return (
            <InteractiveDie
              key={idx}
              index={idx}
              value={face}
              held={held[idx]!}
              hasRolled={hasRolled}
              canToggle={canToggleHold && !isAnimating}
              tumble={dieTumbling}
              onToggle={onToggleHold}
            />
          );
        })}
      </div>

      <p className="mt-2 text-center text-[11px] font-medium text-[#F7F1E3]/75">
        {!hasRolled
          ? 'Киньте всі 5 кубиків, щоб відкрити комбінації цього ходу'
          : canToggleHold
            ? 'Натисніть на кубики (або клавіші 1–5), щоб притримати їх перед перекиданням'
            : 'Оберіть клітинку в таблиці комбінацій'}
      </p>
    </div>
  );
}
