'use client';

import { useState } from 'react';
import { Bot, Loader2, Plus } from 'lucide-react';
import {
  BOT_DIFFICULTIES,
  BOT_DIFFICULTY_LABELS_UK,
  type AckResponse,
  type BotDifficulty,
} from '@boardgame/shared';
import { cn } from '@/lib/cn';

export interface AddBotBarProps {
  disabled?: boolean;
  onAddBot: (difficulty: BotDifficulty) => Promise<AckResponse> | void;
}

export function AddBotBar({ disabled = false, onAddBot }: AddBotBarProps): React.JSX.Element {
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [isAdding, setIsAdding] = useState<boolean>(false);

  const handleAdd = async (): Promise<void> => {
    if (disabled || isAdding) return;
    setIsAdding(true);
    try {
      await onAddBot(difficulty);
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-borderWarm bg-canvas/75 px-3.5 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-textPrimary">
          <Bot className="h-4 w-4 text-olive" />
          Додати бота
        </span>
        <div
          role="group"
          aria-label="Складність бота"
          className="inline-flex rounded-xl border border-borderWarm bg-surface p-0.5"
        >
          {BOT_DIFFICULTIES.map((level) => {
            const active = difficulty === level;
            return (
              <button
                key={level}
                type="button"
                disabled={isAdding}
                onClick={() => setDifficulty(level)}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-[11px] font-semibold transition',
                  active
                    ? level === 'hard'
                      ? 'bg-terracotta text-onAccent shadow-sm'
                      : 'bg-olive text-onAccent shadow-sm'
                    : 'text-textMuted hover:text-textPrimary',
                )}
              >
                {BOT_DIFFICULTY_LABELS_UK[level]}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        disabled={disabled || isAdding}
        onClick={() => void handleAdd()}
        className="inline-flex items-center gap-1.5 rounded-xl bg-olive px-3.5 py-1.5 text-xs font-semibold text-onAccent shadow-sm transition hover:bg-oliveHover active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isAdding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
        Посадити за стіл
      </button>
    </div>
  );
}
