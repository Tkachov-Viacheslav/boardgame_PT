'use client';

import type { GameId } from '@boardgame/shared';
import {
  CATALOG_GAMES,
  CATALOG_GAME_ORDER,
  type CatalogGameItem,
} from '@/lib/gameCatalog';

const GAME_ICON_SRC: Record<GameId, string> = {
  checkers: '/games/checkers.jpg',
  durak: '/games/durak.jpg',
  battleship: '/games/battleship.jpg',
  chess: '/games/chess.jpg',
  uno: '/games/uno.jpg',
  domino: '/games/domino.png',
  memory: '/games/memory.png',
};

function GameIllustration({
  gameId,
  titleUk,
}: {
  gameId: GameId;
  titleUk: string;
}): JSX.Element {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={GAME_ICON_SRC[gameId]}
      alt={titleUk}
      className="aspect-square w-full max-w-[208px] rounded-2xl object-contain"
    />
  );
}

interface ActiveGameCardProps {
  game: CatalogGameItem;
  onCreateRoom: (gameId: GameId) => void;
}

function ActiveGameCard({ game, onCreateRoom }: ActiveGameCardProps): JSX.Element {
  return (
    <article className="group flex flex-col rounded-[24px] border border-[#EAE0CE] bg-surface p-2.5 shadow-[0_14px_34px_-12px_rgba(58,44,32,0.15)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_20px_40px_-14px_rgba(58,44,32,0.2)]">
      <div className="flex h-full flex-col justify-between rounded-[18px] border border-borderWarm px-4 pb-5 pt-5 sm:px-5">
        <div className="flex items-center justify-center py-2 transition-transform duration-300 group-hover:scale-[1.02]">
          <GameIllustration gameId={game.id} titleUk={game.titleUk} />
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-medium text-textPrimary sm:text-2xl">
              {game.titleUk}
            </h2>
            <span className="shrink-0 rounded-lg border border-[#C9B99F] bg-[#F5EFE2] px-2 py-0.5 text-[11px] font-semibold text-textPrimary sm:text-xs">
              {game.playersPillUk}
            </span>
          </div>

          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-textMuted sm:text-sm">
            {game.summaryUk}
          </p>

          <button
            type="button"
            onClick={() => onCreateRoom(game.id)}
            className="mt-4 w-full rounded-xl bg-terracotta py-2.5 text-sm font-semibold text-surface shadow-[0_4px_12px_rgba(196,93,62,0.24)] transition hover:bg-[#B14F32] active:translate-y-px sm:py-3 sm:text-base"
          >
            Створити кімнату
          </button>
        </div>
      </div>
    </article>
  );
}

export interface CatalogCardsProps {
  onSelectGame: (gameId: GameId) => void;
}

export function CatalogCards({ onSelectGame }: CatalogCardsProps): JSX.Element {
  return (
    <section
      aria-label="Каталог настільних ігор"
      className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
    >
      {CATALOG_GAME_ORDER.map((gameId) => (
        <ActiveGameCard
          key={gameId}
          game={CATALOG_GAMES[gameId]}
          onCreateRoom={onSelectGame}
        />
      ))}
    </section>
  );
}
