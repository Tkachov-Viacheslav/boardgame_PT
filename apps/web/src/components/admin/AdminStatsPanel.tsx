'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  fetchAdminStats,
  fetchAdminTraffic,
  type AdminHourlyStatPoint,
  type AdminStatsRange,
  type AdminTrafficBucket,
  type AdminTrafficData,
} from '@/lib/adminClient';

const RANGES: Array<{ id: AdminStatsRange; label: string }> = [
  { id: '24h', label: '24 години' },
  { id: '7d', label: '7 днів' },
  { id: '30d', label: '30 днів' },
  { id: 'all', label: 'Весь час' },
];

function formatBucketLabel(iso: string, range: AdminStatsRange): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  if (range === '24h') {
    return d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' });
}

function MetricList({ title, items }: { title: string; items: AdminTrafficBucket[] }): JSX.Element {
  return (
    <div className="rounded-xl border border-borderWarm/70 bg-canvas p-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-textMuted">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-2 text-xs text-textMuted">Даних ще немає</p>
      ) : (
        <ul className="mt-2 space-y-1.5 text-sm">
          {items.map((item) => (
            <li key={item.label} className="flex items-center justify-between gap-2">
              <span className="truncate text-textPrimary">{item.label}</span>
              <span className="font-mono text-xs font-semibold text-terracotta">{item.count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AdminStatsPanel(): JSX.Element {
  const [range, setRange] = useState<AdminStatsRange>('24h');
  const [points, setPoints] = useState<AdminHourlyStatPoint[]>([]);
  const [traffic, setTraffic] = useState<AdminTrafficData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorUk, setErrorUk] = useState<string | null>(null);

  const load = useCallback(async (nextRange: AdminStatsRange): Promise<void> => {
    setLoading(true);
    setErrorUk(null);
    const trafficRange = nextRange === 'all' ? '30d' : nextRange;
    try {
      const [statsRes, trafficRes] = await Promise.all([
        fetchAdminStats(nextRange),
        fetchAdminTraffic(trafficRange),
      ]);
      setPoints(statsRes.points);
      setTraffic(trafficRes);
    } catch (err: unknown) {
      setErrorUk(err instanceof Error ? err.message : 'Не вдалося завантажити статистику');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(range);
  }, [range, load]);

  const maxSockets = Math.max(1, ...points.map((p) => p.peakSockets));
  const peakSocketsOverall = points.reduce((acc, p) => Math.max(acc, p.peakSockets), 0);
  const peakRoomsOverall = points.reduce((acc, p) => Math.max(acc, p.peakRooms), 0);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-lg font-bold text-textPrimary">
              Статистика онлайну (піки по годинах)
            </h2>
            <p className="text-xs text-textMuted">
              Пік сокетів: {peakSocketsOverall} · Пік кімнат: {peakRoomsOverall}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {RANGES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRange(item.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  range === item.id
                    ? 'bg-terracotta text-white'
                    : 'border border-borderWarm bg-canvas text-textPrimary hover:bg-table'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-textMuted">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Завантаження...
          </div>
        ) : errorUk ? (
          <p className="mt-4 text-sm text-terracotta">{errorUk}</p>
        ) : points.length === 0 ? (
          <p className="mt-4 text-sm text-textMuted">Даних за цей період ще немає.</p>
        ) : (
          <div className="mt-4 flex h-44 items-end gap-1 overflow-x-auto rounded-xl border border-borderWarm/60 bg-canvas p-3">
            {points.map((p) => {
              const heightPct = Math.max(4, Math.round((p.peakSockets / maxSockets) * 100));
              return (
                <div
                  key={p.hourBucket}
                  title={`${formatBucketLabel(p.hourBucket, range)} · Сокетів: ${p.peakSockets}, Кімнат: ${p.peakRooms}`}
                  className="flex min-w-[14px] flex-1 flex-col items-center justify-end gap-1"
                >
                  <div
                    style={{ height: `${heightPct}%` }}
                    className="w-full rounded-t bg-terracotta/80 transition hover:bg-terracotta"
                  />
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-lg font-bold text-textPrimary">
              Джерела трафіку (PostHog)
            </h2>
            {traffic?.configured && !traffic.errorUk && (
              <p className="text-xs text-textMuted">
                Переглядів: {traffic.pageviews} · Унікальних: {traffic.uniqueVisitors} · Повернулися
                (2+ дні): {traffic.returningVisitors}
                {traffic.uniqueVisitors > 0
                  ? ` (${Math.round((traffic.returningVisitors / traffic.uniqueVisitors) * 100)}%)`
                  : ''}
              </p>
            )}
          </div>
        </div>

        {!traffic ? null : !traffic.configured ? (
          <p className="mt-3 text-xs text-textMuted">
            Додайте <code className="font-mono">POSTHOG_PERSONAL_API_KEY</code> та{' '}
            <code className="font-mono">POSTHOG_PROJECT_ID</code> у{' '}
            <code className="font-mono">apps/server/.env</code> (і{' '}
            <code className="font-mono">NEXT_PUBLIC_POSTHOG_KEY</code> у вебі).
          </p>
        ) : traffic.errorUk ? (
          <p className="mt-3 text-sm text-terracotta">{traffic.errorUk}</p>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              <MetricList title="Звідки прийшли" items={traffic.referrers} />
              <MetricList title="UTM-джерела" items={traffic.utmSources} />
              <MetricList title="Популярні сторінки" items={traffic.topPages} />
              <MetricList title="Країни" items={traffic.countries} />
              <MetricList title="Пристрої" items={traffic.devices} />
              <MetricList title="Браузери" items={traffic.browsers} />
              <MetricList title="Операційні системи" items={traffic.osList} />
            </div>

            <div className="rounded-xl border border-borderWarm/70 bg-canvas p-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-textMuted">
                Помилки клієнта (Error Tracking · {traffic.recentErrors.length})
              </h3>
              {traffic.recentErrors.length === 0 ? (
                <p className="mt-2 text-xs text-textMuted">Помилок за цей період не зафіксовано.</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-xs">
                  {traffic.recentErrors.map((err) => (
                    <li
                      key={`${err.message}-${err.lastSeen}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-terracotta/25 bg-surface px-2.5 py-1.5"
                    >
                      <span className="font-mono text-terracotta">{err.message}</span>
                      <span className="font-mono font-semibold text-textMuted">×{err.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
