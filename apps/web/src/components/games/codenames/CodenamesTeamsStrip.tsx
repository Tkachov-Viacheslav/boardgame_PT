'use client';

import type { CodenamesPlayer, CodenamesTeam, CodenamesView } from '@boardgame/shared';
import { Eye, Shield, Users } from 'lucide-react';
import { cn } from '@/lib/cn';

interface CodenamesTeamsStripProps {
  view: CodenamesView;
  viewerId: string;
}

function TeamPanel({
  team,
  remaining,
  isActive,
  players,
  viewerId,
}: {
  team: CodenamesTeam;
  remaining: number;
  isActive: boolean;
  players: CodenamesPlayer[];
  viewerId: string;
}) {
  const isRed = team === 'red';
  return (
    <div
      className={cn(
        'flex flex-1 flex-col gap-1 rounded-xl border px-2.5 py-2 transition-all',
        isRed
          ? 'border-rose-300/80 bg-rose-50/70 dark:border-rose-800/70 dark:bg-rose-950/30'
          : 'border-sky-300/80 bg-sky-50/70 dark:border-sky-800/70 dark:bg-sky-950/30',
        isActive && (isRed ? 'ring-2 ring-rose-500' : 'ring-2 ring-sky-500'),
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wide',
            isRed ? 'text-rose-700 dark:text-rose-300' : 'text-sky-700 dark:text-sky-300',
          )}
        >
          <Users className="h-3.5 w-3.5" />
          {isRed ? 'Червоні' : 'Сині'}
        </span>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-xs font-black tabular-nums text-white',
            isRed ? 'bg-rose-600' : 'bg-sky-600',
          )}
        >
          {remaining}
        </span>
      </div>
      <div className="flex flex-wrap gap-1">
        {players.map((p) => {
          const isMe = p.id === viewerId;
          const isCaptain = p.role === 'spymaster';
          return (
            <span
              key={p.id}
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold',
                isMe
                  ? 'bg-amber-200/80 text-zinc-900 dark:bg-amber-500/30 dark:text-amber-100'
                  : 'bg-surface/80 text-textPrimary',
              )}
              title={isCaptain ? 'Капітан' : 'Оперативник'}
            >
              {isCaptain ? (
                <Eye className="h-2.5 w-2.5 text-terracotta" />
              ) : (
                <Shield className="h-2.5 w-2.5 opacity-60" />
              )}
              <span className="max-w-[78px] truncate">{p.nickname}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function CodenamesTeamsStrip({ view, viewerId }: CodenamesTeamsStripProps) {
  const redPlayers = view.players.filter((p) => p.team === 'red');
  const bluePlayers = view.players.filter((p) => p.team === 'blue');
  const roleLabel =
    view.viewerRole === 'spymaster'
      ? 'Ви: Капітан (бачите всі ролі)'
      : view.viewerRole === 'operative'
        ? 'Ви: Оперативник'
        : 'Ви: Спостерігач';

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-stretch gap-2">
        <TeamPanel
          team="red"
          remaining={view.redRemaining}
          isActive={view.phase !== 'GAME_OVER' && view.activeTeam === 'red'}
          players={redPlayers}
          viewerId={viewerId}
        />
        <TeamPanel
          team="blue"
          remaining={view.blueRemaining}
          isActive={view.phase !== 'GAME_OVER' && view.activeTeam === 'blue'}
          players={bluePlayers}
          viewerId={viewerId}
        />
      </div>
      <p className="text-center text-[11px] font-medium text-textMuted">
        {roleLabel} · {view.startingTeam === 'red' ? 'Червоні починали (9 карт)' : 'Сині починали (9 карт)'}
      </p>
    </div>
  );
}
