'use client';

import { useState } from 'react';
import { AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { formatMathBlitzAnswerUk, type MathBlitzMistakeItem } from '@boardgame/shared';
import { cn } from '@/lib/cn';

export interface MathBlitzMistakesPanelProps {
  mistakes: MathBlitzMistakeItem[];
  defaultOpen?: boolean;
}

function formatMistakeExpression(item: MathBlitzMistakeItem): string {
  if (item.inputKind === 'boolean' || item.expression.includes('?')) {
    return item.expression;
  }
  return `${item.expression} = ?`;
}

export function MathBlitzMistakesPanel({
  mistakes,
  defaultOpen = false,
}: MathBlitzMistakesPanelProps): React.JSX.Element | null {
  const [open, setOpen] = useState<boolean>(defaultOpen);

  if (mistakes.length === 0) {
    return null;
  }

  const ordered = [...mistakes].reverse();

  return (
    <div className="rounded-2xl border border-borderWarm bg-surface/95 p-3 shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold uppercase tracking-wider text-textMuted transition hover:text-textPrimary"
      >
        <span className="inline-flex items-center gap-1.5">
          <AlertCircle className="h-3.5 w-3.5 text-terracotta" />
          Розбір помилок ({mistakes.length})
        </span>
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>

      {open && (
        <div className="mt-2.5 max-h-60 space-y-1.5 overflow-y-auto pr-0.5">
          {ordered.map((item) => (
            <div
              key={`${item.problemIndex}-${item.kind}`}
              className="flex items-center justify-between gap-2 rounded-xl border border-borderWarm/70 bg-canvas/70 px-3 py-2 text-xs"
            >
              <div className="min-w-0">
                <div className="truncate font-mono font-semibold text-textPrimary">
                  {formatMistakeExpression(item)}
                </div>
                <div className="mt-0.5 text-[11px] text-textMuted">
                  {item.kind === 'wrong' && item.userAnswer !== null ? (
                    <span>
                      Ваша відповідь:{' '}
                      <span className="font-mono font-semibold text-terracotta line-through">
                        {formatMathBlitzAnswerUk(item.userAnswer, item.inputKind)}
                      </span>
                    </span>
                  ) : item.kind === 'skipped' ? (
                    <span>Пропущено</span>
                  ) : (
                    <span>Час вийшов</span>
                  )}
                </div>
              </div>

              <span
                className={cn(
                  'shrink-0 rounded-lg bg-olive/15 px-2 py-1 font-mono text-xs font-bold tabular-nums text-olive',
                )}
              >
                {formatMathBlitzAnswerUk(item.correctAnswer, item.inputKind)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
