'use client';

import type { GameId } from '@boardgame/shared';
import { CATALOG_GAMES, CATALOG_GAME_ORDER } from '@/lib/gameCatalog';

interface AdminGamesTogglePanelProps {
  disabledGames: GameId[];
  busy: boolean;
  onToggleGame: (gameId: GameId, enabled: boolean) => Promise<void>;
}

export function AdminGamesTogglePanel({
  disabledGames,
  busy,
  onToggleGame,
}: AdminGamesTogglePanelProps): React.JSX.Element {
  const disabledSet = new Set(disabledGames);

  return (
    <section className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-sm">
      <h2 className="font-serif text-lg font-bold text-textPrimary">Керування іграми</h2>
      <p className="mt-1 text-xs text-textMuted">
        Вимкнення гри блокує створення нових кімнат і турнірів, не перериваючи поточні партії.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {CATALOG_GAME_ORDER.map((gameId) => {
          const isDisabled = disabledSet.has(gameId);
          const game = CATALOG_GAMES[gameId];
          return (
            <button
              key={gameId}
              type="button"
              disabled={busy}
              onClick={() => void onToggleGame(gameId, isDisabled)}
              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition disabled:opacity-50 ${
                isDisabled
                  ? 'border-terracotta/40 bg-terracotta/10 text-terracotta'
                  : 'border-borderWarm bg-canvas text-textPrimary hover:bg-table'
              }`}
            >
              <span className="font-semibold">{game?.titleUk ?? gameId}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  isDisabled ? 'bg-terracotta text-white' : 'bg-olive/15 text-olive'
                }`}
              >
                {isDisabled ? 'Вимкнено' : 'Активна'}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
