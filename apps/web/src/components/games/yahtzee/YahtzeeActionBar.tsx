'use client';

import { Dices, Unlock } from 'lucide-react';

export interface YahtzeeActionBarProps {
  statusText: string;
  lastActionUk: string | null;
  rollsUsed: number;
  rollsLeft: number;
  hasHeldDice: boolean;
  allDiceHeld: boolean;
  canRoll: boolean;
  canToggleHold: boolean;
  isSubmitting: boolean;
  onRoll: () => void;
  onReleaseAll: () => void;
}

export function YahtzeeActionBar({
  statusText,
  lastActionUk,
  rollsUsed,
  rollsLeft,
  hasHeldDice,
  allDiceHeld,
  canRoll,
  canToggleHold,
  isSubmitting,
  onRoll,
  onReleaseAll,
}: YahtzeeActionBarProps): JSX.Element {
  const showRollButton = rollsLeft > 0 && (canRoll || allDiceHeld);
  const buttonLabel =
    rollsUsed === 0
      ? 'Кинути кубики'
      : allDiceHeld
        ? 'Усі 5 кубиків зафіксовано'
        : `Перекинути (ще ${rollsLeft})`;

  return (
    <div className="ml-12 mt-1.5 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-borderWarm bg-surface/95 px-3 py-2 shadow-sm sm:ml-0 sm:px-4">
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-textPrimary sm:text-sm">
          {statusText}
        </p>
        {lastActionUk && (
          <p className="truncate text-[11px] text-textMuted">{lastActionUk}</p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {canToggleHold && hasHeldDice && (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onReleaseAll}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-3 py-1.5 text-xs font-semibold text-textPrimary transition hover:bg-table active:scale-95 disabled:opacity-50"
          >
            <Unlock className="h-3.5 w-3.5 text-textMuted" />
            <span className="hidden sm:inline">Зняти замки</span>
          </button>
        )}

        {showRollButton && (
          <button
            type="button"
            disabled={!canRoll || isSubmitting}
            onClick={onRoll}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-terracotta px-4 py-2 text-xs font-bold text-onAccent shadow-[0_4px_12px_rgba(196,93,62,0.28)] transition hover:bg-terracottaHover active:scale-95 disabled:cursor-not-allowed disabled:opacity-55 sm:px-5 sm:text-sm"
          >
            <Dices className="h-4 w-4" />
            <span>{buttonLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
}
