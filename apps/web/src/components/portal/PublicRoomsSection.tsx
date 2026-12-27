'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Clock, Globe, RefreshCw, Users } from 'lucide-react';
import type { PublicRoomSummary } from '@boardgame/shared';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { cn } from '@/lib/cn';
import {
  CATALOG_GAMES,
  GAME_ICON_SRC,
  formatTurnTimerLabel,
  getRoomModeBadgesUk,
} from '@/lib/gameCatalog';
import { resolveActiveServerUrl } from '@/lib/serverUrl';

function PublicRoomSkeleton(): React.JSX.Element {
  return (
    <div
      aria-hidden="true"
      className="flex animate-pulse items-center justify-between gap-3 rounded-2xl border border-borderWarm bg-surface px-4 py-3 shadow-sm"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="h-10 w-10 shrink-0 rounded-xl bg-table" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <div className="h-3.5 w-24 rounded-md bg-table" />
            <div className="h-3.5 w-14 rounded-md bg-felt/80" />
          </div>
          <div className="flex items-center gap-3">
            <div className="h-3 w-20 rounded-md bg-table/80" />
            <div className="h-3 w-10 rounded-md bg-table/80" />
            <div className="h-3 w-12 rounded-md bg-table/80" />
          </div>
        </div>
      </div>
      <div className="h-8 w-20 shrink-0 rounded-xl bg-table" />
    </div>
  );
}

function PublicRoomCard({ room }: { room: PublicRoomSummary }): React.JSX.Element {
  const game = CATALOG_GAMES[room.gameId];
  const badges = getRoomModeBadgesUk(room.gameId, room.gameConfig);

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-borderWarm bg-surface px-4 py-3 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-textMuted/45 hover:shadow-md">
      <div className="flex min-w-0 items-center gap-3">
        <AdaptiveImage
          src={GAME_ICON_SRC[room.gameId]}
          alt={game?.titleUk ?? room.gameId}
          width={40}
          height={40}
          sizes="40px"
          className="h-10 w-10 shrink-0 rounded-xl border border-borderWarm bg-canvas object-contain p-1"
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-serif text-sm font-semibold text-textPrimary">
              {game?.titleUk ?? room.gameId}
            </span>
            {badges.slice(0, 2).map((badge) => (
              <span
                key={badge}
                className="rounded-md bg-felt px-1.5 py-0.5 text-[10px] font-semibold text-olive"
              >
                {badge}
              </span>
            ))}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-textMuted">
            <span className="truncate">Хост: {room.hostNickname}</span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3 w-3" />
              {room.playerCount}/{room.maxPlayers}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatTurnTimerLabel(room.turnTimerSec)}
            </span>
          </div>
        </div>
      </div>

      <Link
        href={`/room/${room.code}`}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-terracotta px-3.5 py-2 text-xs font-semibold text-onAccent transition hover:bg-terracottaHover"
      >
        Увійти
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

export interface PublicRoomsSectionProps {
  rooms?: PublicRoomSummary[];
  loading?: boolean;
  failed?: boolean;
  onReload?: () => Promise<void>;
}

export function PublicRoomsSection(props: PublicRoomsSectionProps = {}): React.JSX.Element {
  const isControlled = props.rooms !== undefined;
  const [internalRooms, setInternalRooms] = useState<PublicRoomSummary[]>([]);
  const [internalLoading, setInternalLoading] = useState<boolean>(!isControlled);
  const [internalFailed, setInternalFailed] = useState<boolean>(false);

  const loadRooms = useCallback(async (): Promise<void> => {
    if (props.onReload) {
      await props.onReload();
      return;
    }
    setInternalLoading(true);
    setInternalFailed(false);
    try {
      const serverUrl = await resolveActiveServerUrl();
      const res = await fetch(`${serverUrl}/rooms/public`);
      if (!res.ok) throw new Error('Failed to load');
      const data = (await res.json()) as { rooms?: PublicRoomSummary[] };
      setInternalRooms(Array.isArray(data.rooms) ? data.rooms : []);
    } catch {
      setInternalFailed(true);
    } finally {
      setInternalLoading(false);
    }
  }, [props.onReload]);

  useEffect(() => {
    if (!isControlled) {
      void loadRooms();
    }
  }, [isControlled, loadRooms]);

  const rooms = isControlled ? (props.rooms ?? []) : internalRooms;
  const loading = isControlled ? Boolean(props.loading) : internalLoading;
  const failed = isControlled ? Boolean(props.failed) : internalFailed;

  return (
    <section className="mt-12 w-full max-w-5xl">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-olive" />
          <h2 className="font-serif text-xl font-semibold text-textPrimary">
            Відкриті кімнати
          </h2>
          {!loading && !failed && (
            <span className="rounded-lg border border-borderWarm bg-surface px-2 py-0.5 text-xs font-semibold text-textMuted">
              {rooms.length}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => void loadRooms()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-3 py-1.5 text-xs font-semibold text-textPrimary transition hover:bg-table disabled:opacity-60"
        >
          <RefreshCw className={cn('h-3.5 w-3.5 text-textMuted', loading && 'animate-spin')} />
          Оновити
        </button>
      </div>

      {loading ? (
        <div
          aria-busy="true"
          aria-label="Завантаження відкритих кімнат"
          className="grid grid-cols-1 gap-3 md:grid-cols-2"
        >
          <PublicRoomSkeleton />
          <PublicRoomSkeleton />
        </div>
      ) : failed ? (
        <div className="rounded-2xl border border-borderWarm bg-surface/70 px-4 py-6 text-center text-sm text-textMuted">
          Не вдалося завантажити список кімнат. Спробуйте оновити.
        </div>
      ) : rooms.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-borderWarm bg-surface/60 px-4 py-6 text-center text-sm text-textMuted">
          Зараз немає відкритих кімнат — створіть власну та увімкніть «Відкрита кімната».
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {rooms.map((room) => (
            <PublicRoomCard key={room.code} room={room} />
          ))}
        </div>
      )}
    </section>
  );
}
