'use client';

import { ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import type { TournamentMatchView, TournamentParticipantView } from '@boardgame/shared';
import { cn } from '@/lib/cn';

export interface ActiveTournamentMatchEntry {
  match: TournamentMatchView;
  roundTitleUk: string;
}

export interface SpectatorMatchSwitcherProps {
  activeMatches: readonly ActiveTournamentMatchEntry[];
  currentMatchId: string;
  participants: readonly TournamentParticipantView[];
  onSwitchMatch: (matchId: string) => void;
}

function getNickname(
  participants: readonly TournamentParticipantView[],
  id: string | null,
  fallback: string,
): string {
  return participants.find((p) => p.id === id)?.nickname ?? fallback;
}

export function SpectatorMatchSwitcher({
  activeMatches,
  currentMatchId,
  participants,
  onSwitchMatch,
}: SpectatorMatchSwitcherProps): React.JSX.Element | null {
  if (activeMatches.length <= 1) {
    return null;
  }

  const currentIdx = Math.max(
    0,
    activeMatches.findIndex((entry) => entry.match.id === currentMatchId),
  );
  const prevMatch =
    activeMatches[(currentIdx - 1 + activeMatches.length) % activeMatches.length];
  const nextMatch = activeMatches[(currentIdx + 1) % activeMatches.length];

  return (
    <div
      aria-label="Перемикач активних столів турніру"
      className="flex shrink-0 items-center gap-2 border-b border-borderWarm bg-canvas/85 px-3 py-1.5 text-xs sm:px-5"
    >
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => prevMatch && onSwitchMatch(prevMatch.match.id)}
          aria-label="Попередній стіл"
          title="Попередній стіл"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-borderWarm bg-surface text-textPrimary transition hover:bg-table"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[54px] text-center font-mono text-[11px] font-semibold text-textMuted">
          {currentIdx + 1} / {activeMatches.length}
        </span>
        <button
          type="button"
          onClick={() => nextMatch && onSwitchMatch(nextMatch.match.id)}
          aria-label="Наступний стіл"
          title="Наступний стіл"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-borderWarm bg-surface text-textPrimary transition hover:bg-table"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
        {activeMatches.map((entry) => {
          const isCurrent = entry.match.id === currentMatchId;
          const nameA = getNickname(participants, entry.match.playerAId, 'Гравець 1');
          const nameB = getNickname(participants, entry.match.playerBId, 'Гравець 2');

          return (
            <button
              key={entry.match.id}
              type="button"
              onClick={() => {
                if (!isCurrent) {
                  onSwitchMatch(entry.match.id);
                }
              }}
              aria-current={isCurrent ? 'true' : undefined}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition',
                isCurrent
                  ? 'border-olive bg-olive text-onAccent shadow-xs'
                  : 'border-borderWarm bg-surface text-textPrimary hover:bg-table',
              )}
            >
              <span className="max-w-[90px] truncate">{nameA}</span>
              <span
                className={cn(
                  'rounded px-1 py-0.2 font-mono text-[11px]',
                  isCurrent
                    ? 'bg-onAccent/15 text-onAccent'
                    : 'bg-terracotta/12 text-terracotta',
                )}
              >
                {entry.match.scoreA}:{entry.match.scoreB}
              </span>
              <span className="max-w-[90px] truncate">{nameB}</span>
              {entry.match.spectatorCount > 0 && (
                <span
                  className={cn(
                    'inline-flex items-center gap-0.5 text-[10px]',
                    isCurrent ? 'text-onAccent/85' : 'text-textMuted',
                  )}
                >
                  <Eye className="h-2.5 w-2.5" />
                  {entry.match.spectatorCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
