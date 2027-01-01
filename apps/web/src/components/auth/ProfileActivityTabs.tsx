'use client';

import { Award, Swords, Trophy } from 'lucide-react';
import {
  CATALOG_GAMES,
  formatTournamentBestOfUk,
  getProfileGameModeDetailsUk,
} from '@/lib/gameCatalog';
import { cn } from '@/lib/cn';
import type { MatchHistoryItem, TournamentTrophy } from './AuthProvider';

function formatShortDateUk(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat('uk-UA', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function outcomeBadgeMeta(outcome: MatchHistoryItem['outcome']): {
  labelUk: string;
  className: string;
} {
  if (outcome === 'win') {
    return {
      labelUk: 'Перемога',
      className: 'bg-olive/15 text-olive border-olive/30',
    };
  }
  if (outcome === 'draw') {
    return {
      labelUk: 'Нічия',
      className: 'bg-table text-textMuted border-borderWarm',
    };
  }
  return {
    labelUk: 'Поразка',
    className: 'bg-terracotta/12 text-terracotta border-terracotta/30',
  };
}

export function ProfileHistoryList({
  items,
  fullHeight = false,
}: {
  items: readonly MatchHistoryItem[];
  fullHeight?: boolean;
}) {
  if (items.length === 0) {
    return (
      <p className="mt-2.5 rounded-2xl border border-dashed border-borderWarm bg-canvas/50 p-4 text-center text-xs text-textMuted">
        Історія партій поки порожня. Завершені матчі в кімнатах і турнірах зʼявляться тут автоматично.
      </p>
    );
  }

  return (
    <div
      className={
        fullHeight
          ? 'mt-2.5 space-y-2'
          : 'mt-2.5 max-h-64 space-y-2 overflow-y-auto pr-1'
      }
    >
      {items.map((item) => {
        const title = CATALOG_GAMES[item.gameId]?.titleUk ?? item.gameId;
        const badge = outcomeBadgeMeta(item.outcome);
        const modeDetails = getProfileGameModeDetailsUk(item.gameId, item.gameConfig);
        const opponentsText =
          item.opponents.length > 0 ? `проти ${item.opponents.join(', ')}` : null;

        return (
          <div
            key={item.id}
            className="rounded-xl border border-borderWarm bg-canvas/60 px-3.5 py-2.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-sm font-semibold text-textPrimary">{title}</span>
                {item.source === 'tournament' && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-terracotta/12 px-1.5 py-0.5 text-[10px] font-bold text-terracotta">
                    <Swords className="h-2.5 w-2.5" />
                    Турнір
                  </span>
                )}
              </div>
              <span
                className={cn(
                  'shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                  badge.className,
                )}
              >
                {badge.labelUk}
              </span>
            </div>

            {modeDetails.length > 0 && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                {modeDetails.map((detail) => (
                  <span
                    key={detail}
                    className="rounded-md border border-borderWarm/80 bg-surface px-1.5 py-0.5 text-[10px] font-medium text-textMuted"
                  >
                    {detail}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] text-textMuted">
              <span className="truncate">
                {opponentsText ?? item.reasonUk ?? (item.roomCode ? `Кімната ${item.roomCode}` : 'Партія')}
              </span>
              <span className="shrink-0">{formatShortDateUk(item.playedAt)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ProfileTrophiesList({
  trophies,
  fullHeight = false,
}: {
  trophies: readonly TournamentTrophy[];
  fullHeight?: boolean;
}) {
  if (trophies.length === 0) {
    return (
      <p className="mt-2.5 rounded-2xl border border-dashed border-borderWarm bg-canvas/50 p-4 text-center text-xs text-textMuted">
        Поки немає турнірних кубків. Виграйте турнір, щоб додати трофей до колекції!
      </p>
    );
  }

  return (
    <div
      className={
        fullHeight
          ? 'mt-2.5 space-y-2'
          : 'mt-2.5 max-h-64 space-y-2 overflow-y-auto pr-1'
      }
    >
      {trophies.map((trophy) => {
        const title = CATALOG_GAMES[trophy.gameId]?.titleUk ?? trophy.gameId;
        const modeDetails = getProfileGameModeDetailsUk(trophy.gameId, trophy.gameConfig);
        const formatLabel = formatTournamentBestOfUk(trophy.bestOf);
        return (
          <div
            key={trophy.id}
            className="flex items-start justify-between gap-3 rounded-xl border border-terracotta/30 bg-terracotta/8 px-3.5 py-2.5"
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-terracotta/15 text-terracotta">
                <Trophy className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-semibold text-textPrimary">{title}</span>
                  <span
                    title={formatLabel}
                    className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-textMuted"
                  >
                    Bo{trophy.bestOf}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  <span className="rounded-md border border-terracotta/25 bg-surface px-1.5 py-0.5 text-[10px] font-medium text-textMuted">
                    {formatLabel}
                  </span>
                  {modeDetails.map((detail) => (
                    <span
                      key={detail}
                      className="rounded-md border border-terracotta/25 bg-surface px-1.5 py-0.5 text-[10px] font-medium text-textMuted"
                    >
                      {detail}
                    </span>
                  ))}
                </div>
                <p className="mt-1 flex items-center gap-1 text-[11px] text-textMuted">
                  <Award className="h-3 w-3 text-terracotta" />
                  Чемпіон · {trophy.playersCount} учасн.
                </p>
              </div>
            </div>
            <span className="shrink-0 text-[11px] text-textMuted">
              {formatShortDateUk(trophy.wonAt)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
