'use client';

import type { MouseEvent } from 'react';
import { CornerDownLeft, Delete, SkipForward } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface MathBlitzNumpadProps {
  disabled: boolean;
  canSubmit: boolean;
  canSkip: boolean;
  onDigit: (digit: string) => void;
  onToggleSign: () => void;
  onBackspace: () => void;
  onSubmit: () => void;
  onSkip: () => void;
}

const NUMPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;

export function MathBlitzNumpad({
  disabled,
  canSubmit,
  canSkip,
  onDigit,
  onToggleSign,
  onBackspace,
  onSubmit,
  onSkip,
}: MathBlitzNumpadProps): React.JSX.Element {
  const keyClass =
    'flex h-12 sm:h-13 items-center justify-center rounded-xl border border-borderWarm bg-surface text-lg font-bold tabular-nums text-textPrimary shadow-sm transition active:scale-95 hover:bg-table disabled:opacity-45 disabled:pointer-events-none select-none';
  const preventFocus = (event: MouseEvent<HTMLButtonElement>): void => {
    event.preventDefault();
  };

  return (
    <div className="mx-auto w-full max-w-xs space-y-2">
      <div className="grid grid-cols-3 gap-2">
        {NUMPAD_ROWS.flat().map((digit) => (
          <button
            key={digit}
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onMouseDown={preventFocus}
            onClick={() => onDigit(digit)}
            className={keyClass}
          >
            {digit}
          </button>
        ))}

        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onMouseDown={preventFocus}
          onClick={onToggleSign}
          aria-label="Змінити знак"
          className={cn(keyClass, 'text-base text-textMuted')}
        >
          ±
        </button>
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onMouseDown={preventFocus}
          onClick={() => onDigit('0')}
          className={keyClass}
        >
          0
        </button>
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onMouseDown={preventFocus}
          onClick={onBackspace}
          aria-label="Стерти"
          className={cn(keyClass, 'text-textMuted')}
        >
          <Delete className="h-5 w-5" />
        </button>
      </div>

      <div className="flex gap-2">
        {canSkip && (
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onMouseDown={preventFocus}
            onClick={onSkip}
            className="inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-3.5 text-sm font-semibold text-textMuted transition hover:bg-table hover:text-textPrimary disabled:opacity-45"
          >
            <SkipForward className="h-4 w-4" />
            Пропустити
          </button>
        )}
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled || !canSubmit}
          onMouseDown={preventFocus}
          onClick={onSubmit}
          className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-terracotta px-4 text-sm font-bold text-onAccent shadow-sm transition hover:bg-terracottaHover active:scale-[0.98] disabled:opacity-45"
        >
          <CornerDownLeft className="h-4 w-4" />
          Відповісти
        </button>
      </div>
    </div>
  );
}
