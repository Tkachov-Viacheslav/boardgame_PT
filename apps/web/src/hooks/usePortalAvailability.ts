'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameId, PublicRoomSummary } from '@boardgame/shared';
import { resolveActiveServerUrl } from '@/lib/serverUrl';

const PUBLIC_ROOMS_TIMEOUT_MS = 8_000;

export interface PortalAvailability {
  maintenanceMode: boolean;
  disabledGames: GameId[];
  rooms: PublicRoomSummary[];
  roomsLoading: boolean;
  roomsFailed: boolean;
  reloadRooms: () => Promise<void>;
}

export function usePortalAvailability(): PortalAvailability {
  const [maintenanceMode, setMaintenanceMode] = useState<boolean>(false);
  const [disabledGames, setDisabledGames] = useState<GameId[]>([]);
  const [rooms, setRooms] = useState<PublicRoomSummary[]>([]);
  const [roomsLoading, setRoomsLoading] = useState<boolean>(true);
  const [roomsFailed, setRoomsFailed] = useState<boolean>(false);
  const abortRef = useRef<AbortController | null>(null);

  const reloadRooms = useCallback(async (): Promise<void> => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), PUBLIC_ROOMS_TIMEOUT_MS);

    setRoomsLoading(true);
    setRoomsFailed(false);
    try {
      const baseUrl = (await resolveActiveServerUrl()).replace(/\/+$/, '');
      if (controller.signal.aborted) return;
      const res = await fetch(`${baseUrl}/rooms/public`, { signal: controller.signal });
      if (!res.ok) {
        if (!controller.signal.aborted) setRoomsFailed(true);
        return;
      }
      const data = (await res.json()) as {
        rooms?: PublicRoomSummary[];
        maintenanceMode?: unknown;
        disabledGames?: unknown;
      };
      if (controller.signal.aborted) return;
      setRooms(Array.isArray(data.rooms) ? data.rooms : []);
      if (typeof data.maintenanceMode === 'boolean') {
        setMaintenanceMode(data.maintenanceMode);
      }
      if (Array.isArray(data.disabledGames)) {
        setDisabledGames(
          data.disabledGames.filter((id): id is GameId => typeof id === 'string') as GameId[],
        );
      }
    } catch {
      if (abortRef.current === controller) {
        setRoomsFailed(true);
      }
    } finally {
      clearTimeout(timeoutId);
      if (abortRef.current === controller) {
        setRoomsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void reloadRooms();
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [reloadRooms]);

  return {
    maintenanceMode,
    disabledGames,
    rooms,
    roomsLoading,
    roomsFailed,
    reloadRooms,
  };
}
