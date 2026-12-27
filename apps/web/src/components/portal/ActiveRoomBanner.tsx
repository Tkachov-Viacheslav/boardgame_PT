'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, DoorOpen, X } from 'lucide-react';
import type { GameId, RoomStatus } from '@boardgame/shared';
import { CATALOG_GAMES } from '@/lib/gameCatalog';
import { clearStoredLastRoomCode, getStoredLastRoomCode } from '@/lib/session';
import { resolveActiveServerUrl } from '@/lib/serverUrl';

interface ActiveRoomSummary {
  code: string;
  gameId: GameId;
  status: RoomStatus;
  playerCount: number;
}

const STATUS_LABELS_UK: Record<RoomStatus, string> = {
  lobby: 'У лобі',
  playing: 'Триває партія',
  finished: 'Партія завершена',
};

export function ActiveRoomBanner(): React.JSX.Element | null {
  const [room, setRoom] = useState<ActiveRoomSummary | null>(null);

  useEffect(() => {
    const code = getStoredLastRoomCode();
    if (!code) return;

    const controller = new AbortController();
    void resolveActiveServerUrl()
      .then((serverUrl) => fetch(`${serverUrl}/rooms/${code}/status`, { signal: controller.signal }))
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { exists?: boolean; code?: string; gameId?: GameId; status?: RoomStatus; playerCount?: number } | null) => {
        if (!data || !data.exists || !data.code || !data.gameId || !data.status) {
          clearStoredLastRoomCode();
          return;
        }
        setRoom({
          code: data.code,
          gameId: data.gameId,
          status: data.status,
          playerCount: data.playerCount ?? 0,
        });
      })
      .catch(() => {
        // Не прибираємо код при тимчасовій недоступності мережі
      });

    return () => controller.abort();
  }, []);

  if (!room) {
    return null;
  }

  const gameTitle = CATALOG_GAMES[room.gameId]?.titleUk ?? room.gameId;

  return (
    <div className="mb-6 flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-olive/35 bg-felt/85 px-4 py-3 shadow-sm">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-olive text-onAccent">
          <DoorOpen className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-textPrimary">
            Повернутися в кімнату{' '}
            <span className="font-mono font-bold tracking-wider">{room.code}</span>
          </p>
          <p className="truncate text-xs text-textMuted">
            {gameTitle} · {STATUS_LABELS_UK[room.status]} · онлайн: {room.playerCount}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Link
          href={`/room/${room.code}`}
          className="inline-flex items-center gap-1.5 rounded-xl bg-olive px-3.5 py-2 text-xs font-semibold text-onAccent transition hover:bg-oliveHover"
        >
          Повернутися
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        <button
          type="button"
          aria-label="Приховати банер кімнати"
          onClick={() => {
            clearStoredLastRoomCode();
            setRoom(null);
          }}
          className="rounded-xl p-1.5 text-textMuted transition hover:bg-surface/70 hover:text-textPrimary"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
