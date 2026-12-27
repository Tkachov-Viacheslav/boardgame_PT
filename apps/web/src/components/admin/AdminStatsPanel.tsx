'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import {
  clearAdminServerErrors,
  fetchAdminServerErrors,
  fetchAdminStats,
  fetchAdminTraffic,
  updateAdminPostHogErrorStatus,
  type AdminErrorStatus,
  type AdminErrorStatusFilter,
  type AdminHourlyStatPoint,
  type AdminServerErrorEntry,
  type AdminStatsRange,
  type AdminTrafficData,
} from '@/lib/adminClient';
import { AdminBugLogSection } from '@/components/admin/AdminBugLogSection';
import { AdminOnlineChart } from '@/components/admin/AdminOnlineChart';
import { AdminTrafficSection } from '@/components/admin/AdminTrafficSection';

const RANGES: Array<{ id: AdminStatsRange; label: string }> = [
  { id: '24h', label: '24 години' },
  { id: '7d', label: '7 днів' },
  { id: '30d', label: '30 днів' },
  { id: 'all', label: 'Весь час' },
];

export function AdminStatsPanel(): React.JSX.Element {
  const [range, setRange] = useState<AdminStatsRange>('24h');
  const [errorFilter, setErrorFilter] = useState<AdminErrorStatusFilter>('active');
  const [points, setPoints] = useState<AdminHourlyStatPoint[]>([]);
  const [traffic, setTraffic] = useState<AdminTrafficData | null>(null);
  const [serverErrors, setServerErrors] = useState<AdminServerErrorEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorUk, setErrorUk] = useState<string | null>(null);
  const [bugActionErrorUk, setBugActionErrorUk] = useState<string | null>(null);

  const load = useCallback(
    async (nextRange: AdminStatsRange, nextErrorFilter: AdminErrorStatusFilter): Promise<void> => {
      setLoading(true);
      setErrorUk(null);
      const trafficRange = nextRange === 'all' ? '30d' : nextRange;
      try {
        const [statsRes, trafficRes, serverErrRes] = await Promise.all([
          fetchAdminStats(nextRange),
          fetchAdminTraffic(trafficRange, nextErrorFilter),
          fetchAdminServerErrors().catch(() => ({ ok: true as const, errors: [] })),
        ]);
        setPoints(statsRes.points);
        setTraffic(trafficRes);
        setServerErrors(serverErrRes.errors);
      } catch (err: unknown) {
        setErrorUk(err instanceof Error ? err.message : 'Не вдалося завантажити статистику');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void load(range, errorFilter);
  }, [range, errorFilter, load]);

  const handleUpdatePostHogStatus = async (
    issueId: string,
    status: AdminErrorStatus,
  ): Promise<void> => {
    setBugActionErrorUk(null);
    try {
      await updateAdminPostHogErrorStatus(issueId, status);
      const trafficRange = range === 'all' ? '30d' : range;
      const updated = await fetchAdminTraffic(trafficRange, errorFilter);
      setTraffic(updated);
    } catch (err: unknown) {
      setBugActionErrorUk(
        err instanceof Error ? err.message : 'Не вдалося оновити статус помилки',
      );
    }
  };

  const handleClearServerErrors = async (): Promise<void> => {
    setBugActionErrorUk(null);
    try {
      await clearAdminServerErrors();
      setServerErrors([]);
    } catch (err: unknown) {
      setBugActionErrorUk(
        err instanceof Error ? err.message : 'Не вдалося очистити лог сервера',
      );
    }
  };

  const peakSocketsOverall = points.reduce((acc, p) => Math.max(acc, p.peakSockets), 0);
  const peakRoomsOverall = points.reduce((acc, p) => Math.max(acc, p.peakRooms), 0);
  const totalRoomsCreated = points.reduce((acc, p) => acc + p.roomsCreated, 0);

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
              {totalRoomsCreated > 0 ? ` · Створено кімнат: ${totalRoomsCreated}` : ''}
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
          <AdminOnlineChart points={points} range={range} />
        )}
      </section>

      <AdminTrafficSection traffic={traffic} />

      <AdminBugLogSection
        posthogConfigured={Boolean(traffic?.configured)}
        clientErrors={traffic?.recentErrors ?? []}
        errorFilter={errorFilter}
        onChangeErrorFilter={setErrorFilter}
        onUpdatePostHogStatus={handleUpdatePostHogStatus}
        serverErrors={serverErrors}
        onClearServerErrors={handleClearServerErrors}
        actionErrorUk={bugActionErrorUk}
      />
    </div>
  );
}
