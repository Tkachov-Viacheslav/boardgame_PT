'use client';

import { useState, type FormEvent } from 'react';
import { Megaphone, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { NoticeSeverity } from '@boardgame/shared';

interface AdminControlsBarProps {
  maintenanceMode: boolean;
  busy: boolean;
  onToggleMaintenance: (enabled: boolean) => Promise<void>;
  onSendBroadcast: (messageUk: string, severity: NoticeSeverity) => Promise<void>;
}

export function AdminControlsBar({
  maintenanceMode,
  busy,
  onToggleMaintenance,
  onSendBroadcast,
}: AdminControlsBarProps): React.JSX.Element {
  const [messageUk, setMessageUk] = useState('');
  const [severity, setSeverity] = useState<NoticeSeverity>('warning');

  async function handleSubmit(event: FormEvent): Promise<void> {
    event.preventDefault();
    const trimmed = messageUk.trim();
    if (!trimmed) return;
    await onSendBroadcast(trimmed, severity);
    setMessageUk('');
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="flex flex-col justify-between rounded-2xl border border-borderWarm bg-surface p-4 shadow-sm">
        <div>
          <p className="text-sm font-semibold text-textPrimary">Режим обслуговування</p>
          <p className="mt-1 text-xs text-textMuted">
            Блокує створення нових кімнат і турнірів, дозволяючи дограти поточні партії.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onToggleMaintenance(!maintenanceMode)}
          className={`mt-3 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition active:scale-95 disabled:opacity-50 ${
            maintenanceMode
              ? 'bg-olive text-white hover:opacity-90'
              : 'bg-terracotta text-white hover:opacity-90'
          }`}
        >
          {maintenanceMode ? (
            <>
              <ShieldCheck className="h-4 w-4" />
              Вимкнути обслуговування
            </>
          ) : (
            <>
              <ShieldAlert className="h-4 w-4" />
              Увімкнути обслуговування
            </>
          )}
        </button>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-sm lg:col-span-2"
      >
        <p className="text-sm font-semibold text-textPrimary">Оголошення в усі активні кімнати</p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={messageUk}
            onChange={(e) => setMessageUk(e.target.value)}
            maxLength={300}
            placeholder="Наприклад: Перезапуск сервера через 5 хвилин"
            className="flex-1 rounded-xl border border-borderWarm bg-canvas px-3 py-2 text-sm text-textPrimary placeholder:text-textMuted focus:outline-none focus:ring-2 focus:ring-terracotta/40"
          />
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value as NoticeSeverity)}
            className="rounded-xl border border-borderWarm bg-canvas px-3 py-2 text-sm text-textPrimary focus:outline-none"
          >
            <option value="info">Інфо</option>
            <option value="warning">Увага</option>
          </select>
          <button
            type="submit"
            disabled={busy || messageUk.trim().length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-terracotta px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 active:scale-95 disabled:opacity-50"
          >
            <Megaphone className="h-4 w-4" />
            Надіслати
          </button>
        </div>
      </form>
    </div>
  );
}
