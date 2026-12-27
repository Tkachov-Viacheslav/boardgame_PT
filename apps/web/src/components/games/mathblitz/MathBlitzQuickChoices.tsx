'use client';

import type { MouseEvent } from 'react';
import { Check, SkipForward, X } from 'lucide-react';
import type { MathBlitzInputKind } from '@boardgame/shared';

export interface MathBlitzQuickChoicesProps {
  inputKind: Exclude<MathBlitzInputKind, 'number'>;
  disabled: boolean;
  canSkip: boolean;
  onSelect: (value: number) => void;
  onSkip: () => void;
}

export function MathBlitzQuickChoices({
  inputKind,
  disabled,
  canSkip,
  onSelect,
  onSkip,
}: MathBlitzQuickChoicesProps): React.JSX.Element {
  const preventFocus = (event: MouseEvent<HTMLButtonElement>): void => {
    event.preventDefault();
  };

  return (
    <div className="mx-auto w-full max-w-sm space-y-2.5">
      {inputKind === 'compare' ? (
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { value: -1, label: '<', hint: 'Менше' },
            { value: 0, label: '=', hint: 'Рівні' },
            { value: 1, label: '>', hint: 'Більше' },
          ].map((btn) => (
            <button
              key={btn.value}
              type="button"
              tabIndex={-1}
              disabled={disabled}
              onMouseDown={preventFocus}
              onClick={() => onSelect(btn.value)}
              className="flex h-16 flex-col items-center justify-center rounded-2xl border-2 border-borderWarm bg-surface text-textPrimary shadow-sm transition hover:border-terracotta hover:bg-table active:scale-95 disabled:pointer-events-none disabled:opacity-45"
            >
              <span className="font-mono text-2xl font-bold leading-none">{btn.label}</span>
              <span className="mt-1 text-[11px] font-medium text-textMuted">{btn.hint}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onMouseDown={preventFocus}
            onClick={() => onSelect(1)}
            className="flex h-16 items-center justify-center gap-2 rounded-2xl border-2 border-olive/40 bg-olive/15 text-base font-bold text-olive shadow-sm transition hover:bg-olive hover:text-onAccent active:scale-95 disabled:pointer-events-none disabled:opacity-45"
          >
            <Check className="h-5 w-5" />
            Правда
          </button>
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onMouseDown={preventFocus}
            onClick={() => onSelect(0)}
            className="flex h-16 items-center justify-center gap-2 rounded-2xl border-2 border-terracotta/40 bg-terracotta/12 text-base font-bold text-terracotta shadow-sm transition hover:bg-terracotta hover:text-onAccent active:scale-95 disabled:pointer-events-none disabled:opacity-45"
          >
            <X className="h-5 w-5" />
            Хиба
          </button>
        </div>
      )}

      {canSkip && (
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onMouseDown={preventFocus}
          onClick={onSkip}
          className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-4 text-sm font-semibold text-textMuted transition hover:bg-table hover:text-textPrimary disabled:opacity-45"
        >
          <SkipForward className="h-4 w-4" />
          Пропустити
        </button>
      )}

      <p className="hidden text-center text-[11px] text-textMuted sm:block">
        {inputKind === 'compare'
          ? 'Клавіші: ← (<), ↓ або = (=), → (>)'
          : 'Клавіші: ← або 1 (Правда), → або 2 (Хиба)'}
      </p>
    </div>
  );
}
