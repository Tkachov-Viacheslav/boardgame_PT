'use client';

import { useEffect, useRef, useState } from 'react';
import {
  YAHTZEE_CATEGORY_LABELS_UK,
  type ParticipantView,
  type YahtzeeCategory,
  type YahtzeeDiceTuple,
  type YahtzeeHeldTuple,
  type YahtzeePlayerState,
} from '@boardgame/shared';
import { Dices, Lock, Sparkles, Unlock } from 'lucide-react';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import { YAHTZEE_PIP_MAP } from './yahtzeeMeta';

function randomDieFace(): number {
  return Math.floor(Math.random() * 6) + 1;
}

function randomTuple(): YahtzeeDiceTuple {
  return [
    randomDieFace(),
    randomDieFace(),
    randomDieFace(),
    randomDieFace(),
    randomDieFace(),
  ];
}

function useYahtzeeRollAnimation(
  rollSeq: number,
  rolledMask: YahtzeeHeldTuple,
): {
  isAnimating: boolean;
  animMask: YahtzeeHeldTuple;
  previewFaces: YahtzeeDiceTuple;
} {
  const prevSeqRef = useRef<number>(rollSeq);
  const rolledMaskRef = useRef<YahtzeeHeldTuple>(rolledMask);
  rolledMaskRef.current = rolledMask;

  const tickRef = useRef<number | null>(null);
  const doneRef = useRef<number | null>(null);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [animMask, setAnimMask] = useState<YahtzeeHeldTuple>([
    false,
    false,
    false,
    false,
    false,
  ]);
  const [previewFaces, setPreviewFaces] = useState<YahtzeeDiceTuple>([1, 3, 5, 2, 6]);

  useEffect(() => {
    return () => {
      if (tickRef.current !== null) window.clearInterval(tickRef.current);
      if (doneRef.current !== null) window.clearTimeout(doneRef.current);
    };
  }, []);

  useEffect(() => {
    const prev = prevSeqRef.current;
    if (rollSeq === prev) return;
    prevSeqRef.current = rollSeq;

    const maskSnapshot: YahtzeeHeldTuple = [...rolledMaskRef.current];
    if (rollSeq <= 0 || !maskSnapshot.some(Boolean)) {
      setIsAnimating(false);
      return;
    }

    if (tickRef.current !== null) window.clearInterval(tickRef.current);
    if (doneRef.current !== null) window.clearTimeout(doneRef.current);

    setAnimMask(maskSnapshot);
    setIsAnimating(true);
    setPreviewFaces(randomTuple());

    tickRef.current = window.setInterval(() => {
      setPreviewFaces(randomTuple());
    }, 60);

    doneRef.current = window.setTimeout(() => {
      if (tickRef.current !== null) {
        window.clearInterval(tickRef.current);
        tickRef.current = null;
      }
      doneRef.current = null;
      setIsAnimating(false);
    }, 390);
  }, [rollSeq]);

  return { isAnimating, animMask, previewFaces };
}

export function InteractiveDie({
  index,
  value,
  held,
  highlighted,
  hasRolled,
  canToggle,
  tumble,
  onToggle,
}: {
  index: number;
  value: number;
  held: boolean;
  highlighted: boolean;
  hasRolled: boolean;
  canToggle: boolean;
  tumble: boolean;
  onToggle: (index: number) => void;
}): React.JSX.Element {
  const pips = YAHTZEE_PIP_MAP[value] ?? [];
  const keyNumber = index + 1;

  return (
    <button
      type="button"
      disabled={!canToggle}
      aria-pressed={held}
      aria-label={`Кубик ${keyNumber}: значення ${value}${held ? ', зафіксовано' : ''}`}
      onClick={() => onToggle(index)}
      style={tumble ? { animationDelay: `${index * 30}ms` } : undefined}
      className={cn(
        'group relative flex flex-col items-center rounded-2xl transition-all focus-visible:ring-2 focus-visible:ring-[#F5D28B]',
        canToggle ? 'cursor-pointer active:scale-95' : 'cursor-default',
      )}
    >
      {held && hasRolled && (
        <span
          aria-hidden="true"
          className="absolute -right-1 -top-1 z-10 flex h-4 w-4 items-center justify-center rounded-full bg-terracotta text-onAccent shadow-[0_3px_8px_rgba(32,20,12,0.4)] sm:-right-1.5 sm:-top-1.5 sm:h-5 sm:w-5"
        >
          <Lock className="h-2.5 w-2.5" />
        </span>
      )}

      <div
        className={cn(
          'grid h-12 w-12 grid-cols-3 grid-rows-3 place-items-center rounded-xl border p-1.5 transition-all sm:h-[58px] sm:w-[58px] sm:rounded-2xl sm:p-2.5',
          !hasRolled
            ? 'border-[#D4C3A8]/70 bg-gradient-to-br from-[#F7F1E5]/90 to-[#E5D8C1]/85 opacity-80 shadow-[0_6px_14px_-5px_rgba(18,12,8,0.35)] dark:border-[#8D7A5E]/70 dark:from-[#E5DAC8]/85 dark:to-[#C9B99D]/80'
            : held
              ? '-translate-y-1 border-terracotta bg-gradient-to-br from-[#FFFDF9] via-[#FAF0DF] to-[#EFE0C4] shadow-[0_10px_20px_-6px_rgba(24,16,10,0.48),inset_0_1px_0_rgba(255,255,255,0.9)] ring-2 ring-terracotta/60 dark:from-[#F6EFE2] dark:via-[#EAE0CE] dark:to-[#D8C5A5]'
              : 'border-[#C9B596] bg-gradient-to-br from-[#FFFDF9] via-[#F7EFE1] to-[#E8DCC7] shadow-[0_7px_16px_-5px_rgba(24,16,10,0.4),inset_0_1px_0_rgba(255,255,255,0.85)] dark:border-[#9E8B6E] dark:from-[#F0E7D8] dark:via-[#E3D6BF] dark:to-[#CFC0A4]',
          highlighted && hasRolled && !tumble && 'ring-2 ring-[#F4C46B] brightness-105',
          canToggle && !held && 'group-hover:-translate-y-0.5 group-hover:border-[#F4C46B]',
          tumble && 'animate-dice-tumble',
        )}
      >
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((cell) => (
          <span
            key={cell}
            className={cn(
              'h-2 w-2 rounded-full transition-colors sm:h-2.5 sm:w-2.5',
              pips.includes(cell)
                ? value === 1 || value === 4
                  ? 'bg-[#B84A2E] shadow-[inset_0_1px_1px_rgba(0,0,0,0.25)]'
                  : 'bg-[#35261B] shadow-[inset_0_1px_1px_rgba(0,0,0,0.28)]'
                : 'bg-transparent',
              !hasRolled && pips.includes(cell) && 'opacity-55',
            )}
          />
        ))}
      </div>

      {/* Мобільна мітка броні (< lg) */}
      {hasRolled && (
        <span
          className={cn(
            'mt-1 inline-flex h-4 items-center rounded-full px-1.5 text-[9px] font-bold tracking-tight transition-colors lg:hidden',
            held
              ? 'bg-terracotta text-onAccent shadow-sm'
              : canToggle
                ? 'bg-[#1D281A]/45 text-[#F7F1E3]/85'
                : 'text-transparent',
          )}
        >
          {held ? 'Тримаю' : canToggle ? 'Вільно' : '·'}
        </span>
      )}

      {/* Десктопна підказка клавіш 1–5 (lg+) */}
      <span
        className={cn(
          'mt-1.5 hidden h-5 items-center gap-1 rounded-full px-2 text-[10px] font-bold tracking-tight transition-colors lg:inline-flex',
          held && hasRolled
            ? 'bg-terracotta text-onAccent shadow-sm'
            : 'bg-[#1D281A]/45 text-[#F7F1E3]/85 group-hover:bg-[#1D281A]/70',
        )}
      >
        {held && hasRolled ? (
          <>
            <span>Тримаю</span>
            <span className="font-mono opacity-85">[{keyNumber}]</span>
          </>
        ) : (
          <span className="font-mono tabular-nums">[{keyNumber}]</span>
        )}
      </span>
    </button>
  );
}

export interface YahtzeeDiceTrayProps {
  activePlayer?: YahtzeePlayerState;
  activeParticipant?: ParticipantView;
  isMyTurn: boolean;
  round: number;
  totalRounds: number;
  statusText: string;
  lastActionUk: string | null;
  dice: YahtzeeDiceTuple;
  held: YahtzeeHeldTuple;
  rolledMask: YahtzeeHeldTuple;
  highlightMask: YahtzeeHeldTuple;
  rollsUsed: number;
  rollsLeft: number;
  rollSeq: number;
  canRoll: boolean;
  canToggleHold: boolean;
  canScore: boolean;
  allDiceHeld: boolean;
  isSubmitting: boolean;
  comboBadgeUk: string | null;
  potentialYahtzeeBonus: boolean;
  availableCategories: readonly YahtzeeCategory[];
  potentialScores: Readonly<Partial<Record<YahtzeeCategory, number>>>;
  onToggleHold: (index: number) => void;
  onReleaseAll: () => void;
  onRoll: () => void;
  onQuickScore: (category: YahtzeeCategory) => void;
  onHoverCategory: (category: YahtzeeCategory | null) => void;
}

export function YahtzeeDiceTray({
  activePlayer,
  activeParticipant,
  isMyTurn,
  round,
  totalRounds,
  statusText,
  lastActionUk,
  dice,
  held,
  rolledMask,
  highlightMask,
  rollsUsed,
  rollsLeft,
  rollSeq,
  canRoll,
  canToggleHold,
  canScore,
  allDiceHeld,
  isSubmitting,
  comboBadgeUk,
  potentialYahtzeeBonus,
  availableCategories,
  potentialScores,
  onToggleHold,
  onReleaseAll,
  onRoll,
  onQuickScore,
  onHoverCategory,
}: YahtzeeDiceTrayProps): React.JSX.Element {
  const { isAnimating, animMask, previewFaces } = useYahtzeeRollAnimation(
    rollSeq,
    rolledMask,
  );
  const hasRolled = rollsUsed > 0;
  const hasHeldDice = held.some(Boolean);
  const diceSum = hasRolled ? dice[0] + dice[1] + dice[2] + dice[3] + dice[4] : 0;
  const showRollAction = isMyTurn && rollsLeft > 0 && (canRoll || allDiceHeld);
  const rollLabel =
    rollsUsed === 0
      ? 'Кинути 5 кубиків'
      : allDiceHeld
        ? 'Усі 5 у броні'
        : `Перекинути вільні (ще ${rollsLeft})`;

  const topQuickPicks =
    canScore && hasRolled
      ? [...availableCategories]
          .filter((cat) => (potentialScores[cat] ?? 0) > 0)
          .sort((a, b) => (potentialScores[b] ?? 0) - (potentialScores[a] ?? 0))
          .slice(0, 3)
      : [];

  return (
    <div className="flex w-full flex-col overflow-hidden rounded-2xl border border-borderWarm bg-surface shadow-sm sm:rounded-3xl">
      {/* Шапка станції (ПК) */}
      <div className="hidden items-center justify-between gap-2 border-b border-borderWarm/75 bg-canvas/75 px-4 py-2.5 lg:flex">
        <div className="flex min-w-0 items-center gap-2.5">
          {activePlayer && (
            <AvatarBadge
              nickname={activePlayer.nickname}
              avatarSeed={activeParticipant?.avatarSeed ?? activePlayer.avatarSeed}
              avatarUrl={activeParticipant?.avatarUrl}
              isOnline={activeParticipant?.isConnected ?? true}
              size="sm"
            />
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-textPrimary">{statusText}</p>
            {lastActionUk && (
              <p className="truncate text-[11px] text-textMuted">{lastActionUk}</p>
            )}
          </div>
        </div>
        <span className="shrink-0 rounded-xl border border-borderWarm bg-surface px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-textPrimary">
          Раунд {round}/{totalRounds}
        </span>
      </div>

      {/* Сукняна док-станція кубиків */}
      <div className="p-1.5 sm:p-3">
        <div className="relative w-full overflow-hidden rounded-2xl border-[2.5px] border-[#755338] bg-gradient-to-br from-[#4D6846] via-[#3E5638] to-[#32462D] px-2.5 py-2.5 shadow-[inset_0_4px_16px_rgba(14,22,13,0.4)] dark:border-[#583E29] dark:from-[#364A31] dark:via-[#2B3B27] dark:to-[#22301F] sm:border-[3px] sm:px-4 sm:py-3.5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 px-0.5 sm:mb-3">
            <div className="flex items-center gap-1.5">
              {[1, 2, 3].map((step) => (
                <span
                  key={step}
                  className={cn(
                    'h-2 w-4 rounded-full border transition-all sm:w-5',
                    step <= rollsUsed
                      ? 'border-[#FFE7B8] bg-[#F2C15E] shadow-[0_1px_6px_rgba(242,193,94,0.5)]'
                      : 'border-[#F7F1E3]/30 bg-[#F7F1E3]/10',
                  )}
                />
              ))}
              <span className="ml-0.5 text-[11px] font-semibold tabular-nums text-[#F7F1E3]/90 sm:text-xs">
                {hasRolled ? `Кидок ${rollsUsed}/3` : `Раунд ${round}/${totalRounds}`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {canToggleHold && hasHeldDice && (
                <button
                  type="button"
                  onClick={onReleaseAll}
                  className="inline-flex min-h-[24px] items-center gap-1 rounded-full border border-[#F7F1E3]/25 bg-[#1C2719]/55 px-2.5 py-0.5 text-[10px] font-semibold text-[#F7F1E3] transition hover:bg-[#1C2719]/80 active:scale-95"
                >
                  <Unlock className="h-2.5 w-2.5" />
                  <span>Зняти бронь</span>
                </button>
              )}
              {hasRolled && !isAnimating && (
                <span className="rounded-full border border-[#F7F1E3]/20 bg-[#1B2618]/50 px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#F7F1E3]/90 sm:text-[11px]">
                  Σ {diceSum}
                </span>
              )}
              {hasRolled && !isAnimating && comboBadgeUk && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#F5D28B]/55 bg-[#F2C15E]/22 px-2 py-0.5 text-[11px] font-bold text-[#FFF4D6] sm:text-xs">
                  <Sparkles className="h-3 w-3 text-[#F4C46B]" />
                  {comboBadgeUk}
                </span>
              )}
              {hasRolled && !isAnimating && potentialYahtzeeBonus && (
                <span className="rounded-full bg-terracotta px-2 py-0.5 text-[10px] font-extrabold text-onAccent shadow-sm sm:text-[11px]">
                  +100
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 sm:gap-3">
            {[0, 1, 2, 3, 4].map((idx) => {
              const dieTumbling = isAnimating && animMask[idx]!;
              const face = dieTumbling ? previewFaces[idx]! : dice[idx]!;
              return (
                <InteractiveDie
                  key={idx}
                  index={idx}
                  value={face}
                  held={held[idx]!}
                  highlighted={highlightMask[idx]!}
                  hasRolled={hasRolled}
                  canToggle={canToggleHold}
                  tumble={dieTumbling}
                  onToggle={onToggleHold}
                />
              );
            })}
          </div>

          {canToggleHold && (
            <p className="mt-2.5 hidden text-center text-[11px] font-medium text-[#F7F1E3]/80 lg:block">
              Натисніть на кубик або клавіші <span className="font-mono font-bold">1–5</span> для броні
            </p>
          )}

          {/* Вбудована мобільна панель дії прямо в док-станції (з pl-11 під ReactionBar зліва) */}
          <div className="mt-2.5 pl-11 sm:pl-0 lg:hidden">
            {showRollAction ? (
              <button
                type="button"
                disabled={!canRoll || isSubmitting}
                onClick={onRoll}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-4 py-2 text-xs font-bold text-onAccent shadow-[0_6px_16px_-4px_rgba(0,0,0,0.4)] transition hover:bg-terracottaHover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 sm:text-sm"
              >
                <Dices className="h-4 w-4" />
                <span>{rollLabel}</span>
              </button>
            ) : (
              <div className="flex min-h-[36px] items-center justify-center rounded-xl border border-[#F7F1E3]/15 bg-[#1B2618]/50 px-3 py-1.5 text-center text-xs font-semibold text-[#F7F1E3]/90">
                <span className="truncate">{statusText}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Десктопний пульт керування */}
      {(showRollAction || topQuickPicks.length > 0) && (
        <div className="hidden flex-col gap-2.5 border-t border-borderWarm/70 bg-canvas/45 px-3.5 py-3 lg:flex">
          {showRollAction && (
            <button
              type="button"
              disabled={!canRoll || isSubmitting}
              onClick={onRoll}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-terracotta px-5 py-2.5 text-sm font-bold text-onAccent shadow-[0_8px_20px_-6px_rgba(196,93,62,0.45)] transition hover:bg-terracottaHover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Dices className="h-4 w-4" />
              <span>{rollLabel}</span>
              <span className="ml-1 rounded-md bg-black/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold">
                Пробіл
              </span>
            </button>
          )}

          {topQuickPicks.length > 0 && (
            <div>
              <span className="block text-[11px] font-semibold text-textMuted">
                Найкращі варіанти цього кидка:
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {topQuickPicks.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onMouseEnter={() => onHoverCategory(cat)}
                    onMouseLeave={() => onHoverCategory(null)}
                    onClick={() => onQuickScore(cat)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-olive/45 bg-olive/12 px-2.5 py-1.5 text-xs font-bold text-[#354B30] transition hover:bg-olive hover:text-onAccent dark:border-olive/60 dark:bg-olive/25 dark:text-[#CBE6C3]"
                  >
                    <span>{YAHTZEE_CATEGORY_LABELS_UK[cat]}</span>
                    <span className="font-mono tabular-nums">+{potentialScores[cat]}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
