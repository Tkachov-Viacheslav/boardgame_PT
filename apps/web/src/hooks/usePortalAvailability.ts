'use client';

import { useEffect, useState } from 'react';
import type { GameId } from '@boardgame/shared';
import { resolveActiveServerUrl } from '@/lib/serverUrl';

export interface PortalAvailability {
  maintenanceMode: boolean;
  disabledGames: GameId[];
}

export function usePortalAvailability(): PortalAvailability {
  const [availability, setAvailability] = useState<PortalAvailability>({
    maintenanceMode: false,
    disabledGames: [],
  });

  useEffect(() => {
    let cancelled = false;
    async function load(): Promise<void> {
      try {
        const baseUrl = (await resolveActiveServerUrl()).replace(/\/+$/, '');
        const res = await fetch(`${baseUrl}/health`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as {
          maintenanceMode?: unknown;
          disabledGames?: unknown;
        };
        if (cancelled) return;
        setAvailability({
          maintenanceMode: Boolean(data.maintenanceMode),
          disabledGames: Array.isArray(data.disabledGames)
            ? (data.disabledGames.filter((id): id is GameId => typeof id === 'string') as GameId[])
            : [],
        });
      } catch {
        // Ігноруємо мережеву помилку перевірки статусу
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return availability;
}
