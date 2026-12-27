'use client';

import { useState, type FormEvent } from 'react';
import { ChevronDown, ChevronRight, Flame, Loader2, Search, ShieldCheck, Trophy } from 'lucide-react';
import {
  fetchAdminUserDetails,
  searchAdminUsers,
  type AdminUserDetails,
  type AdminUserSearchItem,
} from '@/lib/adminClient';
import { CATALOG_GAMES } from '@/lib/gameCatalog';

const OUTCOME_BADGE: Record<'win' | 'loss' | 'draw', { label: string; cls: string }> = {
  win: { label: 'Перемога', cls: 'bg-olive/15 text-olive' },
  loss: { label: 'Поразка', cls: 'bg-terracotta/15 text-terracotta' },
  draw: { label: 'Нічия', cls: 'bg-borderWarm/60 text-textMuted' },
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminUsersPanel(): React.JSX.Element {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<AdminUserSearchItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);

  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [detailsCache, setDetailsCache] = useState<Record<string, AdminUserDetails>>({});
  const [detailsLoading, setDetailsLoading] = useState<string | null>(null);

  async function handleSearch(event: FormEvent): Promise<void> {
    event.preventDefault();
    setLoading(true);
    setErrorUk(null);
    setExpandedUserId(null);
    try {
      const res = await searchAdminUsers(query);
      setUsers(res.users);
    } catch (err: unknown) {
      setErrorUk(err instanceof Error ? err.message : 'Помилка пошуку користувачів');
    } finally {
      setLoading(false);
    }
  }

  async function handleToggleUser(userId: string): Promise<void> {
    if (expandedUserId === userId) {
      setExpandedUserId(null);
      return;
    }
    setExpandedUserId(userId);
    if (detailsCache[userId]) return;
    setDetailsLoading(userId);
    try {
      const res = await fetchAdminUserDetails(userId);
      setDetailsCache((prev) => ({ ...prev, [userId]: res.details }));
    } catch (err: unknown) {
      setErrorUk(err instanceof Error ? err.message : 'Не вдалося завантажити статистику гравця');
    } finally {
      setDetailsLoading(null);
    }
  }

  return (
    <section className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-sm">
      <h2 className="font-serif text-lg font-bold text-textPrimary">Пошук гравців (Supabase)</h2>
      <p className="mt-1 text-xs text-textMuted">
        Запит до бази виконується лише по натисканню «Знайти» або при кліку на гравця.
      </p>

      <form onSubmit={(e) => void handleSearch(e)} className="mt-3 flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Нікнейм або Discord (порожньо — усі гравці)"
          className="flex-1 rounded-xl border border-borderWarm bg-canvas px-3 py-2 text-sm text-textPrimary placeholder:text-textMuted focus:outline-none focus:ring-2 focus:ring-terracotta/40"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          Знайти
        </button>
      </form>

      {errorUk && <p className="mt-3 text-sm text-terracotta">{errorUk}</p>}

      {users !== null && (
        <div className="mt-4 space-y-2">
          {users.length === 0 ? (
            <p className="text-sm text-textMuted">Користувачів не знайдено.</p>
          ) : (
            users.map((user) => {
              const winRate =
                user.gamesPlayed > 0 ? Math.round((user.wins / user.gamesPlayed) * 100) : 0;
              const isExpanded = expandedUserId === user.id;
              const details = detailsCache[user.id];
              const isLoadingDetails = detailsLoading === user.id;

              return (
                <div
                  key={user.id}
                  className="overflow-hidden rounded-xl border border-borderWarm/70 bg-canvas"
                >
                  <button
                    type="button"
                    onClick={() => void handleToggleUser(user.id)}
                    className="flex w-full flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm transition hover:bg-table"
                  >
                    <div className="flex items-center gap-2">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 shrink-0 text-textMuted" />
                      ) : (
                        <ChevronRight className="h-4 w-4 shrink-0 text-textMuted" />
                      )}
                      <div>
                        <p className="flex flex-wrap items-center gap-1.5 font-semibold text-textPrimary">
                          <span>{user.displayName}</span>
                          {user.discordUsername && (
                            <span className="font-normal text-textMuted">
                              (@{user.discordUsername})
                            </span>
                          )}
                          {user.isAdmin && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-terracotta/30 bg-terracotta/15 px-2 py-0.5 text-[11px] font-semibold text-terracotta">
                              <ShieldCheck className="h-3 w-3" />
                              Адмін
                            </span>
                          )}
                        </p>
                        <p className="font-mono text-xs text-textMuted">{user.id}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-textMuted">
                      <span>Ігор: {user.gamesPlayed}</span>
                      <span>
                        Перемог: {user.wins} ({winRate}%)
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-terracotta">
                        <Trophy className="h-3.5 w-3.5" />
                        {user.trophiesCount}
                      </span>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-borderWarm/60 bg-surface/60 px-4 py-3 text-xs">
                      {isLoadingDetails ? (
                        <div className="flex items-center gap-2 py-4 text-textMuted">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Завантаження статистики...
                        </div>
                      ) : !details ? (
                        <p className="text-textMuted">Немає детальних даних.</p>
                      ) : (
                        <div className="space-y-4">
                          <div>
                            <h3 className="font-semibold uppercase tracking-wide text-textMuted">
                              Статистика по іграх
                            </h3>
                            {details.perGameStats.length === 0 ? (
                              <p className="mt-1 text-textMuted">Зіграних ігор ще немає.</p>
                            ) : (
                              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                {details.perGameStats.map((st) => {
                                  const rate =
                                    st.gamesPlayed > 0
                                      ? Math.round((st.wins / st.gamesPlayed) * 100)
                                      : 0;
                                  return (
                                    <div
                                      key={st.gameId}
                                      className="rounded-lg border border-borderWarm/60 bg-canvas p-2.5"
                                    >
                                      <div className="flex items-center justify-between font-semibold text-textPrimary">
                                        <span>{CATALOG_GAMES[st.gameId]?.titleUk ?? st.gameId}</span>
                                        <span className="text-olive">{rate}%</span>
                                      </div>
                                      <p className="mt-1 text-textMuted">
                                        Ігор: {st.gamesPlayed} · П: {st.wins} · Пор: {st.losses} ·
                                        Н: {st.draws}
                                      </p>
                                      {st.bestStreak > 0 && (
                                        <p className="mt-0.5 inline-flex items-center gap-1 text-terracotta">
                                          <Flame className="h-3 w-3" />
                                          Серія: {st.currentStreak} (рекорд: {st.bestStreak})
                                        </p>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          {details.trophies.length > 0 && (
                            <div>
                              <h3 className="font-semibold uppercase tracking-wide text-textMuted">
                                Кубки ({details.trophies.length})
                              </h3>
                              <div className="mt-1.5 flex flex-wrap gap-2">
                                {details.trophies.map((t) => (
                                  <span
                                    key={t.id}
                                    className="inline-flex items-center gap-1 rounded-lg border border-terracotta/30 bg-terracotta/10 px-2.5 py-1 font-semibold text-terracotta"
                                  >
                                    <Trophy className="h-3 w-3" />
                                    {CATALOG_GAMES[t.gameId]?.titleUk ?? t.gameId} (Bo{t.bestOf},{' '}
                                    {t.playersCount} гр.)
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          <div>
                            <h3 className="font-semibold uppercase tracking-wide text-textMuted">
                              Останні матчі ({details.recentMatches.length})
                            </h3>
                            {details.recentMatches.length === 0 ? (
                              <p className="mt-1 text-textMuted">Історія матчів порожня.</p>
                            ) : (
                              <ul className="mt-1.5 space-y-1">
                                {details.recentMatches.map((m) => {
                                  const badge = OUTCOME_BADGE[m.outcome];
                                  return (
                                    <li
                                      key={m.id}
                                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borderWarm/50 bg-canvas px-2.5 py-1.5"
                                    >
                                      <div className="flex items-center gap-2">
                                        <span className="text-textMuted">
                                          {formatDate(m.playedAt)}
                                        </span>
                                        <span className="font-semibold text-textPrimary">
                                          {CATALOG_GAMES[m.gameId]?.titleUk ?? m.gameId}
                                        </span>
                                        <span
                                          className={`rounded-full px-2 py-0.5 font-semibold ${badge.cls}`}
                                        >
                                          {badge.label}
                                        </span>
                                      </div>
                                      <span className="text-textMuted">
                                        {m.opponents.length > 0
                                          ? `vs ${m.opponents.join(', ')}`
                                          : '—'}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
