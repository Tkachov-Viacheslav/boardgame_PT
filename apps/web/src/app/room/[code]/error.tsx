'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface RoomErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function RoomError({ error, reset }: RoomErrorProps): React.JSX.Element {
  useEffect(() => {
    console.error('[RoomError]', error);
  }, [error]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10 text-textPrimary">
      <div className="w-full max-w-md rounded-3xl border border-borderWarm bg-surface p-6 text-center shadow-lg sm:p-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta/15 text-terracotta">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="font-display text-xl font-bold text-textPrimary">
          Помилка відображення кімнати
        </h1>
        <p className="mt-2 text-sm text-textMuted">
          Ігровий стіл не вдалося відмалювати. Ваша сесія збережена — спробуйте перепідключитися.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-2 rounded-xl bg-terracotta px-4 py-2.5 text-sm font-bold text-onAccent shadow-sm transition hover:bg-terracottaHover"
          >
            <RotateCcw className="h-4 w-4" />
            Повторити
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-borderWarm bg-canvas px-4 py-2.5 text-sm font-semibold text-textPrimary transition hover:bg-table"
          >
            <Home className="h-4 w-4" />
            У лобі порталу
          </Link>
        </div>
      </div>
    </main>
  );
}
