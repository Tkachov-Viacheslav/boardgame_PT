'use client';

import { useState, type FormEvent } from 'react';
import { Loader2, Search, Trophy } from 'lucide-react';
import { searchAdminUsers, type AdminUserSearchItem } from '@/lib/adminClient';

export function AdminUsersPanel(): JSX.Element {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<AdminUserSearchItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);

  async function handleSearch(event: FormEvent): Promise<void> {
    event.preventDefault();
    setLoading(true);
    setErrorUk(null);
    try {
      const res = await searchAdminUsers(query);
      setUsers(res.users);
    } catch (err: unknown) {
      setErrorUk(err instanceof Error ? err.message : 'Помилка пошуку користувачів');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-sm">
      <h2 className="font-serif text-lg font-bold text-textPrimary">Пошук гравців (Supabase)</h2>
      <p className="mt-1 text-xs text-textMuted">
        Запит до бази виконується лише по натисканню «Знайти» (без автооновлення).
      </p>

      <form onSubmit={(e) => void handleSearch(e)} className="mt-3 flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Нікнейм або Discord (порожньо — останні 20)"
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
              return (
                <div
                  key={user.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-borderWarm/70 bg-canvas px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-semibold text-textPrimary">
                      {user.displayName}{' '}
                      {user.discordUsername && (
                        <span className="font-normal text-textMuted">(@{user.discordUsername})</span>
                      )}
                    </p>
                    <p className="font-mono text-xs text-textMuted">{user.id}</p>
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
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
