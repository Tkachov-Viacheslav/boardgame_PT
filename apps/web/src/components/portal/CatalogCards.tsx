'use client';

import { useEffect, useMemo, useState } from 'react';
import type { GameId } from '@boardgame/shared';
import { BookOpen } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import {
  CATALOG_GAMES,
  CATALOG_GAME_ORDER,
  GAME_ICON_SRC,
  type CatalogGameItem,
} from '@/lib/gameCatalog';
import {
  GAME_PLAY_COUNTS_EVENT,
  getLocalGamePlayCounts,
  sortGameIdsByPlayFrequency,
  type GamePlayCounts,
} from '@/lib/gamePlayStats';
import { MobileSpotlightCarousel } from './MobileSpotlightCarousel';

function GameGridCard({
  game,
  disabled,
  maintenanceMode,
  onSelectGame,
  onOpenRules,
}: {
  game: CatalogGameItem;
  disabled: boolean;
  maintenanceMode: boolean;
  onSelectGame: (gameId: GameId) => void;
  onOpenRules: (gameId: GameId) => void;
}) {
  const isBlocked = disabled || maintenanceMode;

  return (
    <div
      data-game-card="true"
      className={`group flex flex-col justify-between gap-3 rounded-2xl border border-borderWarm bg-surface p-3.5 shadow-xs transition duration-200 sm:p-4 ${
        disabled ? 'opacity-75' : 'hover:-translate-y-0.5 hover:border-textMuted/45 hover:shadow-md'
      }`}
    >
      <div className="flex items-start gap-3">
        <AdaptiveImage
          src={GAME_ICON_SRC[game.id]}
          alt={game.titleUk}
          width={52}
          height={52}
          sizes="52px"
          className="h-12 w-12 shrink-0 rounded-xl border border-borderWarm/70 bg-canvas object-contain p-1 transition duration-200 group-hover:scale-[1.03] sm:h-[52px] sm:w-[52px]"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="truncate font-serif text-base font-semibold text-textPrimary sm:text-lg">
              {game.titleUk}
            </h3>
            {disabled ? (
              <span className="shrink-0 rounded-lg bg-terracotta/15 px-2 py-0.5 text-[11px] font-semibold text-terracotta">
                На обслуговуванні
              </span>
            ) : (
              <span className="shrink-0 rounded-lg bg-canvas px-2 py-0.5 text-[11px] font-semibold text-textMuted">
                {game.playersPillUk}
              </span>
            )}
          </div>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-textMuted">
            {game.summaryUk}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-borderWarm/60 pt-2.5">
        <button
          type="button"
          onClick={() => onOpenRules(game.id)}
          aria-label={`Правила гри ${game.titleUk}`}
          title="Правила"
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-borderWarm bg-canvas/80 px-3 text-xs font-semibold text-textPrimary transition hover:bg-table active:scale-95"
        >
          <BookOpen className="h-3.5 w-3.5 text-textMuted" />
          <span>Правила</span>
        </button>
        <button
          type="button"
          disabled={isBlocked}
          onClick={() => onSelectGame(game.id)}
          className="inline-flex h-9 flex-1 items-center justify-center rounded-xl bg-terracotta px-4 text-xs font-semibold text-onAccent shadow-xs transition hover:bg-terracottaHover active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:px-5 sm:text-sm"
        >
          {disabled ? 'Тимчасово недоступна' : 'Грати'}
        </button>
      </div>
    </div>
  );
}

export interface CatalogCardsProps {
  maintenanceMode?: boolean;
  disabledGames?: GameId[];
  onSelectGame: (gameId: GameId) => void;
  onOpenRules: (gameId: GameId) => void;
  onOpenTournament: () => void;
}

export function CatalogCards({
  maintenanceMode = false,
  disabledGames = [],
  onSelectGame,
  onOpenRules,
  onOpenTournament,
}: CatalogCardsProps) {
  const { stats } = useAuth();
  const [localCounts, setLocalCounts] = useState<GamePlayCounts>({});
  const disabledSet = useMemo(() => new Set(disabledGames), [disabledGames]);

  useEffect(() => {
    const syncCounts = (): void => setLocalCounts(getLocalGamePlayCounts());
    syncCounts();
    window.addEventListener(GAME_PLAY_COUNTS_EVENT, syncCounts);
    window.addEventListener('storage', syncCounts);
    return () => {
      window.removeEventListener(GAME_PLAY_COUNTS_EVENT, syncCounts);
      window.removeEventListener('storage', syncCounts);
    };
  }, []);

  const carouselGameIds = useMemo(
    () => sortGameIdsByPlayFrequency(CATALOG_GAME_ORDER, localCounts, stats),
    [localCounts, stats],
  );

  const alphabeticalGameIds = useMemo(
    () =>
      [...CATALOG_GAME_ORDER].sort((a, b) =>
        CATALOG_GAMES[a].titleUk.localeCompare(CATALOG_GAMES[b].titleUk, 'uk'),
      ),
    [],
  );

  return (
    <section
      aria-label="Каталог настільних ігор"
      className="mx-auto w-full max-w-5xl"
    >
      <div className="mx-auto max-w-4xl">
        <MobileSpotlightCarousel
          gameIds={carouselGameIds}
          gameIconSrc={GAME_ICON_SRC}
          onSelectGame={onSelectGame}
          onOpenRules={onOpenRules}
          onOpenTournament={onOpenTournament}
        />
      </div>

      <div
        id="mobile-all-games"
        className="mt-6 grid grid-cols-1 gap-3 sm:mt-8 sm:grid-cols-2 lg:grid-cols-3"
      >
        {alphabeticalGameIds.map((gameId) => (
          <GameGridCard
            key={`card-${gameId}`}
            game={CATALOG_GAMES[gameId]}
            disabled={disabledSet.has(gameId)}
            maintenanceMode={maintenanceMode}
            onSelectGame={onSelectGame}
            onOpenRules={onOpenRules}
          />
        ))}
      </div>
    </section>
  );
}
