'use client';

import { Flame, Trophy } from 'lucide-react';
import { CATALOG_GAMES } from '@/lib/gameCatalog';
import type { PlayerGameStat } from './AuthProvider';

export interface ProfileStatsTabProps {
  stats: readonly PlayerGameStat[];
  trophiesCount: number;
  fullHeight?: boolean;
}

function formatGamesCountUk(count: number): string {
  const mod100 = count % 100;
  const mod10 = count % 10;
  if (mod100 >= 11 && mod100 <= 14) return `${count} партій`;
  if (mod10 === 1) return `${count} партія`;
  if (mod10 >= 2 && mod10 <= 4) return `${count} партії`;
  return `${count} партій`;
}

export function ProfileStatsTab({
  stats,
  trophiesCount,
  fullHeight = false,
}: ProfileStatsTabProps) {
  const totalGames = stats.reduce((acc, s) => acc + s.gamesPlayed, 0);
  const totalWins = stats.reduce((acc, s) => acc + s.wins, 0);
  const bestStreak = stats.reduce((max, s) => Math.max(max, s.bestStreak), 0);
  const winRate = totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-borderWarm bg-canvas/75 p-3 text-center">
          <div className="text-xl font-bold text-textPrimary">{totalGames}</div>
          <div className="text-[11px] font-medium text-textMuted">Партій</div>
        </div>
        <div className="rounded-2xl border border-olive/30 bg-felt/60 p-3 text-center">
          <div className="text-xl font-bold text-olive">{totalWins}</div>
          <div className="text-[11px] font-medium text-olive">Перемог ({winRate}%)</div>
        </div>
        <div className="rounded-2xl border border-borderWarm bg-canvas/75 p-3 text-center">
          <div className="flex items-center justify-center gap-1 text-xl font-bold text-terracotta">
            <Flame className="h-4 w-4" />
            {bestStreak}
          </div>
          <div className="text-[11px] font-medium text-textMuted">Макс. серія</div>
        </div>
        <div className="rounded-2xl border border-terracotta/30 bg-terracotta/10 p-3 text-center">
          <div className="flex items-center justify-center gap-1 text-xl font-bold text-terracotta">
            <Trophy className="h-4 w-4" />
            {trophiesCount}
          </div>
          <div className="text-[11px] font-medium text-terracotta">Кубків</div>
        </div>
      </div>

      {stats.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-borderWarm bg-canvas/50 p-5 text-center text-xs text-textMuted">
          Поки немає завершених партій. Зіграйте першу гру — перемоги збережуться автоматично!
        </p>
      ) : (
        <div className={fullHeight ? 'space-y-2' : 'max-h-72 space-y-2 overflow-y-auto pr-1'}>
          {stats.map((row) => {
            const title = CATALOG_GAMES[row.gameId]?.titleUk ?? row.gameId;
            const rowWinRate =
              row.gamesPlayed > 0 ? Math.round((row.wins / row.gamesPlayed) * 100) : 0;

            return (
              <div
                key={row.gameId}
                className="rounded-xl border border-borderWarm bg-canvas/60 px-3.5 py-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-sm font-semibold text-textPrimary">
                      {title}
                    </span>
                    {row.currentStreak >= 2 && (
                      <span
                        title={`Поточна серія перемог: ${row.currentStreak} (рекорд: ${row.bestStreak})`}
                        className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-terracotta/12 px-1.5 py-0.5 text-[11px] font-bold text-terracotta"
                      >
                        <Flame className="h-3 w-3" />
                        {row.currentStreak}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-textMuted">
                    {formatGamesCountUk(row.gamesPlayed)} · {rowWinRate}%
                  </span>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                  <span className="rounded-md bg-olive/12 px-2 py-0.5 font-semibold text-olive">
                    Перемог: {row.wins}
                  </span>
                  <span className="rounded-md bg-terracotta/10 px-2 py-0.5 text-terracotta">
                    Поразок: {row.losses}
                  </span>
                  {row.draws > 0 && (
                    <span className="rounded-md bg-table px-2 py-0.5 text-textMuted">
                      Нічиїх: {row.draws}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
