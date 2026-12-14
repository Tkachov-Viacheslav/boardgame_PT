'use client';

import type { GameId } from '@boardgame/shared';
import { BookOpen } from 'lucide-react';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import {
  CATALOG_GAMES,
  CATALOG_GAME_ORDER,
  GAME_ICON_SRC,
  type CatalogGameItem,
} from '@/lib/gameCatalog';
import { MobileSpotlightCarousel } from './MobileSpotlightCarousel';

function QuickListRow({
  game,
  onSelectGame,
  onOpenRules,
}: {
  game: CatalogGameItem;
  onSelectGame: (gameId: GameId) => void;
  onOpenRules: (gameId: GameId) => void;
}): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2.5 sm:px-4 sm:py-3">
      <div className="flex min-w-0 items-center gap-3">
        <AdaptiveImage
          src={GAME_ICON_SRC[game.id]}
          alt={game.titleUk}
          width={44}
          height={44}
          sizes="44px"
          className="h-11 w-11 shrink-0 rounded-xl border border-borderWarm/70 bg-canvas object-contain p-0.5"
        />
        <div className="min-w-0">
          <p className="truncate font-serif text-base font-medium text-textPrimary sm:text-lg">
            {game.titleUk}
          </p>
          <span className="inline-block text-xs font-medium text-textMuted">
            {game.playersPillUk}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => onOpenRules(game.id)}
          aria-label={`Правила гри ${game.titleUk}`}
          title="Правила"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-borderWarm bg-canvas/80 text-textMuted transition hover:bg-table hover:text-textPrimary active:scale-95 sm:w-auto sm:gap-1.5 sm:px-3"
        >
          <BookOpen className="h-4 w-4" />
          <span className="hidden text-xs font-semibold text-textPrimary sm:inline">
            Правила
          </span>
        </button>
        <button
          type="button"
          onClick={() => onSelectGame(game.id)}
          className="rounded-xl bg-terracotta px-4 py-2 text-xs font-semibold text-onAccent shadow-sm transition hover:bg-terracottaHover active:scale-95 sm:px-5 sm:py-2.5 sm:text-sm"
        >
          Грати
        </button>
      </div>
    </div>
  );
}

export interface CatalogCardsProps {
  onSelectGame: (gameId: GameId) => void;
  onOpenRules: (gameId: GameId) => void;
}

export function CatalogCards({
  onSelectGame,
  onOpenRules,
}: CatalogCardsProps): JSX.Element {
  return (
    <section
      aria-label="Каталог настільних ігор"
      className="mx-auto w-full max-w-2xl"
    >
      <MobileSpotlightCarousel
        gameIds={CATALOG_GAME_ORDER}
        gameIconSrc={GAME_ICON_SRC}
        onSelectGame={onSelectGame}
        onOpenRules={onOpenRules}
      />

      <div
        id="mobile-all-games"
        className="mt-4 divide-y divide-borderWarm/70 rounded-2xl border border-borderWarm bg-surface shadow-sm sm:mt-6"
      >
        {CATALOG_GAME_ORDER.map((gameId) => (
          <QuickListRow
            key={`row-${gameId}`}
            game={CATALOG_GAMES[gameId]}
            onSelectGame={onSelectGame}
            onOpenRules={onOpenRules}
          />
        ))}
      </div>
    </section>
  );
}
