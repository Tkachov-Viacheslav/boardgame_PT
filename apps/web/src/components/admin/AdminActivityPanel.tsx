'use client';

import type { AdminActivityEvent } from '@/lib/adminClient';

const CATEGORY_BADGES: Record<AdminActivityEvent['category'], string> = {
  room: 'ROOM',
  tournament: 'TOURN',
  admin: 'ADMIN',
};

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('uk-UA', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function AdminActivityPanel({ events }: { events: AdminActivityEvent[] }): React.JSX.Element {
  return (
    <section className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-sm">
      <h2 className="font-serif text-lg font-bold text-textPrimary">
        Останні події в RAM ({events.length})
      </h2>
      {events.length === 0 ? (
        <p className="mt-3 text-sm text-textMuted">Подій поки немає.</p>
      ) : (
        <ul className="mt-3 space-y-1.5 font-mono text-xs">
          {events.map((event) => (
            <li
              key={event.id}
              className="flex flex-wrap items-baseline gap-2 rounded-lg border border-borderWarm/50 bg-canvas px-3 py-1.5"
            >
              <span className="text-textMuted">{formatTime(event.timestampMs)}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  event.category === 'admin'
                    ? 'bg-terracotta/15 text-terracotta'
                    : 'bg-olive/15 text-olive'
                }`}
              >
                {CATEGORY_BADGES[event.category]}
              </span>
              <span className="text-textPrimary">{event.messageUk}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
