'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import type { GameId } from '@boardgame/shared';
import {
  fetchAdminMatchHistory,
  type AdminMatchHistoryData,
} from '@/lib/adminClient';
import { CATALOG_GAMES, CATALOG_GAME_ORDER } from '@/lib/gameCatalog';

const OUTCOME_LABELS: Record<'win' | 'loss' | 'draw', { label: string; cls: string }> = {
  win: { label: 'Перемога', cls: 'bg-olive/15 text-olive' },
  loss: { label: 'Поразка', cls: 'bg-terracotta/15 text-terracotta' },
  draw: { label: 'Нічия', cls: 'bg-borderWarm/60 text-textMuted' },
};

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminMatchHistoryPanel(): React.JSX.Element {
  const [gameId, setGameId] = useState<GameId | ''>('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminMatchHistoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorUk, setErrorUk] = useState<string | null>(null);

  const load = useCallback(async (nextPage: number, nextGame: GameId | ''): Promise<void> => {
    setLoading(true);
    setErrorUk(null);
    try {
      const res = await fetchAdminMatchHistory({ page: nextPage, pageSize: 50, gameId: nextGame });
      setData(res);
    } catch (err: unknown) {
      setErrorUk(err instanceof Error ? err.message : 'Не вдалося завантажити історію ігор');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(page, gameId);
  }, [page, gameId, load]);

  return (
    <section className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-lg font-bold text-textPrimary">
            Історія ігор {data ? `(${data.total})` : ''}
          </h2>
          <p className="text-xs text-textMuted">
            Усі збережені партії з пагінацією по 50 записів.
          </p>
        </div>

        <select
          value={gameId}
          onChange={(e) => {
            setGameId(e.target.value as GameId | '');
            setPage(1);
          }}
          className="rounded-xl border border-borderWarm bg-canvas px-3 py-2 text-sm text-textPrimary"
        >
          <option value="">Усі ігри</option>
          {CATALOG_GAME_ORDER.map((id) => (
            <option key={id} value={id}>
              {CATALOG_GAMES[id]?.titleUk ?? id}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-textMuted">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Завантаження...
        </div>
      ) : errorUk ? (
        <p className="mt-4 text-sm text-terracotta">{errorUk}</p>
      ) : !data || data.items.length === 0 ? (
        <p className="mt-4 text-sm text-textMuted">Записів поки немає.</p>
      ) : (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-borderWarm text-xs uppercase text-textMuted">
                <tr>
                  <th className="py-2 pr-3">Дата</th>
                  <th className="py-2 pr-3">Гравець</th>
                  <th className="py-2 pr-3">Гра</th>
                  <th className="py-2 pr-3">Результат</th>
                  <th className="py-2 pr-3">Суперники</th>
                  <th className="py-2">Кімната</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderWarm/60">
                {data.items.map((item) => {
                  const badge = OUTCOME_LABELS[item.outcome];
                  return (
                    <tr key={item.id}>
                      <td className="py-2 pr-3 text-xs text-textMuted">
                        {formatDateTime(item.playedAt)}
                      </td>
                      <td className="py-2 pr-3 font-semibold text-textPrimary">
                        {item.playerName}
                      </td>
                      <td className="py-2 pr-3 text-textPrimary">
                        {CATALOG_GAMES[item.gameId]?.titleUk ?? item.gameId}
                      </td>
                      <td className="py-2 pr-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-xs text-textMuted">
                        {item.opponents.length > 0 ? item.opponents.join(', ') : '—'}
                      </td>
                      <td className="py-2 font-mono text-xs text-textMuted">
                        {item.roomCode ?? '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {data.totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between text-xs text-textMuted">
              <span>
                Сторінка {data.page} з {data.totalPages}
              </span>
              <div className="inline-flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-borderWarm px-3 py-1.5 font-semibold text-textPrimary hover:bg-table disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Назад
                </button>
                <button
                  type="button"
                  disabled={page >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-borderWarm px-3 py-1.5 font-semibold text-textPrimary hover:bg-table disabled:opacity-40"
                >
                  Далі
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
