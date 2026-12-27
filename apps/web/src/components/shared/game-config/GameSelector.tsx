'use client';

import { useState } from 'react';
import type { GameId } from '@boardgame/shared';
import { ChevronDown } from 'lucide-react';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { cn } from '@/lib/cn';
import { CATALOG_GAMES, CATALOG_GAME_ORDER, GAME_ICON_SRC } from '@/lib/gameCatalog';

export interface GameSelectorProps {
  gameId: GameId;
  allowedGames?: readonly GameId[];
  label?: string;
  onSelectGame: (id: GameId) => void;
}

export function GameSelector({
  gameId,
  allowedGames = CATALOG_GAME_ORDER,
  label = 'Гра кімнати:',
  onSelectGame,
}: GameSelectorProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const currentGame = CATALOG_GAMES[gameId];

  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-borderWarm bg-surface px-3 py-2 text-left transition hover:bg-table/60"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 text-xs font-semibold text-textMuted">{label}</span>
          <AdaptiveImage
            src={GAME_ICON_SRC[gameId]}
            alt=""
            width={20}
            height={20}
            sizes="20px"
            className="h-5 w-5 shrink-0 rounded-md bg-canvas/70 object-contain"
          />
          <span className="truncate text-xs font-semibold text-textPrimary">
            {currentGame.titleUk}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-textMuted">
          <span>{isOpen ? 'Згорнути' : 'Змінити'}</span>
          <ChevronDown
            className={cn(
              'h-4 w-4 shrink-0 text-textMuted transition-transform duration-200',
              isOpen && 'rotate-180',
            )}
          />
        </div>
      </button>

      {isOpen && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {allowedGames.map((id) => {
            const active = gameId === id;
            const item = CATALOG_GAMES[id];
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  if (!active) onSelectGame(id);
                  setIsOpen(false);
                }}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition active:scale-95',
                  active
                    ? 'border-terracotta bg-terracotta text-onAccent shadow-sm'
                    : 'border-borderWarm bg-surface text-textPrimary hover:bg-table/70',
                )}
              >
                <AdaptiveImage
                  src={GAME_ICON_SRC[id]}
                  alt=""
                  width={20}
                  height={20}
                  sizes="20px"
                  className="h-5 w-5 rounded-md bg-canvas/70 object-contain"
                />
                <span>{item.titleUk}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
