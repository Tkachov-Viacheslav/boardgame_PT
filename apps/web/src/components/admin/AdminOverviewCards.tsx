'use client';

import type { AdminOverviewData } from '@/lib/adminClient';

function formatUptime(totalSec: number): string {
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) return `${hours}г ${mins}хв`;
  if (mins > 0) return `${mins}хв ${secs}с`;
  return `${secs}с`;
}

export function AdminOverviewCards({ data }: { data: AdminOverviewData }): React.JSX.Element {
  const { server, counts } = data;
  const cards = [
    {
      label: 'Активні кімнати',
      value: String(counts.roomsTotal),
      sub: `Лобі: ${counts.roomsLobby} · Гра: ${counts.roomsPlaying} · Заверш.: ${counts.roomsFinished}`,
    },
    {
      label: 'Публічні / Приватні',
      value: `${counts.roomsPublic} / ${counts.roomsPrivate}`,
      sub: `Турнірів: ${counts.tournamentsTotal}`,
    },
    {
      label: 'Підключені сокети',
      value: String(server.connectedSockets),
      sub: `Ревізія: ${server.revision}`,
    },
    {
      label: 'Сервер (RAM / Uptime)',
      value: `${server.memoryRssMb} МБ`,
      sub: `Heap: ${server.memoryHeapUsedMb} МБ · ${formatUptime(server.uptimeSec)}`,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-sm"
        >
          <p className="text-xs font-medium uppercase tracking-wide text-textMuted">{card.label}</p>
          <p className="mt-1 font-serif text-2xl font-bold text-textPrimary">{card.value}</p>
          <p className="mt-1 text-xs text-textMuted">{card.sub}</p>
        </div>
      ))}
    </div>
  );
}
