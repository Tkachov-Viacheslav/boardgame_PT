'use client';

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, RefreshCw, Shield } from 'lucide-react';
import {
  FEATURE_FLAG_CATALOG,
  type FeatureFlagId,
  type FeatureFlagMode,
  type GameId,
  type NoticeSeverity,
} from '@boardgame/shared';
import { AdminActivityPanel } from '@/components/admin/AdminActivityPanel';
import { AdminCitiesPanel } from '@/components/admin/AdminCitiesPanel';
import { AdminControlsBar } from '@/components/admin/AdminControlsBar';
import { AdminFeatureFlagsPanel } from '@/components/admin/AdminFeatureFlagsPanel';
import { AdminGamesTogglePanel } from '@/components/admin/AdminGamesTogglePanel';
import { AdminMatchHistoryPanel } from '@/components/admin/AdminMatchHistoryPanel';
import { AdminOverviewCards } from '@/components/admin/AdminOverviewCards';
import { AdminRoomsTable } from '@/components/admin/AdminRoomsTable';
import { AdminStatsPanel } from '@/components/admin/AdminStatsPanel';
import { AdminUsersPanel } from '@/components/admin/AdminUsersPanel';
import { useAuth } from '@/components/auth/AuthProvider';
import {
  AdminApiError,
  closeAdminRoom,
  closeAdminTournament,
  fetchAdminOverview,
  kickAdminRoomParticipant,
  sendAdminBroadcast,
  setAdminMaintenance,
  toggleAdminGame,
  transferAdminRoomHost,
  updateAdminFeatureFlag,
  type AdminOverviewData,
} from '@/lib/adminClient';

const REFRESH_INTERVAL_MS = 10_000;
type AdminTab =
  | 'overview'
  | 'history'
  | 'stats'
  | 'games'
  | 'cities'
  | 'features'
  | 'events'
  | 'users';

const TABS: Array<{ id: AdminTab; label: string }> = [
  { id: 'overview', label: 'Огляд і кімнати' },
  { id: 'history', label: 'Історія ігор' },
  { id: 'stats', label: 'Статистика' },
  { id: 'games', label: 'Ігри' },
  { id: 'cities', label: 'Словник міст' },
  { id: 'features', label: 'Функції' },
  { id: 'events', label: 'Події' },
  { id: 'users', label: 'Гравці' },
];

export default function AdminPage() {
  const { isLoading: authLoading, profile, refreshFeatureFlags } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);
  const [noticeUk, setNoticeUk] = useState<string | null>(null);

  const loadOverview = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'silent'): Promise<void> => {
      if (mode === 'initial') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      try {
        const overview = await fetchAdminOverview();
        setData(overview);
        setDenied(false);
        setErrorUk(null);
      } catch (err: unknown) {
        if (err instanceof AdminApiError && (err.status === 401 || err.status === 403)) {
          setDenied(true);
          setData(null);
        } else {
          setErrorUk(
            err instanceof AdminApiError
              ? err.message
              : 'Не вдалося завантажити дані адмін-панелі',
          );
        }
      } finally {
        if (mode === 'initial') setLoading(false);
        if (mode === 'refresh') setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (authLoading) return;
    if (!profile) {
      setDenied(true);
      setLoading(false);
      return;
    }
    void loadOverview('initial');
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadOverview('silent');
      }
    }, REFRESH_INTERVAL_MS);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void loadOverview('silent');
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [authLoading, profile, loadOverview]);

  if (denied) {
    notFound();
  }

  if (authLoading || loading || !data) {
    return <main className="min-h-screen bg-canvas" />;
  }

  async function runAction(action: () => Promise<string>): Promise<void> {
    setBusy(true);
    setNoticeUk(null);
    try {
      const msg = await action();
      setNoticeUk(msg);
      await loadOverview('silent');
    } catch (err: unknown) {
      setErrorUk(err instanceof Error ? err.message : 'Помилка виконання дії');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-canvas px-4 py-6 text-textPrimary sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-borderWarm bg-surface text-textPrimary transition hover:bg-table"
              title="На головну"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="flex items-center gap-2 font-serif text-2xl font-bold">
                <Shield className="h-5 w-5 text-terracotta" />
                Адмін-панель
              </h1>
              <p className="text-xs text-textMuted">
                Моніторинг RAM-сервера, кімнат, турнірів, ігор та гравців
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy || refreshing}
            onClick={() => void loadOverview('refresh')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-3 py-2 text-sm font-semibold text-textPrimary transition hover:bg-table disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            Оновити
          </button>
        </header>

        <nav className="flex flex-wrap gap-2 border-b border-borderWarm pb-3">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === item.id
                  ? 'bg-terracotta text-white'
                  : 'border border-borderWarm bg-surface text-textPrimary hover:bg-table'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {noticeUk && (
          <div className="rounded-xl border border-olive/40 bg-olive/10 px-4 py-2.5 text-sm text-olive">
            {noticeUk}
          </div>
        )}
        {errorUk && (
          <div className="rounded-xl border border-terracotta/40 bg-terracotta/10 px-4 py-2.5 text-sm text-terracotta">
            {errorUk}
          </div>
        )}

        {tab === 'overview' && (
          <>
            <AdminOverviewCards data={data} />
            <AdminControlsBar
              maintenanceMode={data.server.maintenanceMode}
              busy={busy}
              onToggleMaintenance={(enabled) =>
                runAction(async () => {
                  await setAdminMaintenance(enabled);
                  return enabled
                    ? 'Режим обслуговування увімкнено'
                    : 'Режим обслуговування вимкнено';
                })
              }
              onSendBroadcast={(messageUk, severity: NoticeSeverity) =>
                runAction(async () => {
                  const res = await sendAdminBroadcast(messageUk, severity);
                  return `Оголошення надіслано (кімнат: ${res.roomsNotified}, турнірів: ${res.tournamentsNotified})`;
                })
              }
            />
            <AdminRoomsTable
              rooms={data.rooms}
              tournaments={data.tournaments}
              busy={busy}
              onCloseRoom={(code) =>
                runAction(async () => {
                  await closeAdminRoom(code);
                  return `Кімнату ${code} закрито`;
                })
              }
              onCloseTournament={(code) =>
                runAction(async () => {
                  await closeAdminTournament(code);
                  return `Турнір ${code} закрито`;
                })
              }
              onKickParticipant={(code, playerId) =>
                runAction(async () => {
                  await kickAdminRoomParticipant(code, playerId);
                  return `Учасника кікнуто з кімнати ${code}`;
                })
              }
              onTransferHost={(code, playerId) =>
                runAction(async () => {
                  await transferAdminRoomHost(code, playerId);
                  return `Права хоста передано в кімнаті ${code}`;
                })
              }
            />
          </>
        )}

        {tab === 'history' && <AdminMatchHistoryPanel />}

        {tab === 'stats' && <AdminStatsPanel />}

        {tab === 'games' && (
          <AdminGamesTogglePanel
            disabledGames={data.server.disabledGames}
            busy={busy}
            onToggleGame={(gameId: GameId, enabled: boolean) =>
              runAction(async () => {
                await toggleAdminGame(gameId, enabled);
                return enabled ? `Гру ${gameId} увімкнено` : `Гру ${gameId} вимкнено`;
              })
            }
          />
        )}

        {tab === 'cities' && <AdminCitiesPanel />}

        {tab === 'features' && (
          <AdminFeatureFlagsPanel
            featureFlags={data.server.featureFlags}
            busy={busy}
            onChangeFlag={(flagId: FeatureFlagId, mode: FeatureFlagMode) =>
              runAction(async () => {
                await updateAdminFeatureFlag(flagId, mode);
                await refreshFeatureFlags();
                const title = FEATURE_FLAG_CATALOG[flagId].titleUk;
                const label =
                  mode === 'all' ? 'Для всіх' : mode === 'admin' ? 'Тільки адміни' : 'Вимкнено';
                return `Функцію "${title}" перемкнуто: ${label}`;
              })
            }
          />
        )}

        {tab === 'events' && <AdminActivityPanel events={data.recentEvents} />}

        {tab === 'users' && <AdminUsersPanel />}
      </div>
    </main>
  );
}
