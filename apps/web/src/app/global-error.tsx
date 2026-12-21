'use client';

import { useEffect } from 'react';

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps): JSX.Element {
  useEffect(() => {
    const ph = (
      window as unknown as { posthog?: { captureException?: (err: unknown) => void } }
    ).posthog;
    ph?.captureException?.(error);
  }, [error]);

  return (
    <html lang="uk">
      <body className="flex min-h-screen items-center justify-center bg-canvas p-6 text-textPrimary">
        <div className="max-w-md rounded-2xl border border-borderWarm bg-surface p-6 text-center shadow-sm">
          <h2 className="font-serif text-xl font-bold">Сталася непередбачена помилка</h2>
          <p className="mt-2 text-sm text-textMuted">
            Ми вже отримали звіт про помилку. Спробуйте оновити сторінку.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="mt-4 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
          >
            Спробувати ще раз
          </button>
        </div>
      </body>
    </html>
  );
}
