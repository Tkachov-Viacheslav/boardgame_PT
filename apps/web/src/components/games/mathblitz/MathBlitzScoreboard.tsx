'use client';

import { Flame, Trophy } from 'lucide-react';
import type { MathBlitzMode, MathBlitzPlayerView, RoomReactionEvent } from '@boardgame/shared';
import { cn } from '@/lib/cn';

export interface MathBlitzScoreboardProps {
  players: MathBlitzPlayerView[];
  viewerId: string;
  mode: MathBlitzMode;
  activeReactions: Record<string, RoomReactionEvent>;
}

export function MathBlitzScoreboard({
  players,
  viewerId,
  mode,
  activeReactions,
}: MathBlitzScoreboardProps): React.JSX.Element {
  const sorted = [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.solvedCount !== a.solvedCount) return b.solvedCount - a.solvedCount;
    return a.wrongCount - b.wrongCount;
  });

  return (
    <div className="rounded-2xl border border-borderWarm bg-surface/95 p-3 shadow-sm">
      <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-textMuted">
        <span className="inline-flex items-center gap-1.5">
          <Trophy className="h-3.5 w-3.5 text-terracotta" />
          Табло
        </span>
        <span>
          {mode === 'sprint' || mode === 'endless' ? 'Очки · Серія' : 'Раунди'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
        {sorted.map((player, idx) => {
          const isMe = player.id === viewerId;
          const reaction = activeReactions[player.id];
          return (
            <div
              key={player.id}
              className={cn(
                'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition',
                isMe
                  ? 'border-terracotta/50 bg-terracotta/10'
                  : 'border-borderWarm/70 bg-canvas/60',
                !player.isActive && 'opacity-50',
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold',
                    idx === 0
                      ? 'bg-terracotta text-onAccent'
                      : 'bg-table text-textMuted',
                  )}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold text-textPrimary">
                      {player.nickname}
                    </span>
                    {isMe && (
                      <span className="rounded bg-terracotta/15 px-1.5 py-0.5 text-[10px] font-bold text-terracotta">
                        Ви
                      </span>
                    )}
                    {reaction && (
                      <span className="text-xs font-semibold text-terracotta">
                        {reaction.emoji.includes(':') ? '✨' : reaction.emoji}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-textMuted">
                    {player.solvedCount} розв’яз. · {player.wrongCount} пом.
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {player.streak >= 2 && (
                  <span
                    title={`Серія: ${player.streak}`}
                    className="inline-flex items-center gap-0.5 rounded-full bg-olive/15 px-2 py-0.5 text-xs font-bold text-olive"
                  >
                    <Flame className="h-3 w-3" />
                    {player.streak}
                  </span>
                )}
                <span className="min-w-[2.25rem] text-right font-mono text-base font-bold tabular-nums text-textPrimary">
                  {player.score}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
