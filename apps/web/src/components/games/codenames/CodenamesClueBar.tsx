'use client';

import { useState } from 'react';
import type { CodenamesClueCount, CodenamesView } from '@boardgame/shared';
import { Flag, Send, SkipForward } from 'lucide-react';
import { cn } from '@/lib/cn';

interface CodenamesClueBarProps {
  view: CodenamesView;
  canGiveClue: boolean;
  canGuess: boolean;
  markMode: boolean;
  isBusy: boolean;
  errorUk: string | null;
  onToggleMarkMode: () => void;
  onGiveClue: (word: string, count: CodenamesClueCount) => void;
  onEndTurn: () => void;
}

const COUNT_OPTIONS: readonly CodenamesClueCount[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 'infinity'];

export function CodenamesClueBar({
  view,
  canGiveClue,
  canGuess,
  markMode,
  isBusy,
  errorUk,
  onToggleMarkMode,
  onGiveClue,
  onEndTurn,
}: CodenamesClueBarProps) {
  const [clueWord, setClueWord] = useState('');
  const [clueCount, setClueCount] = useState<CodenamesClueCount>(1);

  const activeTeamUk = view.activeTeam === 'red' ? 'Червоних' : 'Синіх';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clueWord.trim() || isBusy) return;
    onGiveClue(clueWord.trim(), clueCount);
    setClueWord('');
  };

  if (view.phase === 'GAME_OVER') {
    const winnerUk = view.winnerTeam === 'red' ? 'Червоні' : 'Сині';
    return (
      <div className="rounded-xl border border-borderWarm bg-surface px-3 py-2.5 text-center pl-12 sm:pl-3">
        <p className="text-sm font-extrabold text-textPrimary">
          Партію завершено! Перемогли {winnerUk}
        </p>
        {view.result?.reasonUk && (
          <p className="mt-0.5 text-xs text-textMuted">{view.result.reasonUk}</p>
        )}
      </div>
    );
  }

  if (view.phase === 'GIVING_CLUE') {
    if (!canGiveClue) {
      return (
        <div className="rounded-xl border border-borderWarm bg-surface px-3 py-2.5 text-center text-xs font-semibold text-textMuted pl-12 sm:pl-3">
          Капітан {activeTeamUk} готує підказку…
        </div>
      );
    }

    return (
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2 rounded-xl border border-borderWarm bg-surface p-2.5 pl-12 sm:pl-2.5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={clueWord}
            onChange={(e) => setClueWord(e.target.value)}
            placeholder="Одне слово-підказка…"
            maxLength={30}
            className="min-w-[140px] flex-1 rounded-lg border border-borderWarm bg-canvas px-2.5 py-1.5 text-sm font-bold uppercase text-textPrimary outline-none focus:border-terracotta"
          />
          <select
            value={clueCount === 'infinity' ? 'infinity' : String(clueCount)}
            onChange={(e) =>
              setClueCount(
                e.target.value === 'infinity' ? 'infinity' : Number(e.target.value),
              )
            }
            aria-label="Кількість слів"
            className="rounded-lg border border-borderWarm bg-canvas px-2 py-1.5 text-sm font-bold text-textPrimary outline-none focus:border-terracotta"
          >
            {COUNT_OPTIONS.map((opt) => (
              <option key={String(opt)} value={String(opt)}>
                {opt === 'infinity' ? '∞' : opt}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={isBusy || !clueWord.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-terracotta px-3 py-1.5 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            Підказка
          </button>
        </div>
        {errorUk && <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{errorUk}</p>}
      </form>
    );
  }

  const clue = view.currentClue;
  const countLabel = clue?.count === 'infinity' ? '∞' : String(clue?.count ?? 0);
  const attemptsLabel =
    view.remainingGuesses === null ? '∞ спроб' : `лишилось спроб: ${view.remainingGuesses}`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-borderWarm bg-surface px-3 py-2 pl-12 sm:pl-3">
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-textMuted">Підказка:</span>
        <span className="rounded-lg bg-canvas px-2.5 py-0.5 text-sm font-black uppercase text-textPrimary border border-borderWarm">
          {clue?.word ?? '—'} · {countLabel}
        </span>
        <span className="text-[11px] font-medium text-textMuted">({attemptsLabel})</span>
      </div>

      {canGuess && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleMarkMode}
            className={cn(
              'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition',
              markMode
                ? 'border-amber-500 bg-amber-400 text-zinc-950'
                : 'border-borderWarm bg-canvas text-textPrimary hover:border-amber-500',
            )}
            title="Перемкнути режим мітки (або правий клік по картці)"
          >
            <Flag className="h-3.5 w-3.5" />
            {markMode ? 'Режим мітки' : 'Мітка'}
          </button>
          <button
            type="button"
            onClick={onEndTurn}
            disabled={isBusy}
            className="inline-flex items-center gap-1 rounded-lg border border-borderWarm bg-canvas px-2.5 py-1 text-xs font-bold text-textPrimary transition hover:border-terracotta disabled:opacity-50"
          >
            <SkipForward className="h-3.5 w-3.5" />
            Завершити хід
          </button>
        </div>
      )}
    </div>
  );
}
